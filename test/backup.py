"""A16 backup round trip with synthetic records: export → import (merge, repeat, damaged, replace). No real user data."""
import asyncio, json, sys, hashlib
from playwright.async_api import async_playwright
URL = 'file:///home/claude/app/dist/index.html?classic=1'
res = []
def rec(n, ok, info=''):
    res.append(ok); print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else '  -> ' + str(info)[:300]), flush=True)
H = [{'t': 1765000000000 + i * 1000, 'score': 40 + i, 'acc': 0.9, 'dur': 60000, 'trials': [{'k': 1, 'q': '44 + 81', 'a': '125', 'y': '112', 'ok': 0, 'rt': 3000}]} for i in range(5)]
M = [{'id': 'mSYN1', 't': 1765000000000, 'g': 'math-trainer', 'q': '44 + 81', 'a': '125', 'y': '112', 'due': 1765000000000, 'tries': [{'t': 1765000500000, 'ok': True}]}]
C = [{'id': 'cSYN1', 'deck': 'my-cards', 'type': 'num', 'front': '7×8', 'back': '56', 'ans': 56, 'hist': [], 'due': 0, 'ivl': 3, 'ease': 2.5, 'lapses': 0, 'created': 1}]
SEED = {'tdk.lang': 'en', 'tdk.hist.math-trainer': json.dumps(H), 'tdk.mistakes': json.dumps(M), 'tdk.cards': json.dumps(C), 'tdk.cfg.math-trainer': json.dumps({'preset': None, 'cfg': {'min': 6}}), 'tdk.ai.key': '"sk-ant-SYNTHETIC-SECRET"'}
# normalised records: sessions + mistakes (ids, timestamps, answers); the app adds its own seed flashcards on every device, so cards are compared by the synthetic id
norm = lambda d: hashlib.sha256(json.dumps({'h': {k: json.loads(v) for k, v in sorted(d.items()) if k.startswith('tdk.hist.')}, 'm': sorted((m.get('id'), m['t'], m['q'], m['a']) for m in json.loads(d.get('tdk.mistakes', '[]'))), 'c': 'cSYN1' in [c['id'] for c in json.loads(d.get('tdk.cards', '[]'))]}, sort_keys=True).encode()).hexdigest()
async def page(b, seed):
    ctx = await b.new_context(accept_downloads=True, viewport={'width': 1366, 'height': 900}); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate('(s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); location.hash = "#/settings?c=data"; }', seed); await pg.reload(); await pg.wait_for_timeout(500); return ctx, pg, errs
async def dump(pg): return await pg.evaluate("(() => { const d = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('tdk.')) d[k] = localStorage.getItem(k); } return d; })()")
async def import_text(pg, txt, choice):
    await pg.locator('button', has_text='Import from text').first.click(); await pg.locator('.dlg textarea').fill(txt); await pg.locator('.dlg button', has_text='Continue').click(); await pg.wait_for_timeout(200)
    summ = await pg.evaluate("document.querySelector('.dlg') ? document.querySelector('.dlg').innerText : ''")
    if choice and await pg.locator('.dlg').count(): await pg.locator('.dlg button', has_text=choice).click(); await pg.wait_for_timeout(200)
    return summ
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        ctx, pg, errs = await page(b, SEED)
        async with pg.expect_download() as dl: await pg.locator('button', has_text='Export backup').first.click()
        txt = open(await (await dl.value).path()).read(); snap = json.loads(txt)
        rec('export contains the synthetic history, mistakes and cards', 'tdk.hist.math-trainer' in snap['data'] and 'tdk.mistakes' in snap['data'] and 'tdk.cards' in snap['data'])
        rec('export never contains the API key', 'SYNTHETIC-SECRET' not in txt and 'tdk.ai.key' not in snap['data'])
        src_hash = norm(await dump(pg)); await ctx.close()
        # target device: one overlapping session, its own setting
        ctx, pg, errs = await page(b, {'tdk.lang': 'en', 'tdk.hist.math-trainer': json.dumps(H[:1]), 'tdk.cfg.math-trainer': json.dumps({'preset': None, 'cfg': {'min': 3}})})
        summ = await import_text(pg, txt, 'Merge (safe)')
        rec('import shows a summary before writing (4 new, 1 already here)', '4 new sessions' in summ and '1 already here' in summ, summ)
        d = await dump(pg); hist = json.loads(d['tdk.hist.math-trainer'])
        rec('merge: 5 sessions, no duplicates', len(hist) == 5 and len({r['t'] for r in hist}) == 5, len(hist))
        rec('merge: mistake and card IDs preserved', 'mSYN1' in [m.get('id') for m in json.loads(d['tdk.mistakes'])] and 'cSYN1' in [c['id'] for c in json.loads(d['tdk.cards'])])
        rec('merge: the device\'s own setting is kept', json.loads(d['tdk.cfg.math-trainer'])['cfg']['min'] == 3)
        rec('merge: normalised records match the source (checksum)', norm(d) == src_hash)
        nc = len(json.loads(d['tdk.cards'])); nm = len(json.loads(d['tdk.mistakes'])); summ2 = await import_text(pg, txt, 'Merge (safe)'); d2 = await dump(pg)
        rec('repeat import adds nothing (0 new, 5 already here)', '0 new sessions' in summ2 and len(json.loads(d2['tdk.hist.math-trainer'])) == 5 and len(json.loads(d2['tdk.cards'])) == nc and len(json.loads(d2['tdk.mistakes'])) == nm, summ2)
        before = norm(await dump(pg)); await import_text(pg, txt[: len(txt) // 2], None)
        msg = await pg.evaluate("document.body.innerText")
        rec('damaged file: clear error, nothing changed', 'Nothing was changed' in msg and norm(await dump(pg)) == before)
        bad = json.loads(txt); bad['data']['tdk.hist.math-trainer'] = '[{"t":"x"}]'
        await import_text(pg, json.dumps(bad), None); rec('damaged session inside a valid file: rejected before any write', norm(await dump(pg)) == before)
        await import_text(pg, txt, 'Replace')
        d3 = await dump(pg); rec('replace: device now matches the backup and a restore point exists', norm(d3) == src_hash and 'tdk.autobackup' in d3)
        rec('no page errors', not errs, errs); await ctx.close(); await b.close()
    print(f'\n{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
asyncio.run(main())
