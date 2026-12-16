// Full local backup (every spreaddesk.v1.* key), merge-import, automatic snapshot before every import,
// restore of that snapshot, storage report and schema migrations. Nothing here talks to the network.
import { loadQMarks } from './store';
import { seedSrs } from './srs';
import { mergeAttempts, type Agg, type Attempt } from './attempts';

const P = 'spreaddesk.v1.';
const SNAP = `${P}__snapshot`;
const SCHEMA = `${P}schema`;
export const SCHEMA_VERSION = 2;

const keys = () => { const out: string[] = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(P) && k !== SNAP) out.push(k); } return out.sort(); };
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const parse = <T,>(s: string | null | undefined, d: T): T => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

export function exportAll(): string {
  const data: Record<string, string> = {};
  for (const k of keys()) data[k.slice(P.length)] = get(k) ?? '';
  return JSON.stringify({ app: 'trading-interview', version: SCHEMA_VERSION, exported: new Date().toISOString(), data }, null, 0);
}

/** Save every current key into one snapshot entry (replaces the previous snapshot). */
export function takeSnapshot(): boolean {
  const data: Record<string, string> = {};
  for (const k of keys()) data[k] = get(k) ?? '';
  return set(SNAP, JSON.stringify({ ts: Date.now(), data }));
}
export function snapshotInfo(): { ts: number; n: number } | null {
  const s = parse<{ ts: number; data: Record<string, string> } | null>(get(SNAP), null);
  return s ? { ts: s.ts, n: Object.keys(s.data).length } : null;
}
/** Put the snapshot back. The state being replaced becomes the new snapshot, so a restore can itself be undone. */
export function restoreSnapshot(): boolean {
  const s = parse<{ ts: number; data: Record<string, string> } | null>(get(SNAP), null);
  if (!s) return false;
  takeSnapshot();
  for (const k of keys()) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(s.data)) set(k, v);
  return true;
}

function mergeHistory(cur: Record<string, { ts: number }[]>, inc: Record<string, { ts: number }[]>) {
  for (const [g, arr] of Object.entries(inc || {})) {
    if (!Array.isArray(arr)) continue;
    const seen = new Set((cur[g] || []).map((r) => r.ts));
    cur[g] = [...(cur[g] || []), ...arr.filter((r) => r && !seen.has(r.ts))].sort((a, b) => a.ts - b.ts);
  }
  return cur;
}

/** Merge a backup into the current data. Existing progress is never removed; a snapshot is taken first. */
export function importAll(json: string): { ok: boolean; msg?: string } {
  let d: { app?: string; version?: number; data?: Record<string, string>; history?: unknown; qmarks?: unknown; read?: unknown; settings?: unknown };
  try { d = JSON.parse(json); } catch { return { ok: false, msg: 'not json' }; }
  if (d?.app !== 'trading-interview' && d?.app !== 'spread-desk') return { ok: false, msg: 'not a Trading Interview backup' };
  takeSnapshot();
  // version 1 backups: settings, history, qmarks, read
  const inc: Record<string, string> = d.version && d.version >= 2 && d.data ? d.data
    : { history: JSON.stringify(d.history ?? {}), qmarks: JSON.stringify(d.qmarks ?? {}), read: JSON.stringify(d.read ?? {}), settings: JSON.stringify(d.settings ?? {}) };
  for (const [short, raw] of Object.entries(inc)) {
    const k = P + short; const cur = get(k);
    if (short === 'history') set(k, JSON.stringify(mergeHistory(parse(cur, {}), parse(raw, {}))));
    else if (short === 'attempts') mergeAttempts(parse<Attempt[]>(raw, []));
    else if (short === 'attempts.agg') mergeAttempts([], parse<Agg[]>(raw, []));
    else if (short === 'qmarks') {
      const m = parse<Record<string, { s: string; ts: number }>>(cur, {});
      for (const [n, v] of Object.entries(parse<Record<string, { s: string; ts: number }>>(raw, {}))) if (!m[n] || m[n].ts < v.ts) m[n] = v;
      set(k, JSON.stringify(m));
    } else if (short === 'read' || short === 'bookmarks' || short === 'srs' || short === 'seen') {
      set(k, JSON.stringify({ ...parse<object>(raw, {}), ...parse<object>(cur, {}) })); // current entries win
    } else if (cur === null) set(k, raw); // settings, ui, prefs.*: only fill what is missing here
  }
  return { ok: true };
}

export function storageReport() {
  const rows = keys().map((k) => ({ k: k.slice(P.length), bytes: (get(k) ?? '').length * 2 }));
  const snap = (get(SNAP) ?? '').length * 2;
  return { rows: rows.sort((a, b) => b.bytes - a.bytes), total: rows.reduce((s, r) => s + r.bytes, 0), snap };
}

/** One-time data migrations, keyed by schema version. Never deletes data. */
export function runMigrations() {
  const v = Number(get(SCHEMA) || 1);
  if (v < 2) seedSrs(loadQMarks() as Parameters<typeof seedSrs>[0]); // schedule questions marked before spaced repetition existed
  if (v < SCHEMA_VERSION) set(SCHEMA, String(SCHEMA_VERSION));
}
