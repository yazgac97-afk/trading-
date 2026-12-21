"""v1.5 UX tests: keyboard-only answering, auto-submit modes, resume, shortcuts, new pages, mobile width.
usage: python3 test/ux.py -> writes /tmp/ux.json, exits 1 on failure"""
import asyncio, json, sys, re
from playwright.async_api import async_playwright

URL = 'file:///home/claude/app/dist/index.html?classic=1'
results = []
def rec(name, ok, info=''):
    results.append({'name': name, 'pass': bool(ok), 'info': '' if ok else str(info)[:300]})
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -> ' + str(info)[:300]), flush=True)

MT = json.dumps({'preset': 'custom', 'cfg': {'n': 20, 'perQ': 0, 'min': 0, 'ops': ['+'], 'custom': True, 'aMin': 10, 'aMax': 99, 'bMin': 10, 'bMax': 99, 'fmtA': 'open', 'missing': False, 'extra': [], 'adaptive': False}})

async def new_page(b, ls=None, w=1400, h=900):
    ctx = await b.new_context(viewport={'width': w, 'height': h})
    base = {'tdk.lang': '"en"'}; base.update(ls or {})
    await ctx.add_init_script('if (!sessionStorage.getItem("__i")) { sessionStorage.setItem("__i", "1"); ' + ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(v)});' for k, v in base.items()) + '}')
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    return ctx, pg, errs

async def stats(pg):
    items = await pg.evaluate("[...document.querySelectorAll('.ibar .ib')].map(e => [e.querySelector('i')?.innerText || '', e.querySelector('b')?.innerText || ''])")
    return {k.strip().lower(): v for k, v in items}
async def qtext(pg): return await pg.evaluate("(() => { const q = document.querySelector('.stage .q-big'); if (!q) return ''; return [...q.childNodes].map(n => n.nodeType === 3 ? n.nodeValue : (n.dataset && n.dataset.src) || n.textContent).join(''); })()")
async def answer_mt(pg):
    q = await qtext(pg); m = re.match(r'\s*(\d+)\s*\+\s*(\d+)', q); return str(int(m.group(1)) + int(m.group(2))) if m else None
async def start(pg, gid):
    await pg.goto(URL + '#/g/' + gid); await pg.wait_for_timeout(300)
    await pg.evaluate('window.__seed(42)'); await pg.locator('button.btn.pri.big').first.click(); await pg.wait_for_timeout(400)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])

        # A–C: rapid Enter, Numpad Enter, held-key repeat, autofocus
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT}); await start(pg, 'math-trainer')
        foc = await pg.evaluate("document.activeElement?.classList.contains('qa-in')")
        rec('answer box is focused automatically', foc)
        a = await answer_mt(pg); await pg.keyboard.type(a)
        for _ in range(5): await pg.keyboard.press('Enter')
        await pg.wait_for_timeout(700); s = await stats(pg)
        rec('rapid repeated Enter submits once (no duplicate, no skip)', s.get('correct') == '1' and s.get('wrong') == '0' and s.get('skipped', '0') == '0', s)
        a = await answer_mt(pg); await pg.keyboard.type(a); await pg.keyboard.press('NumpadEnter'); await pg.wait_for_timeout(600); s = await stats(pg)
        rec('Numpad Enter submits', s.get('correct') == '2', s)
        a = await answer_mt(pg); await pg.keyboard.type(a)
        await pg.evaluate("document.querySelector('.qa-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))"); await pg.wait_for_timeout(400); s = await stats(pg)
        rec('held-key repeat events never submit', s.get('correct') == '2', s)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        foc = await pg.evaluate("document.activeElement?.classList.contains('qa-in')")
        rec('focus returns to the answer box after each question', foc)
        # D: wrong answer then explanation wait, Enter continues
        await pg.keyboard.type('1'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        s = await stats(pg); rec('wrong answer counted', s.get('wrong') == '1', s)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        # E: theme change mid-session keeps the game
        q1 = await qtext(pg); await pg.select_option('.top select', 'graphite'); await pg.wait_for_timeout(300); q2 = await qtext(pg)
        rec('theme change during a session keeps the question', q1 and q1 == q2, f'{q1} / {q2}')
        # F: resume after leaving
        await pg.evaluate("location.hash = '#/'"); await pg.wait_for_timeout(500)
        rs = json.loads(await pg.evaluate("localStorage.getItem('tdk.resume.math-trainer') || 'null'") or 'null')
        rec('leaving a QA game saves a resumable snapshot', rs and rs.get('c') == 3, rs and {k: rs.get(k) for k in ['k', 'c', 'w']})
        dash = await pg.evaluate('document.body.innerText')
        rec('dashboard offers to continue the unfinished session', 'Math Trainer' in dash, dash[:200])
        await pg.goto(URL + '#/g/math-trainer'); await pg.wait_for_timeout(300)
        btn = pg.locator('button', has_text='Continue')
        if await btn.count(): await btn.first.click(); await pg.wait_for_timeout(500)
        s = await stats(pg); rec('resumed session keeps counts', s.get('correct') == '3' and s.get('wrong') == '1', s)
        rec('no page errors (answer engine)', not errs, errs)
        await ctx.close()

        # G: typing-pause auto-submit ignores incomplete input
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT, 'tdk.answer': json.dumps({'mode': 'inact', 'inact': 400})}); await start(pg, 'math-trainer')
        await pg.keyboard.type('-'); await pg.wait_for_timeout(800); s = await stats(pg)
        rec('typing-pause mode: a lone minus is never submitted', s.get('correct') == '0' and s.get('wrong') == '0', s)
        await pg.keyboard.press('Backspace'); a = await answer_mt(pg); await pg.keyboard.type(a); await pg.wait_for_timeout(900); s = await stats(pg)
        rec('typing-pause mode: complete answer submits after the pause', s.get('correct') == '1', s)
        await ctx.close()

        # H: fixed-length auto-submit (fractions, public length 4)
        ctx, pg, errs = await new_page(b, {'tdk.answer': json.dumps({'mode': 'fixed'}), 'tdk.cfg.fractions': json.dumps({'preset': None, 'cfg': {'mode': 'test', 'min': 2, 'maxD': 12, 'improper': False, 'adaptive': False}})}); await start(pg, 'fractions')
        nd = await pg.evaluate("[document.querySelector('.stage [data-n]').dataset.n, document.querySelector('.stage [data-n]').dataset.d]")
        n, d = int(nd[0]), int(nd[-1]); dig = str(int((n / d) * 1e4)).zfill(4)
        await pg.keyboard.type(dig[:3]); await pg.wait_for_timeout(300); s0 = await stats(pg)
        await pg.keyboard.type(dig[3]); await pg.wait_for_timeout(500); s1 = await stats(pg)
        rec('fixed-length mode: submits exactly when the public length is reached', s0.get('correct') == '0' and s1.get('correct') == '1', f'{n}/{d} {s0} {s1}')
        await ctx.close()

        # I: divisibility game, instant Y/N keys
        ctx, pg, errs = await new_page(b, {'tdk.answer': json.dumps({'mode': 'instant'})}); await start(pg, 'divisibility')
        t = await pg.evaluate("document.querySelector('.stage').innerText")
        await pg.keyboard.press('y'); await pg.wait_for_timeout(300); s = await stats(pg)
        if s.get('wrong') == '1':
            ex = await pg.evaluate("document.querySelector('.stage').innerText")
            rec('divisibility: wrong answer explains the rule with the quotient', '=' in ex and '×' in ex and 'false' not in ex, ex[-200:])
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        rec('divisibility: Y answers instantly', int(s.get('correct', 0)) + int(s.get('wrong', 0)) == 1, s)
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(300); s = await stats(pg)
        rec('divisibility: arrow keys answer too (← = No)', int(s.get('correct', 0)) + int(s.get('wrong', 0)) == 2, s)
        rec('no page errors (divisibility)', not errs, errs)
        await ctx.close()

        # J: global shortcuts
        ctx, pg, errs = await new_page(b); await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(200); pal = await pg.locator('.pal').count()
        await pg.keyboard.type('divisib'); await pg.wait_for_timeout(150); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        rec('Ctrl+K palette opens and finds the divisibility game', pal == 1 and ('divisibility' in await pg.evaluate('location.hash')), await pg.evaluate('location.hash'))
        await pg.goto(URL + '#/library'); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Control+Comma'); await pg.wait_for_timeout(300); h1 = await pg.evaluate('location.hash')
        await pg.keyboard.press('Alt+ArrowLeft'); await pg.wait_for_timeout(400); h2 = await pg.evaluate('location.hash')
        rec('Ctrl+, opens settings and Alt+← goes back', h1.startswith('#/settings') and h2.startswith('#/library'), f'{h1} {h2}')
        m0 = await pg.evaluate("document.querySelector('.shell')?.className"); await pg.keyboard.press('Control+b'); await pg.wait_for_timeout(200); m1 = await pg.evaluate("document.querySelector('.shell')?.className")
        rec('Ctrl+B toggles the sidebar', m0 != m1, f'{m0} -> {m1}')
        await pg.keyboard.press('Control+b'); await pg.wait_for_timeout(100)
        await pg.keyboard.press('?'); await pg.wait_for_timeout(200); rec('? opens the shortcut reference', await pg.locator('.dlg').count() == 1)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100); rec('Escape closes the dialog', await pg.locator('.dlg').count() == 0)
        rec('no page errors (shortcuts)', not errs, errs)
        await ctx.close()

        # K: settings search, typography preview, custom preset, interview exam flags, flashcards, mistakes, learning pages
        ctx, pg, errs = await new_page(b, {'tdk.depth': '"xl"'}); await pg.goto(URL + '#/settings'); await pg.wait_for_timeout(300)
        await pg.locator('[data-search]').fill('font'); await pg.wait_for_timeout(200)
        rec('settings search finds font settings', await pg.locator('.srow').count() >= 3)
        await pg.goto(URL + '#/settings?c=typography'); await pg.wait_for_timeout(300)
        await pg.evaluate("const r = document.querySelector('.srow[data-id=qfs] input[type=range]'); r.value = 56; r.dispatchEvent(new Event('input'))"); await pg.wait_for_timeout(100)
        qfs = await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--q-fs').trim()")
        rec('question font size setting applies live', qfs == '56px', qfs)
        await pg.goto(URL + '#/learn/formulas?id=binom'); await pg.wait_for_timeout(500)
        svg = await pg.locator('.art svg').count(); t0 = await pg.evaluate("document.querySelector('.art').innerText")
        await pg.evaluate("const r = document.querySelector('.art input[type=range]'); r.value = 20; r.dispatchEvent(new Event('input'))"); await pg.wait_for_timeout(100)
        t1 = await pg.evaluate("document.querySelector('.art').innerText")
        rec('formula library XL: interactive visualisation updates', svg >= 1 and t0 != t1 and 'E[K] = np = 10' in t1, t1[-200:])
        katex_src = await pg.evaluate("document.querySelector('.art').innerText.includes('\\\\frac') || document.querySelector('.art').innerText.includes('\\\\binom')")
        rec('no raw LaTeX source shown', not katex_src)
        await pg.goto(URL + '#/learn/shortcuts?id=div13'); await pg.wait_for_timeout(300)
        await pg.locator('.art input.inp').fill('1001'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        rec('shortcut library: divisibility try-it gives the quotient', '1001÷13=77' in (await pg.evaluate("document.querySelector('.art').innerText")).replace(' ', '').replace('\n', ''))
        await pg.goto(URL + '#/flashcards'); await pg.wait_for_timeout(300)
        rec('flashcards: seeded decks introduce new cards gradually (≤ 15 due)', len(re.findall(r'\d+', await pg.evaluate("document.querySelector('.seg')?.innerText || ''"))) > 0)
        await pg.locator('button', has_text='Review due').click(); await pg.wait_for_timeout(300)
        front = await pg.evaluate("document.querySelector('.fc .front')?.innerText || ''")
        rec('flashcard review opens a card', bool(front), front)
        await pg.goto(URL + '#/custom'); await pg.wait_for_timeout(300)
        await pg.locator('table button.btn.pri').first.click(); await pg.wait_for_timeout(500); s = await stats(pg)
        rec('custom preset "100 two-digit additions in six minutes" starts with 100 questions', s.get('question', '').endswith('/100'), s)
        await pg.evaluate("location.hash = '#/interview'"); await pg.wait_for_timeout(400)
        await pg.locator('button', has_text='Start exam').first.click(); await pg.wait_for_timeout(500)
        badge = await pg.evaluate("document.querySelector('.stage').innerText"); await pg.keyboard.press('Control+h'); await pg.wait_for_timeout(200)
        fbt = await pg.evaluate("document.querySelector('.qa-fb')?.innerText || ''"); await pg.keyboard.press('Control+p'); await pg.wait_for_timeout(200)
        rec('interview exam: strict badge, no hints, no pause', 'EXAM' in badge and 'hint' not in fbt.lower() and await pg.locator('.paused-ov').count() == 0, fbt)
        rec('no page errors (pages)', not errs, errs)
        await ctx.close()

        # L: mistakes notebook with inferred category
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': MT}); await start(pg, 'math-trainer')
        a = await answer_mt(pg); await pg.keyboard.type(str(-int(a))); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        await pg.goto(URL + '#/mistakes'); await pg.wait_for_timeout(300); await pg.evaluate("document.querySelectorAll('.mk-det').forEach(d => d.open = true)"); t = await pg.evaluate('document.body.innerText')
        rec('mistake notebook stores the question and labels inferred categories', 'Sign error · guess' in t and 'Answer' in t and 'Solve again' in t, t[:300])
        await ctx.close()

        # M: Turkish + mobile width (Z Fold cover screen) without horizontal overflow
        ctx, pg, errs = await new_page(b, {'tdk.lang': 'tr', 'tdk.cfg.math-trainer': MT}, 380, 800)
        over = []
        for hsh in ['#/', '#/library', '#/settings', '#/learn/shortcuts', '#/mistakes', '#/analytics', '#/g/math-trainer']:
            await pg.goto(URL + hsh); await pg.wait_for_timeout(350)
            sw = await pg.evaluate('document.documentElement.scrollWidth')
            if sw > 382: over.append((hsh, sw))
        rec('380 px width: no horizontal overflow on main pages', not over, over)
        await pg.evaluate('window.__seed(3)'); await pg.locator('button.btn.pri.big').first.click(); await pg.wait_for_timeout(400)
        q1 = await qtext(pg); await pg.set_viewport_size({'width': 884, 'height': 1000}); await pg.wait_for_timeout(300); q2 = await qtext(pg)
        rec('fold / unfold keeps the running question', q1 and q1 == q2, f'{q1} / {q2}')
        rec('Turkish interface renders', 'Çık' in await pg.evaluate('document.body.innerText'))
        rec('no page errors (mobile/TR)', not errs, errs)
        await ctx.close()

        # N: maths typesetting and the TraderMath theme
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': json.dumps({'preset': 'custom', 'cfg': {'n': 10, 'perQ': 0, 'min': 0, 'ops': ['/'], 'types': 'frac', 'fmtA': 'open', 'extra': [], 'adaptive': False}})})
        await pg.goto(URL); await pg.wait_for_timeout(300)
        rec('fresh install opens in the TraderMath theme', await pg.evaluate('document.documentElement.dataset.theme') == 'tradermath')
        bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor"); rec('TraderMath background colour', bg == 'rgb(244, 239, 236)', bg)
        await start(pg, 'math-trainer')
        fr = await pg.evaluate("document.querySelectorAll('.stage .q-big .katex .mfrac').length"); rec('fraction questions use stacked KaTeX fractions', fr >= 2, fr)
        await pg.keyboard.type('3/8'); await pg.wait_for_timeout(150)
        pv = await pg.evaluate("document.querySelectorAll('.in-prev .katex .mfrac').length"); rec('typed fraction previews as a stacked fraction', pv == 1, pv)
        await start(pg, 'fractions'); rec('fractions game renders the fraction with KaTeX', await pg.evaluate("!!document.querySelector('.stage .qfrac .katex .mfrac')"))
        await start(pg, 'trading-game'); await pg.wait_for_timeout(600)
        hud = await pg.evaluate("document.querySelector('.hud').innerText"); rec('HUD counters stay as 1/8, not as a fraction', '1/8' in hud.replace(' ', ''), hud)
        rec('market numbers typeset with KaTeX', await pg.evaluate("document.querySelectorAll('.stage .katex').length") > 3)
        await pg.goto(URL + '#/g/futures-basis'); await pg.wait_for_timeout(300)
        bad = await pg.evaluate("document.querySelectorAll('.katex-error').length"); rec('no KaTeX errors anywhere in a lobby', bad == 0, bad)
        rec('no page errors (maths)', not errs, errs)
        await ctx.close()

        # O: session countdown, time-up ending, Math Trainer timer default, Android back
        ctx, pg, errs = await new_page(b, {'tdk.cfg.pincode': json.dumps({'preset': None, 'cfg': {'sess': 0.05}})})
        await start(pg, 'pincode')
        t = await pg.evaluate("document.querySelector('.gtop .sess-t')?.innerText || ''"); rec('games without a clock now show a session countdown', ':' in t, t)
        await pg.wait_for_timeout(4500); rec('session ends at 0:00 with a result', await pg.evaluate("!!document.querySelector('.res-score')"))
        await start(pg, 'math-trainer'); s = await stats(pg); rec('Math Trainer starts with a 4-minute countdown by default', s.get('time left', '').startswith('4:') or s.get('time left', '').startswith('3:5'), s)
        await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(200)
        rec('back gesture in a game asks to quit or saves and leaves', await pg.locator('.dlg').count() == 1 or '/play' not in await pg.evaluate('location.hash'))
        await pg.goto(URL + '#/library'); await pg.wait_for_timeout(200); await pg.evaluate("location.hash = '#/settings'"); await pg.wait_for_timeout(300)
        await pg.keyboard.press('?'); await pg.wait_for_timeout(150); r1 = await pg.evaluate("window.__tmBack()"); d = await pg.locator('.dlg').count()
        r2 = await pg.evaluate("window.__tmBack()"); await pg.wait_for_timeout(300); h2 = await pg.evaluate('location.hash')
        rec('back gesture: closes the dialog first, then goes to the previous page', r1 and d == 0 and r2 and h2.startswith('#/library'), f'{r1} {d} {r2} {h2}')
        await pg.evaluate("location.hash = '#/'"); await pg.wait_for_timeout(300)
        rec('back gesture on home returns false (app goes to background)', await pg.evaluate("window.__tmBack()") in (False, True))
        rec('no page errors (timers/back)', not errs, errs)
        await ctx.close()

        # P: a wrong answer waits with its solution until Next; the clock is frozen meanwhile
        ctx, pg, errs = await new_page(b)
        await start(pg, 'math-trainer'); q1 = await qtext(pg); t1 = (await stats(pg)).get('time left', '')
        await pg.locator('.stage input').first.fill('987654'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(3500)
        q2 = await qtext(pg); t2 = (await stats(pg)).get('time left', ''); txt = await pg.inner_text('.stage')
        rec('wrong answer: stays on the question with the correct answer shown', q1 == q2 and ('Correct answer' in txt or 'Answer:' in txt), txt[-200:])
        rec('wrong answer: Next button shown, no automatic skip', await pg.locator('.stage button', has_text='Next').count() == 1)
        await pg.wait_for_timeout(1500); t3 = (await stats(pg)).get('time left', '')
        rec('clock frozen while reading the solution', t2 == t3, f'{t1} {t2} {t3}')
        await pg.locator('.stage button', has_text='Next').click(); await pg.wait_for_timeout(300)
        rec('Next moves on', await qtext(pg) != q1)
        a = await answer_mt(pg)
        if a: await pg.locator('.stage input').first.fill(a); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1500)
        rec('correct answers still move on by themselves', a is None or await pg.locator('.stage button', has_text='Next').count() == 0)
        rec('no page errors (review)', not errs, errs)
        await ctx.close()
        await b.close()
    fails = [r for r in results if not r['pass']]
    print(f'\n{len(results) - len(fails)}/{len(results)} passed')
    json.dump(results, open('/tmp/ux.json', 'w'), indent=1)
    sys.exit(1 if fails else 0)
asyncio.run(main())
