import React, { useEffect, useRef, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";


const EVENTS = [
  { id: "none", banner: null },
  { id: "apple2x", banner: "🍎 Apple inflation — every apple counts double this period" },
  { id: "orange2x", banner: "🍊 Orange inflation — every orange counts double this period" },
  { id: "appleHalf", banner: "🍎 Apple deflation — apples count half this period (round up)" },
  { id: "orangeHalf", banner: "🍊 Orange deflation — oranges count half this period (round up)" },
  { id: "bagAdrop", banner: "🧺 Bag A spoilage — Bag A is worthless this period" },
  { id: "bagBdrop", banner: "🧺 Bag B spoilage — Bag B is worthless this period" }
];

function makeBags(maxN) {
  return {
    A: { apples: randInt(2, maxN), oranges: randInt(2, maxN) },
    B: { apples: randInt(2, maxN), oranges: randInt(2, maxN) }
  };
}

function fairValue(bags, evId) {
  let aA = bags.A.apples, oA = bags.A.oranges, aB = bags.B.apples, oB = bags.B.oranges;
  if (evId === "bagAdrop") { aA = 0; oA = 0; }
  if (evId === "bagBdrop") { aB = 0; oB = 0; }
  let apples = aA + aB, oranges = oA + oB;
  if (evId === "apple2x") apples *= 2;
  if (evId === "orange2x") oranges *= 2;
  if (evId === "appleHalf") apples = Math.ceil(apples / 2);
  if (evId === "orangeHalf") oranges = Math.ceil(oranges / 2);
  return apples * oranges;
}

export default function FruitMarket() {
  const [phase, setPhase] = useState("setup");
  const [showRules, setShowRules] = useState(false);
  const [sessionS, setSessionS] = useState(120);
  const [refreshS, setRefreshS] = useState(15);
  const [maxN, setMaxN] = useState(9);
  const [bags, setBags] = useState(makeBags(9));
  const [ev, setEv] = useState(EVENTS[0]);
  const [market, setMarket] = useState(null);
  const [shares, setShares] = useState(1);
  const [pnl, setPnl] = useState(0);
  const [nTrades, setNTrades] = useState(0);
  const [log, setLog] = useState([]);
  const [timeLeft, setTimeLeft] = useState(sessionS);
  const [periodLeft, setPeriodLeft] = useState(refreshS);
  const stateRef = useRef({});
  stateRef.current = { bags, ev, market, pnl, nTrades };
  const timerRef = useRef(null);

  function rollMarket(b, e) {
    const fair = fairValue(b, e.id);
    const err = fair * (Math.random() * 0.3 - 0.15); // mid can be off up to ±15%
    const half = Math.max(2, Math.round(fair * 0.03));
    const mid = Math.round(fair + err);
    return { bid: mid - half, ask: mid + half, fair };
  }

  function newPeriod() {
    const b = makeBags(maxN);
    const e = Math.random() < 0.35 ? EVENTS[randInt(1, EVENTS.length - 1)] : EVENTS[0];
    setBags(b);
    setEv(e);
    setMarket(rollMarket(b, e));
    setPeriodLeft(refreshS);
  }

  function start() {
    setPnl(0);
    setNTrades(0);
    setLog([]);
    setTimeLeft(sessionS);
    newPeriod();
    setPhase("run");
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          const s = stateRef.current;
          recordSession("Fruit Market", Math.round(s.pnl * 10) / 10, { trades: s.nTrades });
          setPhase("done");
          return 0;
        }
        return t - 1;
      });
      setPeriodLeft((p) => {
        if (p <= 1) { newPeriod(); return refreshS; }
        return p;
      });
    }, 1000);
  }

  useEffect(() => () => clearInterval(timerRef.current), []);

  function trade(side) {
    const { market: m, bags: b, ev: e } = stateRef.current;
    if (!m) return;
    const fair = fairValue(b, e.id);
    const px = side === "buy" ? m.ask : m.bid;
    const edge = (side === "buy" ? fair - px : px - fair) * shares;
    setPnl((p) => Math.round((p + edge) * 10) / 10);
    setNTrades((n) => n + 1);
    setLog((l) => [{ side, px, fair, edge: Math.round(edge * 10) / 10 }, ...l].slice(0, 6));
    // Your fill moves the market most of the way to fair — the edge decays after the first hit
    const half = Math.max(1, Math.round(fair * 0.03));
    const newMid = Math.round(px + (fair - px) * 0.85);
    setMarket({ bid: newMid - half, ask: newMid + half, fair });
  }

  return (
    <div>
      <h1>🍎 Fruit Market</h1>
      <p className="sub">Recount, recompute the cross-product, hit the wrong side of the quote — before the bags change again.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Value the basket.</b> Two bags of apples and oranges. Fair value = (total apples) × (total oranges) across both bags. Recount every period.</li>
            <li><b>Watch for events.</b> A banner can double a fruit or wipe out a bag for the current period — apply it to the counts before you price.</li>
            <li><b>Trade the error.</b> The quoted market is often off fair. Buy the ask if it's below fair, sell the bid if it's above, pass when it's tight. Size 1, 5 or 10.</li>
            <li><b>Edge decays.</b> Your fill drags the quote most of the way to fair, so the first correct trade in each period captures most of the value. Speed and accuracy are the whole game.</li>
            <li><b>Session.</b> Bags and quotes refresh every {refreshS}s for {sessionS / 60} minutes. Score = accumulated edge.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div className="field">
              <label>Period length</label>
              <select value={refreshS} onChange={(e) => setRefreshS(Number(e.target.value))}>
                <option value={15}>15s — standard</option><option value={10}>10s — hard</option><option value={7}>7s — expert</option>
              </select>
            </div>
            <div className="field">
              <label>Session length</label>
              <select value={sessionS} onChange={(e) => setSessionS(Number(e.target.value))}>
                <option value={120}>2 minutes</option><option value={180}>3 minutes</option><option value={300}>5 minutes</option>
              </select>
            </div>
            <div className="field">
              <label>Bag size</label>
              <select value={maxN} onChange={(e) => setMaxN(Number(e.target.value))}>
                <option value={9}>Up to 9 of each fruit</option>
                <option value={15}>Up to 15 — bigger products (hard)</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Open the market</button>
        </div>
      )}

      {phase === "run" && market && (
        <>
          <p className="sub num" style={{ marginTop: 14 }}>
            ⏱ {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")} · period rolls in <b>{periodLeft}s</b> · PnL{" "}
            <b className={pnl >= 0 ? "pnl-up" : "pnl-down"}>{pnl >= 0 ? "+" : ""}{pnl}</b> · trades <b>{nTrades}</b>
          </p>

          {ev.banner && <div className="panel" style={{ borderColor: "var(--amber)", marginBottom: 12 }}>{ev.banner}</div>}

          <div className="grid cols-2" style={{ marginBottom: 12 }}>
            <div className="panel">
              <h2 style={{ marginTop: 0 }}>Bag A</h2>
              <p className="num" style={{ fontSize: 20, margin: 0 }}>🍎 × {bags.A.apples}   🍊 × {bags.A.oranges}</p>
            </div>
            <div className="panel">
              <h2 style={{ marginTop: 0 }}>Bag B</h2>
              <p className="num" style={{ fontSize: 20, margin: 0 }}>🍎 × {bags.B.apples}   🍊 × {bags.B.oranges}</p>
            </div>
          </div>

          <div className="quoteboard">
            <div className="quotecell bid"><div className="label">Bid</div><div className="val">{market.bid}</div></div>
            <div className="quotecell ask"><div className="label">Ask</div><div className="val">{market.ask}</div></div>
          </div>

          <div className="btnrow">
            {[1, 5, 10].map((s) => (
              <button key={s} className={"btn" + (shares === s ? " primary" : "")} onClick={() => setShares(s)}>{s}</button>
            ))}
            <button className="btn buy" onClick={() => trade("buy")}>Buy @ {market.ask}</button>
            <button className="btn sell" onClick={() => trade("sell")}>Sell @ {market.bid}</button>
          </div>

          {log.length > 0 && (
            <table className="log">
              <thead><tr><th>Side</th><th>Price</th><th>Fair</th><th>Edge</th></tr></thead>
              <tbody>
                {log.map((l, i) => (
                  <tr key={i}>
                    <td>{l.side}</td>
                    <td className="num">{l.px}</td>
                    <td className="num">{l.fair}</td>
                    <td className={"num " + (l.edge >= 0 ? "pnl-up" : "pnl-down")}>{l.edge >= 0 ? "+" : ""}{l.edge}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {phase === "done" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">
            <span className={pnl >= 0 ? "pnl-up" : "pnl-down"}>{pnl >= 0 ? "+" : ""}{pnl}</span>
          </div>
          <p className="sub">{nTrades} trades in {sessionS / 60} minutes.</p>
          <button className="btn primary" onClick={start}>Run it back</button>
        </div>
      )}
    </div>
  );
}
