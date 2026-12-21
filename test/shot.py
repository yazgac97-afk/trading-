"""usage: shot.py <hash> <out.png> [actions-json] [w] [h]
actions: list of ["click", selector] | ["key", key] | ["wait", ms] | ["type", selector, text] | ["eval", js] | ["shot", path]
Prints console errors."""
import sys, json, asyncio
from playwright.async_api import async_playwright

async def main():
    hsh, out = sys.argv[1], sys.argv[2]
    acts = json.loads(sys.argv[3]) if len(sys.argv) > 3 else []
    w = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
    hh = int(sys.argv[5]) if len(sys.argv) > 5 else 900
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-proxy-server','--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--disable-features=OptimizationHints,MediaRouter'])
        pg = await b.new_page(viewport={'width': w, 'height': hh})
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto('file:///home/claude/app/dist/index.html?classic=1' + hsh)
        await pg.wait_for_timeout(300)
        for a in acts:
            k = a[0]
            try:
                if k == 'click': await pg.locator(a[1]).first.click(timeout=3000)
                elif k == 'key': await pg.keyboard.press(a[1])
                elif k == 'wait': await pg.wait_for_timeout(a[1])
                elif k == 'type': await pg.locator(a[1]).first.fill(a[2], timeout=3000)
                elif k == 'eval': r = await pg.evaluate(a[1]); print('EVAL', r)
                elif k == 'shot': await pg.screenshot(path=a[1], full_page=True)
            except Exception as e:
                errs.append(f'ACTION {a}: {e}')
        await pg.screenshot(path=out, full_page=True)
        await b.close()
        for e in errs: print('ERR', e[:300])

asyncio.run(main())
