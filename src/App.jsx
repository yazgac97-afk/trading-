import React, { useEffect, useState } from "react";
import CardsGame from "./games/CardsGame.jsx";
import Guesstimates from "./games/Guesstimates.jsx";
import MentalMath from "./games/MentalMath.jsx";
import FermiGame from "./games/FermiGame.jsx";
import ProbBetting from "./games/ProbBetting.jsx";
import DiceCards from "./games/DiceCards.jsx";
import NextCard from "./games/NextCard.jsx";
import FruitMarket from "./games/FruitMarket.jsx";
import MarketOfCards from "./games/MarketOfCards.jsx";
import Basketball from "./games/Basketball.jsx";
import OptionsBreakeven from "./games/OptionsBreakeven.jsx";
import GameGuide from "./components/GameGuide.jsx";
import StatsPage from "./components/StatsPage.jsx";
import { loadSessions } from "./lib/stats.js";

const CATS = { mm: "Market making", mt: "Market taking", pr: "Practice" };

const GAMES = [
  { id: "guess", cat: "mm", emoji: "📊", name: "Make Me a Market", desc: "Confidence interval, then a tight two-way market against an informed counterparty — with position, average and break-even technicals at the end.", phase: "Phase 1", comp: Guesstimates },
  { id: "moc", cat: "mm", emoji: "🤖", name: "Market of Cards", desc: "Group market making vs adaptive bots — quote a tight market, read the flow, trade their quotes as centre cards reveal.", phase: "Phase 3", comp: MarketOfCards },
  { id: "fruit", cat: "mm", emoji: "🍎", name: "Fruit Market", desc: "Recount two bags, recompute the cross-product, trade the mispriced side before the refresh. Watch for market events.", phase: "Phase 2", comp: FruitMarket },
  { id: "cards", cat: "mt", emoji: "🃏", name: "Cards Game", desc: "A market on the sum of hidden cards from a deck that never refills. Price the drift, size the edge, settle from memory.", phase: "Phase 1", comp: CardsGame },
  { id: "prob", cat: "mt", emoji: "🪙", name: "Probability Betting", desc: "Six events on dice, cards and coins each round — price them yourself, bet only mispriced odds, size with Kelly. Put and Call specials.", phase: "Phase 2", comp: ProbBetting },
  { id: "dice", cat: "mt", emoji: "🎲", name: "Dice and Cards", desc: "A two-sided market on the product of hidden cards and dice. Fair-value warm-up, sizing, memory settlement, depleting deck.", phase: "Phase 2", comp: DiceCards },
  { id: "nextcard", cat: "mt", emoji: "🎴", name: "Next Card Betting", desc: "Higher/lower, inside/outside or suit bets — count the visible table for exact probabilities and size with Kelly.", phase: "Phase 2", comp: NextCard },
  { id: "bball", cat: "mt", emoji: "🏀", name: "Basketball", desc: "A live simulated game with eight markets open at once — totals, quarters, team lines, margin. Position across them and hedge.", phase: "Phase 3", comp: Basketball },
  { id: "optionsbe", cat: "pr", emoji: "🧮", name: "Options Breakeven", desc: "Delta, breakeven, hedge size and expiry PnL questions on calls and puts — with worked solutions after every answer.", phase: "Practice", comp: OptionsBreakeven },
  { id: "fermi", cat: "pr", emoji: "🌍", name: "Fermi Questions", desc: "Order-of-magnitude estimation against the clock. Score by how close your estimate lands on a log scale.", phase: "Phase 1", comp: FermiGame },
  { id: "math", cat: "pr", emoji: "🧮", name: "Mental Math Sprint", desc: "Timed arithmetic under pressure — the muscle behind every other game here.", phase: "Phase 1", comp: MentalMath },
  { id: "etf", cat: "mt", emoji: "📈", name: "ETF Challenge", desc: "Spot mispricings between an ETF and its basket; trade the arbitrage before the close.", phase: "Coming next", locked: true },
  { id: "marble", cat: "mt", emoji: "⚽", name: "The Marble Olympics", desc: "Trade a live simulated final: quote the product of team totals plus side bets.", phase: "Coming next", locked: true }
];

function SessionTicker() {
  const [sessions, setSessions] = useState(loadSessions());
  useEffect(() => {
    const h = () => setSessions(loadSessions());
    window.addEventListener("tradergym-stats", h);
    return () => window.removeEventListener("tradergym-stats", h);
  }, []);
  const today = sessions.filter((s) => Date.now() - s.ts < 24 * 3600 * 1000);
  const total = today.reduce((a, s) => a + s.score, 0);
  return (
    <div className="ticker">
      <span>SESSIONS TODAY <b>{today.length}</b></span>
      <span>SCORE TODAY <b className={total >= 0 ? "pnl-up" : "pnl-down"}>{total >= 0 ? "+" : ""}{Math.round(total * 10) / 10}</b></span>
      <span>ALL-TIME <b>{sessions.length}</b></span>
      <span>TRADER GYM · practice like it's the real seat</span>
    </div>
  );
}

function HeroStats() {
  const sessions = loadSessions();
  const today = sessions.filter((s) => Date.now() - s.ts < 24 * 3600 * 1000);
  const week = sessions.filter((s) => Date.now() - s.ts < 7 * 86400e3);
  const best = sessions.length ? Math.max(...sessions.map((s) => s.score)) : 0;
  return (
    <div className="herostats">
      <div className="herostat"><div className="k">Sessions today</div><div className="v">{today.length}</div></div>
      <div className="herostat"><div className="k">Last 7 days</div><div className="v">{week.length}</div></div>
      <div className="herostat"><div className="k">All-time sessions</div><div className="v">{sessions.length}</div></div>
      <div className="herostat"><div className="k">Best single score</div><div className="v">{best}</div></div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("home");
  const [theme, setTheme] = useState(localStorage.getItem("tradergym.theme") || "dark");
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("tradergym.theme", theme);
  }, [theme]);
  const active = GAMES.find((g) => g.id === page);
  useEffect(() => {
    const m = document.querySelector(".main"); if (m) m.scrollTo(0, 0);
    const b = document.querySelector(".navbtn.active"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page]);

  const navGroup = (catKey) => (
    <>
      <div className="navgroup">{CATS[catKey]}</div>
      {GAMES.filter((g) => g.cat === catKey && !g.locked).map((g) => (
        <button key={g.id} className={"navbtn" + (page === g.id ? " active" : "")} onClick={() => setPage(g.id)}>
          {g.emoji} {g.name}
        </button>
      ))}
    </>
  );

  return (
    <div className="app">
      <nav className="side">
        <div className="brand">TRADER GYM<small>Market making practice terminal</small></div>
        <div className="navgroup">Overview</div>
        <button className={"navbtn" + (page === "home" ? " active" : "")} onClick={() => setPage("home")}>⌂ All games</button>
        <button className={"navbtn" + (page === "stats" ? " active" : "")} onClick={() => setPage("stats")}>📉 My stats</button>
        {navGroup("mm")}
        {navGroup("mt")}
        {navGroup("pr")}
        <div className="spacer" />
        <button className="navbtn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
        </button>
        <div className="foot">v11 · 11 of 13 games live</div>
      </nav>

      <main className="main">
        {page === "home" && (
          <>
            <div className="hero">
              <p className="eyebrow">Trading interview practice</p>
              <h1>Choose your game.</h1>
              <p className="sub">Market making, market taking and the calculations behind both — every game carries its full rules, a worked example, and difficulty settings that scale with you. Results stay on this machine.</p>
              <HeroStats />
            </div>
            <div className="grid cols-3">
              {GAMES.map((g) => (
                <div
                  key={g.id}
                  className={"panel gamecard" + (g.locked ? " locked" : "")}
                  onClick={() => !g.locked && setPage(g.id)}
                >
                  <div className="cardtop">
                    <span className="emoji">{g.emoji}</span>
                    <span className="chip">{CATS[g.cat]}</span>
                  </div>
                  <h3>{g.name}</h3>
                  <p>{g.desc}</p>
                  <div className="phase">{g.phase}</div>
                </div>
              ))}
            </div>
          </>
        )}
        {page === "stats" && <StatsPage />}
        {active && !active.locked && (<><active.comp /><GameGuide id={active.id} /></>)}
      </main>

      <SessionTicker />
    </div>
  );
}
