"""Capture a full screen tour of Spread Desk + extract the game list (TR)."""
import asyncio, json, os
from playwright.async_api import async_playwright
OUT = '/home/claude/ozet/Ekranlar'; os.makedirs(OUT, exist_ok=True)
URL = 'file:///home/claude/app/dist/index.html?classic=1'

SHOTS = [  # (file, hash, actions, w, h, theme)
  ('01 Ana sayfa', '#/', [], 1366, 860, 'tt-dark'),
  ('02 Ana sayfa moduller', '#/', [['scroll', 900]], 1366, 860, 'tt-dark'),
  ('03 Oyun lobisi ve TR EN kurallar', '#/g/card-game', [['scroll', 380]], 1366, 860, 'tt-dark'),
  ('04 Trading Game', '#/g/trading-game', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('05 Card Game', '#/g/card-game', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('06 Market Making Dice Game', '#/g/dice-game', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('07 ETF Arbitrage Game', '#/g/etf-arb', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('08 Event Contracts Game', '#/g/event-contracts', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('09 Higher or Lower', '#/g/higher-lower', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('10 Betting Board Game', '#/g/betting-board', [['start'], ['wait', 900]], 1366, 1000, 'tt-dark'),
  ('11 Fermi Estimation Game', '#/g/fermi-est', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('12 Task Switch', '#/g/task-switch', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('13 Response Conflict', '#/g/response-conflict', [['start'], ['wait', 1300]], 1366, 860, 'tt-dark'),
  ('14 Pincode Game', '#/g/pincode', [['start'], ['wait', 1500]], 1366, 860, 'tt-dark'),
  ('15 Cube Folding', '#/g/cube-folding', [['start'], ['wait', 700]], 1366, 860, 'tt-dark'),
  ('16 Code Match', '#/g/code-match', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('17 Grid Recall', '#/g/grid-recall', [['start'], ['wait', 900]], 1366, 860, 'tt-dark'),
  ('18 Intercept', '#/g/intercept', [['start'], ['wait', 1800]], 1366, 900, 'tt-dark'),
  ('19 Hold Fire', '#/g/hold-fire', [['start'], ['wait', 900]], 1366, 860, 'tt-dark'),
  ('20 Signal Odds', '#/g/signal-odds', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('21 Box Search', '#/g/box-search', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('22 Dial Lock', '#/g/dial-lock', [['start'], ['wait', 900]], 1366, 900, 'tt-dark'),
  ('23 Shape Match', '#/g/shape-match', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('24 Multitasking', '#/g/multitasking', [['start'], ['wait', 4600]], 1366, 1000, 'tt-dark'),
  ('25 Trust Game', '#/g/trust-game', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('26 Hidden Rules', '#/g/hidden-rules', [['start'], ['wait', 600], ['clickall', '.panel .btn.pri.sm', 9]], 1366, 860, 'tt-dark'),
  ('27 Build the Pattern', '#/g/build-pattern', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('28 Target Number', '#/g/target-number', [['start'], ['wait', 900]], 1366, 860, 'tt-dark'),
  ('29 Pump', '#/g/pump', [['start'], ['wait', 400], ['key', ' ', 25]], 1366, 860, 'tt-dark'),
  ('30 Skyline', '#/g/skyline', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('31 Mystery Figure', '#/g/mystery-figure', [['start'], ['wait', 1200]], 1366, 860, 'tt-dark'),
  ('32 Sweet Spot', '#/g/sweet-spot', [['start'], ['wait', 6000]], 1366, 900, 'tt-dark'),
  ('33 Inductive Reasoning Test', '#/g/inductive', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('34 Math Trainer', '#/g/math-trainer', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('35 Sequence Trainer', '#/g/sequence-trainer', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('36 Fractions to Decimals', '#/g/fractions', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('37 Scale Weights', '#/g/scale-weights', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('38 Probability Trainer', '#/g/prob-trainer', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('39 Fermi Questions', '#/g/fermi-questions', [['start'], ['wait', 600]], 1366, 860, 'tt-dark'),
  ('40 Futures and Basis ders', '#/g/futures-basis', [['start'], ['wait', 600]], 1366, 1000, 'tt-dark'),
  ('41 Options Market Making ders', '#/g/options-mm', [['start'], ['wait', 600], ['clicktext', 'Intrinsic and time value|İçsel değer ve zaman değeri']], 1366, 1000, 'tt-dark'),
  ('42 ETF Market Making ders', '#/g/etf-mm', [['start'], ['wait', 600], ['clicktext', 'Endeks oranı ve replikasyon']], 1366, 1000, 'tt-dark'),
  ('43 Prediction Markets ders', '#/g/prediction-mm', [['start'], ['wait', 600], ['clicktext', 'Oran formunda Bayes']], 1366, 1000, 'tt-dark'),
  ('44 Sonuc ekrani', '#/g/card-game', [['cfg', 'card-game', "{rounds:2,n:3,hid:1,time:3,showBal:true,events:true}"], ['start'], ['wait', 16000]], 1366, 860, 'tt-dark'),
  ('45 AI Koc paneli', '#/g/card-game', [['start'], ['wait', 600], ['click', '.ai-fab']], 1366, 860, 'tt-dark'),
  ('46 AI Mulakatci modu', '#/', [['click', '.ai-fab'], ['clicktext', 'Mülakatçı'], ['click', '.ai-head .tbtn']], 1366, 860, 'tt-dark'),
  ('47 Tema TT Black', '#/', [], 1366, 760, 'tt-black'),
  ('48 Tema TT Blue Grid', '#/g/etf-arb', [['start'], ['wait', 600]], 1366, 860, 'tt-bluegrid'),
  ('49 Tema TT Slate', '#/', [], 1366, 760, 'tt-slate'),
  ('50 Tema TT Light', '#/g/higher-lower', [['start'], ['wait', 600]], 1366, 860, 'tt-light'),
  ('51 Telefon ana sayfa', '#/', [], 390, 844, 'tt-dark'),
  ('52 Telefon oyun', '#/g/card-game', [['start'], ['wait', 600]], 390, 844, 'tt-dark'),
  ('53 Z Fold ic ekran', '#/g/betting-board', [['start'], ['wait', 900]], 884, 1104, 'tt-dark'),
]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        games = None
        only = os.environ.get('ONLY')
        for name, hsh, acts, w, hh, theme in SHOTS:
            if only and name[:2] not in only.split(','): continue
            pg = await b.new_page(viewport={'width': w, 'height': hh})
            await pg.goto(URL + '#/'); await pg.evaluate(f"localStorage.setItem('tdk.theme','{theme}'); localStorage.setItem('tdk.lang','tr');")
            for a in acts:
                if a[0] == 'cfg': await pg.evaluate(f"localStorage.setItem('tdk.cfg.{a[1]}', JSON.stringify({{preset:'custom',cfg:{a[2]}}}))")
            await pg.goto(URL + hsh); await pg.reload(); await pg.wait_for_timeout(400)
            if games is None:
                games = await pg.evaluate("""() => [...document.querySelectorAll('.modh')].map(m => ({mod: m.querySelector('h2').innerText, blurb: m.querySelector('.sub').innerText, games: [...m.nextElementSibling.querySelectorAll('.tile')].map(t => ({n: t.querySelector('.tn').innerText, b: t.querySelector('.tb').innerText}))}))""")
            for a in acts:
                try:
                    if a[0] == 'start': await pg.locator('button.btn.pri.big').first.click(timeout=3000)
                    elif a[0] == 'wait': await pg.wait_for_timeout(a[1])
                    elif a[0] == 'scroll': await pg.evaluate(f'window.scrollTo(0,{a[1]})'); await pg.wait_for_timeout(200)
                    elif a[0] == 'click': await pg.locator(a[1]).first.click(timeout=3000); await pg.wait_for_timeout(300)
                    elif a[0] == 'clicktext':
                        for t in a[1].split('|'):
                            loc = pg.get_by_text(t, exact=False)
                            if await loc.count(): await loc.first.click(timeout=3000); break
                        await pg.wait_for_timeout(300)
                    elif a[0] == 'clickall':
                        for i in range(a[2]):
                            locs = pg.locator(a[1]); n = await locs.count()
                            if n: await locs.nth(i % n).click(timeout=2000); await pg.wait_for_timeout(80)
                    elif a[0] == 'key':
                        for i in range(a[2]): await pg.keyboard.press(a[1]); await pg.wait_for_timeout(60)
                except Exception as e:
                    print('WARN', name, a, str(e)[:120])
            await pg.screenshot(path=f'{OUT}/{name}.png', full_page=False)
            await pg.close()
        if games: json.dump(games, open('/home/claude/ozet/games.json', 'w'), ensure_ascii=False, indent=1)
        await b.close()
asyncio.run(main())
