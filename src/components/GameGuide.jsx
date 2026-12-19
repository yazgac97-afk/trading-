import React from "react";
import { GUIDES } from "../lib/guides.js";

const S = {
  label: { marginTop: 0, textTransform: "uppercase", fontSize: 10, letterSpacing: "0.14em", fontFamily: "var(--mono)", color: "var(--text-faint)" },
  list: { margin: "8px 0 0 18px", padding: 0, lineHeight: 1.6, color: "var(--text-dim)", fontSize: 13.5 },
  item: { marginBottom: 7 }
};

function Block({ title, items, ordered = true }) {
  if (!items || !items.length) return null;
  const Tag = ordered ? "ol" : "ul";
  return (
    <div className="panel">
      <div style={S.label}>{title}</div>
      <Tag style={S.list}>
        {items.map((r, i) => <li key={i} style={S.item}>{r}</li>)}
      </Tag>
    </div>
  );
}

export default function GameGuide({ id }) {
  const g = GUIDES[id];
  if (!g) return null;
  return (
    <div style={{ marginTop: 38, borderTop: "1px solid var(--line)", paddingTop: 20 }}>
      <p className="eyebrow">Complete guide</p>
      <h2 style={{ marginTop: 0 }}>Rules & How to Play</h2>

      {g.overview && (
        <div className="panel" style={{ marginBottom: 14 }}>
          <div style={S.label}>What this game is</div>
          <p style={{ margin: "8px 0 0", lineHeight: 1.65, color: "var(--text-dim)", fontSize: 14 }}>{g.overview}</p>
        </div>
      )}

      {g.settings && (
        <div className="panel" style={{ marginBottom: 14 }}>
          <div style={S.label}>Settings explained</div>
          <ul style={S.list}>
            {g.settings.map((r, i) => <li key={i} style={S.item}>{r}</li>)}
          </ul>
        </div>
      )}

      <div className="grid cols-2" style={{ alignItems: "start", marginBottom: 14 }}>
        <Block title="The rules, in full" items={g.rules} />
        <div style={{ display: "grid", gap: 14 }}>
          <Block title="How to play a round" items={g.howto} />
          <Block title="Scoring" items={g.scoring} ordered={false} />
        </div>
      </div>

      <div className="grid cols-2" style={{ alignItems: "start", marginBottom: 14 }}>
        <Block title="Common mistakes" items={g.mistakes} ordered={false} />
        <Block title="Strategy tips" items={g.tips} ordered={false} />
      </div>

      {g.example && (
        <div className="panel" style={{ borderLeft: "2px solid var(--text)" }}>
          <div style={S.label}>Worked example</div>
          <p style={{ margin: "8px 0 0", lineHeight: 1.65, color: "var(--text-dim)", fontSize: 13.5 }}>{g.example}</p>
        </div>
      )}
    </div>
  );
}
