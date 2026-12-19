import React, { useMemo, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

// Deck: ranks 1..9 in four suits (36 cards)
const SUITS = ["♠", "♥", "♦", "♣"];

function buildDeck(maxRank) {
  const d = [];
  for (const s of SUITS) for (let r = 1; r <= maxRank; r++) d.push({ r, s, red: s === "♥" || s === "♦" });
  return d;
}

function MiniCard({ c, dim }) {
  return (
    <div className={"pcard" + (c.red ? " red" : "")} style={{ width: 46, height: 66, fontSize: 17, opacity: dim ? 0.45 : 1 }}>
      {c.r}<span className="suit" style={{ fontSize: 13 }}>{c.s}</span>
    </div>
  );
}

export default function NextCard() {
  const [phase, setPhase] = useState("setup");
  const [showRules, setShowRules] = useState(false);
  const [mode, setMode] = useState("hilo");
  const [cycles, setCycles] = useState(8);
  const [blind, setBlind] = useState(false);
  const [maxRank, setMaxRank] = useState(9); // hilo | inout | suit
  const [deck, setDeck] = useState([]);
  const [table, setTable] = useState([]); // dealt cards, visible for counting
  const [refs, setRefs] = useState([]); // current reference card(s)
  const [balance, setBalance] = useState(1000);
  const [cycle, setCycle] = useState(1);
  const [stakePct, setStakePct] = useState(10);
  const [last, setLast] = useState(null);

  function start() {
    const d = buildDeck(maxRank);
    setDeck(d);
    setTable([]);
    setBalance(1000);
    setCycle(1);
    setLast(null);
    dealRefs(d, []);
    setPhase("play");
  }

  function dealRefs(curDeck, curTable) {
    const pool = [...curDeck];
    const n = mode === "inout" ? 2 : 1;
    const drawn = [];
    for (let i = 0; i < n; i++) drawn.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    if (mode === "inout") drawn.sort((a, b) => a.r - b.r);
    setDeck(pool);
    setRefs(drawn);
    setTable([...curTable, ...drawn]);
  }

  // True probabilities from what is actually left — the whole point of keeping the table visible
  const probs = useMemo(() => {
    if (!refs.length || !deck.length) return null;
    if (mode === "hilo") {
      const r = refs[0].r;
      const higher = deck.filter((c) => c.r > r).length / deck.length;
      const lower = deck.filter((c) => c.r < r).length / deck.length;
      return { a: { label: `Higher than ${r}`, p: higher }, b: { label: `Lower than ${r}`, p: lower }, push: `equal to ${r} is a push` };
    }
    if (mode === "inout") {
      const [lo, hi] = [refs[0].r, refs[1].r];
      const inside = deck.filter((c) => c.r > lo && c.r < hi).length / deck.length;
      const outside = deck.filter((c) => c.r < lo || c.r > hi).length / deck.length;
      return { a: { label: `Inside ${lo}–${hi}`, p: inside }, b: { label: `Outside ${lo}–${hi}`, p: outside }, push: `matching ${lo} or ${hi} is a push` };
    }
    const s = refs[0].s;
    const same = deck.filter((c) => c.s === s).length / deck.length;
    return { a: { label: `Same suit (${s})`, p: same }, b: { label: "Different suit", p: 1 - same }, push: "no pushes in suit mode" };
  }, [refs, deck, mode]);

  function bet(sideKey) {
    const stake = Math.round((balance * stakePct) / 100);
    if (stake <= 0 || !deck.length) return;
    const pool = [...deck];
    const next = pool.splice(randInt(0, pool.length - 1), 1)[0];

    let outcome; // "win" | "lose" | "push"
    if (mode === "hilo") {
      const r = refs[0].r;
      if (next.r === r) outcome = "push";
      else outcome = (sideKey === "a") === (next.r > r) ? "win" : "lose";
    } else if (mode === "inout") {
      const [lo, hi] = [refs[0].r, refs[1].r];
      if (next.r === lo || next.r === hi) outcome = "push";
      else outcome = (sideKey === "a") === (next.r > lo && next.r < hi) ? "win" : "lose";
    } else {
      outcome = (sideKey === "a") === (next.s === refs[0].s) ? "win" : "lose";
    }

    const pnl = outcome === "win" ? stake : outcome === "push" ? 0 : -stake;
    const newBal = balance + pnl;
    const p = probs[sideKey].p;
    const kelly = Math.max(0, 2 * p - 1); // even-money Kelly: f = 2p − 1
    setLast({ next, outcome, pnl, stake, chose: probs[sideKey].label, p, kelly });
    setBalance(newBal);
    setDeck(pool);
    const newTable = [...table, next];
    setTable(newTable);

    if (cycle >= cycles || pool.length < 3 || newBal <= 0) {
      recordSession("Next Card Betting", Math.round(newBal - 1000), { mode, finalBalance: newBal });
      setPhase("done");
    } else {
      setCycle(cycle + 1);
      dealRefs(pool, newTable);
    }
  }

  function skip() {
    if (!deck.length) return;
    if (cycle >= cycles) { recordSession("Next Card Betting", Math.round(balance - 1000), { mode, finalBalance: balance }); setPhase("done"); return; }
    setCycle(cycle + 1);
    setLast(null);
    dealRefs(deck, table);
  }

  return (
    <div>
      <h1>🎴 Next Card Betting</h1>
      <p className="sub">Count what's left, bet the side with the edge, size it with Kelly.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>The deck.</b> Ranks 1–9 in four suits, 36 cards. Every dealt card stays visible on the table — subtract them to know exactly what remains.</li>
            <li><b>The bet.</b> Depending on mode: will the next card be higher or lower than the reference; inside or outside two references; or same suit as the reference. Exact rank matches are a push (stake returned).</li>
            <li><b>Payout.</b> Even money. With win probability p, your edge is 2p − 1 and the full Kelly stake is (2p − 1) of balance. Bet only when p &gt; 0.5, and remember full Kelly is aggressive.</li>
            <li><b>Session.</b> {cycles} cycles, starting balance 1,000. Skipping a bad spot costs nothing. Score = final − 1,000.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Mode</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="hilo">Higher / Lower</option>
              <option value="inout">Inside / Outside</option>
              <option value="suit">Suit match</option>
            </select>
          </div>
          <div className="grid cols-2">
            <div className="field">
              <label>Cycles</label>
              <select value={cycles} onChange={(e) => setCycles(Number(e.target.value))}>
                <option value={8}>8</option><option value={12}>12</option>
              </select>
            </div>
            <div className="field">
              <label>Deck</label>
              <select value={maxRank} onChange={(e) => setMaxRank(Number(e.target.value))}>
                <option value={9}>Ranks 1–9 (36 cards)</option>
                <option value={13}>Ranks 1–13 (52 cards)</option>
              </select>
            </div>
            <div className="field">
              <label>Table visibility</label>
              <select value={blind ? "b" : "v"} onChange={(e) => setBlind(e.target.value === "b")}>
                <option value="v">Visible — read the count</option>
                <option value="b">Blind — count in your head (hard)</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Shuffle and deal</button>
        </div>
      )}

      {phase === "play" && probs && (
        <>
          <p className="sub num" style={{ marginTop: 14 }}>Cycle {cycle}/{cycles} · Balance <b>{balance}</b> · Cards left <b>{deck.length}</b></p>

          <div className="panel" style={{ marginBottom: 12 }}>
            <div className="sub" style={{ marginTop: 0 }}>Reference{refs.length > 1 ? "s" : ""} — {probs.push}</div>
            <div className="cardsrow" style={{ margin: "8px 0" }}>
              {refs.map((c, i) => <MiniCard key={i} c={c} />)}
            </div>
            <div className="field" style={{ maxWidth: 340 }}>
              <label>Stake: {stakePct}% of balance ({Math.round((balance * stakePct) / 100)})</label>
              <input type="range" min="1" max="100" value={stakePct} onChange={(e) => setStakePct(Number(e.target.value))} />
            </div>
            <div className="btnrow">
              <button className="btn buy" onClick={() => bet("a")}>{probs.a.label}</button>
              <button className="btn sell" onClick={() => bet("b")}>{probs.b.label}</button>
              <button className="btn" onClick={skip}>Skip</button>
            </div>
            {last && (
              <p className="sub">
                Last: {last.next.r}{last.next.s} → {last.outcome === "push" ? "push" : last.outcome}{" "}
                <span className={last.pnl >= 0 ? "pnl-up num" : "pnl-down num"}>{last.pnl >= 0 ? "+" : ""}{last.pnl}</span>
                {"  ·  "}your side was p = {(last.p * 100).toFixed(0)}%, full Kelly {Math.round(last.kelly * 100)}%
              </p>
            )}
          </div>

          {table.length > 0 && !blind && (
            <div className="panel">
              <div className="sub" style={{ marginTop: 0 }}>Table — everything already dealt</div>
              <div className="cardsrow" style={{ margin: "6px 0 0" }}>
                {table.map((c, i) => <MiniCard key={i} c={c} dim={i < table.length - refs.length} />)}
              </div>
            </div>
          )}
        </>
      )}

      {phase === "done" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">
            Final balance <span className={balance >= 1000 ? "pnl-up" : "pnl-down"}>{balance}</span>
          </div>
          <button className="btn primary" onClick={start}>New session</button>
        </div>
      )}
    </div>
  );
}
