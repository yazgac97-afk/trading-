// Android path of the AI client (native HTTP via CapacitorHttp), with the native layer mocked.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: { url: string; headers: Record<string, string>; data: any }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
let replies: (() => any)[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
  CapacitorHttp: { request: vi.fn(async (o: any) => { calls.push(o); const r = replies.shift(); if (!r) throw new Error('no reply'); return r(); }) }, // eslint-disable-line @typescript-eslint/no-explicit-any
}));

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = String(v); }, removeItem: (k: string) => { delete store[k]; }, key: () => null, length: 0 }; // eslint-disable-line @typescript-eslint/no-explicit-any

const { saveAi, streamChat, listModels } = await import('../src/lib/ai');
const run = async () => { let t = ''; const r = await streamChat('S', [{ role: 'user', content: 'hi' }], (d) => { t += d; }).done; return { t, r }; };

describe('AI on Android (native HTTP, mocked)', () => {
  beforeEach(() => { calls.length = 0; replies = []; store['ti-ai-key'] = ' sk-ant-x \n'; saveAi({ enabled: true, provider: 'anthropic', model: 'claude-sonnet-5-5' }); });
  it('sends an Anthropic request without browser-only headers and returns the text', async () => {
    replies = [() => ({ status: 200, headers: {}, data: { content: [{ type: 'text', text: 'Hello ' }, { type: 'text', text: 'there' }], usage: { input_tokens: 5, output_tokens: 2 } } })];
    const { t, r } = await run();
    expect(t).toBe('Hello there'); expect(r.error).toBeUndefined(); expect(r.usage).toEqual({ input: 5, output: 2 });
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    expect(calls[0].headers['x-api-key']).toBe('sk-ant-x');
    expect(calls[0].headers['anthropic-dangerous-direct-browser-access']).toBeUndefined();
    expect(calls[0].data.stream).toBeUndefined(); expect(calls[0].data.system).toBe('S');
  });
  it('reports a rejected key as auth with the provider message', async () => {
    replies = [() => ({ status: 401, headers: {}, data: { error: { message: 'invalid x-api-key' } } })];
    const { r } = await run(); expect(r.kind).toBe('auth'); expect(r.error).toBe('invalid x-api-key');
  });
  it('retries after 429 and succeeds', async () => {
    replies = [() => ({ status: 429, headers: { 'retry-after': '0.01' }, data: {} }), () => ({ status: 200, headers: {}, data: { content: [{ type: 'text', text: 'ok' }] } })];
    const { t, r } = await run(); expect(t).toBe('ok'); expect(r.attempts).toBe(2);
  });
  it('a dropped connection is retried, then reported as network', async () => {
    replies = [];
    const { r } = await run(); expect(r.kind).toBe('network'); expect(calls.length).toBe(3);
  }, 15000);
  it('JSON returned as text is parsed', async () => {
    replies = [() => ({ status: 200, headers: {}, data: JSON.stringify({ content: [{ type: 'text', text: 'txt' }] }) })];
    expect((await run()).t).toBe('txt');
  });
  it('Stop resolves at once', async () => {
    replies = [() => new Promise((res) => setTimeout(() => res({ status: 200, headers: {}, data: { content: [{ type: 'text', text: 'late' }] } }), 300))];
    let t = ''; const h = streamChat('S', [{ role: 'user', content: 'x' }], (d) => { t += d; }); h.cancel();
    const r = await h.done; expect(r.kind).toBe('cancelled'); expect(t).toBe('');
  });
  it('no key → nothing sent; OpenAI path; model list', async () => {
    delete store['ti-ai-key'];
    expect((await run()).r.kind).toBe('no-key'); expect(calls.length).toBe(0);
    store['ti-ai-key-openai'] = 'sk-o'; saveAi({ provider: 'openai', model: 'gpt-x' });
    replies = [() => ({ status: 200, headers: {}, data: { choices: [{ message: { content: 'oa' } }], usage: { prompt_tokens: 3, completion_tokens: 1 } } })];
    const o = await run(); expect(o.t).toBe('oa'); expect(calls[0].url).toBe('https://api.openai.com/v1/chat/completions'); expect(calls[0].headers.authorization).toBe('Bearer sk-o');
    replies = [() => ({ status: 200, headers: {}, data: { data: [{ id: 'm1' }, { id: 'm2' }] } })];
    expect((await listModels()).models).toEqual(['m1', 'm2']);
  });
});
