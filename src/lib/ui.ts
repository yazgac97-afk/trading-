// Interface preferences: density, sidebar, focus mode, table columns, collapsed panels, pinned games, workspaces.
// Stored under spreaddesk.v1.ui (new key; game history and settings are untouched).
import { useSyncExternalStore } from 'react';

export type Density = 'compact' | 'normal' | 'comfortable';
export type ColId = 'name' | 'trains' | 'length' | 'runs' | 'best' | 'avg' | 'last' | 'lastPlayed' | 'cat';
export interface ColPref { id: ColId; on: boolean }
export interface Workspace { name: string; ui: Omit<UiPrefs, 'workspaces'>; theme?: string }
export interface UiPrefs {
  density: Density;
  sidebarW: number;          // px
  sidebarCollapsed: boolean;
  focus: boolean;            // distraction-free: hides sidebar, top bar extras and status bar
  inspector: boolean;        // linked detail pane next to the watchlist
  rulesDock: boolean;        // rules shown next to the running game
  rulesW: number;            // width of the docked rules pane, px
  statsPane: boolean;        // live session statistics to the right of the board
  statsW: number;            // its width, px
  blotter: boolean;          // answer blotter under the board
  boardMax: boolean;         // board uses the full window width (wide table)
  wlCols: ColPref[];
  collapsed: Record<string, boolean>;   // panel id -> collapsed
  pinned: string[];          // game ids
  workspaces: Workspace[];
  type: Typo;
  table: TableSet;
  customBase: string;                  // theme the custom theme starts from
  customVars: Record<string, string>;  // CSS variable overrides of the custom theme
}
/** Cards, dice and table surface. */
export interface TableSet {
  cardDesign: 'classic' | 'minimal' | 'midnight' | 'blackgold' | 'highvis' | 'fourcolor';
  fourColor: boolean;
  cardSize: 'auto' | 'sm' | 'md' | 'lg' | 'xl';
  anim: boolean;                       // dealing / flipping / rolling animations
  felt: 'theme' | 'green' | 'navy' | 'graphite' | 'black' | 'burgundy';
  dice: 'ivory' | 'red' | 'black' | 'blue' | 'ceramic' | 'blackgold' | 'ruby';
  diceSize: number;                    // px
  rollMs: number;                      // rolling duration
  light: number;                       // 0..1 highlight strength
}
export const DEFAULT_TABLE: TableSet = { cardDesign: 'classic', fourColor: false, cardSize: 'auto', anim: true, felt: 'theme', dice: 'ivory', diceSize: 58, rollMs: 450, light: 0.6 };
/** Typography and scaling. Families are bundled locally (src/fonts.ts). */
export interface Typo {
  ui: string;        // interface font
  num: string;       // numbers: prices, scores, timers, tables ('' = interface font with tabular figures)
  q: string;         // question font ('' = numerical font)
  size: number;      // base size px (12–18)
  weight: number;    // body weight (400 / 500)
  lh: number;        // line height
  qSize: number;     // question size px (22–44)
  math: number;      // maths scale (0.9–1.4)
  scale: number;     // interface scale (0.8–1.5)
}
export const UI_FONTS = ['Roboto', 'Inter', 'IBM Plex Sans', 'Source Sans 3'];
export const NUM_FONTS = ['', 'IBM Plex Mono', 'JetBrains Mono', 'Roboto Mono', ...UI_FONTS];
export const DEFAULT_TYPO: Typo = { ui: 'Roboto', num: '', q: '', size: 14, weight: 400, lh: 1.5, qSize: 32, math: 1.05, scale: 1 };

export const DEFAULT_COLS: ColPref[] = [
  { id: 'name', on: true }, { id: 'trains', on: true }, { id: 'length', on: true }, { id: 'runs', on: true },
  { id: 'best', on: true }, { id: 'avg', on: false }, { id: 'last', on: false }, { id: 'lastPlayed', on: true }, { id: 'cat', on: false },
];
const DEF: UiPrefs = { density: 'normal', sidebarW: 248, sidebarCollapsed: false, focus: false, inspector: true, rulesDock: false, rulesW: 420, statsPane: false, statsW: 300, blotter: false, boardMax: false, wlCols: DEFAULT_COLS, collapsed: {}, pinned: [], workspaces: [], type: DEFAULT_TYPO, table: DEFAULT_TABLE, customBase: 'tt-dark', customVars: {} };
const KEY = 'spreaddesk.v1.ui';

function load(): UiPrefs {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<UiPrefs>;
    const u = { ...DEF, ...s };
    // keep every known column exactly once, in the saved order, new columns appended
    const seen = new Set<ColId>();
    const cols = (u.wlCols || []).filter((c) => DEFAULT_COLS.some((d) => d.id === c.id) && !seen.has(c.id) && seen.add(c.id));
    for (const d of DEFAULT_COLS) if (!seen.has(d.id)) cols.push(d);
    if (!cols.find((c) => c.id === 'name')!.on) cols.find((c) => c.id === 'name')!.on = true;
    u.wlCols = cols;
    u.sidebarW = Math.min(420, Math.max(180, Number(u.sidebarW) || DEF.sidebarW));
    if (!['compact', 'normal', 'comfortable'].includes(u.density)) u.density = 'normal';
    u.type = { ...DEFAULT_TYPO, ...(u.type || {}) };
    u.table = { ...DEFAULT_TABLE, ...(u.table || {}) };
    u.customVars = u.customVars || {};
    return u;
  } catch { return DEF; }
}

let ui: UiPrefs = load();
const subs = new Set<() => void>();
export function setUi(patch: Partial<UiPrefs> | ((u: UiPrefs) => Partial<UiPrefs>)) {
  ui = { ...ui, ...(typeof patch === 'function' ? patch(ui) : patch) };
  try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch { /* storage full */ }
  subs.forEach((f) => f());
}
export const getUi = () => ui;
export const useUi = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => ui);

export const DENSITIES: Density[] = ['compact', 'normal', 'comfortable'];
export const cycleDensity = () => setUi((u) => ({ density: DENSITIES[(DENSITIES.indexOf(u.density) + 1) % 3] }));
export const togglePanel = (id: string) => setUi((u) => ({ collapsed: { ...u.collapsed, [id]: !u.collapsed[id] } }));
export const togglePin = (id: string) => setUi((u) => ({ pinned: u.pinned.includes(id) ? u.pinned.filter((x) => x !== id) : [...u.pinned, id] }));

export function saveWorkspace(name: string, theme: string) {
  const { workspaces, ...rest } = ui;
  setUi({ workspaces: [...workspaces.filter((w) => w.name !== name), { name, ui: rest, theme }] });
}
export function applyWorkspace(name: string): string | undefined {
  const w = ui.workspaces.find((x) => x.name === name);
  if (!w) return undefined;
  setUi({ ...w.ui });
  return w.theme;
}
export const deleteWorkspace = (name: string) => setUi((u) => ({ workspaces: u.workspaces.filter((w) => w.name !== name) }));
export const exportUi = () => ui;
export function importUi(u: Partial<UiPrefs>) { if (u && typeof u === 'object') setUi({ ...u, workspaces: [...ui.workspaces, ...((u.workspaces || []).filter((w) => !ui.workspaces.some((x) => x.name === w.name)))] }); }

// ---------- bookmarks (questions, lessons, articles, games) ----------
// keys: q:<question id> · l:<course>:<item> · a:<article index> · g:<game id>
export type Bookmarks = Record<string, { t: string; ts: number }>;
const BKEY = 'spreaddesk.v1.bookmarks';
let bm: Bookmarks = (() => { try { return JSON.parse(localStorage.getItem(BKEY) || '{}'); } catch { return {}; } })();
const bsubs = new Set<() => void>();
export const loadBookmarks = () => bm;
export function setBookmarks(next: Bookmarks) {
  bm = next; try { localStorage.setItem(BKEY, JSON.stringify(bm)); } catch { /* full */ }
  bsubs.forEach((f) => f());
}
export function toggleBookmark(key: string, title: string) {
  const n = { ...bm }; if (n[key]) delete n[key]; else n[key] = { t: title, ts: Date.now() }; setBookmarks(n);
}
export const useBookmarks = () => useSyncExternalStore((f) => { bsubs.add(f); return () => { bsubs.delete(f); }; }, () => bm);

const fam = (f: string, fallback: string) => `'${f}', ${fallback}`;
/** Write the typography settings into CSS variables on <html>. */
export function applyTypo(t: Typo, density: Density) {
  const r = document.documentElement.style;
  const ui = fam(t.ui, "system-ui, 'Segoe UI', sans-serif");
  const num = t.num ? fam(t.num, 'ui-monospace, Consolas, monospace') : ui;
  r.setProperty('--font-ui', ui);
  r.setProperty('--font-num', num);
  r.setProperty('--font-q', t.q ? fam(t.q, 'sans-serif') : num);
  const base = t.size + (density === 'compact' ? -1 : density === 'comfortable' ? 1 : 0);
  r.setProperty('--fs', `${base}px`);
  r.setProperty('--fw', String(t.weight));
  r.setProperty('--lh', String(t.lh));
  r.setProperty('--q-size', `${t.qSize}px`);
  r.setProperty('--math-scale', String(t.math));
  (r as unknown as { zoom: string }).zoom = t.scale === 1 ? '' : String(t.scale);
}
