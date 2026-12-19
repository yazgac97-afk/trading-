import React, { useEffect, useRef, useState } from "react";
import { recordSession } from "../lib/stats.js";


// Original bank. kind: "fact" = a real look-up-able number, "guess" = estimate from first principles.
const BANK = [
  { q: "How many commercial flights take off worldwide on a typical day?", v: 100000, kind: "guess" },
  { q: "How many heartbeats does a human have in an average lifetime?", v: 3e9, kind: "guess" },
  { q: "How many piano tuners work in a city of ~3 million people?", v: 100, kind: "guess" },
  { q: "How many golf balls fit inside a standard school bus?", v: 500000, kind: "guess" },
  { q: "How many trees are there on Earth?", v: 3e12, kind: "fact" },
  { q: "How many breaths does a person take per day?", v: 20000, kind: "guess" },
  { q: "How many seconds are there in a year?", v: 31500000, kind: "fact" },
  { q: "How many cars are there in the world?", v: 1.5e9, kind: "fact" },
  { q: "How many kilograms of food does a person eat per year?", v: 700, kind: "guess" },
  { q: "How many bricks are in a typical two-storey house?", v: 10000, kind: "guess" },
  { q: "How many passengers pass through Istanbul Airport in a year?", v: 8e7, kind: "fact" },
  { q: "How many litres of water fill an Olympic swimming pool?", v: 2500000, kind: "fact" },
  { q: "How many words does an average adult read per day?", v: 20000, kind: "guess" },
  { q: "How many mobile phones are sold worldwide per day?", v: 3.5e6, kind: "guess" },
  { q: "How many steps does a person walk in a lifetime?", v: 1.5e8, kind: "guess" },
  { q: "How many grains of rice are in a 1 kg bag?", v: 50000, kind: "guess" },
  { q: "How many litres of water does a person drink in a lifetime?", v: 60000, kind: "guess" },
  { q: "How many hours of video are watched worldwide per day?", v: 5e9, kind: "guess" },
  { q: "How many keys are pressed by an office worker per day?", v: 30000, kind: "guess" },
  { q: "How many haircuts happen in a city of 10 million per day?", v: 150000, kind: "guess" },
  { q: "How many books has a typical large national library collected?", v: 2e7, kind: "guess" },
  { q: "How many raindrops fall on a 100 m² roof in a 10 mm shower?", v: 2e7, kind: "guess" },
  { q: "How many cells are in the human body?", v: 3.7e13, kind: "fact" },
  { q: "How many stars are in the Milky Way?", v: 2e11, kind: "fact" },
  { q: "How many kilometres does an average car drive in its lifetime?", v: 250000, kind: "guess" },
  { q: "How many pizzas are eaten in a country of 80 million per day?", v: 2e6, kind: "guess" },
  { q: "How many teachers work in a country of 85 million people?", v: 1e6, kind: "guess" },
  { q: "How many words are in a typical 300-page novel?", v: 90000, kind: "fact" },
  { q: "How many blinks does a person make per day?", v: 15000, kind: "guess" },
  { q: "How many shipping containers cross the ocean per year?", v: 2e8, kind: "guess" },
  { q: "How many photos are taken worldwide per day?", v: 5e9, kind: "guess" },
  { q: "How many ants are there on Earth?", v: 2e16, kind: "fact" },
  { q: "How many minutes does a person spend eating per year?", v: 25000, kind: "guess" },
  { q: "How many taxis operate in a city of 15 million?", v: 20000, kind: "guess" },
  { q: "How many sheets of A4 paper does an office of 100 people use per year?", v: 1e6, kind: "guess" },
  { q: "How many balloons would it take to lift a 70 kg person?", v: 5000, kind: "guess" },
  { q: "How many hours does a person sleep in a lifetime?", v: 230000, kind: "guess" },
  { q: "How many kilometres of roads does a large country have?", v: 1e6, kind: "guess" }
];

export default function FermiGame() {
  const [phase, setPhase] = useState("setup");
  const [timerS, setTimerS] = useState(60);
  const [runLen, setRunLen] = useState(1);
  const [runIdx, setRunIdx] = useState(0);
  const [runTotal, setRunTotal] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [item, setItem] = useState(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [timeLeft, setTimeLeft] = useState(timerS);
  const timerRef = useRef(null);
  const inputRef = useRef("");
  inputRef.current = input;
  const itemRef = useRef(null);
  itemRef.current = item;

  function start() {
    if (runIdx >= runLen || runIdx === 0) { setRunIdx(1); setRunTotal(0); }
    else setRunIdx(runIdx + 1);
    setItem(BANK[Math.floor(Math.random() * BANK.length)]);
    setInput("");
    setResult(null);
    setTimeLeft(timerS);
    setPhase("play");
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          grade(inputRef.current, itemRef.current, true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }

  useEffect(() => () => clearInterval(timerRef.current), []);

  function grade(raw, it, timedOut = false) {
    const guess = parseFloat(raw);
    if (!Number.isFinite(guess) || guess <= 0) {
      setResult({ guess: null, score: 0, verdict: timedOut ? "time ran out with no valid answer" : "no valid answer" });
      recordSession("Fermi", 0, { q: it.q, timedOut });
      setPhase("result");
      return;
    }
    const ratio = Math.max(guess / it.v, it.v / guess);
    let score = 0, verdict = "way off";
    if (ratio <= 2) { score = 3; verdict = "excellent — within 2×"; }
    else if (ratio <= 5) { score = 2; verdict = "good — within 5×"; }
    else if (ratio <= 10) { score = 1; verdict = "right order of magnitude"; }
    setResult({ guess, ratio: Math.round(ratio * 10) / 10, score, verdict });
    setRunTotal((t) => t + score);
    recordSession("Fermi", score, { q: it.q, guess, timedOut });
    setPhase("result");
  }

  function submit() {
    clearInterval(timerRef.current);
    grade(input, item);
  }

  return (
    <div>
      <h1>🌍 Fermi Questions</h1>
      <p className="sub">Decompose, estimate, multiply — before the clock runs out.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Read the badge.</b> Each question is tagged as a <b>fact</b> (a real look-up-able number) or a <b>guesstimate</b> (build it from first principles). Both are answered the same way: break the problem into factors you can estimate, then multiply.</li>
            <li><b>Beat the clock.</b> You have {timerS} seconds. When it hits zero, whatever is in the box is submitted.</li>
            <li><b>Score on a log scale.</b> Within 2× of the reference: 3 points. Within 5×: 2. Within 10×: 1. References are rough by nature — the order of magnitude is what matters.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Time per question</label>
            <select value={runLen} onChange={(e) => setRunLen(Number(e.target.value))} style={{ marginBottom: 8 }}>
              <option value={1}>Single question</option>
              <option value={5}>Run of 5 — cumulative score</option>
            </select>
            <select value={timerS} onChange={(e) => setTimerS(Number(e.target.value))}>
              <option value={60}>60s — standard</option>
              <option value={45}>45s — hard</option>
              <option value={30}>30s — expert</option>
            </select>
          </div>
          <button className="btn primary" onClick={start}>Draw a question</button>
        </div>
      )}

      {phase === "play" && item && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="timerbar"><div style={{ width: `${(timeLeft / timerS) * 100}%` }} /></div>
          <p className="sub num">{timeLeft}s</p>
          <span className="tag">{item.kind === "fact" ? "FACT" : "GUESSTIMATE"}</span>
          <h2>{item.q}</h2>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Your estimate (e.g. 2500000 or 2.5e6)</label>
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          </div>
          <button className="btn primary" onClick={submit}>Lock it in</button>
        </div>
      )}

      {phase === "result" && result && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">Reference ≈ <span className="num">{item.v.toLocaleString("en-US")}</span></div>
          <p className="sub">
            {result.guess !== null
              ? <>You said <span className="num">{result.guess.toLocaleString("en-US")}</span> — off by {result.ratio}× · {result.verdict} · Score {result.score}</>
              : result.verdict}
          </p>
          {runLen > 1 && <p className="sub num">Question {runIdx}/{runLen} · run total {runTotal}</p>}
          <button className="btn primary" onClick={start}>{runLen > 1 && runIdx >= runLen ? "New run" : "Next question"}</button>
        </div>
      )}
    </div>
  );
}
