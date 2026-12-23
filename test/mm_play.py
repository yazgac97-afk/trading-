"""Plays every interview market game to its result screen, on desktop and phone, in Turkish and English; checks text, overflow and errors; saves screenshots."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html'; OUT = '/tmp/mmshots'; os.makedirs(OUT, exist_ok=True)
G = {'make-market': {'rounds': 4, 'spread': 'bank', 'tech': True, 'news': True}, 'market-of-cards': {'bots': 3, 'centre': 3, 'qsec': 30, 'rsec': 10}, 'hedge-sum': {'rounds': 4, 'dice': 6}, 'deck-cards': {'rounds': 4, 'cards': 3, 'events': True, 'show': 1}, 'dice-cards': {'rounds': 3, 'cards': 2, 'dice': 2, 'sd': True, 'show': 1},
     'fruit-market': {'min': 1, 'max': 20, 'events': True}, 'prob-betting': {'rounds': 2, 'per': 3, 'time': 60}, 'next-card': {'suits': 2, 'time': 30}, 'etf-challenge': {'min': 1, 'n': 8, 'bots': 3, 'upd': 2}, 'order-books': {'min': 5, 'n': 5, 'books': 6, 'perQ': 45}, 'basketball': {'min': 1}, 'marble': {'min': 1}, 'kelly-coin': {'rounds': 8}, 'akq-poker': {'rounds': 8, 'pot': 2, 'bot': 'mystery'}, 'abc-bets': {'n': 6}, 'options-breakeven': {'min': 5, 'n': 5}}
STEP = """() => { const st = document.querySelector('.stage'); if (!st) return 'nostage'; if (st.querySelector('.res-score')) return 'done'; const vis = (e) => e.offsetParent && !e.disabled; const set = (i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
 const btns = [...st.querySelectorAll('button.btn')].filter((e) => vis(e) && !/Pause|Duraklat/.test(e.textContent)); const ins = [...st.querySelectorAll('input.inp')].filter(vis);
 if (st.querySelector('.nc-sides')) { const s = [...st.querySelectorAll('.nc-sides button')]; s[Math.floor(Math.random() * 2)].click(); }
 const nx = st.querySelector('.qa-next'); if (nx && vis(nx)) { nx.click(); return 'next'; }
 if (st.querySelector('.opts')) { const o = [...st.querySelectorAll('.opt')]; o[Math.floor(Math.random() * o.length)].click(); const s = o.find((x) => x.classList.contains('sel')); if (s) s.click(); return 'opt'; }
 if (ins.length === 2 && ins[0].classList.contains('qf')) { const t = st.textContent; let c = window.__c || 24; const m = st.querySelector('.mm-q') ? 100 : document.title && st.querySelector('.moc-t') ? 400 : 21; const w = m === 400 ? 18 : m === 21 ? 2 : 0; if (m === 100 && /95/.test((st.querySelector('.mm-log') || {}).lastChild.textContent)) { set(ins[0], 1); set(ins[1], 1000000); } else if (m === 100) { set(ins[0], 100); set(ins[1], 100.0001); } else { set(ins[0], m); set(ins[1], m + w); } }
 else ins.slice(0, 40).forEach((i) => set(i, i.classList.contains('stake') ? 5 : 7));
 const big = [...st.querySelectorAll('button.pri')].filter(vis); const qa = [...st.querySelectorAll('.q-act')].filter(vis); const c = big.length ? big : qa.length ? qa : btns; if (!c.length) return 'wait'; const b = c[Math.floor(Math.random() * c.length)]; b.click(); return b.textContent.slice(0, 20); }"""
CHK = """() => { const t = document.body.innerText; const bad = (t.match(/undefined|NaN|\\[object|null\\b|Infinity/g) || []); const st = document.querySelector('.stage') || document.body; const w = innerWidth; const over = [...st.querySelectorAll('button,input,table,.panel,.card,.q-txt')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 2 && !e.closest('[style*="overflow-x"]'); }).length; return { bad, over, sw: document.documentElement.scrollWidth - w }; }"""
res = []
async def one(b, gid, cfg, lang, phone):
    kw = dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True) if phone else dict(viewport={'width': 1366, 'height': 800})
    ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    await pg.goto(URL); await pg.evaluate('([l,g,c]) => { localStorage.clear(); localStorage.setItem("tdk.lang", l); localStorage.setItem("tdk.countdown", "false"); localStorage.setItem("tdk.cfg." + g, JSON.stringify({ preset: "custom", cfg: c })); }', [lang, gid, cfg]); await pg.reload(); await pg.evaluate(f"location.hash = '#/g/{gid}'"); await pg.wait_for_timeout(400)
    tag = f"{gid}-{'ph' if phone else 'pc'}-{lang}"; await pg.evaluate("document.querySelector('details.st-how') && (document.querySelector('details.st-how').open = true)"); await pg.screenshot(path=f'{OUT}/{tag}-0lobby.png', full_page=True); probs = []
    c0 = await pg.evaluate(CHK); probs += [('lobby', c0)] if c0['bad'] or c0['over'] or c0['sw'] > 2 else []
    await pg.locator('.st-go').click(); await pg.wait_for_timeout(500); shots = 0; last = ''; rt = gid in ('fruit-market', 'etf-challenge', 'basketball', 'marble'); n = 0; t0 = asyncio.get_event_loop().time()
    while asyncio.get_event_loop().time() - t0 < 110:
        c = await pg.evaluate(CHK)
        if c['bad'] or c['over'] or c['sw'] > 2: probs.append((n, c)); 
        if shots < 6 and (n in (0, 2, 5) if not rt else n in (0, 3, 12, 25)): shots += 1; await pg.screenshot(path=f'{OUT}/{tag}-{shots}.png')
        last = await pg.evaluate(STEP); n += 1
        if last == 'done': break
        await pg.wait_for_timeout(1500 if rt else 180)
    await pg.wait_for_timeout(200); c = await pg.evaluate(CHK); 
    if c['bad'] or c['over'] or c['sw'] > 2: probs.append(('result', c))
    await pg.screenshot(path=f'{OUT}/{tag}-9result.png', full_page=True); hist = await pg.evaluate(f"JSON.parse(localStorage.getItem('tdk.hist.{gid}') || '[]').length")
    ok = last == 'done' and not errs and not probs and hist == 1; res.append(ok); print(('PASS ' if ok else 'FAIL ') + tag, '' if ok else (last, hist, errs[:2], probs[:2]), flush=True); await ctx.close()
async def main():
    only = sys.argv[1:] 
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server']); sem = asyncio.Semaphore(5)
        async def run(*a):
            async with sem: await one(b, *a)
        await asyncio.gather(*[run(g, {**c, 'aceHi': True}, l, ph) for g, c in G.items() if not only or g in only for l, ph in (('tr', True), ('en', False))])
        await b.close()
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
