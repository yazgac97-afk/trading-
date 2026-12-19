// Phone keyboard: keep the field you are typing in visible.
// Android 15+ draws the app edge-to-edge, and on some phones the page is not resized when the keyboard opens, so
// the keyboard covers the AI box. When that happens we lift the content by the keyboard's height (--kb).
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';

export function installKeyboardFix(): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const root = document.documentElement;
  let full = window.innerHeight;
  const handles: { remove: () => void }[] = [];
  const reveal = () => {
    const el = document.activeElement as HTMLElement | null;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  void Keyboard.addListener('keyboardDidShow', ({ keyboardHeight }) => {
    // if the page already shrank, the system handled it; otherwise lift by the keyboard height
    const shrunk = full - window.innerHeight;
    const lift = shrunk > keyboardHeight * 0.5 ? 0 : keyboardHeight;
    root.style.setProperty('--kb', `${lift}px`);
    root.classList.add('kb-open');
    setTimeout(reveal, 60);
  }).then((h) => handles.push(h));
  void Keyboard.addListener('keyboardDidHide', () => {
    root.style.setProperty('--kb', '0px');
    root.classList.remove('kb-open');
    full = window.innerHeight;
  }).then((h) => handles.push(h));
  const onResize = () => { if (!root.classList.contains('kb-open')) full = window.innerHeight; };
  window.addEventListener('resize', onResize);
  return () => { handles.forEach((h) => h.remove()); window.removeEventListener('resize', onResize); };
}

/** Connectivity self-test (CI emulator): opened with tradinginterview://ci-ai-probe. Sends ONE request to the
 *  Anthropic API with a dummy key — no user data, no saved key — and shows the HTTP status. A 401 "invalid key"
 *  answer proves the phone reaches the provider through the native HTTP path used by the AI coach. */
export function installAiProbe(show: (msg: string) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const run = async (url?: string) => {
    if (!url || !url.startsWith('tradinginterview://ci-ai-probe')) return;
    try {
      const r = await CapacitorHttp.request({ url: 'https://api.anthropic.com/v1/messages', method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': 'sk-ant-ci-probe-invalid', 'anthropic-version': '2023-06-01' }, data: { model: 'claude-haiku-5-5', max_tokens: 1, messages: [{ role: 'user', content: 'ping' }] }, responseType: 'json', connectTimeout: 20000, readTimeout: 30000 });
      let j = r.data as { error?: { message?: string } } | string; if (typeof j === 'string') { try { j = JSON.parse(j); } catch { /* text */ } }
      show(`AI-PROBE status=${r.status} ${typeof j === 'object' ? j?.error?.message ?? '' : ''}`.trim());
    } catch (e) { show(`AI-PROBE error ${(e as Error).message}`); }
  };
  void CapApp.getLaunchUrl().then((u) => run(u?.url)).catch(() => {});
  let h: { remove: () => void } | undefined;
  void CapApp.addListener('appUrlOpen', (e) => { void run(e.url); }).then((x) => { h = x; });
  return () => h?.remove();
}
