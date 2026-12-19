import React, { useMemo, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

// Event pool. p = true probability, resolve() simulates the outcome.
const EVENTS = [
  // Two dice
  { cat: "🎲 Dice", label: "Sum of two dice is greater than 7", p: 15 / 36, resolve: (r) => r.d1 + r.d2 > 7 },
  { cat: "🎲 Dice", label: "Sum of two dice is 10 or more", p: 6 / 36, resolve: (r) => r.d1 + r.d2 >= 10 },
  { cat: "🎲 Dice", label: "Sum of two dice is 4 or less", p: 6 / 36, resolve: (r) => r.d1 + r.d2 <= 4 },
  { cat: "🎲 Dice", label: "Both dice show the same number", p: 6 / 36, resolve: (r) => r.d1 === r.d2 },
  { cat: "🎲 Dice", label: "At least one die shows a 6", p: 11 / 36, resolve: (r) => r.d1 === 6 || r.d2 === 6 },
  { cat: "🎲 Dice", label: "At least one die shows a 1", p: 11 / 36, resolve: (r) => r.d1 === 1 || r.d2 === 1 },
  { cat: "🎲 Dice", label: "Sum of two dice is exactly 7", p: 6 / 36, resolve: (r) => r.d1 + r.d2 === 7 },
  { cat: "🎲 Dice", label: "Sum of two dice is even", p: 18 / 36, resolve: (r) => (r.d1 + r.d2) % 2 === 0 },
  { cat: "🎲 Dice", label: "Product of the dice is at least 20", p: 8 / 36, resolve: (r) => r.d1 * r.d2 >= 20 },
  { cat: "🎲 Dice", label: "Product of the dice is odd", p: 9 / 36, resolve: (r) => (r.d1 * r.d2) % 2 === 1 },
  { cat: "🎲 Dice", label: "The dice differ by exactly 1", p: 10 / 36, resolve: (r) => Math.abs(r.d1 - r.d2) === 1 },
  { cat: "🎲 Dice", label: "Both dice show 5 or 6", p: 4 / 36, resolve: (r) => r.d1 >= 5 && r.d2 >= 5 },
  { cat: "🎲 Dice", label: "Sum of two dice is a prime (2,3,5,7,11)", p: 15 / 36, resolve: (r) => [2, 3, 5, 7, 11].includes(r.d1 + r.d2) },
  // Two cards, drawn together from a fresh deck
  { cat: "🃏 Cards", label: "Both cards are the same colour", p: 25 / 51, resolve: (r) => r.c1.red === r.c2.red },
  { cat: "🃏 Cards", label: "Both cards are the same suit", p: 12 / 51, resolve: (r) => r.c1.s === r.c2.s },
  { cat: "🃏 Cards", label: "Both cards are the same rank", p: 3 / 51, resolve: (r) => r.c1.r === r.c2.r },
  { cat: "🃏 Cards", label: "At least one card is a face card (J/Q/K)", p: 1 - (40 / 52) * (39 / 51), resolve: (r) => r.c1.r >= 11 || r.c2.r >= 11 },
  { cat: "🃏 Cards", label: "At least one ace among the two cards", p: 1 - (48 / 52) * (47 / 51), resolve: (r) => r.c1.r === 1 || r.c2.r === 1 },
  { cat: "🃏 Cards", label: "The first card is red", p: 0.5, resolve: (r) => r.c1.red },
  { cat: "🃏 Cards", label: "The first card is a heart", p: 0.25, resolve: (r) => r.c1.s === "♥" },
  { cat: "🃏 Cards", label: "The first card is 10 or higher (10/J/Q/K)", p: 16 / 52, resolve: (r) => r.c1.r >= 10 },
  { cat: "🃏 Cards", label: "Both cards are red", p: 650 / 2652, resolve: (r) => r.c1.red && r.c2.red },
  { cat: "🃏 Cards", label: "Both cards are number cards (2–10)", p: 1260 / 2652, resolve: (r) => r.c1.r >= 2 && r.c1.r <= 10 && r.c2.r >= 2 && r.c2.r <= 10 },
  { cat: "🃏 Cards", label: "The second card outranks the first", p: 24 / 51, resolve: (r) => r.c2.r > r.c1.r },
  { cat: "🃏 Cards", label: "At least one spade among the two cards", p: 1170 / 2652, resolve: (r) => r.c1.s === "♠" || r.c2.s === "♠" },
  // Three coins
  { cat: "🪙 Coins", label: "All three coins show heads", p: 1 / 8, resolve: (r) => r.heads === 3 },
  { cat: "🪙 Coins", label: "All three coins match (all heads or all tails)", p: 2 / 8, resolve: (r) => r.heads === 0 || r.heads === 3 },
  { cat: "🪙 Coins", label: "More heads than tails", p: 4 / 8, resolve: (r) => r.heads >= 2 },
  { cat: "🪙 Coins", label: "Exactly two heads", p: 3 / 8, resolve: (r) => r.heads === 2 },
  { cat: "🪙 Coins", label: "Exactly one head", p: 3 / 8, resolve: (r) => r.heads === 1 },
  { cat: "🪙 Coins", label: "No heads at all", p: 1 / 8, resolve: (r) => r.heads === 0 },
  { cat: "🪙 Coins", label: "At least one head", p: 7 / 8, resolve: (r) => r.heads >= 1 },
  { cat: "🪙 Coins", label: "The coins alternate (HTH or THT)", p: 2 / 8, resolve: (r) => (r.coins[0] !== r.coins[1] && r.coins[1] !== r.coins[2]) },
  { cat: "🪙 Coins", label: "The first coin shows heads", p: 0.5, resolve: (r) => r.coins[0] }
];

const EDGES = {
  Generous: [0.75, 0.6],
  Realistic: [0.85, 0.35],
  Razor: [0.93, 0.16]
};

function drawWorld() {
  const suits = ["♠", "♥", "♦", "♣"];
  // two distinct cards from one deck
  const pick = () => ({ r: randInt(1, 13), s: suits[randInt(0, 3)] });
  const c1 = pick();
  let c2 = pick();
  while (c2.r === c1.r && c2.s === c1.s) c2 = pick();
  c1.red = c1.s === "♥" || c1.s === "♦";
  c2.red = c2.s === "♥" || c2.s === "♦";
  const coins = [Math.random() < 0.5, Math.random() < 0.5, Math.random() < 0.5];
  return {
    d1: randInt(1, 6), d2: randInt(1, 6),
    c1, c2, coins,
    heads: coins.filter(Boolean).length
  };
}

function makeRound(edge, nEv) {
  const picked = [];
  const pool = [...EVENTS];
  while (picked.length < nEv) {
    picked.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
  }
  // House quotes decimal net odds around fair (1-p)/p; edge setting controls how far they stray
  const [lo, span] = EDGES[edge];
  return picked.map((e) => {
    const fair = (1 - e.p) / e.p;
    const odds = Math.max(0.05, fair * (lo + Math.random() * span));
    return { ...e, odds: Math.round(odds * 100) / 100 };
  });
}

export default function ProbBetting() {
  const [phase, setPhase] = useState("setup");
  const [showRules, setShowRules] = useState(false);
  const [balance, setBalance] = useState(1000);
  const [edge, setEdge] = useState("Generous");
  const [rounds, setRounds] = useState(5);
  const [nEv, setNEv] = useState(6);
  const [round, setRound] = useState(1);
  const [events, setEvents] = useState([]);
  const [stakes, setStakes] = useState({});
  const [special, setSpecial] = useState({ insurance: 0, boost: 0 });
  const [lastResult, setLastResult] = useState(null);

  function start() {
    setBalance(1000);
    setRound(1);
    setEvents(makeRound(edge, nEv));
    setStakes({});
    setSpecial({ insurance: 0, boost: 0 });
    setLastResult(null);
    setPhase("play");
  }

  const totalStaked = useMemo(
    () => Object.values(stakes).reduce((a, v) => a + (parseFloat(v) || 0), 0) + (parseFloat(special.insurance) || 0) + (parseFloat(special.boost) || 0),
    [stakes, special]
  );

  function submit() {
    if (totalStaked > balance) return;
    const world = drawWorld();
    let regular = 0;
    const lines = [];
    events.forEach((e, i) => {
      const st = parseFloat(stakes[i]) || 0;
      if (st <= 0) return;
      const won = e.resolve(world);
      const pnl = won ? st * e.odds : -st;
      regular += pnl;
      lines.push({ label: e.label, odds: e.odds, stake: st, won, pnl: Math.round(pnl * 10) / 10, fair: ((1 - e.p) / e.p).toFixed(2), p: e.p });
    });
    // Specials settle on the sign of your regular net: insurance pays 1.2:1 on a net loss, boost 0.9:1 on a net profit
    let specialPnl = 0;
    const ins = parseFloat(special.insurance) || 0;
    const bst = parseFloat(special.boost) || 0;
    if (ins > 0) specialPnl += regular < 0 ? ins * 1.2 : -ins;
    if (bst > 0) specialPnl += regular > 0 ? bst * 0.9 : -bst;

    const net = Math.round((regular + specialPnl) * 10) / 10;
    const newBal = Math.round((balance + net) * 10) / 10;
    setBalance(newBal);
    setLastResult({ world, lines, regular: Math.round(regular * 10) / 10, specialPnl: Math.round(specialPnl * 10) / 10, net });

    if (round >= rounds) {
      const score = Math.round((newBal - 1000) * 10) / 10;
      recordSession("Probability Betting", score, { finalBalance: newBal });
      setPhase("done");
    } else {
      setPhase("result");
    }
  }

  function nextRound() {
    setRound(round + 1);
    setEvents(makeRound(edge, nEv));
    setStakes({});
    setSpecial({ insurance: 0, boost: 0 });
    setLastResult(null);
    setPhase("play");
  }

  const cats = [...new Set(events.map((e) => e.cat))];

  return (
    <div>
      <h1>🪙 Probability Betting</h1>
      <p className="sub">Price every event yourself, bet only where the house is wrong, size with Kelly.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Price every event.</b> Each round shows six events on dice, cards and coins with the house's net odds (X : 1). Convert each quote to an implied probability 1/(X+1) and compare with the true probability you compute.</li>
            <li><b>Bet only with an edge.</b> Stake only where the offered odds beat fair odds (1−p)/p. Skipping bad prices is a position too.</li>
            <li><b>Size with Kelly.</b> With net odds b and win probability p, the Kelly fraction is (bp − (1−p))/b of your balance. Half-Kelly is a sensible real-world default.</li>
            <li><b>Specials.</b> The Put pays 1.2:1 if your regular bets net a loss; the Call pays 0.9:1 if they net a profit. Combined with a large favourable bet they can lock in ranges of guaranteed outcome — do the algebra.</li>
            <li><b>Settle.</b> {rounds} rounds. Score = final balance − 1000.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <p className="sub" style={{ marginTop: 0 }}>Bankroll: <span className="num">1,000</span></p>
          <div className="grid cols-2">
            <div className="field">
              <label>House pricing</label>
              <select value={edge} onChange={(e) => setEdge(e.target.value)}>
                <option value="Generous">Generous — big mispricings</option>
                <option value="Realistic">Realistic — moderate edges (hard)</option>
                <option value="Razor">Razor — tiny edges (expert)</option>
              </select>
            </div>
            <div className="field">
              <label>Events per round</label>
              <select value={nEv} onChange={(e) => setNEv(Number(e.target.value))}>
                <option value={6}>6</option><option value={9}>9</option><option value={12}>12</option>
              </select>
            </div>
            <div className="field">
              <label>Rounds</label>
              <select value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
                <option value={5}>5 rounds</option><option value={8}>8 rounds</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Start session</button>
        </div>
      )}

      {(phase === "play" || phase === "result" || phase === "done") && (
        <p className="sub num" style={{ marginTop: 14 }}>
          Round {Math.min(round, rounds)}/{rounds} · Balance <b>{balance}</b> · Staked <b>{totalStaked || 0}</b>
        </p>
      )}

      {phase === "play" && (
        <>
          {cats.map((cat) => (
            <div className="panel" key={cat} style={{ marginBottom: 12 }}>
              <h2 style={{ marginTop: 0 }}>{cat}</h2>
              {events.map((e, i) =>
                e.cat === cat ? (
                  <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                    <div style={{ flex: 1 }}>{e.label}</div>
                    <span className="tag num">{e.odds} : 1</span>
                    <input
                      style={{ width: 90, background: "var(--bg)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", fontFamily: "var(--mono)" }}
                      placeholder="stake"
                      value={stakes[i] || ""}
                      onChange={(ev) => setStakes({ ...stakes, [i]: ev.target.value })}
                    />
                  </div>
                ) : null
              )}
            </div>
          ))}
          <div className="panel" style={{ marginBottom: 12 }}>
            <h2 style={{ marginTop: 0 }}>⭐ Specials</h2>
            <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0" }}>
              <div style={{ flex: 1 }}>Put option — pays if your regular bets net a loss</div>
              <span className="tag num">1.2 : 1</span>
              <input style={{ width: 90, background: "var(--bg)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", fontFamily: "var(--mono)" }} placeholder="stake" value={special.insurance || ""} onChange={(e) => setSpecial({ ...special, insurance: e.target.value })} />
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0" }}>
              <div style={{ flex: 1 }}>Call option — pays if your regular bets net a profit</div>
              <span className="tag num">0.9 : 1</span>
              <input style={{ width: 90, background: "var(--bg)", color: "var(--text)", border: "1px solid var(--line)", borderRadius: 8, padding: "8px 10px", fontFamily: "var(--mono)" }} placeholder="stake" value={special.boost || ""} onChange={(e) => setSpecial({ ...special, boost: e.target.value })} />
            </div>
          </div>
          <button className="btn primary" disabled={totalStaked > balance} onClick={submit}>
            {totalStaked > balance ? "Staked more than balance" : "Submit bets"}
          </button>
        </>
      )}

      {(phase === "result" || phase === "done") && lastResult && (
        <div className="panel" style={{ marginTop: 4 }}>
          <p className="sub" style={{ marginTop: 0 }}>
            Outcome: dice {lastResult.world.d1}+{lastResult.world.d2} · cards {["A","2","3","4","5","6","7","8","9","10","J","Q","K"][lastResult.world.c1.r - 1]}{lastResult.world.c1.s} {["A","2","3","4","5","6","7","8","9","10","J","Q","K"][lastResult.world.c2.r - 1]}{lastResult.world.c2.s} · {lastResult.world.heads} heads
          </p>
          {lastResult.lines.length > 0 ? (
            <table className="log">
              <thead><tr><th>Bet</th><th>Odds</th><th>Fair</th><th>Stake</th><th>Result</th><th>PnL</th></tr></thead>
              <tbody>
                {lastResult.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.label}</td>
                    <td className="num">{l.odds}</td>
                    <td className="num">{l.fair}</td>
                    <td className="num">{l.stake}</td>
                    <td>{l.won ? "✅" : "❌"}</td>
                    <td className={"num " + (l.pnl >= 0 ? "pnl-up" : "pnl-down")}>{l.pnl >= 0 ? "+" : ""}{l.pnl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="sub">No regular bets placed.</p>
          )}
          <div className="result-big">
            <span className={lastResult.net >= 0 ? "pnl-up" : "pnl-down"}>{lastResult.net >= 0 ? "+" : ""}{lastResult.net}</span>
            <span style={{ fontSize: 15, color: "var(--text-dim)" }}> (specials {lastResult.specialPnl >= 0 ? "+" : ""}{lastResult.specialPnl})</span>
          </div>
          {phase === "result" && <button className="btn primary" onClick={nextRound}>Next round</button>}
          {phase === "done" && (
            <>
              <p className="sub">Session over. Final balance <span className="num">{balance}</span> · Score {Math.round((balance - 1000) * 10) / 10}</p>
              <button className="btn primary" onClick={start}>New session</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
