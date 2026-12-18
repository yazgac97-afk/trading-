import asyncio, json, subprocess, sys
from playwright.async_api import async_playwright
subprocess.run(['npx', 'esbuild', 'test/unit.mjs', '--bundle', '--format=iife', '--outfile=/tmp/unit.js', '--log-level=error'], check=True)
open('/tmp/unit.html', 'w').write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script src="unit.js"></script></body></html>')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///tmp/unit.html'); await pg.wait_for_timeout(500)
        res = await pg.evaluate('window.__unit || []')
        json.dump(await pg.evaluate('window.__ids || []'), open('/tmp/game_ids.json', 'w'))
        await b.close()
    fails = [r for r in res if not r['pass']]
    for r in res: print(('PASS ' if r['pass'] else 'FAIL ') + r['name'] + ('' if r['pass'] else '  -> ' + r['info']))
    for e in errs: print('PAGEERROR', e)
    print(f'\n{len(res) - len(fails)}/{len(res)} passed'); json.dump(res, open('/tmp/unit.json', 'w'))
    sys.exit(1 if fails or errs or not res else 0)
asyncio.run(main())
