import React, { useState } from "react";
import { recordSession } from "../lib/stats.js";

// Original question bank. Values are approximate reference figures used as settlement.
const QUESTIONS = [
  { q: "Height of the Eiffel Tower incl. antennas (metres)", v: 330, unit: "m" },
  { q: "Height of Mount Everest (metres)", v: 8849, unit: "m" },
  { q: "Length of a marathon (kilometres)", v: 42.2, unit: "km" },
  { q: "Number of keys on a standard piano", v: 88, unit: "keys" },
  { q: "Number of bones in the adult human body", v: 206, unit: "bones" },
  { q: "Speed of sound in air at ~20°C (m/s)", v: 343, unit: "m/s" },
  { q: "Number of member states of the United Nations", v: 193, unit: "" },
  { q: "Average Earth–Moon distance (thousand km)", v: 384, unit: "k km" },
  { q: "Days in a year on Mars (Earth days, approx.)", v: 687, unit: "days" },
  { q: "Number of elements in the periodic table", v: 118, unit: "" },
  { q: "Litres in a US oil barrel (approx.)", v: 159, unit: "L" },
  { q: "Time zones spanned by Russia", v: 11, unit: "" },
  { q: "Storeys of the Empire State Building", v: 102, unit: "floors" },
  { q: "Approximate length of the Bosphorus (km)", v: 30, unit: "km" },
  { q: "Length of the Panama Canal (km, approx.)", v: 82, unit: "km" },
  { q: "Boiling point of water at sea level (°F)", v: 212, unit: "°F" },
  { q: "Approximate number of hairs on a human head (thousands)", v: 100, unit: "k" },
  { q: "Weight of an adult male African elephant (kg, approx.)", v: 6000, unit: "kg" },
  { q: "Number of islands in Indonesia (approx., thousands)", v: 17, unit: "k" },
  { q: "Length of the Amazon River (km, approx.)", v: 6400, unit: "km" },
  { q: "Length of the Nile (km, approx.)", v: 6650, unit: "km" },
  { q: "Height of the Burj Khalifa (metres)", v: 828, unit: "m" },
  { q: "Length of the Titanic (metres)", v: 269, unit: "m" },
  { q: "Wingspan of a Boeing 747-8 (metres, approx.)", v: 68, unit: "m" },
  { q: "Standard length of a football (soccer) pitch (metres)", v: 105, unit: "m" },
  { q: "Length of an Olympic swimming pool (metres)", v: 50, unit: "m" },
  { q: "Speed of light (thousand km per second)", v: 300, unit: "k km/s" },
  { q: "Typical resting adult heart rate (beats per minute)", v: 70, unit: "bpm" },
  { q: "Number of teeth in a full adult set", v: 32, unit: "" },
  { q: "Number of chromosomes in a human cell", v: 46, unit: "" },
  { q: "Blood volume of an average adult (litres)", v: 5, unit: "L" },
  { q: "Steps to the top of the Eiffel Tower (approx.)", v: 1665, unit: "steps" },
  { q: "Height of the Statue of Liberty incl. pedestal (metres)", v: 93, unit: "m" },
  { q: "Height of Mount Kilimanjaro (metres)", v: 5895, unit: "m" },
  { q: "Depth of the Dead Sea shore below sea level (metres)", v: 430, unit: "m" },
  { q: "Maximum depth of the Grand Canyon (metres, approx.)", v: 1800, unit: "m" },
  { q: "Number of squares on a chessboard", v: 64, unit: "" },
  { q: "Number of coloured stickers on a Rubik's cube", v: 54, unit: "" },
  { q: "Holes in a full round of golf", v: 18, unit: "" },
  { q: "Length of a tennis court (metres)", v: 23.8, unit: "m" },
  { q: "Regulation basketball hoop height (metres)", v: 3.05, unit: "m" },
  { q: "Year of the first ascent of Everest", v: 1953, unit: "" },
  { q: "Year of the first Moon landing", v: 1969, unit: "" },
  { q: "Year the Berlin Wall fell", v: 1989, unit: "" },
  { q: "Number of provinces of Türkiye", v: 81, unit: "" },
  { q: "Main span of the 15 Temmuz Şehitler (Bosphorus) Bridge (metres)", v: 1074, unit: "m" },
  { q: "Area of the Sahara (million km², approx.)", v: 9.2, unit: "M km²" },
  { q: "Deepest point of the Mariana Trench (metres, approx.)", v: 10900, unit: "m" },
  { q: "Weight of the Eiffel Tower's iron structure (tonnes, approx.)", v: 7300, unit: "t" },
  { q: "Maximum certified passengers of an Airbus A380", v: 853, unit: "" },
  { q: "Playing cards in a standard deck incl. 2 jokers", v: 54, unit: "" },
  { q: "Number of moons of Mars", v: 2, unit: "" },
  { q: "Number of stations on the Paris Métro (approx.)", v: 300, unit: "" },
  { q: "Freezing point of water (°F)", v: 32, unit: "°F" },
  { q: "Number of strings on a standard guitar", v: 6, unit: "" }
];



export default function MakeMeAMarket() {
  const [phase, setPhase] = useState("setup"); // setup → ci → quoting → technicals → result
  const [showRules, setShowRules] = useState(false);
  const [spreadPct, setSpreadPct] = useState(20);
  const [rounds, setRounds] = useState(3);
  const [sharp, setSharp] = useState(false);
  const [lots, setLots] = useState(1);
  const [question, setQuestion] = useState(null);
  const [ciLow, setCiLow] = useState("");
  const [ciHigh, setCiHigh] = useState("");
  const [ciSaved, setCiSaved] = useState(null);
  const [round, setRound] = useState(1);
  const [bid, setBid] = useState("");
  const [ask, setAsk] = useState("");
  const [trades, setTrades] = useState([]);
  const [log, setLog] = useState([]);
  const [posAns, setPosAns] = useState("");
  const [avgAns, setAvgAns] = useState("");
  const [beAns, setBeAns] = useState("");
  const [result, setResult] = useState(null);

  function start() {
    setQuestion(QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]);
    setCiLow(""); setCiHigh(""); setCiSaved(null);
    setRound(1); setBid(""); setAsk("");
    setTrades([]); setLog([]);
    setPosAns(""); setAvgAns(""); setBeAns("");
    setResult(null);
    setPhase("ci");
  }

  function saveCI() {
    const lo = parseFloat(ciLow), hi = parseFloat(ciHigh);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return;
    setCiSaved({ lo, hi });
    setPhase("quoting");
  }

  function submitQuote() {
    const b = parseFloat(bid), a = parseFloat(ask);
    const q = question;
    if (!Number.isFinite(b) || !Number.isFinite(a)) return;
    if (a <= b) { setLog((l) => [...l, { round, msg: "Ask must be above bid." }]); return; }
    const mid = (a + b) / 2;
    const maxW = (spreadPct / 100) * mid;
    if (a - b > maxW) { setLog((l) => [...l, { round, msg: `Too wide — max spread is ${spreadPct}% of your mid (${maxW.toFixed(1)}).` }]); return; }

    // Informed counterparty with a noisy view of the settlement value
    const view = q.v * (1 + (sharp ? 0.008 : 0.03) * (Math.random() * 2 - 1));
    let entry = null;
    if (view > a) entry = { round, yourSide: "short", price: a, msg: `Counterparty lifts your offer — you sell ${lots} lot(s) @ ${a}.` };
    else if (view < b) entry = { round, yourSide: "long", price: b, msg: `Counterparty hits your bid — you buy ${lots} lot(s) @ ${b}.` };

    if (entry) {
      setTrades((t) => [...t, entry]);
      setLog((l) => [...l, { round, msg: entry.msg }]);
    } else {
      setLog((l) => [...l, { round, msg: "No trade — your market contained their view. Tighten or lean if you want flow." }]);
    }

    if (round >= rounds) setPhase("technicals");
    else setRound(round + 1);
  }

  function submitTechnicals() {
    const q = question;
    const netPos = trades.reduce((a, t) => a + (t.yourSide === "long" ? lots : -lots), 0);
    const avg = trades.length ? trades.reduce((a, t) => a + t.price, 0) / trades.length : 0;
    let pnl = 0;
    for (const t of trades) pnl += (t.yourSide === "long" ? q.v - t.price : t.price - q.v) * lots;
    pnl = Math.round(pnl * 10) / 10;

    // Break-even: the price at which closing your net position makes total PnL zero.
    // cash = sell proceeds − buy costs; closing netPos at P adds netPos × P → BE = −cash / netPos.
    const cash = trades.reduce((a, t) => a + (t.yourSide === "long" ? -t.price : t.price) * lots, 0);
    const be = netPos !== 0 ? -cash / netPos : null;

    const posOk = parseFloat(posAns) === netPos;
    const avgOk = trades.length === 0 ? true : Number.isFinite(parseFloat(avgAns)) && Math.abs(parseFloat(avgAns) - avg) < 0.51;
    const beOk = be === null ? true : Number.isFinite(parseFloat(beAns)) && Math.abs(parseFloat(beAns) - be) < 0.51;
    const ciOk = ciSaved && q.v >= ciSaved.lo && q.v <= ciSaved.hi;

    const score = Math.round((Math.max(-10, Math.min(10, pnl / Math.max(1, q.v * 0.01))) + (posOk ? 2 : 0) + (avgOk ? 1 : 0) + (beOk ? 1 : 0) + (ciOk ? 1 : 0)) * 10) / 10;
    setResult({ pnl, netPos, avg: Math.round(avg * 10) / 10, be: be === null ? null : Math.round(be * 10) / 10, posOk, avgOk, beOk, ciOk, score });
    recordSession("Make Me a Market", score, { q: q.q, pnl, netPos });
    setPhase("result");
  }

  return (
    <div>
      <h1>📊 Make Me a Market</h1>
      <p className="sub">Confidence interval first, then a tight two-way market, then own your position — including the technicals.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Interval.</b> Before quoting, give a 95% confidence interval for the answer. Most people's intervals are far too narrow — if the truth keeps escaping yours, widen up.</li>
            <li><b>Quote.</b> Make a bid/ask no wider than the max spread setting ({spreadPct}% of your mid). A market that never trades is not a market.</li>
            <li><b>Manage.</b> An informed counterparty trades against your quote each round. Getting lifted means you're probably too low — skew the next quote up, and vice versa. Keep your adjustment logic consistent so you can explain it.</li>
            <li><b>Technicals.</b> After {rounds} rounds, state your net position and your average price from memory — exactly like the interviewer will make you do.</li>
            <li><b>Settle.</b> PnL vs the reference value, normalised by its size. Bonuses: +2 correct position, +1 correct average, +1 if the truth was inside your interval.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div className="field">
              <label>Max spread</label>
              <select value={spreadPct} onChange={(e) => setSpreadPct(Number(e.target.value))}>
                <option value={5}>5% — razor (hard)</option>
                <option value={10}>10% — tight</option>
                <option value={20}>20% — standard</option>
                <option value={30}>30% — forgiving</option>
              </select>
            </div>
            <div className="field">
              <label>Rounds</label>
              <select value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
                <option value={3}>3 rounds</option><option value={5}>5 rounds (hard)</option>
              </select>
            </div>
            <div className="field">
              <label>Counterparty</label>
              <select value={sharp ? "s" : "n"} onChange={(e) => setSharp(e.target.value === "s")}>
                <option value="n">Standard — noisy view</option>
                <option value="s">Sharp — near-perfect view (hard)</option>
              </select>
            </div>
            <div className="field">
              <label>Lot size per fill</label>
              <select value={lots} onChange={(e) => setLots(Number(e.target.value))}>
                <option value={1}>1 lot</option><option value={5}>5 lots</option><option value={10}>10 lots</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Draw a question</button>
        </div>
      )}

      {phase === "ci" && question && (
        <div className="panel" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0 }}>{question.q}</h2>
          <p className="sub">Step 1 — your 95% confidence interval</p>
          <div className="grid cols-2">
            <div className="field"><label>Lower bound</label><input autoFocus value={ciLow} onChange={(e) => setCiLow(e.target.value)} /></div>
            <div className="field"><label>Upper bound</label><input value={ciHigh} onChange={(e) => setCiHigh(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveCI()} /></div>
          </div>
          <button className="btn primary" onClick={saveCI}>Lock interval</button>
        </div>
      )}

      {phase === "quoting" && question && (
        <div className="panel" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0 }}>{question.q}</h2>
          <p className="sub">Round {round}/{rounds} · max spread {spreadPct}% of mid · fills are {lots} lot(s)</p>
          <div className="grid cols-2">
            <div className="field"><label>Your bid</label><input value={bid} onChange={(e) => setBid(e.target.value)} /></div>
            <div className="field"><label>Your ask</label><input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitQuote()} /></div>
          </div>
          <button className="btn primary" onClick={submitQuote}>Show market</button>
          {log.length > 0 && (
            <table className="log" style={{ marginTop: 14 }}>
              <thead><tr><th>Round</th><th>Event</th></tr></thead>
              <tbody>{log.map((l, i) => <tr key={i}><td className="num">{l.round}</td><td>{l.msg}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      )}

      {phase === "technicals" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <h2 style={{ marginTop: 0 }}>Technicals — from memory</h2>
          <div className="grid cols-2">
            <div className="field"><label>Your net position in lots (+ long / − short / 0 flat)</label><input autoFocus value={posAns} onChange={(e) => setPosAns(e.target.value)} /></div>
            <div className="field"><label>Your average traded price (0 if no fills)</label><input value={avgAns} onChange={(e) => setAvgAns(e.target.value)} /></div>
          </div>
          <div className="field" style={{ maxWidth: 420 }}>
            <label>Break-even: the price to close your net position and end flat overall (leave blank if flat)</label>
            <input value={beAns} onChange={(e) => setBeAns(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitTechnicals()} />
          </div>
          <button className="btn primary" onClick={submitTechnicals}>Settle</button>
        </div>
      )}

      {phase === "result" && result && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">
            Settles @ <span className="num">{question.v} {question.unit}</span>
            <span className={result.pnl >= 0 ? " pnl-up" : " pnl-down"}>{"  "}PnL {result.pnl >= 0 ? "+" : ""}{result.pnl}</span>
          </div>
          <p className="sub">
            Interval {result.ciOk ? "✅ contained the truth" : "❌ missed"} ·
            Position {result.posOk ? "✅" : `❌ (was ${result.netPos})`} ·
            Avg price {result.avgOk ? "✅" : `❌ (was ${result.avg})`} ·
            {result.be !== null && <> Break-even {result.beOk ? "✅" : `❌ (was ${result.be})`} · </>}
            Score <span className="num">{result.score}</span>
          </p>
          <button className="btn primary" onClick={start}>Next question</button>
        </div>
      )}
    </div>
  );
}
