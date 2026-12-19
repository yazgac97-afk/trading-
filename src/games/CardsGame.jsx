import React, { useEffect, useRef, useState } from "react";
import { SUITS, RANKS, randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

const PRESETS = {
  Easy: { reveal: 10 },
  Medium: { reveal: 7 },
  Hard: { reveal: 4 },
  Expert: { reveal: 2 }
};

function buildDeck(aceHigh) {
  const d = [];
  for (const su of SUITS) for (const ra of RANKS) {
    const v = ra.r === "A" && aceHigh ? 14 : ra.v;
    d.push({ r: ra.r, v, suit: su.s, red: su.red });
  }
  return d;
}

function Card({ c, hidden }) {
  if (hidden) return <div className="pcard back">?</div>;
  return <div className={"pcard" + (c.red ? " red" : "")}>{c.r}<span className="suit">{c.suit}</span></div>;
}

export default function CardsGame() {
  const [preset, setPreset] = useState("Medium");
  const [nCards, setNCards] = useState(3);
  const [showEV, setShowEV] = useState(true);
  const [nRounds, setNRounds] = useState(5);
  const [aceHigh, setAceHigh] = useState(false);
  const [phase, setPhase] = useState("setup");
  const [showRules, setShowRules] = useState(false);
  const [deck, setDeck] = useState([]);
  const [round, setRound] = useState(1);
  const [bank, setBank] = useState(500);
  const [exact, setExact] = useState(0);
  const [cards, setCards] = useState([]);
  const [market, setMarket] = useState(null);
  const [shares, setShares] = useState(1);
  const [trade, setTrade] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [pnlInput, setPnlInput] = useState("");
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);
  const cfg = PRESETS[preset];

  const deckEV = deck.length ? deck.reduce((a, c) => a + c.v, 0) / deck.length : 0;

  function startSession() {
    const d = buildDeck(aceHigh);
    setBank(500);
    setExact(0);
    setRound(1);
    setResult(null);
    dealRound(d);
  }

  function dealRound(useDeck) {
    // No replacement between rounds — remaining-deck EV drifts and you must track it
    const pool = [...useDeck];
    const hand = [];
    for (let i = 0; i < nCards; i++) hand.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    const fair = (useDeck.reduce((a, c) => a + c.v, 0) / useDeck.length) * nCards;
    const skew = (Math.random() * 8 - 4);
    const half = randInt(1, 2);
    const mid = fair + skew;
    setDeck(pool);
    setCards(hand);
    setMarket({ bid: Math.round(mid - half), ask: Math.round(mid + half), fair: Math.round(fair * 10) / 10 });
    setTrade(null);
    setShares(1);
    setPnlInput("");
    setPhase("quote");
  }

  function act(side) {
    if (side === "pass") { setTrade({ side: "pass" }); }
    else setTrade({ side, px: side === "buy" ? market.ask : market.bid, sh: shares });
    setTimeLeft(cfg.reveal);
    setPhase("reveal");
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 0.2) { clearInterval(timerRef.current); setPhase("settle"); return 0; }
        return t - 0.2;
      });
    }, 200);
  }

  useEffect(() => () => clearInterval(timerRef.current), []);

  function submitSettle() {
    const sum = cards.reduce((a, c) => a + c.v, 0);
    let truePnl = 0;
    if (trade.side === "buy") truePnl = (sum - trade.px) * trade.sh;
    if (trade.side === "sell") truePnl = (trade.px - sum) * trade.sh;
    const target = trade.side === "pass" ? sum : truePnl;
    const answer = parseFloat(pnlInput);
    const ok = Number.isFinite(answer) && Math.abs(answer - target) < 0.001;
    const newBank = bank + truePnl;
    setBank(newBank);
    if (ok) setExact(exact + 1);
    setResult({ sum, truePnl, ok, target });
    if (round >= nRounds) {
      const score = Math.round(((newBank - 500) / 10 + (exact + (ok ? 1 : 0)) * 2) * 10) / 10;
      recordSession("Cards Game", score, { preset, aceHigh, finalBank: newBank, exact: exact + (ok ? 1 : 0) });
      setPhase("done");
    } else setPhase("result");
  }

  return (
    <div>
      <h1>🃏 Cards Game</h1>
      <p className="sub">Three hidden cards, a market on their sum, a deck that never refills. Price the drift, size the edge, settle from memory.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Deal.</b> Each round {nCards} cards are drawn face down. J=11, Q=12, K=13; the ace is 1 or 14 depending on your setting.</li>
            <li><b>Price it.</b> The market quotes bid/ask on the sum. It is not always fair. Fair = remaining-deck average × {nCards} — and since cards are <b>not replaced</b> between rounds, that average drifts. Track it.</li>
            <li><b>Trade.</b> Buy if fair is above the ask, sell if below the bid, pass if the quote contains fair. Size 1, 5 or 10 shares.</li>
            <li><b>Memorise & settle.</b> The cards flash for a few seconds, then hide. Compute (sum − price) × shares if long, reverse if short, and enter it exactly. If you passed, enter the sum instead.</li>
            <li><b>Session.</b> Bankroll 500, {nRounds} rounds. Score = PnL/10 + 2 per exact settlement.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div className="field">
              <label>Reveal time</label>
              <select value={preset} onChange={(e) => setPreset(e.target.value)}>
                {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{k} — {v.reveal}s</option>)}
              </select>
            </div>
            <div className="field">
              <label>Rounds</label>
              <select value={nRounds} onChange={(e) => setNRounds(Number(e.target.value))}>
                <option value={5}>5</option><option value={8}>8</option><option value={10}>10</option>
              </select>
            </div>
            <div className="field">
              <label>Cards per round</label>
              <select value={nCards} onChange={(e) => setNCards(Number(e.target.value))}>
                <option value={3}>3 cards</option><option value={4}>4 cards</option><option value={5}>5 cards</option>
              </select>
            </div>
            <div className="field">
              <label>Deck EV helper</label>
              <select value={showEV ? "y" : "n"} onChange={(e) => setShowEV(e.target.value === "y")}>
                <option value="y">Shown (standard)</option>
                <option value="n">Hidden — track it yourself (hard)</option>
              </select>
            </div>
            <div className="field">
              <label>Ace value</label>
              <select value={aceHigh ? "14" : "1"} onChange={(e) => setAceHigh(e.target.value === "14")}>
                <option value="1">Ace = 1 (fair sum starts at 21)</option>
                <option value="14">Ace = 14 (fair sum starts at 24)</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={startSession}>Start session</button>
        </div>
      )}

      {phase !== "setup" && market && (
        <p className="sub num" style={{ marginTop: 14 }}>
          Round {Math.min(round, nRounds)}/{nRounds} · Bankroll <b>{bank}</b> · Cards left <b>{deck.length}</b> {showEV && <> · Deck EV <b>{deckEV.toFixed(2)}</b></>}
        </p>
      )}

      {(phase === "quote" || phase === "reveal" || phase === "settle") && market && (
        <>
          <div className="cardsrow">
            {cards.map((c, i) => <Card key={i} c={c} hidden={phase !== "reveal"} />)}
          </div>
          <div className="quoteboard">
            <div className="quotecell bid"><div className="label">Bid</div><div className="val">{market.bid}</div></div>
            <div className="quotecell ask"><div className="label">Ask</div><div className="val">{market.ask}</div></div>
          </div>

          {phase === "quote" && (
            <>
              <div className="btnrow">
                {[1, 5, 10].map((s) => <button key={s} className={"btn" + (shares === s ? " primary" : "")} onClick={() => setShares(s)}>{s} share{s > 1 ? "s" : ""}</button>)}
              </div>
              <div className="btnrow">
                <button className="btn buy" onClick={() => act("buy")}>Buy {shares} @ {market.ask}</button>
                <button className="btn sell" onClick={() => act("sell")}>Sell {shares} @ {market.bid}</button>
                <button className="btn" onClick={() => act("pass")}>No trade</button>
              </div>
            </>
          )}

          {phase === "reveal" && (
            <>
              <div className="timerbar"><div style={{ width: `${(timeLeft / cfg.reveal) * 100}%` }} /></div>
              <p className="sub">Memorise — {timeLeft.toFixed(1)}s</p>
            </>
          )}

          {phase === "settle" && trade && (
            <div className="panel">
              <div className="field">
                <label>{trade.side === "pass" ? "You passed. Enter the total sum." : `Your PnL (${trade.side} ${trade.sh} @ ${trade.px})`}</label>
                <input autoFocus value={pnlInput} onChange={(e) => setPnlInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitSettle()} />
              </div>
              <button className="btn primary" onClick={submitSettle}>Submit settlement</button>
            </div>
          )}
        </>
      )}

      {(phase === "result" || phase === "done") && result && (
        <div className="panel">
          <div className="result-big">
            Sum = {result.sum}
            {trade.side !== "pass" && <span className={result.truePnl >= 0 ? " pnl-up" : " pnl-down"}>{"  "}{result.truePnl >= 0 ? "+" : ""}{result.truePnl}</span>}
          </div>
          <p className="sub">Settlement {result.ok ? "✅ exact" : `❌ (correct: ${result.target})`}</p>
          {phase === "result" && <button className="btn primary" onClick={() => { setRound(round + 1); dealRound(deck); }}>Next round</button>}
          {phase === "done" && (
            <>
              <p className="sub">Session over. Bankroll <span className="num">{bank}</span> · exact settlements {exact}/{nRounds}</p>
              <button className="btn primary" onClick={() => setPhase("setup")}>New session</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
