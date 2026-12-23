"""v2.1 default interface: menu → hub → game page → countdown → round → result, on desktop, unfolded phone and phone (emulated)."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html'
res = []
def rec(n, ok, info=''):
    res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
async def page(b, seed=None, lang='en', **kw):
    ctx = await b.new_context(**({'viewport': {'width': 1366, 'height': 800}} | kw)); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    await pg.goto(URL); await pg.evaluate('([s, l]) => { localStorage.clear(); localStorage.setItem("tdk.lang", l); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }', [seed or {}, lang]); await pg.reload(); await pg.wait_for_timeout(400); return ctx, pg, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx, pg, errs = await page(b); H = lambda: pg.evaluate('location.hash')
        async def to(h): await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(250)
        # every menu entry opens a real page, is marked active, and has a heading
        links = await pg.evaluate("[...document.querySelectorAll('.side a.si')].map(a => a.getAttribute('href'))"); bad = []
        for l in links:
            await pg.locator(f'.side a.si[href="{l}"]').click(); await pg.wait_for_timeout(200)
            i = await pg.evaluate("({ on: document.querySelector('.side a.si.on')?.getAttribute('href'), n: document.querySelectorAll('.side a.si.on').length, h: document.querySelector('.main h1')?.textContent || '', o: document.documentElement.scrollWidth - innerWidth })")
            if i['on'] != l or i['n'] != 1 or not i['h'] or i['o'] > 1: bad.append((l, i))
        rec(f'{len(links)} menu entries open, highlight and fit', len(links) == 12 and not bad, bad)
        await to('#/market-games'); a = await pg.locator('.st-card').count(); await to('#/trainers'); c = await pg.locator('.st-card').count(); rec('the two hubs hold all 57 games', a + c == 57 and a == 23, (a, c))
        dead = await pg.evaluate("[...document.querySelectorAll('.st-card')].filter(c => !c.querySelector('.ilu svg').children.length || !c.querySelector('.ct').textContent).length"); rec('every card has a drawing and a title', dead == 0)
        await pg.fill('.st-search', 'bolunebilme'); await pg.wait_for_timeout(100); rec('search folds Turkish letters', await pg.locator('.st-card').count() == 1); await pg.fill('.st-search', '')
        await pg.locator('.hchip', has_text='Numerical').click(); rec('category chip filters', await pg.locator('.st-card').count() == 5)
        await pg.locator('.vb[data-v=list]').click(); rec('list view', await pg.locator('.aslist').count() == 1); await pg.locator('.vb[data-v=grid]').click()
        await pg.locator('.st-card', has_text='Math Trainer').click(); await pg.wait_for_timeout(250); rec('card opens the game page', await H() == '#/g/math-trainer')
        await pg.locator('.bmk').click(); await pg.go_back(); await pg.wait_for_timeout(250); rec('Back returns to the hub with the filter kept', await H() == '#/trainers' and await pg.locator('.hchip.on').inner_text() == 'Numerical [5]')
        await pg.locator('.rb').click(); rec('bookmark filter', await pg.locator('.st-card').count() == 1); await pg.locator('.rb').click(); await pg.locator('.hchip').first.click()
        await pg.evaluate("window.scrollTo(0, 1500)"); await pg.locator('.st-card', has_text='Grid Recall').click(); await pg.wait_for_timeout(200); await pg.go_back(); await pg.wait_for_timeout(300); rec('Back restores the scroll position', await pg.evaluate('scrollY') > 600, await pg.evaluate('scrollY'))
        await to('#/g/math-trainer'); rec('levels: Easy, Medium, Hard, Custom', await pg.locator('.st-levels .st-lv').all_inner_texts() == ['Easy', 'Medium', 'Hard', 'Custom'])
        await pg.locator('.st-lv', has_text='Hard').click(); st = json.loads(await pg.evaluate("localStorage.getItem('tdk.cfg.math-trainer')")); rec('level is remembered; its settings are read-only', st['preset'] == 'hard' and await pg.locator('.sgc .rows .rw').count() > 0)
        await to('#/g/card-game'); await pg.locator('.st-lv', has_text='Custom').click(); await pg.locator('.rng').first.fill('12'); await pg.wait_for_timeout(100); st = json.loads(await pg.evaluate("localStorage.getItem('tdk.cfg.card-game')")); rec('Custom sliders change the setting', st['preset'] == 'custom' and st['cfg']['rounds'] == 12, st)
        await pg.locator('.st-go').click(); await pg.wait_for_timeout(200); rec('countdown on an empty page, no menu', await pg.locator('.cdn').is_visible() and await pg.locator('.side').count() == 0)
        await pg.wait_for_timeout(2700); rec('the round starts by itself with 12 rounds', await pg.locator('.cdn').count() == 0 and '1/12' in await pg.inner_text('.stage'), (await pg.inner_text('.stage'))[:80])
        await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(150); rec('back gesture in a round asks first', await pg.locator('.dlg').count() == 1); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(250); rec('quit returns to the game page', await H() == '#/g/card-game')
        await pg.locator('.st-go').click(); await pg.wait_for_timeout(150); await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(2800); rec('back during the countdown leaves without a dialog and nothing starts later', await H() == '#/g/card-game' and await pg.locator('.dlg').count() == 0 and await pg.locator('.st-go').count() == 1)
        # every game: page renders; both text languages
        for lang in ('en', 'tr'):
            await pg.evaluate(f"localStorage.setItem('tdk.lang','{lang}')"); await pg.reload(); bad = []
            for gid in await pg.evaluate('window.__games.map(g => g.id)'):
                await to('#/g/' + gid)
                for lv in (['Custom', 'Özel'] if await pg.locator('.st-levels').count() else []):
                    if await pg.locator('.st-levels .st-lv', has_text=lv).count(): await pg.locator('.st-levels .st-lv', has_text=lv).click()
                x = await pg.evaluate("(() => { const m = document.querySelector('.main'); const t = m.innerText; return { bad: (t.match(/undefined|NaN|\\[object|Infinity/g) || []).length, go: m.querySelectorAll('.st-go,.pbtn').length, o: document.documentElement.scrollWidth - innerWidth }; })()")
                if x['bad'] or not x['go'] or x['o'] > 1: bad.append((gid, x))
            rec(f'all game pages render in {lang}', not bad, bad)
        await pg.evaluate("localStorage.setItem('tdk.lang','en')"); await pg.reload()
        # desk trainers
        await to('#/g/etf-mm'); rec('desk trainer offers drills, case and lessons', await pg.locator('.dk').count() == 3)
        await pg.locator('.dk').nth(1).locator('button').click(); await pg.wait_for_timeout(250); rec('case page', await H() == '#/g/etf-mm?s=case'); await pg.locator('.st-go').click(); await pg.locator('.cdn').click(); await pg.wait_for_timeout(300); rec('case runs', await pg.locator('.stage input.qa-in').count() == 1)
        await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(150); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(250); rec('quitting the case returns to the case page', await H() == '#/g/etf-mm?s=case', await H())
        await to('#/g/etf-mm'); await pg.locator('.dk.wide button').click(); await pg.wait_for_timeout(250); await pg.locator('.ls-side + div button', has_text='Next lesson').click(); await pg.wait_for_timeout(150); rec('lessons run and save progress', await pg.evaluate("localStorage.getItem('tdk.lessons.etf-mm')") == '[0]'); await pg.locator('.gtop .back-link').click(); await pg.wait_for_timeout(250); rec('leaving a lesson needs no confirmation', await pg.locator('.cnt2').inner_text() == '1/8')
        # assessment
        await to('#/assessments/sprint'); await pg.locator('.st-go').click(); await pg.locator('.cdn').click(); await pg.wait_for_timeout(300); rec('assessment starts in exam mode', 'EXAM' in await pg.inner_text('.gtop'))
        await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(150); await pg.locator('.dlg button.pri').click(); await pg.wait_for_timeout(250)
        await to('#/'); rec('unfinished round appears under Continue', await pg.locator('.st-cont').count() == 1); await pg.locator('.st-cont').click(); await pg.locator('.cdn').click(); await pg.wait_for_timeout(300); rec('Continue resumes it', await pg.locator('.stage input.qa-in').count() == 1)
        rec('no page errors (desktop)', not errs, errs[:3]); await ctx.close()
        # result page with history
        now = int(time.time() * 1000); hist = [{'t': now - 86400000 * (9 - i), 'score': 20 + i, 'acc': .9, 'rt': 1500, 'dur': 60000, 'ck': 'custom', 'tag': 'Custom'} for i in range(9)]
        ctx, pg, errs = await page(b, {'tdk.cfg.math-trainer': json.dumps({'preset': 'custom', 'cfg': {'min': 0.03, 'n': 500}}), 'tdk.hist.math-trainer': json.dumps(hist), 'tdk.countdown': 'false'})
        await pg.evaluate("location.hash = '#/g/math-trainer'"); await pg.wait_for_timeout(300); rec('statistics: best, average, count and chart from real sessions', await pg.locator('.bst b').inner_text() == '28' and await pg.locator('.stc circle').count() == 9 and '24' in await pg.locator('.stx .cells').inner_text())
        await pg.locator('.st-go').click(); await pg.wait_for_timeout(3600); t = await pg.inner_text('.stage')
        rec('result: headline, score, Change settings, Play again', await pg.locator('.rs-t').count() == 1 and await pg.locator('.res-score').count() == 1 and 'Play again' in t and 'Change settings' in t and 'Below your average' in t, t[:200])
        hh = json.loads(await pg.evaluate("localStorage.getItem('tdk.hist.math-trainer')")); rec('old history kept, one session added', len(hh) == 10 and hh[:9] == hist)
        await pg.locator('.res-actions .txtb').click(); await pg.wait_for_timeout(250); rec('Change settings returns to the game page', await pg.evaluate('location.hash') == '#/g/math-trainer')
        await pg.locator('.side-c').click(); await pg.wait_for_timeout(300); w = await pg.evaluate("document.querySelector('.side').offsetWidth"); await pg.reload(); await pg.wait_for_timeout(400); rec('menu collapses and stays collapsed', w == 68 and await pg.evaluate("document.querySelector('.side').offsetWidth") == 68); await pg.locator('.side-c').click()
        await pg.set_viewport_size({'width': 700, 'height': 800}); await pg.wait_for_timeout(300); await pg.set_viewport_size({'width': 1366, 'height': 1500}); await pg.wait_for_timeout(300); rec('resizing keeps the menu', await pg.evaluate("document.querySelector('.side').offsetWidth") == 256)
        await pg.evaluate("location.hash = '#/settings'"); await pg.wait_for_timeout(250); await pg.locator('.st-more a').click(); await pg.wait_for_timeout(300); rec('classic interface still available', await pg.locator('nav.sb').is_visible()); await pg.locator('.top button[aria-label="Simple view"]').click(); await pg.wait_for_timeout(300); rec('and back', await pg.locator('.side').is_visible())
        await pg.locator('.side-f button.si').click(); await pg.wait_for_timeout(300); rec('AI coach opens from the menu', await pg.locator('.ai-panel').is_visible())
        rec('no page errors (result)', not errs, errs[:3]); await ctx.close()
        # phone and unfolded foldable
        for nm, vw in (('phone', 390), ('unfolded', 750)):
            ctx, pg, errs = await page(b, lang='tr', viewport={'width': vw, 'height': 844}, is_mobile=True, has_touch=True)
            m = await pg.evaluate("(() => { const r = document.querySelector('.sm-menu').getBoundingClientRect(); return [r.width, r.height]; })()"); rec(f'{nm}: large menu button, menu closed', m[0] >= 48 and m[1] >= 48 and not await pg.locator('.side').is_visible(), m); bad = []
            for l in links:
                await pg.locator('.sm-menu').tap(); await pg.wait_for_timeout(260); await pg.locator(f'.side a.si[href="{l}"]').tap(); await pg.wait_for_timeout(320)
                if (await pg.evaluate('location.hash || "#/"')) != l or await pg.locator('.side').is_visible() or await pg.evaluate('document.documentElement.scrollWidth - innerWidth') > 1: bad.append((l, await pg.evaluate('[location.hash, document.documentElement.scrollWidth - innerWidth]')))
            rec(f'{nm}: every entry opens from the drawer, closes it, and fits', not bad, bad)
            h0 = await pg.evaluate('location.hash'); await pg.locator('.sm-menu').tap(); await pg.wait_for_timeout(260); await pg.evaluate('window.__tmBack()'); await pg.wait_for_timeout(300); rec(f'{nm}: back gesture closes the menu first', not await pg.locator('.side').is_visible() and await pg.evaluate('location.hash') == h0)
            await pg.evaluate('window.__tmBack()'); await pg.wait_for_timeout(250); rec(f'{nm}: then goes one page back', await pg.evaluate('location.hash') != h0)
            await pg.evaluate("location.hash = '#/g/card-game'"); await pg.wait_for_timeout(250); y = await pg.evaluate("document.querySelector('.st-go').getBoundingClientRect()"); rec(f'{nm}: Start fits the screen on a preset level', y['bottom'] < 844 and y['height'] >= 48, y); rec(f'{nm}: no page errors', not errs, errs[:3]); await ctx.close()
        await b.close()
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
