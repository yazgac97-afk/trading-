// AI provider layer (electron/ai.cjs) against a LOCAL MOCK SSE server. These tests prove the plumbing —
// request format, streaming, usage, retries, cancellation, error classification — and never contact a real
// AI service. They are not a live verification of any provider.
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { _test: ai } = require('../electron/ai.cjs');

let server: Server; let base = ''; let hits: { path: string; body: Record<string, unknown> }[] = []; let flaky = 0;
beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = ''; req.on('data', (c) => (raw += c)); req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {}; hits.push({ path: req.url ?? '', body });
      const model = String(body.model ?? '');
      if (model === 'bad-key') { res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'invalid api key' } })); return; }
      if (model === 'missing') { res.writeHead(404, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'model not found' } })); return; }
      if (model === 'too-long') { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'maximum context length exceeded' } })); return; }
      if (model === 'flaky' && flaky++ < 1) { res.writeHead(429, { 'content-type': 'application/json', 'retry-after': '1' }); res.end(JSON.stringify({ error: { message: 'rate limit' } })); return; }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const parts = ['Hel', 'lo ', '$x^2$'];
      let i = 0;
      const tick = () => {
        if (i < parts.length) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] })}\n\n`); setTimeout(tick, model === 'slow' ? 300 : 5); return; }
        res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 3 } })}\n\n`);
        res.end('data: [DONE]\n\n');
      };
      tick();
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
});
afterAll(() => server.close());

function run(req: Record<string, unknown>, cancelAfterMs?: number) {
  const id = `t${Math.random()}`; let text = ''; const status: unknown[] = [];
  return new Promise<{ text: string; done: Record<string, unknown>; status: unknown[] }>((resolve) => {
    const sender = { send: (ch: string, m: { id: string; delta?: string }) => { if (m.id !== id) return; if (ch === 'ti:ai-chunk') text += m.delta; if (ch === 'ti:ai-status') status.push(m); if (ch === 'ti:ai-done') resolve({ text, done: m as Record<string, unknown>, status }); } };
    ai.stream(sender, id, { provider: 'local', baseUrl: base, system: 'S', messages: [{ role: 'user', content: 'hi' }], ...req });
    if (cancelAfterMs) setTimeout(() => ai.running.get(id)?.abort('cancelled'), cancelAfterMs);
  });
}

describe('AI provider layer (mock server, no real AI service)', () => {
  it('builds Anthropic and OpenAI-style requests', () => {
    const a = ai.buildRequest('anthropic', { model: 'claude-sonnet-5-5', system: 'sys', messages: [{ role: 'user', content: 'q' }] }, 'k');
    expect(a.url).toBe('https://api.anthropic.com/v1/messages');
    expect(a.headers['anthropic-version']).toBe('2023-06-01'); expect(a.headers['x-api-key']).toBe('k');
    expect(a.body).toMatchObject({ model: 'claude-sonnet-5-5', system: 'sys', stream: true });
    const o = ai.buildRequest('openai', { model: 'm', system: 'sys', messages: [{ role: 'user', content: 'q' }] }, 'k');
    expect(o.url).toBe('https://api.openai.com/v1/chat/completions'); expect(o.headers.authorization).toBe('Bearer k');
    expect(o.body.messages[0]).toEqual({ role: 'system', content: 'sys' });
    expect(() => ai.buildRequest('openai', { model: '' }, 'k')).toThrow();
  });
  it('rejects plain http except localhost', () => {
    expect(() => ai.baseUrl('compatible', 'http://example.com/v1')).toThrow();
    expect(ai.baseUrl('local', 'http://localhost:1234/v1/')).toBe('http://localhost:1234/v1');
    expect(() => ai.baseUrl('compatible', 'ftp://x')).toThrow();
  });
  it('classifies errors', () => {
    expect(ai.classify(401, '')).toBe('auth'); expect(ai.classify(404, '')).toBe('model'); expect(ai.classify(429, '')).toBe('rate');
    expect(ai.classify(529, '')).toBe('overloaded'); expect(ai.classify(400, 'prompt is too long')).toBe('context'); expect(ai.classify(500, '')).toBe('server');
  });
  it('parses Anthropic SSE events', async () => {
    const ev = (o: unknown) => `event: x\ndata: ${JSON.stringify(o)}\n\n`;
    const body = [ev({ type: 'message_start', message: { usage: { input_tokens: 9 } } }), ev({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'A' } }), ev({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'B' } }), ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 2 } })].join('');
    let out = ''; const r = await ai.readStream('anthropic', new Response(body), (d: string) => (out += d));
    expect(out).toBe('AB'); expect(r.usage).toEqual({ input: 9, output: 2 }); expect(r.stop).toBe('end_turn');
  });
  it('streams text and usage from an OpenAI-compatible local server', async () => {
    hits = [];
    const r = await run({ model: 'ok' });
    expect(r.text).toBe('Hello $x^2$'); expect(r.done.error).toBeUndefined();
    expect(r.done.usage).toEqual({ input: 12, output: 3 }); expect(hits[0].path).toBe('/v1/chat/completions');
    expect((hits[0].body.messages as { role: string }[])[0].role).toBe('system');
  });
  it('retries after a rate limit', async () => {
    flaky = 0; const r = await run({ model: 'flaky' });
    expect(r.text).toBe('Hello $x^2$'); expect(r.done.attempts).toBe(2); expect(r.status.length).toBe(1);
  }, 10000);
  it('reports auth, model and context errors with their kind', async () => {
    expect((await run({ model: 'bad-key' })).done.kind).toBe('auth');
    expect((await run({ model: 'missing' })).done.kind).toBe('model');
    expect((await run({ model: 'too-long' })).done.kind).toBe('context');
  });
  it('cancels a running stream and keeps the partial text', async () => {
    const r = await run({ model: 'slow' }, 450);
    expect(r.done.kind).toBe('cancelled'); expect(r.done.partial).toBe(true); expect(r.text.length).toBeGreaterThan(0); expect(r.text).not.toBe('Hello $x^2$');
  });
  it('refuses Anthropic without a saved key (nothing is sent)', async () => {
    hits = []; const id = 'nokey'; const done = await new Promise<Record<string, unknown>>((ok) => ai.stream({ send: (ch: string, m: Record<string, unknown>) => { if (ch === 'ti:ai-done') ok(m); } }, id, { provider: 'anthropic', model: 'x', messages: [] }));
    expect(done.kind).toBe('no-key'); expect(hits.length).toBe(0);
  });
});
