// The AI copilot in its own window (desktop: "Detach" → second monitor). It shares storage with the main
// window: it follows the module open there (ti.aiCtx) and asks the main window to open links (ti.nav).
import { useEffect, useState } from 'react';
import { applyTypo, useUi } from '../lib/ui';
import { LangCtx, loadHistory, loadSettings } from '../lib/store';
import type { AiCtx } from '../lib/aicontext';
import AiPanel from './AiPanel';

const readCtx = (): AiCtx => { try { const c = JSON.parse(localStorage.getItem('ti.aiCtx') || 'null'); if (c && c.key) return c; } catch { /* ignore */ } return { key: 'home', kind: 'home', title: 'Dashboard' }; };
const send = (m: Record<string, unknown>) => { try { localStorage.setItem('ti.nav', JSON.stringify({ ...m, n: Date.now() + Math.random() })); } catch { /* ignore */ } };

export default function DetachedAi() {
  const [ctx, setCtx] = useState(readCtx); const [settings, setSettings] = useState(loadSettings); const ui = useUi();
  useEffect(() => { const h = (e: StorageEvent) => { if (e.key === 'ti.aiCtx') setCtx(readCtx()); if (e.key?.endsWith('.settings')) setSettings(loadSettings()); }; window.addEventListener('storage', h); return () => window.removeEventListener('storage', h); }, []);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.documentElement.lang = settings.lang; document.title = 'Trading Interview — AI Copilot'; }, [settings]);
  useEffect(() => { document.documentElement.dataset.density = ui.density; applyTypo(ui.type, ui.density); }, [ui.density, ui.type]);
  return (
    <LangCtx.Provider value={settings.lang}>
      <AiPanel ctx={ctx} history={loadHistory()} lang={settings.lang} layout="window" openSettings={() => send({ page: 'aiprov' })}
        host={{ openGame: (id) => send({ game: id }), openRef: (ref) => send({ ref }), go: (page) => send({ page }) }} />
    </LangCtx.Provider>
  );
}
