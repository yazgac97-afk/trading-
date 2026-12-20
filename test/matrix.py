"""Builds COVERAGE.md: 41 rows = brief audit ID ↔ registry id, smoke result per platform (from /tmp/coverage.json) and the
game-specific probe evidence that exists in the test suites. Unverified probes are named, not hidden."""
import json
cov = json.load(open('/tmp/coverage.json'))
ROWS = [
 ('M01', 'trading-game', 'Quote-maker/taker phases, inventory signs, end reconciliation', 'Open: no dedicated probe; smoke only'),
 ('M02', 'etf-arb', 'Basket sum, fee basis, quantity limit, NAV hidden in assessment', 'Partly: etfPnl fixtures (S07, 7 cases incl. break-even 14/15, zero edge); NAV-hiding not probed'),
 ('M03', 'card-game', 'Eligible deck after events, signed payoff, pass vs timeout, settlement', 'Partly: cardRest/cardEV fixtures (38.72, black-only 13.4583, toy enumeration); pass vs timeout + P&L answers (brief S17); "worth" events not probed'),
 ('M04', 'dice-game', 'Hidden-dice EV 3.5 each, limits, balance', 'Partly: shares taker engine (pass/timeout, price-ordered buttons); dice EV not fixture-tested'),
 ('M05', 'fermi-est', 'Units, bound order, interval scoring', 'Partly: fermiScore unit tests (5 cases); reversed endpoints not probed'),
 ('M06', 'event-contracts', 'Fill direction, binary settlement, calibration', 'Open: smoke only'),
 ('M07', 'higher-lower', 'Equal-rank rule, replacement, stake bounds', 'Open: smoke only'),
 ('M08', 'betting-board', 'Odds format, exclusive outcomes, net by outcome', 'Open: smoke only'),
 ('N01', 'math-trainer', 'Carries, negatives, filters, caps, numpad, last question at expiry', 'Covered: brief A04–A07 (commit rules, held Enter, double input, deadline), shortcut library 3,000 random, 44 + 81 method'),
 ('N02', 'sequence-trainer', 'Rule proof, no competing answers', 'Open: smoke only'),
 ('N03', 'fractions', 'Terminating/recurring, exact vs rounded, separators, fraction input', 'Covered: fracJudge 12 cases + validate; brief S20 (rule shown, 6/16 message, comma decimal)'),
 ('N04', 'scale-weights', 'Solvability, unique answer', 'Open: smoke only'),
 ('N05', 'divisibility', 'Rule vs remainder incl. zero/negative intermediates, Y/N', 'Covered: 1..2,500 × 2–20 rule = remainder, 95/57 by 19, 21/49 by 7, quotient/remainder text; existing 5,700 random'),
 ('P01', 'prob-trainer', 'Sample space, replacement, tolerance, payout vs profit', 'Partly: Kelly / binary Kelly unit tests; 25% × 30 = 7.5 oracle only'),
 ('F01', 'fermi-questions', 'Assumptions, units, defensible ranges', 'Open: smoke only'),
 ('T01', 'etf-mm', 'Two-sided quote, hedge direction, cost, inventory', 'Partly: 6 generators × 300 produce valid answers'),
 ('T02', 'options-mm', 'Strike/expiry/vol conventions, payoff and hedge sign', 'Partly: 8 generators × 300; ATM 0.4σS√T within 1% of Black–Scholes'),
 ('T03', 'futures-basis', 'Basis sign, day count, carry, dividends', 'Partly: 8 generators × 300; cost-of-carry unit test'),
 ('T04', 'prediction-mm', 'Payout scale, implied probability, fees, complements', 'Partly: 6 generators × 300'),
 ('C01', 'task-switch', 'Cue→rule, repeat/switch labels, warm-up', 'Open: smoke only'),
 ('C02', 'response-conflict', 'Flanker/Simon/arrows/mixed, mapping, breakdowns', 'Covered: rcAnalyse fixture (36/4, 20/21 vs 16/19, unrounded cost, net/min); session mapping shown before onset'),
 ('C03', 'pincode', 'Leading zeros, repeat/reverse/sort, no answer leak', 'Partly: string comparison (0041 stays 0041) by code reading; phase labels added; session timer (ux)'),
 ('C04', 'cube-folding', 'Rotation vs mirror, no duplicate choices', 'Partly: 11 nets fold closed, 24-element rotation group'),
 ('C05', 'code-match', 'One exact match, I/l/1 and O/0', 'Open: smoke only'),
 ('C06', 'grid-recall', 'Targets independent of orientation', 'Partly: session timer + denominators (ux v1.7)'),
 ('C07', 'intercept', 'Collision timing across refresh rates', 'Open: smoke only'),
 ('C08', 'hold-fire', 'Withhold vs miss vs false alarm', 'Open: smoke only'),
 ('C09', 'signal-odds', 'Forecast frozen before outcome', 'Partly: answered-count denominator (v1.7)'),
 ('C10', 'box-search', 'Stable cell IDs, one-time credit', 'Open: smoke only'),
 ('C11', 'dial-lock', 'Wraparound, direction, timing', 'Open: smoke only'),
 ('C12', 'shape-match', 'Symmetric cases, timing from presentation', 'Open: smoke only'),
 ('C13', 'multitasking', 'Concurrent deadlines, focus, subscores', 'Open: smoke only'),
 ('C14', 'trust-game', 'Payoff matrix, no premature hidden action', 'Open: smoke only'),
 ('C15', 'hidden-rules', 'Transitions, equivalent rules', 'Open: smoke only'),
 ('C16', 'build-pattern', 'Equivalent constructions', 'Open: smoke only'),
 ('C17', 'target-number', 'Restricted parser, reachability', 'Partly: solver finds 24 from 1,2,3,4, evaluates, reports impossible'),
 ('C18', 'pump', 'Pump/burst/cash-out exclusive', 'Open: smoke only'),
 ('C19', 'skyline', 'Legal moves, minimum vs solver', 'Open: smoke only'),
 ('C20', 'mystery-figure', 'Repeated symbols, exact feedback counts', 'Open: smoke only'),
 ('C21', 'sweet-spot', 'Arcs across 0°, single-hit credit', 'Open: smoke only'),
 ('C22', 'inductive', 'Unique correct panel, distinct choices', 'Open: smoke only'),
]
def cell(r):
    if not r: return '—'
    if r['errors']: return '✗ error: ' + r['errors'][0][:60]
    return ('✓ finished' if r['completed'] else ('↩ exited cleanly' if r.get('exited_to_lobby') else '? stuck')) + f" ({r['actions']} inputs)"
out = ['# Coverage matrix — 41 registered activities (v1.8.0)', '',
       'Smoke = `test/coverage.py`: start from the lobby, generic keys/taps for up to 22 s with the smallest time/round limits the game\'s settings allow, then result or a clean exit through Back. Desktop 1366×768 and phone 390×800 are **viewport emulation in headless Chrome**, not an Android device or emulator.',
       'Probe = game-specific evidence in `test/run_unit.py`, `test/run_fixtures.py`, `test/brief.py`, `test/ux.py`. "Open" means the brief\'s game-specific check has not been implemented yet.', '',
       '| ID | Registry id | Game | Brief probe | Desktop smoke | Phone smoke | Probe evidence |', '|---|---|---|---|---|---|---|']
seen = set()
for bid, gid, probe, ev in ROWS:
    g = cov.get(gid); seen.add(gid)
    out.append(f"| {bid} | `{gid}` | {g['tr'] if g else '?'} | {probe} | {cell(g and g.get('desktop'))} | {cell(g and g.get('phone'))} | {ev} |")
missing = [k for k in cov if k not in seen]
out += ['', f"Registry ids not mapped: {missing or 'none'}. Smoke: " + ', '.join(f"{p} {sum(1 for g in cov.values() if (g[p]['completed'] or g[p].get('exited_to_lobby')) and not g[p]['errors'])}/41" for p in ['desktop', 'phone']) + '.']
st = {'Covered': 0, 'Partly': 0, 'Open': 0}
for r in ROWS: st[r[3].split(':')[0]] += 1
out.append(f"Game-specific probes: Covered {st['Covered']} · Partly {st['Partly']} · Open {st['Open']}.")
open('/home/claude/app/COVERAGE.md', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[-3:]))
