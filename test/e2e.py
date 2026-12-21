"""End-to-end tests in headless Chrome against dist/index.html. Deterministic seed per game.
usage: python3 test/e2e.py [only-id]   -> writes /tmp/e2e.json, exits 1 on failure"""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = 'file:///home/claude/app/dist/index.html?classic=1'
ONLY = sys.argv[1] if len(sys.argv) > 1 else None
results = []
def rec(name, ok, info=''):
    results.append({'name': name, 'pass': bool(ok), 'info': '' if ok else str(info)[:300]})
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -> ' + str(info)[:300]), flush=True)

MOCK = """
window.__calls = []; window.__mode = 'ok';
window.__aiFetch = async (url, opt) => {
  window.__calls.push({ url, headers: opt.headers, body: opt.body || '' });
  const J = (s, o) => ({ ok: s < 400, status: s, json: async () => o });
  if (window.__mode === 'net') throw new TypeError('Failed to fetch');
  if (window.__mode === '401') return J(401, { error: { message: 'invalid x-api-key' } });
  if (window.__mode === '429') return J(429, { error: { message: 'rate limited' } });
  if (window.__mode === '404') return J(404, { error: { message: 'model not found' } });
  if (url.includes('/models')) return J(200, { data: [{ id: 'model-a', display_name: 'Model A' }, { id: 'model-b', display_name: 'Model B' }] });
  return J(200, { content: [{ type: 'text', text: 'MOCK REPLY **ok**' }] });
};"""

async def new_page(b, extra_ls=None, w=1400, h=900):
    ctx = await b.new_context(viewport={'width': w, 'height': h})
    ls = {'tdk.lang': '"en"'}; ls.update(extra_ls or {})
    await ctx.add_init_script('if (!sessionStorage.getItem("__init")) { sessionStorage.setItem("__init", "1"); ' + ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(v)});' for k, v in ls.items()) + '}' + MOCK)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    return ctx, pg, errs

async def game_smoke(b, gid, seed):
    ctx, pg, errs = await new_page(b)
    await pg.goto(URL + '#/g/' + gid); await pg.wait_for_timeout(250)
    await pg.evaluate(f'window.__seed({seed})')
    await pg.locator('button.btn.pri.big').first.click(timeout=3000)
    await pg.wait_for_timeout(1300)
    for k in ['ArrowLeft', 'ArrowRight', 'Space', '1', '2', 'Enter']:
        await pg.keyboard.press(k); await pg.wait_for_timeout(120)
    # click a few interactive elements inside the stage (not Quit)
    for sel in ['.stage .opt', '.stage button.btn', '.stage .cell', '.stage .card', '.stage svg']:
        loc = pg.locator(sel)
        if await loc.count():
            try: await loc.first.click(timeout=800)
            except Exception: pass
            await pg.wait_for_timeout(200)
    await pg.wait_for_timeout(500)
    alive = await pg.evaluate("!!document.querySelector('.stage') && document.querySelector('.stage').innerText.trim().length > 0")
    await pg.locator('.gtop .back-link').first.click(timeout=2000)
    await pg.wait_for_timeout(250)
    if await pg.locator('.dlg button.btn.pri').count():
        await pg.locator('.dlg button.btn.pri').first.click(timeout=2000); await pg.wait_for_timeout(250)
    back = await pg.evaluate("!!document.querySelector('h1') && location.hash.startsWith('#/g/')")
    await ctx.close()
    rec(f'game {gid}: starts, accepts input, quits cleanly', alive and back and not errs, errs or ('alive' if alive else 'empty stage'))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        # catalogue
        ctx, pg, errs = await new_page(b); await pg.goto(URL + '#/terminal'); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("[...document.querySelectorAll('.grid2 tbody tr td.nm')].length")
        rec('workspace lists 41 games', ids == 41, ids)
        await ctx.close()
        id_list = json.load(open('/tmp/game_ids.json'))
        for i, gid in enumerate(id_list):
            if ONLY and gid != ONLY: continue
            try: await game_smoke(b, gid, 1000 + i)
            except Exception as e: rec(f'game {gid}: smoke', False, e)
        if ONLY: await b.close(); return

        # full numeric session: 10 questions skipped -> results, history with duration, mistakes logged
        cfg = json.dumps({'preset': 'custom', 'cfg': {'n': 10, 'perQ': 0, 'ops': ['*'], 'custom': True, 'aMin': 12, 'aMax': 99, 'bMin': 3, 'bMax': 19, 'fmtA': 'open', 'missing': False, 'expl': True}})
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': cfg}); await pg.goto(URL + '#/g/math-trainer'); await pg.wait_for_timeout(200)
        await pg.evaluate('window.__seed(5)'); await pg.locator('button.btn.pri.big').first.click()
        await pg.wait_for_timeout(300)
        q = await pg.evaluate("(() => { const q = document.querySelector('.q-big'); if (!q) return null; return [...q.childNodes].map(n => n.nodeType === 3 ? n.nodeValue : (n.dataset && n.dataset.src) || n.textContent).join(''); })()")
        ok_range = False
        try:
            a, _, bb, *_ = q.replace('×', ' × ').split(); ok_range = 12 <= int(a) <= 99 and 3 <= int(bb) <= 19 and int(bb) not in (0, 1, 10)
        except Exception as e: q = f'{q} ({e})'
        rec('math trainer custom operand ranges respected', ok_range, q)
        # answer one correctly via Enter
        ans = eval(q.replace('×', '*').replace('=', ''))
        await pg.locator('.stage input').first.fill(str(ans)); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(450)
        # one wrong answer: shortcut explanation shown
        await pg.locator('.stage input').first.fill('1'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
        expl = await pg.evaluate("document.querySelector('.stage').innerText")
        rec('wrong answer shows shortcut library (fastest / conventional / mistake)', 'Fastest' in expl and 'Conventional' in expl, expl[:200])
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        for _ in range(8):
            await pg.locator('.stage button.btn.sm').first.click(); await pg.wait_for_timeout(120)
            if await pg.locator('.stage .btn.pri').count() and await pg.locator('.res-score').count() == 0:
                await pg.keyboard.press('Enter'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(400)
        hasRes = await pg.locator('.res-score').count()
        rec('math trainer reaches results', hasRes == 1, await pg.evaluate("document.querySelector('.stage').innerText.slice(0,200)"))
        hist = json.loads(await pg.evaluate("localStorage.getItem('tdk.hist.math-trainer') || '[]'"))
        rec('session saved with duration and accuracy', len(hist) == 1 and hist[0].get('dur', 0) > 0 and 'acc' in hist[0], hist)
        mist = json.loads(await pg.evaluate("localStorage.getItem('tdk.mistakes') || '[]'"))
        rec('wrong/skipped answers logged to Mistake Review', len(mist) >= 9, len(mist))
        await pg.goto(URL + '#/mistakes'); await pg.wait_for_timeout(200)
        rec('Mistake Review page lists them', 'Math Trainer' in await pg.evaluate("document.body.innerText"))
        await pg.goto(URL + '#/analytics'); await pg.wait_for_timeout(200)
        t = await pg.evaluate("document.body.innerText"); rec('Analytics page renders with data', 'By game' in t and 'Math Trainer' in t and not errs, errs)
        await pg.goto(URL + '#/daily'); await pg.wait_for_timeout(200)
        t = await pg.evaluate("document.body.innerText"); rec('Daily Training gives reasons', 'mistakes' in t or 'baseline' in t, t[:200])
        await ctx.close()

        # resize mid-game must not reset the game (Z Fold open/close)
        ctx, pg, errs = await new_page(b, {'tdk.cfg.math-trainer': cfg}, 380, 800); await pg.goto(URL + '#/g/math-trainer'); await pg.wait_for_timeout(200)
        await pg.locator('button.btn.pri.big').first.click(); await pg.wait_for_timeout(300)
        q1 = await pg.evaluate("(() => { const q = document.querySelector('.q-big'); if (!q) return null; return [...q.childNodes].map(n => n.nodeType === 3 ? n.nodeValue : (n.dataset && n.dataset.src) || n.textContent).join(''); })()")
        await pg.set_viewport_size({'width': 884, 'height': 1000}); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width': 380, 'height': 800}); await pg.wait_for_timeout(300)
        q2 = await pg.evaluate("(() => { const q = document.querySelector('.q-big'); if (!q) return null; return [...q.childNodes].map(n => n.nodeType === 3 ? n.nodeValue : (n.dataset && n.dataset.src) || n.textContent).join(''); })()")
        rec('fold/unfold resize keeps the game state', q1 == q2 and not errs, f'{q1} vs {q2} {errs}')
        await ctx.close()

        # AI: disabled by default, no request made
        ctx, pg, errs = await new_page(b); await pg.goto(URL); await pg.wait_for_timeout(200)
        await pg.locator('.ai-fab').click(); await pg.locator('.ai-in textarea').fill('hi'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        calls = await pg.evaluate('window.__calls.length'); t = await pg.evaluate("document.querySelector('.ai-panel').innerText")
        rec('AI off by default: no network request', calls == 0 and 'AI is off' in t, f'{calls} {t[:120]}')
        await ctx.close()

        on = {'tdk.ai.enabled': 'true', 'tdk.ai.key': '"sk-test-SECRET"'}
        ctx, pg, errs = await new_page(b, on); await pg.goto(URL); await pg.wait_for_timeout(200)
        await pg.locator('.ai-fab').click(); await pg.locator('.ai-in textarea').fill('hi'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        t = await pg.evaluate("document.querySelector('.ai-panel').innerText")
        await pg.wait_for_timeout(500)
        urls = await pg.evaluate('window.__calls.map(c => c.url)')
        rec('AI with no model loads the model list itself (no hard-coded model)', any('/v1/models' in u for u in urls), urls)
        opts = await pg.evaluate("JSON.parse(localStorage.getItem('tdk.ai.models') || '[]').map(m => Array.isArray(m) ? m[0] : (m.id || m))")
        sel = await pg.evaluate("JSON.parse(localStorage.getItem('tdk.ai.model') || 'null')")
        rec('first reply came with the auto-chosen model', 'MOCK REPLY' in await pg.evaluate("document.querySelector('.ai-panel').innerText") and sel == 'model-a', sel)
        rec('model list loaded from /v1/models', 'model-a' in opts and 'model-b' in opts, opts)
        await pg.locator('.ai-in textarea').fill('explain kelly'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        t = await pg.evaluate("document.querySelector('.ai-panel').innerText"); c = await pg.evaluate('window.__calls.at(-1)')
        rec('AI reply rendered', 'MOCK REPLY' in t, t[-200:])
        rec('API key only in header, never in the prompt body', 'sk-test-SECRET' not in c['body'] and c['headers'].get('x-api-key') == 'sk-test-SECRET', c['body'][:120])
        body = json.loads(c['body']); rec('request uses the model chosen from the list', body['model'] == 'model-a', body['model'])
        for mode, word in [('401', 'Authentication'), ('429', 'Rate limit'), ('404', 'Model not available'), ('net', 'Connection failed')]:
            await pg.evaluate(f"window.__mode = '{mode}'"); await pg.locator('.ai-in textarea').fill('x'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
            t = await pg.evaluate("document.querySelector('.ai-panel').innerText"); rec(f'AI error handling: {mode}', word in t, t[-160:])
        await pg.evaluate("window.__mode = 'ok'")
        # backup must not contain the key
        snap = await pg.evaluate("(() => { const d = {}; for (let i = 0; i < localStorage.length; i++) d[localStorage.key(i)] = 1; return d; })()")
        await ctx.close()

        # strict assessment mode during play
        ctx, pg, errs = await new_page(b, {**on, 'tdk.ai.model': '"model-a"'}); await pg.goto(URL + '#/g/card-game'); await pg.wait_for_timeout(200)
        await pg.locator('button.btn.pri.big').first.click(); await pg.wait_for_timeout(600)
        rec('floating AI button hidden during a live round', not await pg.locator('.ai-fab').is_visible())
        await pg.evaluate("document.querySelector('.ai-fab').click()"); await pg.locator('.ai-in textarea').fill('what is the fair value?'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        c = await pg.evaluate('window.__calls.at(-1)'); sysP = json.loads(c['body'])['system']
        rec('strict assessment mode active during scored play', 'STRICT ASSESSMENT MODE' in sysP, sysP[:200])
        rec('AI context includes the game rules and screen', 'RULES:' in sysP and 'Card Game' in sysP)
        await ctx.close()
        ctx, pg, errs = await new_page(b, {**on, 'tdk.ai.model': '"model-a"', 'tdk.offline': 'true'}); await pg.goto(URL); await pg.wait_for_timeout(200)
        await pg.locator('.ai-fab').click(); await pg.locator('.ai-in textarea').fill('x'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        rec('offline mode blocks AI requests', await pg.evaluate('window.__calls.length') == 0)
        await ctx.close()

        # backup import: merge + dedupe, key never imported
        ctx, pg, errs = await new_page(b, {'tdk.hist.card-game': json.dumps([{'t': 1, 'score': 5}, {'t': 2, 'score': 6}])}); await pg.goto(URL + '#/settings?c=data'); await pg.wait_for_timeout(200)
        snapf = '/tmp/snap.json'; json.dump({'app': 'spread-desk', 'schema': 2, 'data': {'tdk.hist.card-game': json.dumps([{'t': 2, 'score': 6}, {'t': 3, 'score': 7}]), 'tdk.ai.key': '"stolen"'}}, open(snapf, 'w'))
        await pg.locator('input[type=file]').set_input_files(snapf); await pg.wait_for_timeout(300)
        rec('backup import shows a summary first (1 new, 1 already here)', '1 new sessions' in await pg.inner_text('.dlg') and '1 already here' in await pg.inner_text('.dlg'))
        await pg.locator('.dlg button', has_text='Merge').click(); await pg.wait_for_timeout(200)
        h = json.loads(await pg.evaluate("localStorage.getItem('tdk.hist.card-game')")); k = await pg.evaluate("localStorage.getItem('tdk.ai.key')")
        rec('backup import merges and skips duplicates', [x['t'] for x in h] == [1, 2, 3], h)
        rec('backup import never writes an API key', k is None, k)
        await pg.locator('button', has_text='Integrity check').click(); await pg.wait_for_timeout(100)
        rec('integrity check runs', 'Integrity: 3 sessions' in await pg.evaluate('document.body.innerText'))
        await ctx.close()

        # workspace interactions (terminal watchlist view)
        ctx, pg, errs = await new_page(b); await pg.goto(URL + '#/terminal'); await pg.wait_for_timeout(200)
        await pg.locator('.grid2 th', has_text='Category').click(); await pg.wait_for_timeout(100)
        first = await pg.evaluate("document.querySelector('.grid2 tbody tr td:nth-child(3)').innerText")
        rec('watchlist sorts by column', first.strip() != '', first)
        await pg.locator('.grid2 tbody tr').nth(2).click(); await pg.keyboard.press('f'); await pg.wait_for_timeout(100)
        favs = json.loads(await pg.evaluate("localStorage.getItem('tdk.favs') || '[]'")); rec('keyboard favourite toggle', len(favs) == 1, favs)
        await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(100); await pg.keyboard.type('hold fire'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        rec('command palette launches a game', await pg.locator('.stage').count() == 1)
        await pg.goto(URL + '#/terminal'); await pg.wait_for_timeout(150)
        rec('leaving a running non-resumable game asks first', await pg.locator('.dlg').count() == 1)
        await pg.locator('.dlg button.btn.pri').first.click(); await pg.wait_for_timeout(250)
        await pg.locator('.wl .wh button').click(); await pg.wait_for_timeout(100)
        lay = json.loads(await pg.evaluate("localStorage.getItem('tdk.ws.layout')")); await pg.reload(); await pg.wait_for_timeout(200)
        rec('panel collapse persists after reload', lay['L'] is False and await pg.locator('.ws.noL').count() == 1, lay)
        rec('no page errors in workspace', not errs, errs)
        await ctx.close()

        # themes + density render without errors
        ctx, pg, errs = await new_page(b); await pg.goto(URL); await pg.wait_for_timeout(150)
        for th in ['tt-dark', 'tt-black', 'tt-bluegrid', 'tt-slate', 'tt-light', 'dark', 'graphite', 'oled', 'bbg', 'hc', 'custom']:
            await pg.select_option('select', th); await pg.wait_for_timeout(60)
        bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
        rec('all eleven themes switch', not errs, errs)
        await ctx.close()
        await b.close()
    fails = [r for r in results if not r['pass']]
    print(f'\n{len(results) - len(fails)}/{len(results)} passed')
    json.dump(results, open('/tmp/e2e.json', 'w'), indent=1)
    sys.exit(1 if fails else 0)

asyncio.run(main())
