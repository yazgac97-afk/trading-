"""Brief acceptance journeys (A04–A07, A01, A02 parts, A10 report wiring, S16–S20 states). Deterministic local fixtures, no network.
Prints PASS/FAIL per check and writes /tmp/brief.json; exits 1 on failure."""
import asyncio, json, sys, re
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html?classic=1'
res = []
def rec(n, ok, info=''):
    res.append({'name': n, 'pass': bool(ok), 'info': '' if ok else str(info)[:300]}); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
async def new_page(b, extra=None, **kw):
    ctx = await b.new_context(**({'viewport': {'width': 1366, 'height': 768}} | kw)); errs = []
    init = {'tdk.lang': 'en'} | (extra or {})
    await ctx.add_init_script('(() => { if (sessionStorage.getItem("__init")) return; sessionStorage.setItem("__init", "1"); localStorage.clear(); ' + ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(v)});' for k, v in init.items()) + ' })()')
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(300); return ctx, pg, errs
async def start(pg, gid, practice=False):
    await pg.evaluate(f"location.hash = '#/g/{gid}'"); await pg.wait_for_timeout(300)
    await pg.keyboard.press('Control+Shift+Enter' if practice else 'Control+Enter'); await pg.wait_for_timeout(500)
async def ib(pg):
    t = await pg.evaluate("[...document.querySelectorAll('.ibar .ib')].map(e => [e.querySelector('i')?.innerText, e.querySelector('b')?.innerText])")
    return {k.lower(): v for k, v in t if k}
async def qsrc(pg): return await pg.evaluate("(() => { const q = document.querySelector('.stage .q-big'); if (!q) return ''; return q.getAttribute('data-src') || [...q.querySelectorAll('[data-src]')].map(e=>e.getAttribute('data-src')).join(' ') || q.innerText; })()")
def solve(q):
    q = q.replace('×', '*').replace('÷', '/').replace('−', '-').replace('\\times', '*').replace('\\div', '/')
    mm = re.match(r'\s*(\?|[-\d.]+)\s*\+\s*(\?|[-\d.]+)\s*=\s*([-\d.]+)', q)  # missing-number form: ? + 65 = 154
    if mm and '?' in mm.groups(): v = round(float(mm[3]) - float(mm[2] if mm[1] == '?' else mm[1]), 4); return str(int(v)) if v.is_integer() else str(v)
    m = re.findall(r'[-\d.]+\s*[-+*/]\s*[-\d.]+', q)
    if not m: return None
    v = eval(m[0]); return str(int(v)) if float(v).is_integer() else str(round(v, 4))
MT = json.dumps({'preset': None, 'cfg': {'min': 4, 'n': 500, 'ops': ['+'], 'lvl': 1}})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        # ---------- A04: 1 → 12 → 125 with pauses: nothing is judged until Enter; incomplete forms are not judged ----------
        for mode in ['enter', 'fixed', 'inact']:
            ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT, 'tdk.answer': json.dumps({'mode': mode, 'inact': 900})}); await start(pg, 'math-trainer')
            q0 = await qsrc(pg); inp = pg.locator('.stage input.qa-in')
            for part, wait in [('1', 400), ('2', 700), ('5', 300)]: await inp.press(part); await pg.wait_for_timeout(wait)
            s = await ib(pg); judged = int(s.get('correct', '0')) + int(s.get('wrong', '0'))
            if mode == 'inact':
                await pg.wait_for_timeout(1200); s = await ib(pg); judged = int(s.get('correct', '0')) + int(s.get('wrong', '0'))
                rec('A04 idle-submit mode: one judgement after the visible pause, never while typing', judged == 1, s)
            else: rec(f'A04 [{mode}] typing 1→12→125 with pauses commits nothing', judged == 0 and await qsrc(pg) == q0, s)
            await ctx.close()
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT}); await start(pg, 'math-trainer'); inp = pg.locator('.stage input.qa-in')
        for bad in ['-', '12.', '12,', '3/']:
            await inp.fill(bad); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
        s = await ib(pg); rec('A04 lone sign / trailing separator / half fraction are not judged', s.get('wrong') == '0' and s.get('correct') == '0', s)
        rec('A04 incomplete entry gets a message instead', 'Incomplete' in await pg.inner_text('.qa-fb'), await pg.inner_text('.qa-fb'))
        # ---------- A05: wrong answer, held Enter, reading time ----------
        q1 = await qsrc(pg); await inp.fill('9999'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        t1 = (await ib(pg)).get('time left')
        for _ in range(8): await pg.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))")
        await pg.wait_for_timeout(2200)
        rec('A05 held Enter (repeat events) does not dismiss the solution', await qsrc(pg) == q1 and await pg.locator('.qa-next').count() == 1)
        cmp = await pg.inner_text('.qa-cmp'); rec('A05 my answer and the correct answer shown together', '9999' in cmp and 'Correct answer' in cmp, cmp)
        rec('A05 input keeps the submitted text (read-only)', await inp.input_value() == '9999' and await inp.evaluate('e => e.readOnly'))
        vis = await pg.evaluate("[...document.querySelectorAll('.stage button')].filter(b => b.offsetParent && getComputedStyle(b).visibility !== 'hidden').map(b => b.innerText.trim())")
        rec('A05 feedback state shows only Next (no Submit / Skip)', not any(x.startswith(('Submit', 'Skip')) for x in vis) and any(x.startswith('Next') for x in vis), vis)
        leg = await pg.inner_text('.qa-keys'); rec('A05 legend names only the Next action', 'next' in leg.lower() and 'submit' not in leg.lower(), leg)
        t2 = (await ib(pg)).get('time left'); rec('A05 reading the solution does not consume training time', t1 == t2, f'{t1} {t2}')
        # ---------- A06: Enter + stale click + touch on the same phase → exactly one transition ----------
        k_before = (await ib(pg)).get('question')
        await pg.evaluate("window.__nb = document.querySelector('.qa-next')"); await pg.keyboard.press('Enter'); await pg.evaluate("window.__nb.click(); window.__nb.dispatchEvent(new PointerEvent('pointerdown')); window.__nb.click()"); await pg.wait_for_timeout(250)
        k_after = (await ib(pg)).get('question'); n0 = int(k_before.split('/')[0]); n1 = int(k_after.split('/')[0])
        rec('A06 one Next transition for Enter + click + stale button', n1 == n0 + 1, f'{k_before} → {k_after}')
        await pg.keyboard.type('7'); rec('A06 first legitimate key on the next item is kept', (await inp.input_value()) == '7', await inp.input_value())
        a = solve(await qsrc(pg)); await inp.fill(a); await pg.evaluate("(() => { const b = [...document.querySelectorAll('.stage button')].find(x => /Submit/.test(x.innerText)); b.click(); b.click(); })()"); await pg.wait_for_timeout(100)
        s = await ib(pg); rec('A06 double Submit click → one result', int(s.get('correct', 0)) + int(s.get('wrong', 0)) == 2, s)
        rec('no page errors (A04–A06)', not errs, errs); await ctx.close()
        # ---------- A07: deadline: input after the deadline is not scored; the session finishes once ----------
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': json.dumps({'preset': None, 'cfg': {'min': 0.08, 'n': 500, 'ops': ['+'], 'lvl': 1}})}); await start(pg, 'math-trainer')
        a = solve(await qsrc(pg)); await pg.locator('.stage input.qa-in').fill(a); await pg.wait_for_timeout(5200)
        await pg.evaluate("(() => { const i = document.querySelector('.stage input.qa-in'); if (i) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()"); await pg.wait_for_timeout(600)
        hist = await pg.evaluate("JSON.parse(localStorage.getItem('tdk.hist.math-trainer') || '[]')")
        rec('A07 session recorded exactly once at the deadline', len(hist) == 1, len(hist))
        rec('A07 answer typed but not committed before the deadline is not scored', hist and (hist[0].get('trials') or []) == [] , hist[:1])
        rec('no page errors (A07)', not errs, errs); await ctx.close()
        # ---------- S20 fractions: decimal rule stated; fraction input gets a form message, not a wrong answer ----------
        ctx, pg, errs = await new_page(b, {'tdk.cfg.fractions': json.dumps({'preset': None, 'cfg': {'mode': 'test', 'maxD': 12, 'min': 2}})}); await start(pg, 'fractions')
        rec('S20 decimal rule shown with the question', 'at least 4 places' in await pg.inner_text('.stage'), (await pg.inner_text('.stage'))[:200])
        inp = pg.locator('.stage input.qa-in'); await inp.fill('6/16'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        s = await ib(pg); rec('S20 "6/16" in decimal mode: "Enter a decimal", not judged', 'decimal' in (await pg.inner_text('.qa-fb')).lower() and s.get('wrong') == '0', s)
        nd = await pg.evaluate("[document.querySelector('[data-n]').dataset.n, document.querySelector('[data-d]').dataset.d]"); v = int(nd[0]) / int(nd[1])
        await inp.fill(('%.4f' % (int(v * 1e4) / 1e4)).replace('.', ',')); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        s = await ib(pg); rec('S20 comma decimal (4 places, cut) accepted', s.get('correct') == '1', (nd, s))
        rec('no page errors (S20)', not errs, errs); await ctx.close()
        # ---------- S16–S17 card game: price-ordered buttons, pass vs timeout, P&L answers only when asked ----------
        ctx, pg, errs = await new_page(b, {'tdk.cfg.card-game': json.dumps({'preset': 'custom', 'cfg': {'rounds': 3, 'n': 4, 'hid': 2, 'time': 4, 'showBal': True, 'events': False}})}); await start(pg, 'card-game')
        btns = await pg.evaluate("[...document.querySelectorAll('.quote2 .qside')].map(s => s.innerText.replace(/\\n/g,' '))")
        rec('S16 Sell sits under the bid and Buy under the ask, with keys', len(btns) == 2 and 'BID' in btns[0] and 'Sell' in btns[0] and 'S' in btns[0] and 'ASK' in btns[1] and 'Buy' in btns[1], btns)
        await pg.keyboard.press('k'); await pg.wait_for_timeout(2300)   # round 1: voluntary pass
        await pg.wait_for_timeout(5600)                                  # round 2: let the clock run out
        await pg.keyboard.press('k'); await pg.wait_for_timeout(2500)   # round 3: pass
        for _ in range(20):
            if await pg.locator('.res-score').count(): break
            await pg.wait_for_timeout(300)
        txt = await pg.inner_text('.stage')
        rec('S17 voluntary pass and timeout are labelled differently', 'Pass' in txt and 'Time up' in txt, txt[-600:])
        pa = await pg.evaluate("[...document.querySelectorAll('.stat')].map(e => e.innerText.replace(/\\n/g, ' | ')).find(t => /P&L ANSWERS|P&L answers/i.test(t)) || ''")
        rec('S17 P&L answers count only asked questions ("not asked" when no trade)', 'not asked' in pa and '/' not in pa, pa)
        hd = await pg.evaluate("[...document.querySelectorAll('.stage th')].map(e => e.textContent)")
        rec('S17 the "?" column has a descriptive heading', 'P&L answer' in hd and '?' not in hd, hd)
        rec('no page errors (card game)', not errs, errs); await ctx.close()
        # ---------- S01/S26: skills — no duplicate strong/weak, no level shown as a percentage ----------
        RC1 = json.dumps([{'t': 1766000000000, 'score': 51, 'acc': 0.9, 'dur': 40000, 'cfg': {'mode': 'flanker'}, 'trials': []}])
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT, 'tdk.hist.response-conflict': RC1}); await start(pg, 'math-trainer')
        for i in range(4):
            a = solve(await qsrc(pg)); await pg.locator('.stage input.qa-in').fill((a or '0') if i else '1'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
            if await pg.locator('.qa-next').count(): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
        await pg.evaluate("document.querySelector('.gtop .back-link').click()"); await pg.wait_for_timeout(300); await pg.evaluate("document.querySelector('.dlg button.pri') && document.querySelector('.dlg button.pri').click()")
        await pg.evaluate("location.hash = '#/'"); await pg.wait_for_timeout(500)
        weak = await pg.evaluate("['weak', 'strong'].map(k => document.querySelector(`section.wdg[data-k=${k}] .wb`)?.innerText || '')")
        names = lambda t: set(x.split('\n')[0] for x in t.split('\n\n') if x)
        rec('S01 weakest and strongest lists never share a skill', not (set(re.findall(r'^([A-Za-z &]+)\n', weak[0], re.M)) & set(re.findall(r'^([A-Za-z &]+)\n', weak[1], re.M))), weak)
        rec('S01 thin evidence → "not enough evidence" baseline, no 17% level-as-accuracy', 'Not enough evidence' in weak[0] and '17%' not in weak[0] + weak[1], weak)
        cont = await pg.evaluate("document.body.innerText"); rec('S01 Continue box offers a labelled action (no "Play again" replay as primary)', 'Start with last settings' in cont or 'Continue ▶' in cont, '')
        await pg.evaluate("location.hash = '#/skills'"); await pg.wait_for_timeout(300); sk = await pg.inner_text('.smap')
        rec('S26 mastery skills read "level · n/6 · sessions", not a percentage', '/6' in sk and 'session' in sk, sk[:300])
        rec('no page errors (dashboard)', not errs, errs); await ctx.close()
        # ---------- S03: one primary launch with a summary line ----------
        ctx, pg, errs = await new_page(b); await pg.evaluate("location.hash = '#/g/response-conflict'"); await pg.wait_for_timeout(400)
        vis = await pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && /Start scored|Start practice|^Start/.test(b.innerText.trim())).map(b => b.innerText.trim())")
        rec('S03 exactly one visible primary launch button', len(vis) == 1, vis)
        sm = await pg.inner_text('.start-sum'); rec('S03 summary line states preset, limit and whether it counts', 'min' in sm and 'counts' in sm, sm)
        await pg.locator('.start-box .seg button', has_text='Practice').click(); await pg.wait_for_timeout(150)
        rec('S03 practice selector relabels the action', 'Start practice' in await pg.inner_text('.start-main') and 'not recorded' in await pg.inner_text('.start-sum'))
        await ctx.close()
        # ---------- A02: search folding, phone drawer ----------
        ctx, pg, errs = await new_page(b, {'tdk.lang': 'tr'}); await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(200)
        for q in ['BÖLÜNEBİLME', 'bolunebilme', 'divisibility']:
            await pg.keyboard.press('Control+a'); await pg.keyboard.type(q); await pg.wait_for_timeout(250); t = await pg.inner_text('.pal')
            rec(f'A02 palette finds the divisibility game for "{q}"', 'Bölünebilme' in t or 'bölünebilme' in t, t[:120])
        await ctx.close()
        ctx, pg, errs = await new_page(b, viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True)
        await pg.tap('.top .menubtn'); await pg.wait_for_timeout(250)
        rec('drawer: focus moves inside, page is inert, AI bubble hidden', await pg.evaluate("!!document.activeElement.closest('nav.sb') && document.querySelector('.main').inert && getComputedStyle(document.querySelector('.ai-fab')).visibility === 'hidden'"))
        await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(200)
        rec('drawer: Back closes it and returns focus to ☰', await pg.evaluate("!document.querySelector('.shell.mob-open') && document.activeElement === document.querySelector('.top .menubtn') && !document.querySelector('.main').inert"))
        await pg.evaluate("location.hash = '#/g/math-trainer'"); await pg.wait_for_timeout(300); await pg.keyboard.press('Control+Enter'); await pg.wait_for_timeout(400)
        rec('phone round: AI bubble hidden during play', not await pg.locator('.ai-fab').is_visible())
        rec('phone round: on-screen keypad without the system keyboard', await pg.evaluate("document.querySelector('.stage input.qa-in').getAttribute('inputmode')") == 'none' and await pg.locator('.numpad').count() == 1)
        rec('no page errors (phone)', not errs, errs); await ctx.close()
        await b.close()
    fails = [r for r in res if not r['pass']]; json.dump(res, open('/tmp/brief.json', 'w'), indent=1)
    print(f'\n{len(res) - len(fails)}/{len(res)} passed'); sys.exit(1 if fails else 0)
asyncio.run(main())
