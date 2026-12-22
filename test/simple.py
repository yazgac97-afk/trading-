"""v1.9 simple interface: home → game → round → result, desktop and phone (emulated)."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html'
res = []
def rec(n, ok, info=''):
    res.append(ok); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
async def page(b, seed=None, **kw):
    ctx = await b.new_context(**({'viewport': {'width': 1366, 'height': 800}} | kw)); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate('(s) => { localStorage.clear(); localStorage.setItem("tdk.lang", "en"); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }', seed or {}); await pg.reload(); await pg.wait_for_timeout(500); return ctx, pg, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx, pg, errs = await page(b)
        rec('home lists all 57 games as cards', await pg.locator('.st-card').count() == 57, await pg.locator('.st-card').count())
        rec('no sidebar, crumbs or status bar in simple mode', not await pg.locator('nav.sb').is_visible() and not await pg.locator('.statusbar').is_visible())
        await pg.fill('.st-search', 'bolunebilme'); await pg.wait_for_timeout(150)
        rec('search folds Turkish letters', await pg.locator('.st-card').count() == 1 and 'Divisibility' in await pg.inner_text('.st-card'))
        await pg.fill('.st-search', ''); await pg.locator('.st-card', has_text='Math Trainer').first.click(); await pg.wait_for_timeout(400)
        rec('one tap opens the game page with levels and one Start button', await pg.locator('.st-lv').count() == 3 and await pg.locator('.st-go').count() == 1)
        await pg.locator('.st-lv', has_text='Hard').click(); await pg.wait_for_timeout(100)
        rec('level choice is remembered', json.loads(await pg.evaluate("localStorage.getItem('tdk.cfg.math-trainer')"))['preset'] == 'hard')
        rec('summary line names the limits', 'min' in await pg.inner_text('.st-sum'), await pg.inner_text('.st-sum'))
        await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(500)
        rec('Ctrl+Enter starts the round', await pg.locator('.stage input.qa-in').count() == 1)
        rec('round is full screen: no tab bar, no AI bubble', not await pg.locator('.sbar').is_visible() and not await pg.locator('.ai-fab').is_visible())
        rec('only restart and rules remain in the round header', await pg.evaluate("[...document.querySelectorAll('.gtop .tbtn')].filter(b => b.offsetParent).length") == 2)
        await pg.evaluate("document.querySelector('.gtop .back-link').click()"); await pg.wait_for_timeout(200); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(400)
        await pg.evaluate("location.hash = '#/'"); await pg.wait_for_timeout(400)
        rec('an unfinished round appears as "Continue" on home', await pg.locator('.st-cont').count() == 1)
        await pg.locator('.st-cont').click(); await pg.wait_for_timeout(500)
        rec('Continue resumes the round', await pg.locator('.stage input.qa-in').count() == 1)
        await ctx.close()
        # result: actions before the analysis
        ctx, pg, errs = await page(b, {'tdk.cfg.math-trainer': json.dumps({'preset': 'custom', 'cfg': {'min': 0.02, 'n': 500}})})
        await pg.evaluate("location.hash = '#/g/math-trainer'"); await pg.wait_for_timeout(300); await pg.locator('.st-go').click(); await pg.wait_for_timeout(2600)
        order = await pg.evaluate("(() => { const a = document.querySelector('.res-actions'); const s = document.querySelector('.res-score'); return !!a && !!s && (s.compareDocumentPosition(a) & 4) > 0; })()")
        rec('result: score, then Play again / All games right below', order and 'Play again' in await pg.inner_text('.res-actions'))
        hl = await pg.evaluate("JSON.parse(localStorage.getItem('tdk.hist.math-trainer') || '[]').length")
        await pg.locator('.res-actions button', has_text='All games').click(); await pg.wait_for_timeout(300)
        rec('All games returns home (with the game under "Recently played" once a session is saved)', (await pg.evaluate('location.hash')) in ('#/', '') and (hl == 0 or 'recently played' in (await pg.inner_text('.sw')).lower()), (hl, await pg.evaluate('location.hash')))
        await pg.locator('.st-more a').last.click(); await pg.wait_for_timeout(400)
        rec('classic interface still available', await pg.locator('nav.sb').count() == 1 and not await pg.evaluate("document.body.classList.contains('simple')"))
        await pg.locator('.top button[aria-label="Simple view"]').click(); await pg.wait_for_timeout(400)
        rec('and back to the simple interface', await pg.evaluate("document.body.classList.contains('simple')"))
        rec('no page errors (desktop)', not errs, errs); await ctx.close()
        # phone
        ctx, pg, errs = await page(b, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        tabs = await pg.evaluate("(() => { const r = document.querySelector('.sbar').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; })()")
        rec('phone: tab bar at the bottom', tabs[1] == tabs[2] and tabs[0] > 700, tabs)
        ov = await pg.evaluate("(() => { const f = document.querySelector('.ai-fab').getBoundingClientRect(); const t = document.querySelector('.sbar').getBoundingClientRect(); return f.bottom <= t.top; })()")
        rec('phone: AI bubble sits above the tab bar', ov)
        await pg.locator('.st-card').first.tap(); await pg.wait_for_timeout(300)
        b0 = await pg.evaluate("(() => { const r = document.querySelector('.st-go').getBoundingClientRect(); return [r.bottom, r.height, innerHeight]; })()")
        rec('phone: Start is above the fold and ≥ 48 px tall', b0[0] < b0[2] - 80 and b0[1] >= 48, b0)
        await pg.locator('.st-tab', has_text='Mistakes').tap(); await pg.wait_for_timeout(300)
        rec('phone: tabs navigate', (await pg.evaluate('location.hash')).startswith('#/mistakes'))
        rec('no page errors (phone)', not errs, errs); await ctx.close(); await b.close()
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
