import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self' https://api.anthropic.com https://api.openai.com http://localhost:* http://127.0.0.1:*",
  "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-src 'none'",
].join('; ');
const cspPlugin = () => ({
  name: 'sd-csp', apply: 'build' as const,
  transformIndexHtml: (html: string) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

// Single-file build: everything is inline, so nothing at all may be loaded from anywhere.
const CSP_SINGLE = [
  "default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", "img-src data: blob:", "font-src data:",
  "media-src data: blob:", "connect-src https://api.anthropic.com https://api.openai.com http://localhost:* http://127.0.0.1:*", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'",
].join('; ');
const cspSingle = () => ({
  name: 'sd-csp-single', apply: 'build' as const,
  transformIndexHtml: (html: string) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP_SINGLE}" />`).replace(/\s*<link rel="icon"[^>]*>/g, '').replace('</head>', `    <link rel="icon" type="image/png" href="data:image/png;base64,${readFileSync(new URL('./src/assets/icon.png', import.meta.url)).toString('base64')}" />\n  </head>`),
});

// --mode single: one self-contained HTML file (opens from disk in any browser, no install).
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: mode === 'single' ? [react(), viteSingleFile(), cspSingle()] : [react(), cspPlugin()],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500, assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096 },
  test: { globals: true, environment: 'node', include: ['tests/**/*.test.ts'] },
}));
