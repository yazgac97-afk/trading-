// Local persistence: settings and per-game history in localStorage (works in Electron and the Android WebView).
import { createContext, useContext } from 'react';

export type Lang = 'en' | 'tr';
export type Theme = 'tt-dark' | 'tt-black' | 'tt-classic' | 'tt-midnight' | 'tt-light' | 'tt-mono' | 'midnight-gold' | 'graphite' | 'carbon' | 'navy' | 'amber' | 'pro-light' | 'high-contrast' | 'ti' | 'ti-dark' | 'custom';
export const THEMES: { id: Theme; en: string; tr: string; sw: [string, string, string, string] }[] = [
  { id: 'tt-dark', en: 'TT Dark', tr: 'TT Koyu', sw: ['#1e2125', '#2f72d6', '#d2453f', '#f0bd3c'] },
  { id: 'tt-black', en: 'TT Black', tr: 'TT Siyah', sw: ['#000000', '#1f64e0', '#e0332c', '#ffd000'] },
  { id: 'tt-classic', en: 'TT Classic', tr: 'TT Klasik', sw: ['#252f3c', '#3378d0', '#cf4a43', '#f2c14e'] },
  { id: 'tt-midnight', en: 'TT Midnight', tr: 'TT Gece', sw: ['#111b2b', '#2a74e0', '#d8443d', '#f5c542'] },
  { id: 'tt-light', en: 'TT Light', tr: 'TT Açık', sw: ['#ffffff', '#1f62c2', '#c0322c', '#a87800'] },
  { id: 'tt-mono', en: 'Black & White', tr: 'Siyah-Beyaz', sw: ['#ffffff', '#000000', '#6b6b6b', '#000000'] },
  { id: 'midnight-gold', en: 'Midnight Gold', tr: 'Gece Altın', sw: ['#0f1218', '#3e7bd6', '#cf4b45', '#d9a93c'] },
  { id: 'graphite', en: 'Graphite', tr: 'Grafit', sw: ['#26282c', '#4b86c9', '#cc5650', '#e0b24f'] },
  { id: 'carbon', en: 'Carbon Black', tr: 'Karbon Siyah', sw: ['#0d0d0e', '#3a86d8', '#d9453e', '#e8c14a'] },
  { id: 'navy', en: 'Institutional Navy', tr: 'Kurumsal Lacivert', sw: ['#13233d', '#3d8fe0', '#d4524b', '#e6bb52'] },
  { id: 'amber', en: 'Amber Terminal', tr: 'Amber Terminal', sw: ['#0a0805', '#e0a030', '#d8553a', '#ffcc55'] },
  { id: 'ti', en: 'Trading Interview', tr: 'Trading Interview', sw: ['#f9fafb', '#1a2e51', '#d81313', '#0b946a'] },
  { id: 'ti-dark', en: 'Trading Interview Dark', tr: 'Trading Interview Koyu', sw: ['#0e1b2f', '#6da2f8', '#d81313', '#1cca5b'] },
  { id: 'pro-light', en: 'Professional Light', tr: 'Profesyonel Açık', sw: ['#fbfcfd', '#1d5fa8', '#b3261e', '#8a6100'] },
  { id: 'high-contrast', en: 'High Contrast', tr: 'Yüksek Kontrast', sw: ['#000000', '#4db8ff', '#ff5c5c', '#ffe14d'] },
  { id: 'custom', en: 'Custom', tr: 'Özel', sw: ['#1e2125', '#2f72d6', '#d2453f', '#f0bd3c'] },
];
export interface Settings { lang: Lang; theme: Theme; sound: boolean; name: string }

const KEY = 'spreaddesk.v1';
const safeGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };

export function loadSettings(): Settings {
  const def: Settings = { lang: (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en', theme: 'tt-dark', sound: true, name: '' };
  try {
    const s = { ...def, ...JSON.parse(safeGet(`${KEY}.settings`) || '{}') } as Omit<Settings, 'theme'> & { theme: string };
    if (s.theme === 'dark') s.theme = 'tt-dark'; if (s.theme === 'light') s.theme = 'tt-light';
    if (!THEMES.some((t) => t.id === s.theme)) s.theme = 'tt-dark';
    return s as unknown as Settings;
  } catch { return def; }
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
  if (h[gameId].length > 5000) h[gameId] = h[gameId].slice(-5000);
  safeSet(`${KEY}.history`, JSON.stringify(h));
  return h;
}
export function clearHistory(gameId?: string) {
  if (!gameId) { safeSet(`${KEY}.history`, '{}'); return; }
  const h = loadHistory(); delete h[gameId]; safeSet(`${KEY}.history`, JSON.stringify(h));
}
export function exportBackup(): string {
  return JSON.stringify({ app: 'spread-desk', version: 1, exported: new Date().toISOString(), settings: loadSettings(), history: loadHistory(), qmarks: loadQMarks(), read: loadRead() }, null, 1);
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
    if (d.qmarks && typeof d.qmarks === 'object') {
      const m = loadQMarks();
      for (const [n, v] of Object.entries(d.qmarks as QMarks)) if (!m[+n] || m[+n].ts < v.ts) m[+n] = v;
      saveQMarks(m);
    }
    if (d.read && typeof d.read === 'object') saveRead({ ...(d.read as ReadMarks), ...loadRead() });
    return true;
  } catch { return false; }
}

/** Library progress. Question marks by question id; read marks by lesson or article key. New keys: game history is untouched. */
export type QStatus = 'solved' | 'review' | 'missed';
export type QMarks = Record<number, { s: QStatus; ts: number }>;
export function loadQMarks(): QMarks {
  try { return JSON.parse(safeGet(`${KEY}.qmarks`) || '{}'); } catch { return {}; }
}
export const saveQMarks = (m: QMarks) => safeSet(`${KEY}.qmarks`, JSON.stringify(m));
export type ReadMarks = Record<string, number>;
export function loadRead(): ReadMarks {
  try { return JSON.parse(safeGet(`${KEY}.read`) || '{}'); } catch { return {}; }
}
export const saveRead = (m: ReadMarks) => safeSet(`${KEY}.read`, JSON.stringify(m));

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
