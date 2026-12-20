"""Before/after captures with the same synthetic fixtures. usage: captures.py <dist/index.html> <out-prefix>"""
import asyncio, json, sys
from playwright.async_api import async_playwright
SRC, OUT = sys.argv[1], sys.argv[2]; U = 'file://' + SRC
H = json.dumps([{'t': 1766100000000, 'score': 51, 'acc': 0.9, 'dur': 37600, 'cfg': {'mode': 'flanker', 'preset': 'medium'}, 'trials': []}])
M = json.dumps([{'id': 'mA', 't': 1766100000000, 'g': 'math-trainer', 'q': '44 + 81 =', 'a': '125', 'y': '112', 'rt': 3100, 'inf': ['calc'], 'due': 1766100000000}, {'id': 'mB', 't': 1766100100000, 'g': 'fractions', 'q': '2/12', 'a': '0.166667…', 'y': '0.17', 'rt': 4200, 'inf': ['misread'], 'due': 1766100000000}])
BASE = {'tdk.lang': 'tr', 'tdk.hist.response-conflict': H, 'tdk.mistakes': M}
async def shot(b, name, path, size, extra=None, act=None, mobile=False):
    ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, device_scale_factor=1.5, is_mobile=mobile, has_touch=mobile); pg = await ctx.new_page()
    await pg.goto(U); await pg.evaluate('(s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }', BASE | (extra or {}))
    await pg.goto(U + path); await pg.reload(); await pg.wait_for_timeout(600)
    if act: await act(pg)
    await pg.screenshot(path=f'{OUT}-{name}.png'); await ctx.close()
async def mt_wrong(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].find(b => /Başla|başlat/.test(b.innerText) && b.offsetParent).click()"); await pg.wait_for_timeout(500)
    await pg.locator('.stage input').first.fill('112'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
async def frac(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].find(b => /Başla|başlat/.test(b.innerText) && b.offsetParent).click()"); await pg.wait_for_timeout(500)
    await pg.locator('.stage input').first.fill('6/16'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
async def card(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].find(b => /Başla|başlat/.test(b.innerText) && b.offsetParent).click()"); await pg.wait_for_timeout(1500)
async def phone_play(pg):
    await pg.evaluate("[...document.querySelectorAll('button')].find(b => /Başla|başlat/.test(b.innerText) && b.offsetParent).click()"); await pg.wait_for_timeout(500)
    for d in '12': await pg.tap(f'.numpad button:text-is("{d}")')
    await pg.tap('.numpad .ent'); await pg.wait_for_timeout(400)
async def main():
    MT = {'tdk.cfg.math-trainer': json.dumps({'preset': None, 'cfg': {'min': 4, 'n': 500}})}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        await shot(b, '01-dashboard', '#/', (1366, 768))
        await shot(b, '03-lobby', '#/g/response-conflict', (1366, 768))
        await shot(b, '19-wrong-answer', '#/g/math-trainer', (1366, 768), MT, mt_wrong)
        await shot(b, '20-fractions', '#/g/fractions', (1366, 768), None, frac)
        await shot(b, '16-card-quote', '#/g/card-game', (1366, 768), {'tdk.cfg.card-game': json.dumps({'preset': 'custom', 'cfg': {'rounds': 3, 'n': 4, 'hid': 2, 'time': 30, 'showBal': True, 'events': False}})}, card)
        await shot(b, '22-mistakes', '#/mistakes', (1366, 768))
        await shot(b, '27-flashcards', '#/flashcards', (1366, 768))
        await shot(b, '32-phone-round-error', '#/g/math-trainer', (360, 640), MT, phone_play, mobile=True)
        await b.close()
asyncio.run(main())
