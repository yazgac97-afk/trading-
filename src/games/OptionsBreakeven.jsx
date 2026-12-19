import React, { useEffect, useRef, useState } from "react";
import { randInt } from "../lib/deck.js";
import { recordSession } from "../lib/stats.js";

// Original scenario generator. Options are on 1 share for simplicity (stated in the rules).
const TICKERS = ["GOOGL", "AAPL", "MSFT", "AMZN", "NVDA", "META", "TSLA", "NFLX", "AMD", "INTC", "JPM", "GS", "XOM", "KO", "DIS", "NKE", "BA", "V", "UBER", "SHOP"];

function round2(x) { return Math.round(x * 100) / 100; }

function genScenario(mode) {
  const type = mode === "mix" ? (Math.random() < 0.5 ? "call" : "put") : mode;
  const ticker = TICKERS[randInt(0, TICKERS.length - 1)];
  const S = round2(15 + Math.random() * 750);
  // Moneyness: ATM / ITM / OTM
  const m = ["atm", "itm", "otm"][randInt(0, 2)];
  let K;
  if (m === "atm") K = S;
  else {
    const off = S * (0.03 + Math.random() * 0.08);
    // ITM call: K < S; OTM call: K > S. For puts, reversed.
    const below = (type === "call") === (m === "itm");
    K = round2(below ? S - off : S + off);
  }
  // Delta by moneyness (magnitude), sign by type
  let dAbs;
  if (m === "atm") dAbs = 0.5;
  else if (m === "itm") dAbs = round2(0.6 + Math.random() * 0.2);
  else dAbs = round2(0.2 + Math.random() * 0.2);
  const delta = type === "call" ? dAbs : -dAbs;
  // Premium: intrinsic + time value
  const intrinsic = type === "call" ? Math.max(0, S - K) : Math.max(0, K - S);
  const premium = round2(intrinsic + S * (0.008 + Math.random() * 0.017));
  const n = [50, 100, 200, 250, 300, 400, 500, 750, 1000][randInt(0, 8)];
  return { type, ticker, S, K, m, delta, premium, n };
}

function genQuestion(sc, focus) {
  const kinds = ["delta", "breakeven", "hedge", "maxloss", "pnl"];
  let kind;
  if (focus === "breakeven") kind = "breakeven";
  else if (focus === "hedge") kind = "hedge";
  else if (focus === "pnl") kind = randInt(0, 1) ? "pnl" : "maxloss";
  else kind = sc.m === "atm" && Math.random() < 0.5 ? "delta" : kinds[randInt(1, 4)];
  if (kind === "delta" && sc.m !== "atm") kind = "breakeven";

  if (kind === "delta") {
    return {
      kind,
      showDelta: false,
      text: `The stock trades at $${sc.S} and the strike of the ${sc.type} is $${sc.K} (at the money). What is the approximate delta of this option?`,
      ans: sc.delta,
      tol: 0.06,
      explain: `An at-the-money ${sc.type} has a delta of about ${sc.type === "call" ? "+0.5" : "−0.5"}: a $1 move in the stock moves the option roughly $0.50 ${sc.type === "call" ? "the same way" : "the opposite way"}.`
    };
  }
  if (kind === "breakeven") {
    const be = sc.type === "call" ? round2(sc.K + sc.premium) : round2(sc.K - sc.premium);
    return {
      kind,
      showDelta: true,
      text: `You buy the ${sc.type} for a $${sc.premium} premium. At what stock price at expiry do you break even?`,
      ans: be,
      tol: 0.011,
      explain: `Long ${sc.type} breakeven = strike ${sc.type === "call" ? "+" : "−"} premium = ${sc.K} ${sc.type === "call" ? "+" : "−"} ${sc.premium} = $${be}. Below/above that the premium isn't recovered by intrinsic value.`
    };
  }
  if (kind === "hedge") {
    const shares = Math.round(Math.abs(sc.delta) * sc.n);
    const dir = sc.type === "call" ? "sell (short)" : "buy";
    return {
      kind,
      showDelta: true,
      text: `You are long ${sc.n} ${sc.type} options (1 share each) with delta ${sc.delta}. How many shares do you ${dir} to be delta-neutral? (enter a positive number)`,
      ans: shares,
      tol: 1.01,
      explain: `Position delta = ${sc.n} × ${sc.delta} = ${round2(sc.n * sc.delta)}. You offset it with ${shares} shares on the opposite side: long calls are hedged by shorting stock; long puts by buying stock.`
    };
  }
  if (kind === "maxloss") {
    const ml = round2(sc.premium * sc.n);
    return {
      kind,
      showDelta: true,
      text: `You buy ${sc.n} of these ${sc.type}s at $${sc.premium} each. What is your maximum possible loss in dollars?`,
      ans: ml,
      tol: 1.01,
      explain: `A long option can expire worthless but never costs more than what you paid: ${sc.n} × $${sc.premium} = $${ml}.`
    };
  }
  // pnl at expiry
  const move = sc.S * (0.05 + Math.random() * 0.12);
  const ST = round2(Math.random() < 0.5 ? sc.S + move : Math.max(1, sc.S - move));
  const intr = sc.type === "call" ? Math.max(0, ST - sc.K) : Math.max(0, sc.K - ST);
  const pnl = round2((intr - sc.premium) * sc.n);
  return {
    kind,
    showDelta: true,
    text: `You buy ${sc.n} of these ${sc.type}s at $${sc.premium} each. The stock closes at $${ST} at expiry. What is your total PnL in dollars? (negative allowed)`,
    ans: pnl,
    tol: 1.01,
    explain: `Intrinsic at expiry = ${sc.type === "call" ? `max(0, ${ST} − ${sc.K})` : `max(0, ${sc.K} − ${ST})`} = $${round2(intr)}. PnL = (${round2(intr)} − ${sc.premium}) × ${sc.n} = $${pnl}.`
  };
}

export default function OptionsBreakeven() {
  const [mode, setMode] = useState("mix");
  const [nQ, setNQ] = useState(3);
  const [timed, setTimed] = useState(false);
  const [focus, setFocus] = useState("all");
  const [tLeft, setTLeft] = useState(45);
  const [phase, setPhase] = useState("setup"); // setup → play → feedback → done
  const [showRules, setShowRules] = useState(false);
  const [qNum, setQNum] = useState(1);
  const [sc, setSc] = useState(null);
  const [q, setQ] = useState(null);
  const [input, setInput] = useState("");
  const [correct, setCorrect] = useState(0);
  const [fb, setFb] = useState(null);
  const inputRef = useRef("");
  inputRef.current = input;
  const qRef = useRef(null);
  qRef.current = q;
  useEffect(() => {
    if (phase !== "play" || !timed) return;
    setTLeft(45);
    const iv = setInterval(() => {
      setTLeft((t) => {
        if (t <= 1) {
          clearInterval(iv);
          const v = parseFloat(inputRef.current);
          const ok = Number.isFinite(v) && qRef.current && Math.abs(v - qRef.current.ans) <= qRef.current.tol;
          if (ok) setCorrect((c) => c + 1);
          setFb({ ok, timedOut: true });
          setPhase("feedback");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, qNum, timed]);

  function nextScenario() {
    const scenario = genScenario(mode);
    setSc(scenario);
    setQ(genQuestion(scenario, focus));
    setInput("");
    setFb(null);
    setPhase("play");
  }

  function start() {
    setQNum(1);
    setCorrect(0);
    nextScenario();
  }

  function submit() {
    const v = parseFloat(input);
    if (!Number.isFinite(v)) return;
    const ok = Math.abs(v - q.ans) <= q.tol;
    if (ok) setCorrect((c) => c + 1);
    setFb({ ok });
    setPhase("feedback");
  }

  function next() {
    if (qNum >= nQ) {
      const score = correct;
      recordSession("Options Breakeven", score, { mode, of: nQ });
      setPhase("done");
    } else {
      setQNum(qNum + 1);
      nextScenario();
    }
  }

  return (
    <div>
      <h1>🧮 Options Breakeven</h1>
      <p className="sub">Delta, breakeven, hedge sizes and expiry PnL — the calculations behind every options market.</p>

      <button className="btn" onClick={() => setShowRules(!showRules)}>{showRules ? "Hide rules" : "Show rules"}</button>
      {showRules && (
        <div className="panel rules">
          <ol>
            <li><b>Scenario.</b> Each question shows a stock, a strike, a premium and (usually) the delta. Options here are on 1 share each, so numbers stay clean.</li>
            <li><b>The core formulas.</b> Long call breakeven = strike + premium; long put breakeven = strike − premium. An ATM option has |delta| ≈ 0.5 (calls +, puts −). Delta-hedging N options means trading N × |delta| shares the opposite way. Max loss on a long option = total premium paid.</li>
            <li><b>Answer.</b> {nQ} questions per session; small rounding tolerance is allowed. Every answer comes with the worked calculation, right or wrong.</li>
            <li><b>Score.</b> Number correct out of {nQ}.</li>
          </ol>
        </div>
      )}

      {phase === "setup" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Practice with</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="call">Call options</option>
              <option value="put">Put options</option>
              <option value="mix">Mix (50/50)</option>
            </select>
          </div>
          <div className="field" style={{ maxWidth: 480 }}>
            <label>Question focus</label>
            <select value={focus} onChange={(e) => setFocus(e.target.value)}>
              <option value="all">All types mixed</option>
              <option value="breakeven">Breakevens only</option>
              <option value="hedge">Delta hedging only</option>
              <option value="pnl">PnL & max loss only</option>
            </select>
          </div>
          <div className="grid cols-2" style={{ maxWidth: 480 }}>
            <div className="field">
              <label>Questions</label>
              <select value={nQ} onChange={(e) => setNQ(Number(e.target.value))}>
                <option value={3}>3</option><option value={5}>5</option><option value={10}>10</option>
              </select>
            </div>
            <div className="field">
              <label>Clock</label>
              <select value={timed ? "t" : "n"} onChange={(e) => setTimed(e.target.value === "t")}>
                <option value="n">Untimed</option>
                <option value="t">45s per question (hard)</option>
              </select>
            </div>
          </div>
          <button className="btn primary" onClick={start}>Start game</button>
        </div>
      )}

      {(phase === "play" || phase === "feedback") && sc && q && (
        <>
          <p className="sub num" style={{ marginTop: 14 }}>Question {qNum} of {nQ} · correct {correct}{timed && phase === "play" && <> · ⏱ {tLeft}s</>}</p>
          <div className="panel" style={{ marginBottom: 12 }}>
            <h2 style={{ marginTop: 0 }}>Scenario: {sc.ticker} — {sc.type === "call" ? "Call" : "Put"} Option</h2>
            <div className="grid cols-3">
              <div className="stat"><div className="label">Stock price</div><div className="val num" style={{ fontSize: 18 }}>${sc.S}</div></div>
              <div className="stat"><div className="label">Strike</div><div className="val num" style={{ fontSize: 18 }}>${sc.K}</div></div>
              <div className="stat"><div className="label">Premium</div><div className="val num" style={{ fontSize: 18 }}>${sc.premium}</div></div>
              <div className="stat"><div className="label">Delta</div><div className="val num" style={{ fontSize: 18 }}>{q.showDelta ? sc.delta : "?"}</div></div>
              <div className="stat"><div className="label">Options</div><div className="val num" style={{ fontSize: 18 }}>{sc.n}</div></div>
              <div className="stat"><div className="label">Type</div><div className="val" style={{ fontSize: 18 }}>{sc.type}</div></div>
            </div>
          </div>

          <div className="panel">
            <p style={{ marginTop: 0 }}>{q.text}</p>
            {phase === "play" ? (
              <>
                <div className="field" style={{ maxWidth: 300 }}>
                  <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="numeric value, e.g. 123.45" />
                </div>
                <button className="btn primary" onClick={submit}>Submit</button>
              </>
            ) : (
              <>
                <div className="result-big">
                  {fb.ok ? "✅" : "❌"} <span className="num">{q.ans}</span>
                </div>
                <p className="sub">{q.explain}</p>
                <button className="btn primary" onClick={next}>{qNum >= nQ ? "Finish" : "Next question"}</button>
              </>
            )}
          </div>
        </>
      )}

      {phase === "done" && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="result-big">{correct} / {nQ}</div>
          <div className="btnrow">
            <button className="btn primary" onClick={start}>New session</button>
            <button className="btn" onClick={() => setPhase("setup")}>Change mode</button>
          </div>
        </div>
      )}
    </div>
  );
}
