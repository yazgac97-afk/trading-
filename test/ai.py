"""AI coach end-to-end with a mocked Anthropic API (no real key or network). Writes /tmp/ai.json."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html?classic=1'
results = []
def rec(n, ok, info=''):
    results.append({'name': n, 'pass': bool(ok), 'info': '' if ok else str(info)[:300]}); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
SSE = ''.join('event: {}\ndata: {}\n\n'.format(e['type'], json.dumps(e)) for e in [
  {'type': 'message_start', 'message': {'id': 'm1', 'role': 'assistant', 'content': []}},
  {'type': 'content_block_start', 'index': 0, 'content_block': {'type': 'text', 'text': ''}},
  {'type': 'content_block_delta', 'index': 0, 'delta': {'type': 'text_delta', 'text': 'Split 47 × 38 '}},
  {'type': 'content_block_delta', 'index': 0, 'delta': {'type': 'text_delta', 'text': 'as $47 \\times 40 - 47 \\times 2 = 1786$.'}},
  {'type': 'content_block_stop', 'index': 0}, {'type': 'message_stop'}])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 850})
        await ctx.add_init_script("localStorage.setItem('tdk.lang','en')")
        calls = []; state = {'fail': False}
        async def handle(route):
            req = route.request; calls.append({'url': req.url, 'headers': req.headers, 'body': req.post_data})
            if '/v1/models' in req.url:
                await route.fulfill(status=200, content_type='application/json', body=json.dumps({'data': [{'id': 'claude-test-1', 'display_name': 'Claude Test'}]}))
            elif state['fail']:
                state['fail'] = False; await route.fulfill(status=529, content_type='application/json', body=json.dumps({'type': 'error', 'error': {'type': 'overloaded_error', 'message': 'Overloaded'}}))
            else:
                await route.fulfill(status=200, content_type='text/event-stream', body=SSE)
        await ctx.route('https://api.anthropic.com/**', handle)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL + '#/g/math-trainer'); await pg.wait_for_timeout(400)
        await pg.click('.ai-fab'); await pg.wait_for_timeout(200)
        rec('AI panel opens and shows setup when AI is off', await pg.locator('.ai-panel.on .panel').count() >= 1)
        await pg.locator('.ai-panel textarea').fill('hello'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        rec('sending with AI off explains what to do, makes no request', len(calls) == 0 and 'AI is off' in await pg.inner_text('.ai-panel'))
        await pg.locator('.ai-panel input[type=password]').fill('sk-ant-test-123'); await pg.locator('.ai-panel button', has_text='Save').click(); await pg.wait_for_timeout(600)
        t = await pg.inner_text('.ai-panel')
        rec('saving the key turns AI on and loads models automatically', 'Ready: 1 models' in t and any('/models' in c['url'] for c in calls), t[-300:])
        await pg.locator('.ai-panel textarea').fill('How do I do 47 × 38 fast?'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
        msg = await pg.locator('.ai-msg.assistant').last.inner_text()
        rec('streamed answer appears', '1786' in msg and 'Split' in msg, msg)
        rec('answer maths is typeset (no raw $…$)', '$' not in msg and await pg.locator('.ai-msg.assistant .katex').count() >= 1, msg)
        last = [c for c in calls if c['url'].endswith('/messages')][-1]; body = json.loads(last['body'])
        rec('request: key header, browser-access header, chosen model, streaming', last['headers'].get('x-api-key') == 'sk-ant-test-123' and last['headers'].get('anthropic-dangerous-direct-browser-access') == 'true' and body['model'] == 'claude-test-1' and body['stream'] is True, last['headers'])
        rec('API key never appears in the prompt or messages', 'sk-ant-test-123' not in last['body'])
        rec('context includes the open game', 'Math Trainer' in body['system'])
        # failure then recovery: roles must still alternate
        state['fail'] = True
        await pg.locator('.ai-panel textarea').fill('second question'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        rec('server error is shown clearly', 'temporarily unavailable' in await pg.inner_text('.ai-panel'))
        await pg.locator('.ai-panel textarea').fill('third question'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        body = json.loads([c for c in calls if c['url'].endswith('/messages')][-1]['body']); roles = [m['role'] for m in body['messages']]
        ok_alt = all(roles[i] != roles[i + 1] for i in range(len(roles) - 1)) and roles[0] == 'user' and roles[-1] == 'user'
        rec('after a failed request the conversation still works (roles alternate)', ok_alt and '1786' in await pg.locator('.ai-msg.assistant').last.inner_text(), roles)
        # quick action chip
        await pg.locator('.ai-panel .chip').first.click(); await pg.wait_for_timeout(600)
        rec('quick action sends a request', json.loads([c for c in calls if c['url'].endswith('/messages')][-1]['body'])['messages'][-1]['content'][-1]['text'] == 'Explain this')
        # exam mode blocks answers in the prompt
        await pg.locator('.ai-panel .ai-close').click(); await pg.wait_for_timeout(100)
        await pg.goto(URL + '#/interview'); await pg.wait_for_timeout(300)
        await pg.locator('button', has_text='Start exam').first.click(); await pg.wait_for_timeout(500)
        rec('floating AI button hidden during the exam', not await pg.locator('.ai-fab').is_visible())
        await pg.evaluate("document.querySelector('.ai-fab').click()"); await pg.locator('.ai-panel textarea').fill('what is the answer?'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        sysp = json.loads([c for c in calls if c['url'].endswith('/messages')][-1]['body'])['system']
        rec('exam simulation: prompt forbids answers and sends no screen text', 'EXAM SIMULATION IN PROGRESS' in sysp and 'SCREEN TEXT:\n\n' in sysp + '\n', sysp[:200])
        # offline mode
        await pg.evaluate("localStorage.setItem('tdk.offline', 'true')"); n0 = len(calls)
        await pg.locator('.ai-panel textarea').fill('x'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        rec('offline mode blocks requests', len(calls) == n0 and 'Offline mode' in await pg.inner_text('.ai-panel'))
        rec('no page errors (AI)', not errs, errs)
        await b.close()
    fails = [r for r in results if not r['pass']]; print(f'\n{len(results) - len(fails)}/{len(results)} passed'); json.dump(results, open('/tmp/ai.json', 'w'), indent=1); sys.exit(1 if fails else 0)
asyncio.run(main())
