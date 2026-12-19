import React, { useEffect, useRef, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

// Engine constants: each real second = 12 game seconds; 4 quarters × 12 game-minutes.
const Q_GAME_S = 720;
const SPREADS = { gameTotal: 1, qTotal: 2, teamTotal: 2, absDiff: 2 };

const TEAM_POOL = ["Lions", "Tigers", "Falcons", "Sharks", "Wolves", "Comets", "Titans", "Vipers", "Ravens", "Bulls", "Eagles", "Panthers"];

function newTeam(name) {
  return {
    name,
    strength: randInt(60, 100),
    p3: 0.30 + Math.random() * 0.12, // 3PT precision
    p2: 0.44 + Math.random() * 0.14, // 2PT precision
    pft: 0.72 + Math.random() * 0.12, // FT precision
    fitness: 100,
    score: 0,
    qScores: [0, 0, 0, 0]
  };
}

function attemptShot(team) {
  const roll = Math.random();
  const fitF = 0.55 + 0.45 * (team.fitness / 100); // fatigue drags precision
  if (roll < 0.25) return Math.random() < team.p3 * fitF ? 3 : 0;
  if (roll < 0.80) return Math.random() < team.p2 * fitF ? 2 : 0;
  return (Math.random() < team.pft * fitF ? 1 : 0) + (Math.random() < team.pft * fitF ? 1 : 0);
}

export default function Basketball() {
  const [phase, setPhase] = useState("setup");
  const [hard, setHard] = useState(false);
  const [pace, setPace] = useState(60);
  const [showRules, setShowRules] = useState(false);
  const [, force] = useState(0);
  const S = useRef(null); // simulation state lives in a ref; UI re-renders each tick
  const timerRef = useRef(null);

  function initSim() {
    const i = randInt(0, TEAM_POOL.length - 1);
    let j = randInt(0, TEAM_POOL.length - 1);
    while (j === i) j = randInt(0, TEAM_POOL.length - 1);
    S.current = {
      A: newTeam(TEAM_POOL[i]),
      B: newTeam(TEAM_POOL[j]),
      quarter: 1,
      tick: 0,
      tpq: pace,
      possession: "A",
      markets: {}, // id → {label, quote:{bid,ask}, pos, cash, lots, settled, settle}
      pnlRealised: 0,
      log: []
    };
    const m = S.current.markets;
    m.gameTotal = { label: "Game Total", spread: SPREADS.gameTotal };
    m.q1 = { label: "Q1 Total", spread: SPREADS.qTotal };
    m.q2 = { label: "Q2 Total", spread: SPREADS.qTotal };
    m.q3 = { label: "Q3 Total", spread: SPREADS.qTotal };
    m.q4 = { label: "Q4 Total", spread: SPREADS.qTotal };
    m.teamA = { label: `${S.current.A.name} Total`, spread: SPREADS.teamTotal };
    m.teamB = { label: `${S.current.B.name} Total`, spread: SPREADS.teamTotal };
    m.absDiff = { label: "Absolute Difference", spread: SPREADS.absDiff };
    for (const k of Object.keys(m)) Object.assign(m[k], { pos: 0, cash: 0, lots: 0, settled: false, settle: null, quote: null });
  }

  // Model projections drive quotes; noise keeps them imperfect
  function project(sim, id) {
    const total = sim.A.score + sim.B.score;
    const gamePlayed = (sim.quarter - 1) * sim.tpq + sim.tick;
    const gameLeft = 4 * sim.tpq - gamePlayed;
    const rate = gamePlayed > 20 ? total / gamePlayed : 1.05; // pts per tick baseline
    const noise = () => 1 + (Math.random() * 0.06 - 0.03);
    if (id === "gameTotal") return (total + rate * gameLeft) * noise();
    if (id.startsWith("q")) {
      const q = Number(id[1]);
      const qTot = sim.A.qScores[q - 1] + sim.B.qScores[q - 1];
      if (q < sim.quarter) return qTot;
      const qTickLeft = q === sim.quarter ? sim.tpq - sim.tick : sim.tpq;
      return (qTot + rate * qTickLeft) * noise();
    }
    if (id === "teamA") return (sim.A.score + (rate * gameLeft) * (sim.A.strength / (sim.A.strength + sim.B.strength))) * noise();
    if (id === "teamB") return (sim.B.score + (rate * gameLeft) * (sim.B.strength / (sim.A.strength + sim.B.strength))) * noise();
    if (id === "absDiff") {
      const d = Math.abs(sim.A.score - sim.B.score);
      return Math.max(1, d + (Math.random() * 6 - 2));
    }
    return 0;
  }

  function marketOpen(sim, id) {
    if (sim.markets[id].settled) return false;
    if (id.startsWith("q")) return Number(id[1]) === sim.quarter; // quarter markets trade only during their quarter
    return true;
  }

  function refreshQuotes(sim) {
    for (const id of Object.keys(sim.markets)) {
      const m = sim.markets[id];
      if (!marketOpen(sim, id)) { m.quote = null; continue; }
      const mid = project(sim, id);
      m.quote = { bid: Math.round((mid - m.spread) * 10) / 10, ask: Math.round((mid + m.spread) * 10) / 10 };
    }
  }

  function settleMarket(sim, id, value) {
    const m = sim.markets[id];
    if (m.settled) return;
    m.settled = true;
    m.settle = value;
    const pnl = m.pos * value + m.cash;
    sim.pnlRealised += pnl;
    sim.log.unshift(`${m.label} settles @ ${value} → ${pnl >= 0 ? "+" : ""}${Math.round(pnl * 10) / 10}`);
  }

  function tick() {
    const sim = S.current;
    // Possession recalculated from strength × fitness with randomness
    const wA = sim.A.strength * (0.5 + sim.A.fitness / 200) * (0.8 + Math.random() * 0.4);
    const wB = sim.B.strength * (0.5 + sim.B.fitness / 200) * (0.8 + Math.random() * 0.4);
    sim.possession = wA >= wB ? "A" : "B";
    const off = sim[sim.possession];
    // Roughly one shot attempt every 8–12 game seconds → ~1 per tick
    if (Math.random() < 0.85) {
      const pts = attemptShot(off);
      if (pts > 0) {
        off.score += pts;
        off.qScores[sim.quarter - 1] += pts;
      }
    }
    // Fatigue: possession tires you faster
    sim.A.fitness = Math.max(40, sim.A.fitness - (sim.possession === "A" ? 0.22 : 0.12));
    sim.B.fitness = Math.max(40, sim.B.fitness - (sim.possession === "B" ? 0.22 : 0.12));

    sim.tick += 1;
    if (sim.tick % 2 === 0) refreshQuotes(sim);

    if (sim.tick >= sim.tpq) {
      // Quarter ends → settle that quarter's total
      settleMarket(sim, `q${sim.quarter}`, sim.A.qScores[sim.quarter - 1] + sim.B.qScores[sim.quarter - 1]);
      if (sim.quarter >= 4) {
        finishGame(sim);
        return;
      }
      sim.quarter += 1;
      sim.tick = 0;
    }
    force((x) => x + 1);
  }

  function finishGame(sim) {
    clearInterval(timerRef.current);
    settleMarket(sim, "gameTotal", sim.A.score + sim.B.score);
    settleMarket(sim, "teamA", sim.A.score);
    settleMarket(sim, "teamB", sim.B.score);
    settleMarket(sim, "absDiff", Math.abs(sim.A.score - sim.B.score));
    const score = Math.round(sim.pnlRealised * 10) / 10;
    recordSession("Basketball", score, { final: `${sim.A.score}-${sim.B.score}` });
    setPhase("done");
    force((x) => x + 1);
  }

  function start() {
    initSim();
    refreshQuotes(S.current);
    setPhase("run");
    clearInterval(timerRef.current);
    timerRef.current = setInterval(tick, 1000);
  }

  useEffect(() => () => clearInterval(timerRef.current), []);

  function trade(id, side) {
    const sim = S.current;
    const m = sim.markets[id];
    if (!m.quote || m.settled) return;
    const px = side === "buy" ? m.quote.ask : m.quote.bid;
    m.pos += side === "buy" ? 1 : -1;
    m.cash += side === "buy" ? -px : px;
    m.lots += 1;
    sim.log.unshift(`${side === "buy" ? "Bought" : "Sold"} ${m.label} @ ${px}`);
    if (hard) sim.log = sim.log.slice(0, 1);
    force((x) => x + 1);
  }

  const sim = S.current;
  const openPnl = sim
    ? Object.values(sim.markets).reduce((a, m) => {
        if (m.settled || !m.quote || m.pos === 0) return a;
        const mid = (m.quote.bid + m.quote.ask) / 2;
        return a + m.pos * mid + m.cash;
      }, 0)
    : 0;

  return (
    <div>
      <h1>🏀 Basketball</h1>
      <p className="sub">A live simulated game with eight markets open at once — read the flow, take positions, hedge across correlated lines.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>The engine.</b> Two teams with hidden strength, shot precision and fitness play 4 quarters (1 real minute each). Possession follows strength × fitness; fatigue drags shooting as the game wears on — holding the ball tires a team faster.</li>
            <li><b>The markets.</b> Game Total, each Quarter Total (tradeable only during that quarter), both Team Totals, and Absolute Difference. Quotes track a projection of the final value and refresh every couple of seconds — they are good, not perfect.</li>
            <li><b>Trade.</b> Buy if you think the settlement lands above the ask, sell if below the bid. One lot per click; positions across many markets at once are the point — hedge Game Total against Team Totals, quarter momentum against the full game.</li>
            <li><b>Settlement.</b> Quarter totals settle at each quarter's end; everything else at the final buzzer. Score = total realised PnL.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="field" style={{ maxWidth: 360 }}>
            <label>Quarter length</label>
            <select value={pace} onChange={(e) => setPace(Number(e.target.value))}>
              <option value={60}>1 minute — standard</option>
              <option value={90}>1.5 minutes — more trading time</option>
              <option value={40}>40 seconds — blitz (hard)</option>
            </select>
          </div>
          <div className="field" style={{ maxWidth: 360 }}>
            <label>Mode</label>
            <select value={hard ? "h" : "n"} onChange={(e) => setHard(e.target.value === "h")}>
              <option value="n">Standard — positions and PnL visible</option>
              <option value="h">Hard — positions and PnL hidden until the final buzzer</option>
            </select>
          </div>
          <button className="btn primary" onClick={start}>Tip-off</button>
        </div>
      )}

      {sim && phase !== "setup" && (
        <>
          <div className="quoteboard" style={{ marginTop: 14 }}>
            <div className="quotecell"><div className="label">{sim.A.name} · fit {Math.round(sim.A.fitness)}%</div><div className="val">{sim.A.score}</div></div>
            <div className="quotecell"><div className="label">Q{sim.quarter} · {Math.max(0, sim.tpq - sim.tick)}s{sim.possession === "A" ? " · ◀ ball" : " · ball ▶"}</div><div className="val" style={{ fontSize: 20 }}>{phase === "done" ? "FINAL" : "LIVE"}</div></div>
            <div className="quotecell"><div className="label">{sim.B.name} · fit {Math.round(sim.B.fitness)}%</div><div className="val">{sim.B.score}</div></div>
          </div>

          {hard && phase === "run" ? (
            <p className="sub num">Hard mode — track your positions and PnL mentally; everything is revealed at the final buzzer.</p>
          ) : (
            <p className="sub num">
              Realised <b className={sim.pnlRealised >= 0 ? "pnl-up" : "pnl-down"}>{sim.pnlRealised >= 0 ? "+" : ""}{Math.round(sim.pnlRealised * 10) / 10}</b>
              {phase === "run" && <> · open (marked to mid) <b className={openPnl >= 0 ? "pnl-up" : "pnl-down"}>{openPnl >= 0 ? "+" : ""}{Math.round(openPnl * 10) / 10}</b></>}
            </p>
          )}

          <table className="log">
            <thead><tr><th>Market</th><th>Bid</th><th>Ask</th><th>Pos</th><th></th><th></th><th>Status</th></tr></thead>
            <tbody>
              {Object.entries(sim.markets).map(([id, m]) => (
                <tr key={id}>
                  <td>{m.label}</td>
                  <td className="num" style={{ color: "var(--up)" }}>{m.quote ? m.quote.bid : "—"}</td>
                  <td className="num" style={{ color: "var(--down)" }}>{m.quote ? m.quote.ask : "—"}</td>
                  <td className="num">{hard && phase === "run" ? "?" : m.pos > 0 ? "+" + m.pos : m.pos}</td>
                  <td><button className="btn buy" disabled={!m.quote || phase !== "run"} onClick={() => trade(id, "buy")} style={{ padding: "5px 10px" }}>Buy</button></td>
                  <td><button className="btn sell" disabled={!m.quote || phase !== "run"} onClick={() => trade(id, "sell")} style={{ padding: "5px 10px" }}>Sell</button></td>
                  <td className="sub">{m.settled ? `settled @ ${m.settle}` : m.quote ? "open" : "closed"}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {sim.log.length > 0 && (
            <div className="panel" style={{ marginTop: 12 }}>
              {sim.log.slice(0, 6).map((l, i) => <div key={i} style={{ padding: "3px 0", fontSize: 13 }}>{l}</div>)}
            </div>
          )}

          {phase === "done" && (
            <div className="panel" style={{ marginTop: 12 }}>
              <div className="result-big">
                {sim.A.score} – {sim.B.score}
                <span className={sim.pnlRealised >= 0 ? " pnl-up" : " pnl-down"}>{"  "}{sim.pnlRealised >= 0 ? "+" : ""}{Math.round(sim.pnlRealised * 10) / 10}</span>
              </div>
              <button className="btn primary" onClick={start}>New game</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
