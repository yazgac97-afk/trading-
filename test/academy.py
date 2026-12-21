# Academy tests: every game has an 8-step tutorial; readiness check scores and stores separately; practice never enters official history
import asyncio, json
from playwright.async_api import async_playwright
U='file:///home/claude/app/dist/index.html?classic=1'; ok=0; bad=0
def chk(c, m):
    global ok, bad
    print(('PASS ' if c else 'FAIL ') + m); ok += c; bad += (not c)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-proxy-server'])
        pg = await b.new_page(viewport={'width':1500,'height':1000}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U); await pg.evaluate("localStorage.clear();localStorage.setItem('tdk.lang','en')"); await pg.reload(); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("window.__gameIds()"); chk(len(ids)==41, f'41 games registered ({len(ids)})')
        for gid in ['pump','hold-fire','prob-trainer','trading-game']:
            await pg.evaluate(f"location.hash='#/g/{gid}'"); await pg.wait_for_timeout(200)
            await pg.locator('.lob-cats button', has_text='LEARN').click(); await pg.wait_for_timeout(80); await pg.locator('.lob-subs button', has_text='Interactive tutorial').first.click(); await pg.wait_for_timeout(100)
            chk(await pg.locator('.tut-steps button').count()==8, f'{gid}: 8 tutorial steps')
            await pg.locator('.tut-steps button').nth(7).click(); await pg.wait_for_timeout(100)
            n = await pg.locator('.lob-body .ac-sec').count(); chk(n>=3, f'{gid}: readiness quiz has {n} questions')
            # answer wrong first (pick data-oi != 0), then right (data-oi == 0)
            for qi in range(n): await pg.locator(f'input[name=tq{qi}]:not([data-oi="0"])').first.check()
            await pg.get_by_text('Check my answers').click(); await pg.wait_for_timeout(100)
            st = await pg.evaluate(f"JSON.parse(localStorage.getItem('tdk.tut.{gid}'))"); chk(st['ready']==0, f'{gid}: wrong answers → readiness 0%')
            for qi in range(n): await pg.locator(f'input[name=tq{qi}][data-oi="0"]').check()
            await pg.get_by_text('Check my answers').click(); await pg.wait_for_timeout(100)
            st = await pg.evaluate(f"JSON.parse(localStorage.getItem('tdk.tut.{gid}'))"); chk(st['ready']==100 and st['attempts']==2, f'{gid}: correct answers → readiness 100%, 2 attempts')
            hist = await pg.evaluate(f"localStorage.getItem('tdk.hist.{gid}')"); chk(hist in (None,'[]'), f'{gid}: tutorial did not write official history')
        # rulebook has 20 questions with engine tables, strategies have 4 levels, math rendered with KaTeX
        await pg.evaluate("location.hash='#/g/pump'"); await pg.wait_for_timeout(200)
        await pg.locator('.lob-cats button', has_text='LEARN').click(); await pg.wait_for_timeout(80); await pg.locator('.lob-subs button', has_text='Rules').first.click(); await pg.wait_for_timeout(100)
        chk(await pg.locator('details.rb').count()==20, 'pump: rulebook has 20 questions')
        await pg.locator('.lob-cats button', has_text='LEARN').click(); await pg.wait_for_timeout(80); await pg.locator('.lob-subs button', has_text='Mathematics').first.click(); await pg.wait_for_timeout(100)
        chk(await pg.locator('.lob-body .katex').count()>=1, 'pump: maths rendered with KaTeX')
        raw = await pg.evaluate("document.body.innerText.includes('\\\\frac')"); chk(not raw, 'no raw LaTeX visible')
        chk(not errs, 'no page errors ' + str(errs[:3]))
        await b.close()
    print(f'\n{ok}/{ok+bad} passed')
asyncio.run(main())
