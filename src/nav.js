// Hierarchical, collapsible, searchable sidebar with pinned and recent items, drag-and-drop ordering,
// adjustable width, keyboard navigation, breadcrumbs and back/forward history.
import { L, LL, h, clear, store } from './core.js';

export const NAV = [
  { id: 'ws', t: ['Workspace', 'Çalışma alanı'], items: [
    ['dash', '#/', '◫', ['Dashboard', 'Kontrol paneli']], ['cont', 'act:continue', '↻', ['Continue training', 'Antrenmana devam']], ['daily', '#/daily', '◷', ['Daily training plan', 'Günlük antrenman planı']],
    ['iv', '#/interview', '⚑', ['Interview simulator', 'Mülakat simülatörü']], ['recent', '#/library?f=recent', '↺', ['Recently played', 'Son oynananlar']], ['favs', '#/library?f=fav', '★', ['Favorites', 'Favoriler']], ['term', '#/terminal', '▦', ['Terminal watchlist', 'Terminal izleme listesi']]] },
  { id: 'tr', t: ['Training', 'Antrenman'], items: [
    ['lib', '#/library', '▤', ['Game library', 'Oyun kütüphanesi']], ['mm', '#/library?m=market', '⇄', ['Market making games', 'Piyasa yapıcılık oyunları']], ['trd', '#/library?m=trading', '$', ['Trading games', 'Trading oyunları']],
    ['mth', '#/library?m=numerical', '±', ['Mental mathematics', 'Zihinden matematik']], ['prb', '#/library?m=prob', 'P', ['Probability & statistics', 'Olasılık & istatistik']], ['est', '#/library?m=estimation', '≈', ['Estimation games', 'Tahmin oyunları']],
    ['cog', '#/library?m=cognitive', '◈', ['Cognitive training', 'Bilişsel antrenman']], ['rea', '#/library?s=reaction', '⚡', ['Reaction & attention', 'Tepki & dikkat']], ['cus', '#/custom', '✎', ['Custom training', 'Özel antrenman']]] },
  { id: 'lc', t: ['Learning centre', 'Öğrenme merkezi'], items: [
    ['tut', '#/learn/tutorials', '▶', ['Interactive tutorials', 'Etkileşimli eğitimler']], ['str', '#/learn/strategies', '♞', ['Strategy academy', 'Strateji akademisi']], ['fml', '#/learn/formulas', 'Σ', ['Mathematical library', 'Matematik kütüphanesi']],
    ['sct', '#/learn/shortcuts', '⚙', ['Shortcut library', 'Kısayol kütüphanesi']], ['rul', '#/learn/rules', '§', ['Rulebooks', 'Kural kitapları']], ['les', '#/learn/lessons', '¶', ['Lessons', 'Dersler']], ['fc', '#/flashcards', '▣', ['Flashcards', 'Kartlar']],
    ['mis', '#/mistakes', '✗', ['Mistake notebook', 'Hata defteri']], ['ai', 'ai:coach', '✦', ['AI coach', 'AI koç']]] },
  { id: 'pf', t: ['Performance', 'Performans'], items: [
    ['ov', '#/analytics', '◩', ['Performance overview', 'Performans özeti']], ['skm', '#/skills', '⌬', ['Skill map', 'Beceri haritası']], ['ses', '#/sessions', '☰', ['Historical sessions', 'Geçmiş oturumlar']],
    ['rep', '#/sessions?replay=1', '⏵', ['Session replay', 'Oturum tekrarı']], ['wk', '#/analytics?v=weak', '▽', ['Weakness analysis', 'Zayıflık analizi']], ['mas', '#/mastery', '◆', ['Mastery tracking', 'Ustalık takibi']], ['rec', '#/records', '♛', ['Personal records', 'Kişisel rekorlar']]] },
  { id: 'sy', t: ['System', 'Sistem'], items: [
    ['set', '#/settings', '⚒', ['Settings', 'Ayarlar']], ['keys', '#/settings?c=keys', '⌨', ['Keyboard shortcuts', 'Klavye kısayolları']], ['wsc', '#/settings?c=workspace', '▥', ['Workspace configuration', 'Çalışma alanı yapılandırması']],
    ['dat', '#/settings?c=data', '⛁', ['Data management', 'Veri yönetimi']], ['aic', '#/settings?c=ai', '✧', ['AI configuration', 'AI yapılandırması']]] },
];
const ALL = () => NAV.flatMap((g) => g.items.map((it) => ({ g, it })));
export const findItem = (id) => ALL().find((x) => x.it[0] === id)?.it;
export const itemFor = (hash) => { const exact = ALL().find((x) => x.it[1] === hash); if (exact) return exact; const base = hash.split('?')[0]; return ALL().find((x) => x.it[1] === base) || null; };
// ---------- history (back / forward) ----------
const HS = { stack: JSON.parse(sessionStorage.getItem('navstack') || '[]'), i: +(sessionStorage.getItem('navi') || -1), moving: false };
export function noteVisit(hash) {
  if (HS.moving) { HS.moving = false; } else { if (HS.stack[HS.i] !== hash) { HS.stack = HS.stack.slice(0, HS.i + 1); HS.stack.push(hash); if (HS.stack.length > 80) HS.stack.shift(); HS.i = HS.stack.length - 1; } }
  sessionStorage.setItem('navstack', JSON.stringify(HS.stack)); sessionStorage.setItem('navi', String(HS.i));
  if (!hash.startsWith('#/g/') || true) { const r = store.get('nav.recent', []).filter((x) => x !== hash); r.unshift(hash); store.set('nav.recent', r.slice(0, 8)); }
}
export const canBack = () => HS.i > 0, canFwd = () => HS.i < HS.stack.length - 1;
export function navBack() { if (!canBack()) return false; HS.i--; HS.moving = true; location.hash = HS.stack[HS.i]; return true; }
export function navFwd() { if (!canFwd()) return false; HS.i++; HS.moving = true; location.hash = HS.stack[HS.i]; return true; }
// ---------- sidebar ----------
const NS = () => store.get('nav', { mode: 'full', w: 224, closed: [], order: null, itemOrder: {}, pins: ['dash', 'lib', 'mth', 'mis'] });
const saveNS = (n) => store.set('nav', n);
export const sbMode = () => NS().mode;
export function setSbMode(m) { const n = NS(); n.mode = m; saveNS(n); }
export const pins = () => NS().pins || [];
export function togglePin(id) { const n = NS(); n.pins = n.pins || []; const i = n.pins.indexOf(id); if (i >= 0) n.pins.splice(i, 1); else if (n.pins.length < 9) n.pins.push(id); saveNS(n); }
export function sidebar({ go, act, labelFor, counts, gameName }) {
  const n = NS(); const cur = location.hash || '#/'; let q = '';
  const sb = h('nav.sb', { tabIndex: 0, 'aria-label': L('Main navigation', 'Ana gezinme') });
  const groups = (n.order ? n.order.map((id) => NAV.find((g) => g.id === id)).filter(Boolean) : NAV.slice()); for (const g of NAV) if (!groups.includes(g)) groups.push(g);
  const run = (it) => { const [, target] = it; if (target.startsWith('#')) go(target); else act(target); };
  const itemEl = (it, gid, extra = {}) => { const [id, target, ic, lab] = it; const on = target === cur || (target.split('?')[0] === cur.split('?')[0] && target.includes('?') === cur.includes('?') && target === cur);
    const el = h('div.it' + (on ? '.on' : ''), { role: 'link', title: LL(lab) + (extra.key ? '  (' + extra.key + ')' : ''), 'data-id': id, draggable: gid ? 'true' : null, onclick: () => run(it), oncontextmenu: (e) => { e.preventDefault(); togglePin(id); redraw(); } },
      h('span.ic', ic), h('span', LL(lab)), counts && counts[id] != null ? h('span.c', String(counts[id])) : null, pins().includes(id) && gid ? h('span.pin', '📌') : null);
    if (gid) { el.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', gid + '|' + id); });
      el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('dragover'); }); el.addEventListener('dragleave', () => el.classList.remove('dragover'));
      el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('dragover'); const [g2, src] = e.dataTransfer.getData('text/plain').split('|'); if (g2 !== gid || src === id) return; const m = NS(); const grp = NAV.find((x) => x.id === gid); const ord = m.itemOrder[gid] || grp.items.map((x) => x[0]); const a = ord.filter((x) => x !== src); a.splice(a.indexOf(id), 0, src); m.itemOrder[gid] = a; saveNS(m); redraw(); }); }
    return el; };
  const body = h('div');
  const redraw = () => { clear(body); const m = NS(); const fd = (t) => String(t).replace(/[İIı]/g, 'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const qq = fd(q);
    // pinned
    const pp = pins().map(findItem).filter(Boolean); if (pp.length && !qq) body.appendChild(h('div.grp', h('div.gh', h('span', L('Pinned', 'Sabitlenenler'))), pp.map((it, i) => itemEl(it, null, { key: 'Ctrl+' + (i + 1) }))));
    // recent pages
    const rc = store.get('nav.recent', []).filter((x) => x !== cur).slice(0, 4); if (rc.length && !qq && m.mode !== 'icons') body.appendChild(h('div.grp', h('div.gh', { onclick: () => toggle('rc') }, h('span', L('Recent', 'Son açılanlar')), h('span.car', m.closed.includes('rc') ? '▸' : '▾')), m.closed.includes('rc') ? null : rc.map((hs) => itemEl(['r:' + hs, hs, '·', [labelFor(hs, 'en'), labelFor(hs, 'tr')]], null))));
    for (const g of groups) { let items = g.items.slice(); const ord = m.itemOrder[g.id]; if (ord) items.sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0]));
      if (qq) items = items.filter((it) => fd(LL(it[3]) + ' ' + it[3].join(' ')).includes(qq)); if (!items.length) continue;
      const closed = !qq && m.closed.includes(g.id);
      const gh = h('div.gh', { draggable: 'true', title: L('Drag to reorder · click to fold', 'Sıralamak için sürükle · katlamak için tıkla'), onclick: () => toggle(g.id) }, h('span', LL(g.t)), h('span.car', closed ? '▸' : '▾'));
      gh.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', 'G|' + g.id)); gh.addEventListener('dragover', (e) => e.preventDefault());
      gh.addEventListener('drop', (e) => { const [k, src] = e.dataTransfer.getData('text/plain').split('|'); if (k !== 'G' || src === g.id) return; const mm = NS(); const o2 = (mm.order || NAV.map((x) => x.id)).filter((x) => x !== src); o2.splice(o2.indexOf(g.id), 0, src); mm.order = o2; saveNS(mm); location.reload(); });
      body.appendChild(h('div.grp', gh, closed ? null : items.map((it) => itemEl(it, g.id)))); } };
  const toggle = (id) => { const m = NS(); const i = m.closed.indexOf(id); if (i >= 0) m.closed.splice(i, 1); else m.closed.push(id); saveNS(m); redraw(); };
  const search = h('input.inp', { placeholder: L('Filter menu…', 'Menüde ara…'), oninput: (e) => { q = e.target.value; redraw(); }, onkeydown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(0); } else if (e.key === 'Enter') { const f = body.querySelector('.it'); f?.click(); } } });
  sb.append(h('div.sbs', search), body, h('div.sbs', { style: { borderTop: '1px solid var(--bd)', borderBottom: 0, fontSize: '10.5px', color: 'var(--mut)' } }, L('Right-click an item to pin it (Ctrl+1–9). Drag to reorder.', 'Sabitlemek için öğeye sağ tıkla (Ctrl+1–9). Sıralamak için sürükle.')));
  // keyboard: ↑ ↓ move, Enter open, ← → fold
  let kf = -1; const its = () => [...body.querySelectorAll('.it')];
  const focusItem = (i) => { const a = its(); if (!a.length) return; kf = Math.max(0, Math.min(a.length - 1, i)); a.forEach((x, j) => x.classList.toggle('kf', j === kf)); a[kf].scrollIntoView({ block: 'nearest' }); sb.focus({ preventScroll: true }); };
  sb.addEventListener('keydown', (e) => { if (e.target === search) return; const a = its(); if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(kf + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); if (kf <= 0) search.focus(); else focusItem(kf - 1); } else if (e.key === 'Enter' && a[kf]) { e.preventDefault(); a[kf].click(); } else if (e.key === 'Home') focusItem(0); else if (e.key === 'End') focusItem(a.length - 1); });
  sb.addEventListener('focus', () => { if (kf < 0) focusItem(Math.max(0, its().findIndex((x) => x.classList.contains('on')))); });
  // adjustable width
  const grip = h('div.grip'); grip.onpointerdown = (e) => { e.preventDefault(); const x0 = e.clientX, w0 = NS().w || 224; const shell = sb.parentElement;
    const mv = (ev) => { const w = Math.max(170, Math.min(380, w0 + ev.clientX - x0)); shell.style.setProperty('--sb', w + 'px'); }; const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); const m = NS(); m.w = Math.max(170, Math.min(380, w0 + ev.clientX - x0)); saveNS(m); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); };
  sb.style.position = 'sticky'; sb.appendChild(grip);
  redraw(); sb.focusSearch = () => search.focus(); sb.focusFirst = () => focusItem(0); return sb;
}
export function crumbs(trail, { onMenu }) {
  return h('div.crumbs', h('button.nb.mob', { onclick: onMenu, title: L('Menu', 'Menü') }, '☰'),
    h('button.nb', { disabled: !canBack(), title: L('Back (Alt+←)', 'Geri (Alt+←)'), onclick: navBack }, '‹'), h('button.nb', { disabled: !canFwd(), title: L('Forward (Alt+→)', 'İleri (Alt+→)'), onclick: navFwd }, '›'),
    ...trail.flatMap(([lab, hash], i) => [i ? h('span', '/') : null, hash ? h('a', { onclick: () => { location.hash = hash; } }, lab) : h('span', { style: { color: 'var(--tx)' } }, lab)]), h('span.sp'),
    h('span.crh', h('span.kbd', 'Ctrl+K'), ' ', L('search everything', 'her şeyde ara'), ' · ', h('span.kbd', '?'), ' ', L('shortcuts', 'kısayollar')));
}
