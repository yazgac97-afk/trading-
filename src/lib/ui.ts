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
  wlCols: ColPref[];
  collapsed: Record<string, boolean>;   // panel id -> collapsed
  pinned: string[];          // game ids
  workspaces: Workspace[];
}

export const DEFAULT_COLS: ColPref[] = [
  { id: 'name', on: true }, { id: 'trains', on: true }, { id: 'length', on: true }, { id: 'runs', on: true },
  { id: 'best', on: true }, { id: 'avg', on: false }, { id: 'last', on: false }, { id: 'lastPlayed', on: true }, { id: 'cat', on: false },
];
const DEF: UiPrefs = { density: 'normal', sidebarW: 248, sidebarCollapsed: false, focus: false, inspector: true, rulesDock: false, rulesW: 420, wlCols: DEFAULT_COLS, collapsed: {}, pinned: [], workspaces: [] };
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
