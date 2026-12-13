// Local persistence: settings and per-game history in localStorage (works in Electron and the Android WebView).
import { createContext, useContext } from 'react';

export type Lang = 'en' | 'tr';
export type Theme = 'dark' | 'light';
export interface Settings { lang: Lang; theme: Theme; sound: boolean; name: string }

const KEY = 'spreaddesk.v1';
const safeGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };

export function loadSettings(): Settings {
  const def: Settings = { lang: (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en', theme: 'dark', sound: true, name: '' };
  try { return { ...def, ...JSON.parse(safeGet(`${KEY}.settings`) || '{}') }; } catch { return def; }
}
export const saveSettings = (s: Settings) => safeSet(`${KEY}.settings`, JSON.stringify(s));

export interface Result {
  ts: number;          // epoch ms
  score: number;       // the game's headline score
  label: string;       // settings / mode label (results are compared within the same label)
  detail?: string;     // one-line summary
  extra?: Record<string, number>;
}
export type History = Record<string, Result[]>;

export function loadHistory(): History {
  try { return JSON.parse(safeGet(`${KEY}.history`) || '{}'); } catch { return {}; }
}
export function addResult(gameId: string, r: Result): History {
  const h = loadHistory();
  (h[gameId] ||= []).push(r);
  if (h[gameId].length > 500) h[gameId] = h[gameId].slice(-500);
  safeSet(`${KEY}.history`, JSON.stringify(h));
  return h;
}
export function clearHistory(gameId?: string) {
  if (!gameId) { safeSet(`${KEY}.history`, '{}'); return; }
  const h = loadHistory(); delete h[gameId]; safeSet(`${KEY}.history`, JSON.stringify(h));
}
export function exportBackup(): string {
  return JSON.stringify({ app: 'spread-desk', version: 1, exported: new Date().toISOString(), settings: loadSettings(), history: loadHistory() }, null, 1);
}
export function importBackup(json: string): boolean {
  try {
    const d = JSON.parse(json);
    if (d?.app !== 'spread-desk' || typeof d.history !== 'object') return false;
    const cur = loadHistory();
    for (const [g, arr] of Object.entries(d.history as History)) {
      const seen = new Set((cur[g] || []).map((r) => r.ts));
      cur[g] = [...(cur[g] || []), ...(arr as Result[]).filter((r) => !seen.has(r.ts))].sort((a, b) => a.ts - b.ts);
    }
    safeSet(`${KEY}.history`, JSON.stringify(cur));
    return true;
  } catch { return false; }
}

/** Per-game remembered setup (last chosen options). */
export function loadPrefs<T extends object>(gameId: string, def: T): T {
  try { return { ...def, ...JSON.parse(safeGet(`${KEY}.prefs.${gameId}`) || '{}') }; } catch { return def; }
}
export const savePrefs = (gameId: string, v: object) => safeSet(`${KEY}.prefs.${gameId}`, JSON.stringify(v));

// ---- i18n: every string is written inline as t(english, turkish) ----
export const LangCtx = createContext<Lang>('en');
export function useT() {
  const lang = useContext(LangCtx);
  return (en: string, tr: string) => (lang === 'tr' ? tr : en);
}
export const useLang = () => useContext(LangCtx);
