/* ===== Android shell (Capacitor) — loaded last; does nothing outside the Android app
   · hardware Back: closes the top dialog / palette / menu first, then goes back in the app's history, exits only from the start page
   · file exports (backups, CSV, flashcards, settings): written to Documents/TraderMath and offered to the Android share sheet
   · marks <html class="android"> so CSS can use larger touch targets; the layout itself follows the screen width
     (Galaxy Z Fold: outer screen ≈ phone layout, inner screen ≈ tablet layout; folding/unfolding does not restart the app) ===== */
(function (G) {
  'use strict';
  const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  document.documentElement.classList.add('android', 'native-app');
  const P = C.Plugins || {};
  // ---- Back button
  const esc = () => { const ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(ev); };
  const openOverlay = () => document.querySelector('.modal, .pal-ov, .ctx, .cmd-res');
  if (P.App && P.App.addListener) P.App.addListener('backButton', () => {
    if (openOverlay()) return esc();
    const dock = document.querySelector('.aidock'); if (dock && !dock.hidden && G.AI && G.AI.close) return G.AI.close();
    if (G.ENG && G.ENG.running) return esc(); // the test's own quit confirmation handles Escape
    const h = location.hash || '';
    if (!h || h === '#/' || h === '#/t/dash') return P.App.exitApp();
    history.back();
  });
  // ---- file export through the Filesystem + Share plugins
  const FS = P.Filesystem, SH = P.Share;
  if (G.UI && G.UI.download && FS) {
    const orig = G.UI.download;
    G.UI.download = async (name, text) => {
      try {
        const safe = String(name || 'export.txt').replace(/[^\w.\- ]+/g, '_');
        const r = await FS.writeFile({ path: 'TraderMath/' + safe, data: String(text), directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
        if (SH && SH.share) { try { await SH.share({ title: safe, url: r.uri, dialogTitle: safe }); } catch (e) { /* share sheet dismissed */ } }
        if (G.UI.toast) G.UI.toast((G.LANG && G.LANG.ui === 'tr' ? 'Kaydedildi: Belgeler/TraderMath/' : 'Saved: Documents/TraderMath/') + safe);
        return true;
      } catch (e) { return orig(name, text); }
    };
  }
})(window);
