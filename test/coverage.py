"""A15 coverage run: every registered game is started, played with generic input (keys + taps), driven to its end with tiny
time/round limits where its settings allow, then results and lobby are checked. Desktop 1366×768 and phone 390×800 (emulated).
Writes /tmp/coverage.json. This is a smoke/robustness probe, not a proof of each game's rules."""
import asyncio, json, random, sys, time
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html?classic=1'
TINY = {'min': 0.05, 'mins': 0.05, 'sess': 0.05, 'n': 2, 'rounds': 1, 'matches': 1, 'time': 3, 'trials': 6}
KEYS = ['Enter', '1', '5', '0', 'b', 's', 'k', 'y', 'n', 'ArrowLeft', 'ArrowRight', ' ', 'Backspace']
async def run(b, gid, plat):
    kw = {'viewport': {'width': 1366, 'height': 768}} if plat == 'desktop' else {'viewport': {'width': 390, 'height': 800}, 'is_mobile': True, 'has_touch': True}
    ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate("localStorage.clear(); localStorage.setItem('tdk.lang','en')")
    sets = await pg.evaluate(f"(() => {{ const g = (window.__games || []).find(x => x.id === '{gid}'); return g ? (g.settings || []).map(s => [s.k, s.min ?? null]) : null; }})()")
    cfg = {}
    for k, mn in (sets or []):
        if k in TINY: cfg[k] = TINY[k]
    await pg.evaluate(f"localStorage.setItem('tdk.cfg.{gid}', JSON.stringify({{preset: 'custom', cfg: {json.dumps(cfg)}}}))")
    await pg.goto(URL + f'#/g/{gid}'); await pg.wait_for_timeout(400)
    lobby = await pg.evaluate("!!document.querySelector('.lob') && document.querySelector('.lob-body').innerText.length > 60")
    await pg.evaluate("document.querySelector('.start-main').click()"); await pg.wait_for_timeout(700)
    started = await pg.evaluate("!!document.querySelector('.stage')")
    done = False; t0 = time.time(); acts = 0
    while time.time() - t0 < 22:
        if await pg.evaluate("!!document.querySelector('.res-score')"): done = True; break
        if random.random() < 0.6: await pg.keyboard.press(random.choice(KEYS))
        else:
            await pg.evaluate("(() => { const bs = [...document.querySelectorAll('.stage button, .stage .opt, .stage .cell, .stage canvas')].filter(e => e.offsetParent && !e.disabled && !e.closest('.gtop')); if (bs.length) bs[Math.floor(Math.random() * bs.length)].click(); })()")
        acts += 1; await pg.wait_for_timeout(180)
    res = {'lobby': lobby, 'started': started, 'completed': done, 'actions': acts, 'errors': errs[:3]}
    if done: res['result_has_breakdown'] = await pg.evaluate("document.querySelector('.stage').innerText.length > 120")
    else:
        await pg.evaluate("window.__tmBack && window.__tmBack()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.dlg button.pri') && document.querySelector('.dlg button.pri').click()"); await pg.wait_for_timeout(400)
        res['exited_to_lobby'] = await pg.evaluate("!!document.querySelector('.lob')")
    await ctx.close(); return res
async def main():
    random.seed(11)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        pg = await b.new_page(); await pg.goto(URL); await pg.wait_for_timeout(300)
        games = await pg.evaluate("(window.__games || []).map(g => [g.id, g.name[0], g.name[1], g.mod])"); await pg.close()
        out = {}
        for gid, en, tr, mod in games:
            out[gid] = {'en': en, 'tr': tr, 'mod': mod}
            for plat in ['desktop', 'phone']:
                r = await run(b, gid, plat); out[gid][plat] = r
                print(gid, plat, 'OK' if (r['completed'] or r.get('exited_to_lobby')) and not r['errors'] else 'ISSUE', r, flush=True)
        await b.close()
    json.dump(out, open('/tmp/coverage.json', 'w'), indent=1, ensure_ascii=False)
asyncio.run(main())
