// Optional AI layer. Off by default; works only after Eray switches it on and saves a key for a provider.
// Windows app: keys are encrypted by the OS and requests are made by the main process (the page never sees a key).
// Browser / single-file: the key stays in this browser only (never in backups) and the page calls the provider.
import { useSyncExternalStore } from 'react';
import { desktop } from './persist';
import { loadPrefs, savePrefs } from './store';

export type Provider = 'anthropic' | 'openai' | 'compatible' | 'local';
export const PROVIDERS: { id: Provider; en: string; tr: string; base: string; needsKey: boolean }[] = [
  { id: 'anthropic', en: 'Anthropic (Claude)', tr: 'Anthropic (Claude)', base: 'https://api.anthropic.com', needsKey: true },
  { id: 'openai', en: 'OpenAI', tr: 'OpenAI', base: 'https://api.openai.com/v1', needsKey: true },
  { id: 'compatible', en: 'OpenAI-compatible endpoint', tr: 'OpenAI uyumlu uç nokta', base: '', needsKey: false },
  { id: 'local', en: 'Local model (OpenAI-compatible, e.g. Ollama)', tr: 'Yerel model (OpenAI uyumlu, ör. Ollama)', base: 'http://localhost:11434/v1', needsKey: false },
];
/** Model IDs confirmed in Anthropic's model overview (Dec 2026). Other providers: load the list from the provider. */
export const ANTHROPIC_SUGGESTED = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'];

export type Depth = 'short' | 'medium' | 'long' | 'xl';
export type Style = 'step' | 'intuitive' | 'math' | 'shortcut' | 'trading' | 'socratic' | 'expert';
export interface Share { page: boolean; question: boolean; lesson: boolean; notes: boolean; mistakes: boolean; stats: boolean; goals: boolean }
export interface AiPrefs {
  enabled: boolean; provider: Provider; model: string; models: Partial<Record<Provider, string>>; baseUrl: Partial<Record<Provider, string>>;
  maxTokens: number; timeoutSec: number; depth: Depth; style: Style; lang: 'auto' | 'en' | 'tr'; share: Share; sendPage?: boolean;
}
const DEF: AiPrefs = {
  enabled: false, provider: 'anthropic', model: 'claude-sonnet-5-5', models: { anthropic: 'claude-sonnet-5-5' }, baseUrl: {},
  maxTokens: 2000, timeoutSec: 120, depth: 'medium', style: 'step', lang: 'auto',
  share: { page: true, question: true, lesson: true, notes: false, mistakes: true, stats: true, goals: true },
};
let cache: AiPrefs | null = null; let ver = 0; const subs = new Set<() => void>();
export const loadAi = (): AiPrefs => {
  if (cache) return cache;
  const raw = loadPrefs('ai', {} as Partial<AiPrefs>);
  const p: AiPrefs = { ...DEF, ...raw, share: { ...DEF.share, ...(raw.share ?? {}) }, models: { ...DEF.models, ...(raw.models ?? {}) }, baseUrl: { ...(raw.baseUrl ?? {}) } };
  if (raw.sendPage === false) p.share.page = false; // 2.1 setting
  p.model = p.models[p.provider] ?? (p.provider === 'anthropic' ? raw.model ?? DEF.model : '');
  return (cache = p);
};
export const saveAi = (p: Partial<AiPrefs>) => {
  const cur = loadAi(); const next = { ...cur, ...p };
  if (p.model !== undefined) next.models = { ...next.models, [next.provider]: p.model };
  if (p.provider && p.model === undefined) next.model = next.models[p.provider] ?? '';
  cache = next; savePrefs('ai', cache); ver++; subs.forEach((f) => f());
};
export const useAi = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver); return loadAi(); };
export const baseFor = (p: AiPrefs) => p.baseUrl[p.provider] || PROVIDERS.find((x) => x.id === p.provider)!.base;

const bkey = (p: Provider) => (p === 'anthropic' ? 'ti-ai-key' : `ti-ai-key-${p}`); // outside the app's data prefix: never mirrored, exported or backed up
export async function setKey(key: string, provider = loadAi().provider): Promise<boolean> {
  const d = desktop(); let ok = false;
  if (d?.aiSetKey) ok = await d.aiSetKey(provider, key.trim());
  else { try { if (key.trim()) localStorage.setItem(bkey(provider), key.trim()); else localStorage.removeItem(bkey(provider)); ok = true; } catch { ok = false; } }
  // saving a key is the explicit switch-on: AI no longer stays off because a separate tick was missed
  saveAi(ok && key.trim() ? { enabled: true } : {}); return ok;
}
export async function keyInfo(provider = loadAi().provider): Promise<{ set: boolean; tail?: string; where: 'desktop' | 'browser'; encrypted?: boolean }> {
  const d = desktop();
  if (d?.aiKeyInfo) return { ...(await d.aiKeyInfo(provider)), where: 'desktop' };
  const k = localStorage.getItem(bkey(provider)) || '';
  return { set: !!k, tail: k.slice(-4), where: 'browser' };
}
export const providerNeedsKey = (p: Provider) => PROVIDERS.find((x) => x.id === p)!.needsKey;

export interface Msg { role: 'user' | 'assistant'; content: string }
export interface StreamDone { error?: string; kind?: string; usage?: { input?: number; output?: number }; ms?: number; partial?: boolean; attempts?: number }
export interface StreamHandle { cancel: () => void; done: Promise<StreamDone> }

/** Plain-language explanation of a provider error. */
export function explainError(kind: string | undefined, msg: string, tr: boolean): string {
  const T = (en: string, t: string) => (tr ? t : en);
  switch (kind) {
    case 'no-key': return T('No API key saved for this provider: Settings → AI providers.', 'Bu sağlayıcı için kayıtlı API anahtarı yok: Ayarlar → AI sağlayıcıları.');
    case 'auth': return T(`The provider rejected the key (${msg}). Check or replace it in Settings → AI providers.`, `Sağlayıcı anahtarı reddetti (${msg}). Ayarlar → AI sağlayıcıları’ndan kontrol edin veya değiştirin.`);
    case 'model': return T(`Model not available for this key (${msg}). Load the model list and pick another.`, `Model bu anahtarla kullanılamıyor (${msg}). Model listesini yükleyip başka bir model seçin.`);
    case 'rate': return T('Rate limit reached; the app retried twice. Wait a minute and try again.', 'Kullanım sınırına ulaşıldı; uygulama iki kez yeniden denedi. Bir dakika bekleyip tekrar deneyin.');
    case 'overloaded': case 'server': return T('The provider is busy or failing right now (retried twice). Try again shortly.', 'Sağlayıcı şu an yoğun veya hata veriyor (iki kez yeniden denendi). Biraz sonra tekrar deneyin.');
    case 'context': return T('The request is too long for this model. Turn off some shared context or clear the chat.', 'İstek bu model için çok uzun. Paylaşılan bağlamın bir kısmını kapatın veya sohbeti temizleyin.');
    case 'network': return T('No connection to the provider. The rest of the app keeps working offline.', 'Sağlayıcıya bağlantı yok. Uygulamanın geri kalanı çevrimdışı çalışmaya devam eder.');
    case 'timeout': return T('The request timed out (Settings → AI providers → timeout).', 'İstek zaman aşımına uğradı (Ayarlar → AI sağlayıcıları → zaman aşımı).');
    case 'cancelled': return T('Stopped.', 'Durduruldu.');
    case 'config': return msg;
    default: return msg;
  }
}

let seq = 0;
/** Stream an answer. Text arrives through onChunk; the promise resolves when the answer is complete, stopped or failed. */
export function streamChat(system: string, messages: Msg[], onChunk: (d: string) => void, onStatus?: (s: string) => void): StreamHandle {
  const p = loadAi();
  if (!p.enabled) return { cancel: () => {}, done: Promise.resolve({ error: 'AI is switched off in Settings.', kind: 'config' }) };
  const req = { provider: p.provider, model: p.model, baseUrl: p.baseUrl[p.provider], max_tokens: p.maxTokens, timeoutSec: p.timeoutSec, system, messages };
  const d = desktop();
  if (d?.aiStream) {
    const id = `s${Date.now()}-${++seq}`;
    const done = new Promise<StreamDone>((resolve) => { d.aiStream!(id, req, onChunk, resolve, (m: { status: string }) => onStatus?.(m.status)); });
    return { cancel: () => { d.aiCancel?.(id); }, done };
  }
  const ac = new AbortController();
  return { cancel: () => ac.abort('cancelled'), done: browserStream(req, onChunk, ac) };
}

/** Browser version (no main process): stream straight from the provider. */
async function browserStream(req: { provider: Provider; model: string; baseUrl?: string; max_tokens: number; timeoutSec: number; system: string; messages: Msg[] }, onChunk: (d: string) => void, ac: AbortController): Promise<StreamDone> {
  const key = localStorage.getItem(bkey(req.provider)) || '';
  if (!key && providerNeedsKey(req.provider)) return { error: 'no key', kind: 'no-key' };
  const base = (req.baseUrl || PROVIDERS.find((x) => x.id === req.provider)!.base).replace(/\/+$/, '');
  const timer = setTimeout(() => ac.abort('timeout'), req.timeoutSec * 1000);
  const t0 = Date.now(); let got = false;
  try {
    const anth = req.provider === 'anthropic';
    const res = await fetch(anth ? `${base}/v1/messages` : `${base}/chat/completions`, {
      method: 'POST', signal: ac.signal,
      headers: anth ? { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
        : { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(anth ? { model: req.model, max_tokens: req.max_tokens, system: req.system, messages: req.messages, stream: true }
        : { model: req.model, max_tokens: req.max_tokens, stream: true, messages: [{ role: 'system', content: req.system }, ...req.messages] }),
    });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      const msg = j?.error?.message || `HTTP ${res.status}`;
      const kind = res.status === 401 || res.status === 403 ? 'auth' : res.status === 404 ? 'model' : res.status === 429 ? 'rate' : res.status >= 500 ? 'server' : /too long|context/i.test(msg) ? 'context' : 'other';
      return { error: msg, kind };
    }
    const usage: StreamDone['usage'] = {};
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim(); if (!data || data === '[DONE]') continue;
        let j: any; try { j = JSON.parse(data); } catch { continue; } // eslint-disable-line @typescript-eslint/no-explicit-any
        if (anth) {
          if (j.type === 'content_block_delta' && j.delta?.text) { got = true; onChunk(j.delta.text); }
          else if (j.type === 'message_start') usage.input = j.message?.usage?.input_tokens;
          else if (j.type === 'message_delta') usage.output = j.usage?.output_tokens;
        } else {
          const d = j.choices?.[0]?.delta?.content; if (d) { got = true; onChunk(d); }
          if (j.usage) { usage.input = j.usage.prompt_tokens; usage.output = j.usage.completion_tokens; }
        }
      }
    }
    return { usage, ms: Date.now() - t0 };
  } catch (e) {
    if (ac.signal.aborted) return { error: 'stopped', kind: ac.signal.reason === 'timeout' ? 'timeout' : 'cancelled', partial: got };
    return { error: (e as Error).message, kind: 'network', partial: got };
  } finally { clearTimeout(timer); }
}

/** One-shot helper built on the stream (used by connection tests and generators). */
export async function chat(system: string, messages: Msg[]): Promise<string> {
  let text = '';
  const h = streamChat(system, messages, (d) => { text += d; });
  const r = await h.done;
  if (r.error && !(r.partial && r.kind === 'cancelled')) throw Object.assign(new Error(r.kind === 'no-key' ? 'no-key' : r.error), { kind: r.kind });
  return text;
}

export async function listModels(): Promise<{ models?: string[]; error?: string; kind?: string }> {
  const p = loadAi(); const d = desktop();
  if (d?.aiModels) return d.aiModels({ provider: p.provider, baseUrl: p.baseUrl[p.provider] });
  const key = localStorage.getItem(bkey(p.provider)) || '';
  const base = baseFor(p).replace(/\/+$/, '');
  try {
    const anth = p.provider === 'anthropic';
    const r = await fetch(anth ? `${base}/v1/models?limit=100` : `${base}/models`, { headers: anth ? { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } : key ? { authorization: `Bearer ${key}` } : {} });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: j?.error?.message || `HTTP ${r.status}`, kind: r.status === 401 ? 'auth' : 'other' };
    return { models: (j.data || []).map((m: { id: string }) => m.id) };
  } catch (e) { return { error: (e as Error).message, kind: 'network' }; }
}
