// Opens a PDF through range requests, repairs a missing cross-reference table in memory, and never runs scripts.
export async function openArgs(pdfjs, m, extra = {}) {
  const common = { cMapUrl: '/pdf/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdf/standard_fonts/', wasmUrl: '/pdf/wasm/', iccUrl: '/pdf/iccs/', isEvalSupported: false, enableXfa: false, verbosity: 0, password: m.password || undefined, ...extra };
  const head = await fetch(m.url, { headers: { range: 'bytes=0-65535' } }); if (!head.ok) throw Object.assign(new Error('missing'), { name: 'MissingFile' });
  const first = new Uint8Array(await head.arrayBuffer()), total = +(head.headers.get('content-range') || '').split('/')[1] || first.length;
  const go = async arg => { const t = pdfjs.getDocument({ ...common, ...arg }); try { return await t.promise; } catch (e) { t.destroy(); throw e; } };
  try {
    if (total <= first.length) return await go({ data: first.slice() });
    const T = new (class extends pdfjs.PDFDataRangeTransport { requestDataRange(a, b) { fetch(m.url, { headers: { range: `bytes=${a}-${b - 1}` } }).then(r => r.arrayBuffer()).then(x => this.onDataRange(a, new Uint8Array(x))).catch(() => this.onDataRange(a, new Uint8Array(0))); } })(total, first);
    return await go({ range: T, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144 });
  } catch (e) {
    if (e.name !== 'InvalidPDFException') throw e; const all = new Uint8Array(await (await fetch(m.url)).arrayBuffer()), fixed = repair(all); if (!fixed) throw e; const d = await go({ data: fixed }); d.repaired = true; return d;
  }
}
export function repair(bytes) { const s = new TextDecoder('latin1').decode(bytes); let id = null; for (const x of s.matchAll(/(\d+)\s+(\d+)\s+obj\b(?:(?!endobj)[\s\S]){0,400}?\/Type\s*\/Catalog\b/g)) id = x[1] + ' ' + x[2]; if (!id) return null; const t = new TextEncoder().encode(`\nendobj\ntrailer\n<< /Root ${id} R >>\nstartxref\n0\n%%EOF\n`); const o = new Uint8Array(bytes.length + t.length); o.set(bytes); o.set(t, bytes.length); return o; }
