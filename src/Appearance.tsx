// System → Themes and appearance: theme picker and editor, typography and scale, cards, dice and table surface.
// Every change applies immediately and never touches a running game (the game stays mounted).
import { useState } from 'react';
import { THEMES, useT, type Settings } from './lib/store';
import { DEFAULT_TABLE, DEFAULT_TYPO, NUM_FONTS, UI_FONTS, setUi, useUi, type TableSet, type Typo } from './lib/ui';
import { DICE_MATERIALS, Die, PlayingCard } from './ui/table';
import { Check, Seg } from './ui/kit';
import type { Card } from './lib/cards';

/** CSS variables the custom-theme editor exposes, grouped as in the request. */
const VARS: { k: string; en: string; tr: string }[] = [
  { k: '--bg', en: 'Application background', tr: 'Uygulama zemini' }, { k: '--panel', en: 'Panel background', tr: 'Panel zemini' },
  { k: '--title', en: 'Header background', tr: 'Başlık zemini' }, { k: '--panel2', en: 'Grid background', tr: 'Tablo zemini' },
  { k: '--line', en: 'Grid lines', tr: 'Tablo çizgileri' }, { k: '--text', en: 'Text', tr: 'Yazı' }, { k: '--muted', en: 'Secondary text', tr: 'İkincil yazı' },
  { k: '--accent', en: 'Selection / accent', tr: 'Seçim / vurgu' }, { k: '--bid', en: 'Bid', tr: 'Alış' }, { k: '--bid-text', en: 'Bid text', tr: 'Alış yazısı' },
  { k: '--ask', en: 'Ask', tr: 'Satış' }, { k: '--ask-text', en: 'Ask text', tr: 'Satış yazısı' }, { k: '--up', en: 'Positive P&L', tr: 'Artı K/Z' },
  { k: '--down', en: 'Negative P&L', tr: 'Eksi K/Z' }, { k: '--timer', en: 'Timer', tr: 'Sayaç' }, { k: '--record', en: 'Personal records', tr: 'Kişisel rekorlar' },
  { k: '--chart-1', en: 'Chart colour 1', tr: 'Grafik rengi 1' }, { k: '--chart-2', en: 'Chart colour 2', tr: 'Grafik rengi 2' },
  { k: '--card-back-1', en: 'Card back', tr: 'Kart arkası' }, { k: '--card-back-2', en: 'Card back pattern', tr: 'Kart arkası deseni' },
  { k: '--felt-1', en: 'Table surface (centre)', tr: 'Masa yüzeyi (orta)' }, { k: '--felt-2', en: 'Table surface (edge)', tr: 'Masa yüzeyi (kenar)' },
];
const toHex = (c: string) => { const m = c.trim().match(/^#([0-9a-f]{6})$/i); if (m) return `#${m[1]}`; const r = c.match(/rgba?\(([^)]+)\)/); if (r) { const [a, b, d] = r[1].split(',').map((x) => Math.round(+x)); return `#${[a, b, d].map((x) => x.toString(16).padStart(2, '0')).join('')}`; } return '#000000'; };

const SAMPLE: Card[] = [{ r: 14, s: 0 }, { r: 13, s: 1 }, { r: 12, s: 2 }, { r: 11, s: 3 }, { r: 10, s: 1 }, { r: 7, s: 0 }, { r: 3, s: 2 }];

export default function Appearance({ settings, setSettings }: { settings: Settings; setSettings: (s: Settings) => void }) {
  const t = useT(); const ui = useUi();
  const ty = ui.type; const tb = ui.table;
  const setTy = (p: Partial<Typo>) => setUi((u) => ({ type: { ...u.type, ...p } }));
  const setTb = (p: Partial<TableSet>) => setUi((u) => ({ table: { ...u.table, ...p } }));
  const [roll, setRoll] = useState([3, 5]);
  const cur = (k: string) => ui.customVars[k] ?? getComputedStyle(document.documentElement).getPropertyValue(k);
  const Row = ({ label, children, tip }: { label: string; children: React.ReactNode; tip?: string }) => <div className="ticket-row"><span className="lbl" title={tip}>{label}</span><div className="row">{children}</div></div>;
  const fontOpt = (f: string, empty: string) => <option key={f} value={f} style={{ fontFamily: f ? `'${f}'` : undefined }}>{f || empty}</option>;
  return (
    <div className="col appearance" style={{ maxWidth: 1180 }}>
      <h1>{t('Themes and appearance', 'Temalar ve görünüm')}</h1>
      <p className="muted" style={{ margin: 0 }}>{t('Changes apply at once and never restart a running game.', 'Değişiklikler hemen uygulanır ve açık oyunu yeniden başlatmaz.')}</p>

      <div className="panel col">
        <div className="panel-h">{t('Theme', 'Tema')}</div>
        <div className="themes">{THEMES.map((th) => (
          <button key={th.id} className={`swatch ${settings.theme === th.id ? 'on' : ''}`} onClick={() => setSettings({ ...settings, theme: th.id })}>
            <div className="pv" style={{ background: th.sw[0] }}><i style={{ background: th.sw[1] }} /><i style={{ background: th.sw[2] }} /><i style={{ background: th.sw[3], gridColumn: '1 / 3', height: 6 }} /></div>
            <div className="nm">{t(th.en, th.tr)}</div>
          </button>))}</div>
        {settings.theme === 'custom' && (
          <div className="col">
            <div className="row"><span className="muted">{t('Start from', 'Başlangıç teması')}</span>
              <select className="field" style={{ width: 200 }} value={ui.customBase} onChange={(e) => setUi({ customBase: e.target.value })}>{THEMES.filter((x) => x.id !== 'custom').map((x) => <option key={x.id} value={x.id}>{t(x.en, x.tr)}</option>)}</select>
              <button className="btn sm" onClick={() => setUi({ customVars: {} })}>{t('Reset colours', 'Renkleri sıfırla')}</button></div>
            <div className="var-grid">{VARS.map((v) => (
              <label key={v.k} className="var-row"><input type="color" value={toHex(cur(v.k))} onChange={(e) => setUi((u) => ({ customVars: { ...u.customVars, [v.k]: e.target.value } }))} /><span>{t(v.en, v.tr)}</span>{ui.customVars[v.k] && <button className="btn sm ghost" onClick={() => setUi((u) => { const n = { ...u.customVars }; delete n[v.k]; return { customVars: n }; })} aria-label={t('Reset', 'Sıfırla')}>×</button>}</label>
            ))}</div>
          </div>
        )}
      </div>

      <div className="panel" style={{ paddingTop: 6, paddingBottom: 6 }}>
        <div className="panel-h" style={{ marginBottom: 6 }}>{t('Typography and scale', 'Yazı tipi ve ölçek')}<button className="btn sm ghost" onClick={() => setUi({ type: DEFAULT_TYPO })}>{t('Defaults', 'Varsayılanlar')}</button></div>
        <Row label={t('Interface font', 'Arayüz yazı tipi')}><select className="field" style={{ width: 220 }} value={ty.ui} onChange={(e) => setTy({ ui: e.target.value })}>{UI_FONTS.map((f) => fontOpt(f, f))}</select></Row>
        <Row label={t('Numbers font', 'Sayı yazı tipi')} tip={t('Prices, scores, quantities, timers and tables. Always tabular figures.', 'Fiyat, skor, miktar, sayaç ve tablolar. Rakamlar her zaman eşit genişlikte.')}><select className="field" style={{ width: 220 }} value={ty.num} onChange={(e) => setTy({ num: e.target.value })}>{NUM_FONTS.map((f) => fontOpt(f, t('Same as interface', 'Arayüzle aynı')))}</select></Row>
        <Row label={t('Question font', 'Soru yazı tipi')}><select className="field" style={{ width: 220 }} value={ty.q} onChange={(e) => setTy({ q: e.target.value })}>{NUM_FONTS.map((f) => fontOpt(f, t('Same as numbers', 'Sayılarla aynı')))}</select></Row>
        <Row label={`${t('Font size', 'Yazı boyutu')}: ${ty.size}px`}><input type="range" min={12} max={18} value={ty.size} onChange={(e) => setTy({ size: +e.target.value })} /></Row>
        <Row label={t('Font weight', 'Yazı kalınlığı')}><Seg value={ty.weight} options={[{ v: 400, label: t('Regular', 'Normal') }, { v: 500, label: t('Medium', 'Orta') }]} onChange={(v) => setTy({ weight: v })} /></Row>
        <Row label={t('Line height', 'Satır yüksekliği')}><Seg value={ty.lh} options={[1.35, 1.5, 1.65].map((v) => ({ v, label: String(v) }))} onChange={(v) => setTy({ lh: v })} /></Row>
        <Row label={t('Density preset', 'Yoğunluk ön ayarı')}><Seg value={ui.density} options={[{ v: 'compact', label: t('Compact Terminal', 'Sıkı Terminal') }, { v: 'normal', label: t('Balanced Professional', 'Dengeli Profesyonel') }, { v: 'comfortable', label: t('Comfortable Learning', 'Rahat Öğrenme') }]} onChange={(v) => setUi({ density: v })} /></Row>
        <Row label={`${t('Question size', 'Soru boyutu')}: ${ty.qSize}px`}><input type="range" min={22} max={44} value={ty.qSize} onChange={(e) => setTy({ qSize: +e.target.value })} /></Row>
        <Row label={`${t('Maths size', 'Matematik boyutu')}: ${Math.round(ty.math * 100)}%`}><input type="range" min={90} max={140} step={5} value={Math.round(ty.math * 100)} onChange={(e) => setTy({ math: +e.target.value / 100 })} /></Row>
        <Row label={t('Interface scale', 'Arayüz ölçeği')}><Seg value={ty.scale} options={[0.8, 0.9, 1, 1.1, 1.25, 1.5].map((v) => ({ v, label: `${Math.round(v * 100)}%` }))} onChange={(v) => setTy({ scale: v })} /></Row>
        <div className="type-preview">
          <span>{t('Interface text Aa Şş Ğğ İı', 'Arayüz yazısı Aa Şş Ğğ İı')}</span>
          <span className="mono">{t('Bid', 'Alış')} 1,234.50 · {t('Ask', 'Satış')} 1,236.00 · P&amp;L +12.75</span>
          <span className="qbig" style={{ padding: 4 }}>47 × 53 = ?</span>
        </div>
      </div>

      <div className="panel col">
        <div className="panel-h">{t('Cards, dice and table', 'Kartlar, zarlar ve masa')}<button className="btn sm ghost" onClick={() => setUi({ table: DEFAULT_TABLE })}>{t('Defaults', 'Varsayılanlar')}</button></div>
        <div className="grid2">
          <div className="col">
            <Row label={t('Card design', 'Kart tasarımı')}><select className="field" value={tb.cardDesign} onChange={(e) => setTb({ cardDesign: e.target.value as TableSet['cardDesign'] })}>
              {([['classic', 'Classic Casino', 'Klasik Kumarhane'], ['minimal', 'Modern Minimal', 'Modern Sade'], ['midnight', 'Midnight', 'Gece'], ['blackgold', 'Black and Gold', 'Siyah ve Altın'], ['highvis', 'High Visibility', 'Yüksek Görünürlük'], ['fourcolor', 'Four-Colour Deck', 'Dört Renkli Deste']] as const).map(([v, en, tr]) => <option key={v} value={v}>{t(en, tr)}</option>)}</select></Row>
            <Row label={t('Suit colours', 'Renk sayısı')}><Seg value={tb.fourColor} options={[{ v: false, label: t('Two colours', 'İki renk') }, { v: true, label: t('Four colours', 'Dört renk') }]} onChange={(v) => setTb({ fourColor: v })} /></Row>
            <Row label={t('Card size', 'Kart boyu')}><Seg value={tb.cardSize} options={[{ v: 'sm', label: 'S' }, { v: 'md', label: 'M' }, { v: 'lg', label: 'L' }, { v: 'xl', label: 'XL' }, { v: 'auto', label: t('Auto', 'Otomatik') }]} onChange={(v) => setTb({ cardSize: v })} /></Row>
            <Row label={t('Table surface', 'Masa yüzeyi')}><select className="field" value={tb.felt} onChange={(e) => setTb({ felt: e.target.value as TableSet['felt'] })}>
              {([['theme', 'Theme default', 'Tema varsayılanı'], ['green', 'Classic dark green felt', 'Klasik koyu yeşil çuha'], ['navy', 'Midnight navy', 'Gece laciverti'], ['graphite', 'Graphite', 'Grafit'], ['black', 'Matte black', 'Mat siyah'], ['burgundy', 'Dark burgundy', 'Koyu bordo']] as const).map(([v, en, tr]) => <option key={v} value={v}>{t(en, tr)}</option>)}</select>
              <span className="faint" style={{ fontSize: 12 }}>{t('Custom colours: Custom theme → Table surface', 'Özel renk: Özel tema → Masa yüzeyi')}</span></Row>
            <Row label={t('Dice material', 'Zar malzemesi')}><select className="field" value={tb.dice} onChange={(e) => setTb({ dice: e.target.value as TableSet['dice'] })}>{Object.entries(DICE_MATERIALS).map(([k, m]) => <option key={k} value={k}>{t(m.en, m.tr)}</option>)}</select></Row>
            <Row label={`${t('Dice size', 'Zar boyu')}: ${tb.diceSize}px`}><input type="range" min={36} max={110} value={tb.diceSize} onChange={(e) => setTb({ diceSize: +e.target.value })} /></Row>
            <Row label={`${t('Rolling time', 'Yuvarlanma süresi')}: ${tb.rollMs} ms`}><input type="range" min={0} max={1200} step={50} value={tb.rollMs} onChange={(e) => setTb({ rollMs: +e.target.value })} /></Row>
            <Row label={`${t('Lighting', 'Işık')}: ${Math.round(tb.light * 100)}%`}><input type="range" min={0} max={100} value={Math.round(tb.light * 100)} onChange={(e) => setTb({ light: +e.target.value / 100 })} /></Row>
            <Row label={t('Animations', 'Animasyonlar')}><Check checked={tb.anim} onChange={(b) => setTb({ anim: b })}>{t('Deal, flip and roll (off = instant reveal)', 'Dağıtma, çevirme ve yuvarlama (kapalı = anında gösterim)')}</Check></Row>
            <p className="faint" style={{ fontSize: 12, margin: 0 }}>{t('Animations are visual only: the game decides every card and die first, and clocks and reaction times are never extended by an animation. Hidden cards and covered dice contain no value in the page.', 'Animasyonlar yalnızca görseldir: her kartı ve zarı önce oyun belirler; sayaçlar ve tepki süreleri animasyon yüzünden uzamaz. Kapalı kart ve zarların değeri sayfada hiç bulunmaz.')}</p>
          </div>
          <div className="felt preview-felt">
            {SAMPLE.map((c, i) => <PlayingCard key={i} card={c} />)}
            <PlayingCard back />
            <div className="row" style={{ width: '100%', justifyContent: 'center' }}>
              <Die v={roll[0]} /><Die v={roll[1]} /><Die back />
              <button className="btn sm" onClick={() => setRoll([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)])}>{t('Roll', 'At')}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
