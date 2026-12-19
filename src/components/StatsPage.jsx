import React, { useEffect, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";
import { loadSessions, summarize, clearSessions } from "../lib/stats.js";

const COLORS = ["#f5b942", "#35d07f", "#5aa2ff", "#ff5c6c", "#b78cff", "#5ce0d8"];

export default function StatsPage() {
  const [sessions, setSessions] = useState(loadSessions());
  useEffect(() => {
    const h = () => setSessions(loadSessions());
    window.addEventListener("tradergym-stats", h);
    return () => window.removeEventListener("tradergym-stats", h);
  }, []);

  const games = [...new Set(sessions.map((s) => s.game))];
  const byGame = summarize(sessions);

  return (
    <div>
      <h1>📉 My Stats</h1>
      <p className="sub">Everything is stored locally on this machine.</p>

      {sessions.length === 0 && (
        <div className="panel">Nothing here yet — play a round and your history starts building.</div>
      )}

      {sessions.length > 0 && (
        <>
          <div className="statgrid">
            <div className="panel stat"><div className="label">Total sessions</div><div className="val">{sessions.length}</div></div>
            <div className="panel stat"><div className="label">Games played</div><div className="val">{games.length}</div></div>
            <div className="panel stat"><div className="label">Best single score</div><div className="val">{Math.max(...sessions.map((s) => s.score))}</div></div>
            <div className="panel stat"><div className="label">Last 7 days</div><div className="val">{sessions.filter((s) => Date.now() - s.ts < 7 * 86400e3).length}</div></div>
          </div>

          {games.map((g, gi) => {
            const data = sessions
              .filter((s) => s.game === g)
              .map((s, i) => ({ i: i + 1, score: s.score }));
            const sum = byGame[g];
            return (
              <div className="panel" key={g} style={{ marginBottom: 14 }}>
                <h2 style={{ marginTop: 0 }}>{g}</h2>
                <p className="sub">
                  {sum.n} sessions · avg score <span className="num">{(sum.total / sum.n).toFixed(1)}</span> · best <span className="num">{sum.best}</span>
                </p>
                <div style={{ height: 180 }}>
                  <ResponsiveContainer>
                    <LineChart data={data}>
                      <CartesianGrid stroke="#263352" strokeDasharray="3 3" />
                      <XAxis dataKey="i" stroke="#93a0bd" fontSize={11} />
                      <YAxis stroke="#93a0bd" fontSize={11} width={34} />
                      <Tooltip
                        contentStyle={{ background: "#141b2e", border: "1px solid #263352", borderRadius: 8, color: "#e8ecf5" }}
                      />
                      <Line type="monotone" dataKey="score" stroke={COLORS[gi % COLORS.length]} strokeWidth={2} dot={{ r: 2.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}

          <button className="btn" onClick={() => { if (confirm("Delete all local history?")) { clearSessions(); setSessions([]); } }}>
            Clear all history
          </button>
        </>
      )}
    </div>
  );
}
