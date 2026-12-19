import React, { useEffect, useRef, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

const MODES = {
  "Sprint 2 min": 120,
  "Sprint 5 min": 300,
  "Classic 8 min": 480
};

function genQuestion(level, ops) {
  const pool = ops === "addsub" ? [0, 1] : ops === "mult" ? [2] : ops === "div" ? [3] : [0, 1, 2, 3];
  const kind = pool[randInt(0, pool.length - 1)];
  if (kind === 0) {
    const hi = level === 1 ? 99 : level === 2 ? 999 : 9999;
    const a = randInt(10, hi), b = randInt(10, hi);
    return { text: `${a} + ${b}`, ans: a + b };
  }
  if (kind === 1) {
    const hi = level === 1 ? 99 : level === 2 ? 999 : 9999;
    const a = randInt(10, hi), b = randInt(10, a);
    return { text: `${a} − ${b}`, ans: a - b };
  }
  if (kind === 2) {
    const aHi = level === 1 ? 12 : level === 2 ? 99 : 999;
    const bHi = level === 1 ? 12 : level === 2 ? 29 : 99;
    const a = randInt(2, aHi), b = randInt(2, bHi);
    return { text: `${a} × ${b}`, ans: a * b };
  }
  const bHi = level === 1 ? 12 : level === 2 ? 19 : 39;
  const qHi = level === 1 ? 12 : level === 2 ? 59 : 199;
  const b = randInt(2, bHi), q = randInt(2, qHi);
  return { text: `${b * q} ÷ ${b}`, ans: q };
}

export default function MentalMath() {
  const [mode, setMode] = useState("Sprint 2 min");
  const [level, setLevel] = useState(1);
  const [ops, setOps] = useState("all");
  const [phase, setPhase] = useState("setup");
  const [showRules, setShowRules] = useState(false);
  const [q, setQ] = useState(null);
  const [input, setInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const timerRef = useRef(null);
  const totalTime = MODES[mode];

  function start() {
    setRight(0);
    setWrong(0);
    setInput("");
    setQ(genQuestion(level, ops));
    setTimeLeft(totalTime);
    setPhase("run");
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          setPhase("done");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  useEffect(() => () => clearInterval(timerRef.current), []);

  // Record once when finished
  const recorded = useRef(false);
  useEffect(() => {
    if (phase === "done" && !recorded.current) {
      recorded.current = true;
      const score = right - wrong * 0.5;
      recordSession("Mental Math", Math.round(score * 10) / 10, { mode, level, right, wrong });
    }
    if (phase !== "done") recorded.current = false;
  }, [phase]);

  function submit() {
    const v = parseFloat(input);
    if (!Number.isFinite(v)) return;
    if (v === q.ans) setRight((r) => r + 1);
    else setWrong((w) => w + 1);
    setInput("");
    setQ(genQuestion(level, ops));
  }

  const mm = String(Math.floor(timeLeft / 60)).padStart(1, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");

  return (
    <div>
      <h1>🧮 Mental Math Sprint</h1>
      <p className="sub">Speed and accuracy under the clock — the screening-test muscle.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Answer fast.</b> Solve as many arithmetic questions as you can before time runs out. Press Enter to submit.</li>
            <li><b>Accuracy matters.</b> A correct answer is +1, a wrong answer is −0.5. Skipping isn't possible — commit.</li>
            <li><b>Level 2</b> uses 3-digit addition/subtraction and 2-digit × 2-digit multiplication.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div className="field">
              <label>Duration</label>
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                {Object.keys(MODES).map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Operations</label>
              <select value={ops} onChange={(e) => setOps(e.target.value)}>
                <option value="all">All mixed</option>
                <option value="addsub">Addition & subtraction</option>
                <option value="mult">Multiplication only</option>
                <option value="div">Division only</option>
              </select>
            </div>
            <div className="field">
              <label>Level</label>
              <select value={level} onChange={(e) => setLevel(Number(e.target.value))}>
                <option value={1}>1 — standard</option>
                <option value={2}>2 — heavy</option>
                <option value={3}>3 — savage (3-digit × 2-digit)</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Start the clock</button>
        </div>
      )}

      {phase === "run" && q && (
        <div className="panel" style={{ marginTop: 16, textAlign: "center" }}>
          <div className="timerbar"><div style={{ width: `${(timeLeft / totalTime) * 100}%` }} /></div>
          <p className="sub num">{mm}:{ss} · ✅ {right} · ❌ {wrong}</p>
          <div className="result-big">{q.text} = ?</div>
          <div className="field" style={{ maxWidth: 220, margin: "0 auto" }}>
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="answer"
              style={{ textAlign: "center", fontSize: 22 }}
            />
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">
            {right} correct <span className="pnl-down">· {wrong} wrong</span>
          </div>
          <p className="sub">
            Score {Math.round((right - wrong * 0.5) * 10) / 10} · Accuracy {right + wrong > 0 ? Math.round((right / (right + wrong)) * 100) : 0}% ·
            Pace {(right / (totalTime / 60)).toFixed(1)} correct/min
          </p>
          <div className="btnrow">
            <button className="btn primary" onClick={start}>Run it back</button>
            <button className="btn" onClick={() => setPhase("setup")}>Change settings</button>
          </div>
        </div>
      )}
    </div>
  );
}
