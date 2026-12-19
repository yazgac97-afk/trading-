import React, { useEffect, useRef, useState } from "react";
import { freshDeck, randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

const DIE_SD = 1.708; // SD of one fair die

function Die({ v, hidden }) {
  return <div className={"pcard" + (hidden ? " back" : "")} style={{ width: 64, height: 64, fontSize: 30 }}>{hidden ? "?" : ["⚀","⚁","⚂","⚃","⚄","⚅"][v - 1]}</div>;
}
function CardV({ c, hidden }) {
  if (hidden) return <div className="pcard back" style={{ width: 64, height: 92 }}>?</div>;
  return <div className={"pcard" + (c.red ? " red" : "")} style={{ width: 64, height: 92, fontSize: 22 }}>{c.r}<span className="suit">{c.suit}</span></div>;
}

export default function DiceCards() {
  const [nCards, setNCards] = useState(1);
  const [revealS, setRevealS] = useState(5);
  const [nRounds, setNRounds] = useState(4);
  const [nDice, setNDice] = useState(2);
  const [phase, setPhase] = useState("setup"); // setup → tech → quote → reveal → settle → result → done
  const [showRules, setShowRules] = useState(false);
  const [deck, setDeck] = useState(freshDeck());
  const [round, setRound] = useState(1);
  const [bank, setBank] = useState(500000);
  const [cards, setCards] = useState([]);
  const [dice, setDice] = useState([]);
  const [market, setMarket] = useState(null);
  const [shares, setShares] = useState(1);
  const [trade, setTrade] = useState(null);
  const [techAns, setTechAns] = useState("");
  const [techInfo, setTechInfo] = useState(null);
  const [pnlInput, setPnlInput] = useState("");
  const [result, setResult] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef(null);

  const deckEV = deck.length ? deck.reduce((a, c) => a + c.v, 0) / deck.length : 7;

  function startSession() {
    setDeck(freshDeck());
    setRound(1);
    setBank(500000);
    setResult(null);
    beginRound(freshDeck());
  }

  function beginRound(useDeck) {
    // Draw without replacement — the deck shifts across rounds
    const pool = [...useDeck];
    const cs = [];
    for (let i = 0; i < nCards; i++) cs.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    const ds = Array.from({ length: nDice }, () => randInt(1, 6));
    const evCards = cs.length ? Math.pow(useDeck.reduce((a, c) => a + c.v, 0) / useDeck.length, 1) : 1;
    // Fair value of the product = E[card]^nCards approx (independent draws small effect) × 3.5^nDice
    const fair = Math.pow(useDeck.reduce((a, c) => a + c.v, 0) / useDeck.length, nCards) * Math.pow(3.5, nDice);
    const noiseFactor = 1 + (Math.random() * 0.5 - 0.25);
    const mid = fair * noiseFactor;
    const half = fair * (0.04 + Math.random() * 0.06);
    setDeck(pool);
    setCards(cs);
    setDice(ds);
    setMarket({ bid: Math.round(mid - half), ask: Math.round(mid + half), fair: Math.round(fair * 10) / 10 });
    setTrade(null);
    setShares(1);
    setPnlInput("");
    setTechAns("");
    // Pre-round technical: expected product using the current deck EV
    setTechInfo({ q: `Warm-up: what is the fair value of the product? (E[card] on the remaining deck is ${(useDeck.reduce((a, c) => a + c.v, 0) / useDeck.length).toFixed(2)}, E[die] = 3.5, one die's SD ≈ ${DIE_SD})`, ans: fair });
    setPhase("tech");
  }

  function submitTech() {
    const v = parseFloat(techAns);
    const ok = Number.isFinite(v) && Math.abs(v - techInfo.ans) / techInfo.ans < 0.1;
    setTechInfo({ ...techInfo, ok });
    setPhase("quote");
  }

  function doTrade(side) {
    setTrade({ side, px: side === "buy" ? market.ask : market.bid, sh: shares });
    setTimeLeft(revealS);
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
    const product = [...cards.map((c) => c.v), ...dice].reduce((a, b) => a * b, 1);
    let truePnl = 0;
    if (trade) truePnl = (trade.side === "buy" ? product - trade.px : trade.px - product) * trade.sh;
    const answer = parseFloat(pnlInput);
    const ok = Number.isFinite(answer) && Math.abs(answer - truePnl) < 0.001;
    const newBank = bank + truePnl;
    setBank(newBank);
    setResult({ product, truePnl, ok });
    if (round >= nRounds) {
      const score = Math.round((newBank - 500000) / 100) / 10; // scale for the chart
      recordSession("Dice and Cards", score, { nCards, nDice, finalBank: newBank });
      setPhase("done");
    } else {
      setPhase("result");
    }
  }

  return (
    <div>
      <h1>🎲 Dice and Cards</h1>
      <p className="sub">A two-sided market on the product of hidden cards and dice. Price it, size it, settle it from memory.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Warm-up.</b> Each round starts with a quick fair-value question so you anchor before trading.</li>
            <li><b>Read the market.</b> Cards and dice sit face down; the market quotes bid/ask on the product of all values. Fair value ≈ E[card]^(#cards) × 3.5^(#dice) — and E[card] drifts as the deck depletes, because cards are not replaced between rounds.</li>
            <li><b>Trade and size.</b> Buy if fair is above the ask, sell if below the bid. Choose 1, 5 or 10 shares to match your conviction.</li>
            <li><b>Reveal and settle.</b> Everything flashes up for {revealS} seconds, then hides. Compute your PnL from memory — (product − price) × shares if long, reverse if short — and submit exactly.</li>
            <li><b>Session.</b> Bankroll starts at 500,000 points, {nRounds} rounds. Score = PnL / 1000.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div className="field"><label>Cards</label>
              <select value={nCards} onChange={(e) => setNCards(Number(e.target.value))}><option value={1}>1</option><option value={2}>2</option></select>
            </div>
            <div className="field"><label>Dice</label>
              <select value={nDice} onChange={(e) => setNDice(Number(e.target.value))}><option value={1}>1</option><option value={2}>2</option></select>
            </div>
            <div className="field"><label>Rounds</label>
              <select value={nRounds} onChange={(e) => setNRounds(Number(e.target.value))}>
                <option value={4}>4</option><option value={6}>6</option><option value={8}>8</option>
              </select>
            </div>
            <div className="field"><label>Reveal time</label>
              <select value={revealS} onChange={(e) => setRevealS(Number(e.target.value))}>
                <option value={5}>5s — standard</option><option value={3}>3s — hard</option><option value={2}>2s — expert</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={startSession}>Start session</button>
        </div>
      )}

      {phase !== "setup" && (
        <p className="sub num" style={{ marginTop: 14 }}>Round {Math.min(round, nRounds)}/{nRounds} · Bankroll <b>{bank.toLocaleString("en-US")}</b> · Deck EV <b>{deckEV.toFixed(2)}</b></p>
      )}

      {phase === "tech" && techInfo && (
        <div className="panel">
          <p style={{ marginTop: 0 }}>{techInfo.q}</p>
          <div className="field" style={{ maxWidth: 240 }}>
            <input autoFocus value={techAns} onChange={(e) => setTechAns(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitTech()} placeholder="fair value" />
          </div>
          <button className="btn primary" onClick={submitTech}>Lock answer</button>
        </div>
      )}

      {(phase === "quote" || phase === "reveal" || phase === "settle") && market && (
        <>
          {techInfo?.ok !== undefined && phase === "quote" && (
            <p className="sub">Warm-up: {techInfo.ok ? "✅ within 10%" : `❌ fair ≈ ${techInfo.ans.toFixed(1)}`}</p>
          )}
          <div className="cardsrow">
            {cards.map((c, i) => <CardV key={"c" + i} c={c} hidden={phase !== "reveal"} />)}
            {dice.map((d, i) => <Die key={"d" + i} v={d} hidden={phase !== "reveal"} />)}
          </div>
          <div className="quoteboard">
            <div className="quotecell bid"><div className="label">Bid</div><div className="val">{market.bid}</div></div>
            <div className="quotecell ask"><div className="label">Ask</div><div className="val">{market.ask}</div></div>
          </div>

          {phase === "quote" && (
            <>
              <div className="btnrow">
                {[1, 5, 10].map((s) => (
                  <button key={s} className={"btn" + (shares === s ? " primary" : "")} onClick={() => setShares(s)}>{s} share{s > 1 ? "s" : ""}</button>
                ))}
              </div>
              <div className="btnrow">
                <button className="btn buy" onClick={() => doTrade("buy")}>Buy {shares} @ {market.ask}</button>
                <button className="btn sell" onClick={() => doTrade("sell")}>Sell {shares} @ {market.bid}</button>
              </div>
            </>
          )}

          {phase === "reveal" && (
            <>
              <div className="timerbar"><div style={{ width: `${(timeLeft / revealS) * 100}%` }} /></div>
              <p className="sub">Memorise — {timeLeft.toFixed(1)}s</p>
            </>
          )}

          {phase === "settle" && trade && (
            <div className="panel">
              <div className="field">
                <label>Your PnL ({trade.side} {trade.sh} @ {trade.px})</label>
                <input autoFocus value={pnlInput} onChange={(e) => setPnlInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitSettle()} placeholder="e.g. -120" />
              </div>
              <button className="btn primary" onClick={submitSettle}>Submit settlement</button>
            </div>
          )}
        </>
      )}

      {(phase === "result" || phase === "done") && result && (
        <div className="panel">
          <div className="result-big">
            Product = {result.product}
            <span className={result.truePnl >= 0 ? " pnl-up" : " pnl-down"}>{"  "}{result.truePnl >= 0 ? "+" : ""}{result.truePnl}</span>
          </div>
          <p className="sub">Settlement {result.ok ? "✅ exact" : `❌ (correct: ${result.truePnl})`}</p>
          {phase === "result" && <button className="btn primary" onClick={() => { setRound(round + 1); beginRound(deck); }}>Next round</button>}
          {phase === "done" && (
            <>
              <p className="sub">Session over. Final bankroll <span className="num">{bank.toLocaleString("en-US")}</span></p>
              <button className="btn primary" onClick={startSession}>New session</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
