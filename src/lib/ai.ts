// Optional AI assistant. Off by default; works only after Eray switches it on and enters his own Anthropic API key.
// Windows app: the key is stored encrypted by the main process and requests leave from there.
// Browser / single-file: the key stays in this browser only (never in backups) and the page calls the API directly.
import { useSyncExternalStore } from 'react';
import { desktop } from './persist';
import { loadPrefs, savePrefs } from './store';

export const AI_MODELS = [
  { id: 'claude-sonnet-5-5', en: 'Claude Sonnet 5.5 — balanced (recommended)', tr: 'Claude Sonnet 5.5 — dengeli (önerilen)' },
  { id: 'claude-opus-5-5', en: 'Claude Opus 5.5 — deepest reasoning', tr: 'Claude Opus 5.5 — en derin akıl yürütme' },
  { id: 'claude-haiku-5-5', en: 'Claude Haiku 5.5 — fastest', tr: 'Claude Haiku 5.5 — en hızlı' },
];
export interface AiPrefs { enabled: boolean; model: string; maxTokens: number; sendPage: boolean }
const DEF: AiPrefs = { enabled: false, model: 'claude-sonnet-5-5', maxTokens: 2000, sendPage: true };
let cache: AiPrefs | null = null; let ver = 0; const subs = new Set<() => void>();
export const loadAi = (): AiPrefs => (cache ??= { ...DEF, ...loadPrefs('ai', {} as Partial<AiPrefs>) });
export const saveAi = (p: Partial<AiPrefs>) => { cache = { ...loadAi(), ...p }; savePrefs('ai', cache); ver++; subs.forEach((f) => f()); };
export const useAi = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver); return loadAi(); };

const BKEY = 'ti-ai-key'; // deliberately outside the app's data prefix: never mirrored, exported or backed up
export async function setKey(key: string): Promise<boolean> {
  const d = desktop(); let ok = false;
  if (d?.aiSetKey) ok = await d.aiSetKey(key.trim());
  else { try { if (key.trim()) localStorage.setItem(BKEY, key.trim()); else localStorage.removeItem(BKEY); ok = true; } catch { ok = false; } }
  saveAi({}); // let open panels re-check the key
  return ok;
}
export async function keyInfo(): Promise<{ set: boolean; tail?: string; where: 'desktop' | 'browser'; encrypted?: boolean }> {
  const d = desktop();
  if (d?.aiKeyInfo) return { ...(await d.aiKeyInfo()), where: 'desktop' };
  const k = localStorage.getItem(BKEY) || '';
  return { set: !!k, tail: k.slice(-4), where: 'browser' };
}

export interface Msg { role: 'user' | 'assistant'; content: string }
export async function chat(system: string, messages: Msg[]): Promise<string> {
  const p = loadAi();
  if (!p.enabled) throw new Error('AI is switched off in Settings.');
  const req = { model: p.model, max_tokens: p.maxTokens, system, messages };
  const d = desktop();
  if (d?.aiChat) {
    const r = await d.aiChat(req);
    if (r.error === 'no-key') throw new Error('no-key');
    if (r.error) throw new Error(r.error);
    return r.text ?? '';
  }
  const key = localStorage.getItem(BKEY);
  if (!key) throw new Error('no-key');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify(req),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
  return (j.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n');
}
