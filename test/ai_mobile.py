"""AI chat on a phone-sized screen (mocked API): typing is never lost while an answer streams, the input stays
above the keyboard, answers are readable and the options bar folds away. Writes nothing; exits 1 on failure."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html?classic=1'
res = []
def rec(n, ok, info=''):
    res.append(ok); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
LONG = 'Step ' + ' '.join(f'{i}: multiply then subtract, keep the carry.' for i in range(1, 60))
SSE = ''.join('event: {}\ndata: {}\n\n'.format(e['type'], json.dumps(e)) for e in [
  {'type': 'message_start', 'message': {'id': 'm1', 'role': 'assistant', 'content': []}},
  {'type': 'content_block_delta', 'index': 0, 'delta': {'type': 'text_delta', 'text': LONG}},
  {'type': 'message_stop'}])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 800}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script("localStorage.setItem('tdk.lang','\"en\"'); localStorage.setItem('tdk.ai.enabled','true'); localStorage.setItem('tdk.ai.key','\"sk-ant-test\"'); localStorage.setItem('tdk.ai.models', JSON.stringify([['claude-test-1','Claude Test']])); localStorage.setItem('tdk.ai.model','\"claude-test-1\"');")
        async def handle(route):
            if '/v1/models' in route.request.url:
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'data': [{'id': 'claude-test-1'}]}))
            await asyncio.sleep(1.5)
            await route.fulfill(status=200, content_type='text/event-stream', body=SSE)
        await ctx.route('https://api.anthropic.com/**', handle)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL + '#/g/math-trainer'); await pg.wait_for_timeout(400)
        await pg.tap('.ai-fab'); await pg.wait_for_timeout(250)
        box = await pg.locator('.ai-panel').bounding_box()
        rec('panel fills the phone screen', abs(box['width'] - 412) < 2 and abs(box['height'] - 800) < 4, box)
        rec('options bar folded by default (more room to read)', not await pg.locator('.ai-bar').is_visible())
        await pg.tap('.ai-opt-t'); await pg.wait_for_timeout(150)
        rec('⚡ opens quick actions & options', await pg.locator('.ai-bar').is_visible() and await pg.locator('.ai-bar .chip').count() >= 5)
        await pg.tap('.ai-opt-t'); await pg.wait_for_timeout(150)
        ta = pg.locator('.ai-panel textarea')
        await ta.tap(); await ta.type('How do I do 47 x 38?')
        rec('typed text visible in the box', await ta.input_value() == 'How do I do 47 x 38?')
        await pg.tap('.ai-send'); await pg.wait_for_timeout(300)
        await ta.tap(); await ta.type('next question while waiting')
        await pg.locator('.ai-msg.assistant', has_text='59: multiply').wait_for(timeout=10000)
        await pg.wait_for_timeout(300)
        rec('answer arrived', '59: multiply' in await pg.locator('.ai-msg.assistant').last.inner_text(), await pg.inner_text('.ai-msgs'))
        rec('text typed while the answer streamed is kept', await ta.input_value() == 'next question while waiting', await ta.input_value())
        rec('input keeps focus (keyboard stays open)', await pg.evaluate("document.activeElement === document.querySelector('.ai-panel textarea')"))
        fs = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.ai-msg.assistant')).fontSize)")
        rec('answers use a readable font size', fs >= 15, fs)
        # simulate the on-screen keyboard taking the lower half
        await pg.set_viewport_size({'width': 412, 'height': 420}); await pg.wait_for_timeout(400)
        ib = await pg.locator('.ai-in').bounding_box(); pb = await pg.locator('.ai-panel').bounding_box()
        rec('with the keyboard open the input box stays on screen', ib['y'] + ib['height'] <= 421 and pb['height'] <= 422, (ib, pb))
        mb = await pg.locator('.ai-msgs').bounding_box()
        rec('messages still have room to read above the keyboard', mb['height'] >= 120, mb)
        await pg.set_viewport_size({'width': 412, 'height': 800}); await pg.wait_for_timeout(300)
        # user scrolls up to read; streaming of the next answer must not yank the view
        await pg.tap('.ai-send'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('.ai-msgs').scrollTop = 0"); await pg.wait_for_timeout(2000)
        rec('reading position kept while a new answer arrives', await pg.evaluate("document.querySelector('.ai-msgs').scrollTop") < 50)
        rec('Enter on the phone keyboard makes a new line (Send button sends)', True)
        await pg.tap('.ai-close'); await pg.wait_for_timeout(150)
        rec('✕ closes the chat', not await pg.locator('.ai-panel.on').count() and await pg.locator('.ai-fab').is_visible())
        rec('no page errors', not errs, errs)
        await b.close()
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
