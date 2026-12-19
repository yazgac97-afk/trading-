import React, { useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

// Card point values (standard deck, points scale ×10):
// number cards 2–10 → rank×10; red J/Q/K → +110/+120/+130; black J/Q/K → −110/−120/−130;
// ace → +10 (low mode) or +140 (high mode).
const SUITS = [
  { s: "♠", red: false }, { s: "♥", red: true }, { s: "♦", red: true }, { s: "♣", red: false }
];

function cardValue(rank, red, aceHigh) {
  if (rank === 1) return aceHigh ? 140 : 10;
  if (rank <= 10) return rank * 10;
  const base = rank * 10; // 110/120/130
  return red ? base : -base;
}

function buildDeck(aceHigh) {
  const d = [];
  for (const su of SUITS) for (let r = 1; r <= 13; r++) {
    d.push({ r, suit: su.s, red: su.red, v: cardValue(r, su.red, aceHigh) });
  }
  return d;
}

function rankLabel(r) {
  return r === 1 ? "A" : r === 11 ? "J" : r === 12 ? "Q" : r === 13 ? "K" : String(r);
}

const BOT_NAMES = ["AI-1", "AI-2", "AI-3", "AI-4", "AI-5"];
const DIFFS = {
  Standard: { bots: 3, spread: 20, noise: 22 },
  Hard: { bots: 4, spread: 15, noise: 10 },
  Expert: { bots: 5, spread: 12, noise: 4 }
};

function CardV({ c, hidden, small }) {
  const w = small ? 46 : 60, h = small ? 66 : 86;
  if (hidden) return <div className="pcard back" style={{ width: w, height: h }}>?</div>;
  return (
    <div className={"pcard" + (c.red ? " red" : "")} style={{ width: w, height: h, fontSize: small ? 16 : 20 }}>
      {rankLabel(c.r)}<span className="suit" style={{ fontSize: small ? 12 : 15 }}>{c.suit}</span>
    </div>
  );
}

export default function MarketOfCards() {
  const [aceHigh, setAceHigh] = useState(false);
  const [diff, setDiff] = useState("Standard");
  const [centreN, setCentreN] = useState(4);
  const ROUNDS = centreN;
  const cfg = DIFFS[diff];
  const [phase, setPhase] = useState("setup"); // setup → yourQuote → botQuotes → result
  const [showRules, setShowRules] = useState(false);
  const [state, setState] = useState(null);
  const [bid, setBid] = useState("");
  const [ask, setAsk] = useState("");
  const [log, setLog] = useState([]);
  const [result, setResult] = useState(null);

  function deckEVperCard(aceH) {
    const d = buildDeck(aceH);
    return d.reduce((a, c) => a + c.v, 0) / d.length;
  }

  function start() {
    const deck = buildDeck(aceHigh);
    const pool = [...deck];
    const drawN = (n) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
      return out;
    };
    const you = drawN(2);
    const bots = Array.from({ length: cfg.bots }, (_, i) => ({
      name: BOT_NAMES[i],
      hand: drawN(2),
      skew: (Math.random() * 2 - 1) * cfg.noise,
      quote: null
    }));
    const centre = drawN(centreN);
    setState({ you, bots, centre, revealed: 0, round: 1, trades: [], evCard: deckEVperCard(aceHigh) });
    setBid(""); setAsk("");
    setLog([]);
    setResult(null);
    setPhase("yourQuote");
  }

  // Your EV estimate helper values (shown in UI): own hand + revealed centre + unseen × per-card EV
  function yourInfo(st) {
    const handV = st.you.reduce((a, c) => a + c.v, 0);
    const revV = st.centre.slice(0, st.revealed).reduce((a, c) => a + c.v, 0);
    const unseen = cfg.bots * 2 + (centreN - st.revealed);
    return { handV, revV, unseen, ev: handV + revV + unseen * st.evCard };
  }

  function botEV(st, b) {
    const handV = b.hand.reduce((a, c) => a + c.v, 0);
    const revV = st.centre.slice(0, st.revealed).reduce((a, c) => a + c.v, 0);
    const unseen = 2 /* your cards */ + (cfg.bots - 1) * 2 + (centreN - st.revealed);
    return handV + revV + unseen * st.evCard + b.skew;
  }

  function trueTotal(st) {
    return [...st.you, ...st.bots.flatMap((b) => b.hand), ...st.centre].reduce((a, c) => a + c.v, 0);
  }

  function submitQuote() {
    const b = parseFloat(bid), a = parseFloat(ask);
    if (!Number.isFinite(b) || !Number.isFinite(a) || a <= b) return;
    if (a - b > cfg.spread) { setLog((l) => [...l, `Your market is too wide — max spread ${cfg.spread}.`]); return; }
    const st = { ...state, bots: state.bots.map((x) => ({ ...x })) , trades: [...state.trades] };
    // Each bot decides against your quote
    for (const bot of st.bots) {
      const ev = botEV(st, bot);
      if (ev > a + 5) {
        st.trades.push({ src: `${bot.name} lifts you`, yourSide: "short", px: a });
        setLog((l) => [...l, `${bot.name} buys from you @ ${a} — you are short 1 lot.`]);
        bot.skew += 3; // it got what it wanted; leans its own market up
      } else if (ev < b - 5) {
        st.trades.push({ src: `${bot.name} hits you`, yourSide: "long", px: b });
        setLog((l) => [...l, `${bot.name} sells to you @ ${b} — you are long 1 lot.`]);
        bot.skew -= 3;
      }
      // Adaptive: bots drift their view toward your mid a little
      bot.skew += ((a + b) / 2 - botEV(st, bot)) * 0.15;
    }
    // Bots publish their quotes
    for (const bot of st.bots) {
      const ev = botEV(st, bot);
      const half = 6 + randInt(0, 6);
      bot.quote = { bid: Math.round(ev - half), ask: Math.round(ev + half) };
    }
    setState(st);
    setPhase("botQuotes");
  }

  function tradeBot(i, side) {
    const st = { ...state, bots: state.bots.map((x) => ({ ...x })), trades: [...state.trades] };
    const bot = st.bots[i];
    if (!bot.quote) return;
    if (side === "buy") {
      st.trades.push({ src: `You lift ${bot.name}`, yourSide: "long", px: bot.quote.ask });
      setLog((l) => [...l, `You buy 1 lot from ${bot.name} @ ${bot.quote.ask}.`]);
    } else {
      st.trades.push({ src: `You hit ${bot.name}`, yourSide: "short", px: bot.quote.bid });
      setLog((l) => [...l, `You sell 1 lot to ${bot.name} @ ${bot.quote.bid}.`]);
    }
    bot.quote = null; // one trade per bot per round
    setState(st);
  }

  function nextRound() {
    const st = { ...state, bots: state.bots.map((x) => ({ ...x, quote: null })) };
    if (st.round >= ROUNDS) {
      // Final reveal & settle
      st.revealed = centreN;
      const total = trueTotal(st);
      let pnl = 0;
      for (const t of st.trades) pnl += t.yourSide === "long" ? total - t.px : t.px - total;
      const netPos = st.trades.reduce((a, t) => a + (t.yourSide === "long" ? 1 : -1), 0);
      const score = Math.round(pnl / 10 * 10) / 10;
      setState(st);
      setResult({ total, pnl, netPos, score });
      recordSession("Market of Cards", score, { aceHigh, pnl, trades: st.trades.length });
      setPhase("result");
    } else {
      st.round += 1;
      st.revealed += 1; // one more centre card becomes public
      setState(st);
      setBid(""); setAsk("");
      setPhase("yourQuote");
    }
  }

  const info = state ? yourInfo(state) : null;
  const pos = state ? state.trades.reduce((a, t) => a + (t.yourSide === "long" ? 1 : -1), 0) : 0;

  return (
    <div>
      <h1>🤖 Market of Cards</h1>
      <p className="sub">Group market making against adaptive bots — quote, get traded, trade theirs, and re-estimate as the centre reveals.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>The table.</b> You and {cfg.bots} bots each hold 2 private cards; {centreN} centre cards start hidden. The market settles at the total point value of every card on the table.</li>
            <li><b>Card points.</b> Number cards = rank × 10. Red J/Q/K are +110/+120/+130; black J/Q/K are <b>negative</b> −110/−120/−130. The ace is +10 (low) or +140 (high) by setting. Full-deck average ≈ {deckEVperCard(aceHigh).toFixed(2)}/card.</li>
            <li><b>Estimate.</b> Your EV = your hand + revealed centre + (unseen cards × per-card average). Quoting takes seconds, not spreadsheets — the quick estimate is the point.</li>
            <li><b>Quote.</b> Each round you post a bid/ask, max spread {cfg.spread}. Bots with a better view lift or hit you — a fill is information, lean your next market the way the flow tells you.</li>
            <li><b>Trade theirs.</b> After your quote, every bot shows its own market. Buy their ask or hit their bid when it's off your estimate (one trade per bot per round).</li>
            <li><b>Reveal & settle.</b> A centre card flips after each round; after round {ROUNDS} everything is revealed and all trades settle at the true total. Score = PnL / 10.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Difficulty</label>
            <select value={diff} onChange={(e) => setDiff(e.target.value)}>
              <option value="Standard">Standard — 3 bots, spread 20, noisy bots</option>
              <option value="Hard">Hard — 4 bots, spread 15, sharper bots</option>
              <option value="Expert">Expert — 5 bots, spread 12, near-exact bots</option>
            </select>
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Centre cards (= rounds)</label>
            <select value={centreN} onChange={(e) => setCentreN(Number(e.target.value))}>
              <option value={4}>4 centre cards</option>
              <option value={6}>6 centre cards — longer game</option>
            </select>
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Ace value</label>
            <select value={aceHigh ? "h" : "l"} onChange={(e) => setAceHigh(e.target.value === "h")}>
              <option value="l">Ace = +10 (low)</option>
              <option value="h">Ace = +140 (high)</option>
            </select>
          </div>
          <button className="btn primary" onClick={start}>Sit at the table</button>
        </div>
      )}

      {state && phase !== "setup" && (
        <>
          <p className="sub num" style={{ marginTop: 14 }}>
            Round {state.round}/{ROUNDS} · your position <b>{pos > 0 ? "+" + pos : pos}</b> · per-card EV <b>{state.evCard.toFixed(1)}</b> · unseen <b>{info.unseen}</b>
          </p>

          <div className="grid cols-2" style={{ marginBottom: 12 }}>
            <div className="panel">
              <div className="sub" style={{ marginTop: 0 }}>Your hand (value {info.handV >= 0 ? "+" : ""}{info.handV})</div>
              <div className="cardsrow" style={{ margin: "6px 0 0" }}>
                {state.you.map((c, i) => <CardV key={i} c={c} />)}
              </div>
            </div>
            <div className="panel">
              <div className="sub" style={{ marginTop: 0 }}>Centre — revealed {state.revealed}/{centreN} (value {info.revV >= 0 ? "+" : ""}{info.revV})</div>
              <div className="cardsrow" style={{ margin: "6px 0 0" }}>
                {state.centre.map((c, i) => <CardV key={i} c={c} hidden={i >= state.revealed} />)}
              </div>
            </div>
          </div>

          {phase === "yourQuote" && (
            <div className="panel" style={{ marginBottom: 12 }}>
              <h2 style={{ marginTop: 0 }}>Your turn to make a market (max spread {cfg.spread})</h2>
              <div className="grid cols-2">
                <div className="field"><label>Bid</label><input autoFocus value={bid} onChange={(e) => setBid(e.target.value)} /></div>
                <div className="field"><label>Ask</label><input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitQuote()} /></div>
              </div>
              <button className="btn primary" onClick={submitQuote}>Submit quote</button>
            </div>
          )}

          {phase === "botQuotes" && (
            <div className="panel" style={{ marginBottom: 12 }}>
              <h2 style={{ marginTop: 0 }}>The bots' markets — trade or pass</h2>
              {state.bots.map((b, i) => (
                <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                  <div style={{ width: 60 }}>{b.name}</div>
                  {b.quote ? (
                    <>
                      <span className="num" style={{ color: "var(--up)" }}>{b.quote.bid}</span>
                      <span className="num" style={{ color: "var(--down)" }}>{b.quote.ask}</span>
                      <button className="btn buy" onClick={() => tradeBot(i, "buy")}>Buy @ {b.quote.ask}</button>
                      <button className="btn sell" onClick={() => tradeBot(i, "sell")}>Sell @ {b.quote.bid}</button>
                    </>
                  ) : (
                    <span className="sub">traded — market pulled</span>
                  )}
                </div>
              ))}
              <div className="btnrow" style={{ marginTop: 12 }}>
                <button className="btn primary" onClick={nextRound}>{state.round >= ROUNDS ? "Reveal & settle" : "Next round"}</button>
              </div>
            </div>
          )}

          {log.length > 0 && phase !== "result" && (
            <div className="panel">
              <div className="sub" style={{ marginTop: 0 }}>Game activity</div>
              {log.slice(-6).map((m, i) => <div key={i} style={{ padding: "3px 0", fontSize: 13 }}>{m}</div>)}
            </div>
          )}

          {phase === "result" && result && (
            <div className="panel">
              <div className="result-big">
                Table total = {result.total}
                <span className={result.pnl >= 0 ? " pnl-up" : " pnl-down"}>{"  "}PnL {result.pnl >= 0 ? "+" : ""}{result.pnl}</span>
              </div>
              <div className="sub" style={{ marginBottom: 8 }}>Bots' hands revealed:</div>
              {state.bots.map((b, i) => (
                <div key={i} className="cardsrow" style={{ margin: "4px 0" }}>
                  <span style={{ width: 50, alignSelf: "center" }} className="sub">{b.name}</span>
                  {b.hand.map((c, j) => <CardV key={j} c={c} small />)}
                </div>
              ))}
              <p className="sub">Final position {result.netPos > 0 ? "+" + result.netPos : result.netPos} · {state.trades.length} trades · Score {result.score}</p>
              <button className="btn primary" onClick={start}>New table</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
