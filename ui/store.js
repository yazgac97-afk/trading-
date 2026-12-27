// Settings, current document, shared state.
import { S, L, B, db, emit, AND } from './lib.js'; import { DIALS, TOOLS } from '../core/tools.js';
export const THEMES = [['tt-dark', 'TT Dark', 'TT Dark'], ['tt-black', 'TT Black', 'TT Black'], ['tt-bluegrid', 'Blue Grid', 'Blue Grid'], ['tt-slate', 'Slate', 'Slate']];
export const SELB = [['ask', 'Sor', 'Ask', 'ask'], ['explain', 'Açıkla', 'Explain', 'bulb'], ['sum', 'Özetle', 'Summarise', 'summary'], ['tr', 'Çevir', 'Translate', 'tr'], ['arg', 'Argüman', 'Argument', 'args'], ['num', 'Rakamlar', 'Numbers', 'nums'], ['note', 'Not', 'Note', 'notes'], ['card', 'Kart', 'Flashcard', 'card'], ['copy', 'Kopyala', 'Copy', 'copy']];
export const NAV = [['home', 'Ana sayfa', 'Home', 'home'], ['library', 'Kütüphane', 'Library', 'library'], ['shred', 'Parçala', 'Shred', 'shred'], ['read', 'Oku', 'Read', 'read'], ['summary', 'Özet', 'Summary', 'summary'], ['arguments', 'Argümanlar', 'Arguments', 'args'], ['numbers', 'Rakamlar', 'Numbers', 'nums'], ['tables', 'Tablolar', 'Tables', 'tables'], ['map', 'Harita', 'Map', 'map'], ['test', 'Beni test et', 'Test me', 'test'], ['notes', 'Notlar', 'Notes', 'notes'], ['ask', 'AI’a sor', 'Ask AI', 'ask'], ['settings', 'Ayarlar', 'Settings', 'settings']];
const O = (k, g, ty, def, tr, en, htr, hen, x) => ({ k, g, ty, def, tr, en, htr, hen, ...x });
export const SGROUPS = [['general', 'Genel', 'General'], ['look', 'Görünüm', 'Appearance'], ['reading', 'Okuma', 'Reading'], ['shred', 'Parçalama varsayılanları', 'Shred defaults'], ['tools', 'Araçlar', 'Tools'], ['ai', 'AI ve maliyet', 'AI and cost'], ['web', 'Web', 'Web'], ['test', 'Beni test et', 'Test me'], ['keys', 'Kısayollar', 'Shortcuts'], ['privacy', 'Gizlilik', 'Privacy'], ['storage', 'Depolama', 'Storage'], ['about', 'Hakkında', 'About']];
export const SETS = [
  O('lang', 'general', 'seg', 'tr', 'Dil', 'Language', 'Menülerin ve düğmelerin dili.', 'Language of the menus and buttons.', { list: [['tr', 'Türkçe', 'Türkçe'], ['en', 'English', 'English']] }),
  O('start', 'general', 'sel', 'home', 'Açılış sayfası', 'Start page', 'Uygulama açılınca gelen sayfa.', 'The page shown when the app starts.', { list: [['home', 'Ana sayfa', 'Home'], ['library', 'Kütüphane', 'Library'], ['last', 'Son belge', 'Last document']] }),
  O('importLink', 'general', 'seg', false, 'İçe aktarırken', 'When importing', 'Kopyala: PDF kütüphaneye kopyalanır. Bağla: dosya yerinde kalır.', 'Copy puts the PDF in the library. Link leaves the file where it is.', { list: [[false, 'Kopyala', 'Copy'], [true, 'Bağla', 'Link']] }),
  O('autoEngine', 'general', 'sw', true, 'Yeni belgeyi hemen incele', 'Analyse new documents at once', 'Metin, tablo ve rakamlar arka planda, internetsiz ve ücretsiz çıkarılır.', 'Text, tables and numbers are extracted in the background, offline and free.'),
  O('ocr', 'general', 'sw', true, 'Taranmış sayfalarda OCR', 'OCR on scanned pages', 'Metni olmayan sayfaları bilgisayarında okur.', 'Reads pages without text on your computer.'),
  O('theme', 'look', 'sel', 'tt-dark', 'Tema', 'Theme', 'Uygulamanın renkleri.', 'Colours of the app.', { list: THEMES }),
  O('zoom', 'look', 'zoom', 1, 'Uygulama yakınlığı', 'App zoom', 'Ctrl ile +, − ve 0 ya da Ctrl ile fare tekerleği.', 'Ctrl with +, − or 0, or Ctrl with the mouse wheel.'),
  O('labels', 'look', 'sw', true, 'Kaynak işaretleri', 'Source markers', 'Cümlenin belgeden, çıkarımdan, webden ya da tahminden geldiğini gösteren renkli işaret.', 'Coloured marker showing whether a sentence comes from the document, inference, the web or speculation.'),
  O('cites', 'look', 'sw', true, 'Sayfa bağlantıları', 'Page citations', 'Cümle sonlarındaki sayfa düğmeleri.', 'Page buttons at the end of sentences.'),
  O('navHide', 'look', 'multi', [], 'Menüdeki sayfalar', 'Pages in the menu', 'Kapatılanlara Ctrl+K ile ulaşılır.', 'Hidden pages stay reachable with Ctrl+K.', { list: NAV.filter(n => !['home', 'settings'].includes(n[0])).map(n => n.slice(0, 3)), inv: 1 }),
  O('pageTheme', 'reading', 'seg', 'white', 'Sayfa rengi', 'Page colour', 'Yalnızca PDF sayfasını değiştirir.', 'Changes only the PDF page.', { list: [['white', 'Beyaz', 'White'], ['sepia', 'Sepya', 'Sepia'], ['dark', 'Koyu', 'Dark']] }),
  O('view', 'reading', 'sel', 'cont', 'Sayfa görünümü', 'Page view', 'Sayfaların dizilişi.', 'How pages are arranged.', { list: [['cont', 'Sürekli', 'Continuous'], ['single', 'Tek sayfa', 'Single page'], ['double', 'İki sayfa', 'Two pages']] }),
  O('linkScroll', 'reading', 'sw', false, 'Bağlı kaydırma', 'Linked scrolling', 'Sayfa ile özet birbirini izler.', 'The page and the summary follow each other.'),
  O('dots', 'reading', 'sw', true, 'Kenar noktaları', 'Margin dots', 'Argüman, rakam, tablo ve notların yerini sayfa kenarında gösterir.', 'Shows where arguments, numbers, tables and notes are, in the page margin.'),
  O('hover', 'reading', 'sw', true, 'Alıntı önizlemesi', 'Citation preview', 'Sayfa düğmesinin üzerine gelince bölümü gösterir.', 'Shows the passage when you hover over a page button.'),
  O('selBtns', 'reading', 'multi', [], 'Seçim menüsü', 'Selection menu', 'Metin seçince çıkan düğmeler.', 'Buttons shown when you select text.', { list: SELB.map(b => b.slice(0, 3)), inv: 1 }),
  ...DIALS.map(d => O('dial.' + d.k, 'shred', 'sel', d.def, d.tr, d.en, 'Parçala sayfası bu değerle açılır.', 'The Shred page starts with this value.', { list: d.list })),
  O('askTier', 'ai', 'seg', 'balanced', 'AI’a sor kalitesi', 'Ask AI quality', 'Sohbetin varsayılan modeli.', 'Default model for chat.', { list: DIALS.find(d => d.k === 'tier').list }),
  O('monthLimit', 'ai', 'num', 0, 'Aylık sınır (USD)', 'Monthly limit (USD)', 'Sınıra ulaşınca AI işleri durur. 0: sınır yok.', 'AI work pauses at this amount. 0 means no limit.', { min: 0, step: 1 }),
  O('confirmOver', 'ai', 'num', 1, 'Onay eşiği (USD)', 'Ask before (USD)', 'Tahmini maliyet bunu geçerse başlamadan sorar.', 'Asks before starting when the estimate is above this.', { min: 0, step: 0.5 }),
  O('parallel', 'ai', 'num', 3, 'Aynı anda istek', 'Parallel requests', 'Hız sınırına takılıyorsan azalt.', 'Lower it if you hit rate limits.', { min: 1, max: 8, step: 1 }),
  O('askWeb', 'web', 'sw', false, 'Sohbette web açık başlasın', 'Chat starts with web on', 'Kapalıyken yalnızca belge ve genel bilgi kullanılır.', 'When off, only the document and general knowledge are used.'),
  O('webMax', 'web', 'num', 5, 'Bir çalışmada en çok soru', 'Questions per run', 'Webe yalnızca arama sorusu gider, belge gitmez.', 'Only the search question is sent, never the document.', { min: 1, max: 15, step: 1 }),
  O('t.count', 'test', 'num', 10, 'Soru sayısı', 'Number of questions', 'Yeni testlerin varsayılanı.', 'Default for new tests.', { min: 1, max: 100, step: 1 }),
  O('t.diff', 'test', 'seg', 'mid', 'Zorluk', 'Difficulty', 'Yeni testlerin varsayılanı.', 'Default for new tests.', { list: [['easy', 'Kolay', 'Easy'], ['mid', 'Orta', 'Medium'], ['hard', 'Zor', 'Hard'], ['adapt', 'Uyarlanan', 'Adaptive']] }),
  O('t.new', 'test', 'num', 20, 'Günlük yeni kart', 'New cards per day', 'Tekrar kartlarında bir günde açılan yeni kart sayısı.', 'New flashcards introduced per day.', { min: 0, max: 500, step: 5 }),
  O('offline', 'privacy', 'sw', false, 'Çevrimdışı mod', 'Offline mode', 'Bütün internet isteklerini engeller.', 'Blocks every network request.'),
].filter(s => !AND || !['importLink', 'hover'].includes(s.k));
export const DEF = { importLink: false, hover: false, ...Object.fromEntries(SETS.map(s => [s.k, s.def])) }; if (AND) { const i = SGROUPS.findIndex(g => g[0] === 'keys'); SGROUPS.splice(i, 1); }
export const get = k => S.set[k] ?? DEF[k];
export async function put(k, v) { if (v === undefined || v === null || JSON.stringify(v) === JSON.stringify(DEF[k])) { delete S.set[k]; await B('set', k, null); } else { S.set[k] = v; await B('set', k, v); } }
export const toolHidden = id => (get('toolHide') || PROFILES.standard.toolHide).includes(id);
const SIMPLE = ['summary', 'args', 'numexpl', 'tabexplain', 'glossary', 'explain', 'actions'];
export const PROFILES = { simple: { toolHide: TOOLS.map(t => t.id).filter(i => !SIMPLE.includes(i)), navHide: ['map', 'arguments', 'numbers'], dots: false }, standard: { toolHide: ['numlinks', 'bench', 'xref', 'who', 'missing', 'versions'], navHide: [], dots: true }, all: { toolHide: [], navHide: [], dots: true } };
export const KEYS = [['palette', 'mod+k', 'Komut paleti', 'Command palette'], ['find', 'mod+f', 'Belgede ara', 'Find in document'], ['import', 'mod+o', 'PDF ekle', 'Add a PDF'], ['back', 'alt+arrowleft', 'Geri', 'Back'], ['fwd', 'alt+arrowright', 'İleri', 'Forward'], ['side', 'mod+b', 'Menüyü daralt', 'Collapse the menu'], ['ai', 'mod+j', 'AI panelini aç/kapat', 'Toggle the AI panel'], ['layout', 'mod+l', 'Yerleşimi değiştir', 'Change the layout'], ['shred', 'mod+enter', 'Parçala sayfası', 'Shred page'], ['note', 'mod+shift+n', 'Yeni not', 'New note'], ['full', 'f11', 'Tam ekran', 'Full screen'], ['pgnext', 'pagedown', 'Sonraki sayfa', 'Next page'], ['pgprev', 'pageup', 'Önceki sayfa', 'Previous page'], ['zin', 'mod+=', 'Uygulamayı yakınlaştır', 'Zoom the app in'], ['zout', 'mod+-', 'Uygulamayı uzaklaştır', 'Zoom the app out'], ['zreset', 'mod+0', 'Yakınlığı sıfırla', 'Reset the zoom']];
export const keyOf = id => (S.set.keys || {})[id] ?? KEYS.find(k => k[0] === id)[1];
export const keyText = k => (k || '').split('+').map(x => ({ mod: 'Ctrl', alt: 'Alt', shift: 'Shift', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', pagedown: 'PgDn', pageup: 'PgUp', enter: 'Enter', ' ': 'Space' })[x] || (x.length === 1 ? x.toUpperCase() : x[0].toUpperCase() + x.slice(1))).join(' + ');
export function comboOf(e) { const k = e.key.toLowerCase(); if (['control', 'shift', 'alt', 'meta', 'altgraph'].includes(k)) return ''; return [(e.ctrlKey || e.metaKey) && 'mod', e.altKey && 'alt', e.shiftKey && !(k === '+' || k === '_') && 'shift', k === '+' ? '=' : k === '_' ? '-' : k].filter(Boolean).join('+'); }

/* documents */
export const docs = new Map(); export async function loadDocs() { docs.clear(); for (const d of await db('list', 'docs', { order: '-added' })) docs.set(d.id, d); return docs; }
export async function patchDoc(id, p) { const d = docs.get(id); if (d) Object.assign(d, p); await db('patch', 'docs', id, p); emit('doc', { id, p }); }
const cache = new Map(); // per-document rows used by several screens
export async function data(doc, t, order = 'n') { const k = doc + '|' + t; if (!cache.has(k)) { for (const x of [...cache.keys()]) if (!x.startsWith(doc + '|') && cache.size > 24) cache.delete(x); cache.set(k, db('list', t, { where: { doc }, order })); } return cache.get(k); }
export const forget = (doc, t) => { for (const k of [...cache.keys()]) if (k.startsWith(doc + '|') && (!t || k === doc + '|' + t)) cache.delete(k); };
export const results = (doc, tool) => db('list', 'results', { where: { doc, cur: 1, trashed: 0, ...(tool ? { tool } : {}) }, order: '-created' });
export { L };
