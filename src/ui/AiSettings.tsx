// Settings → AI providers and permissions. Nothing is sent anywhere until AI is switched on and a provider is set.
import { useEffect, useState } from 'react';
import { ANTHROPIC_SUGGESTED, PROVIDERS, baseFor, chat, explainError, keyInfo, listModels, providerNeedsKey, saveAi, setKey, useAi, type Provider, type Share } from '../lib/ai';
import { useT, loadSettings } from '../lib/store';

export default function AiSettings() {
  const t = useT(); const ai = useAi(); const tr = loadSettings().lang === 'tr';
  const [info, setInfo] = useState<Awaited<ReturnType<typeof keyInfo>> | null>(null);
  const [k, setK] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [models, setModels] = useState<string[]>(ai.provider === 'anthropic' ? ANTHROPIC_SUGGESTED : []);
  const refresh = () => keyInfo(ai.provider).then(setInfo);
  useEffect(() => { refresh(); setModels(ai.provider === 'anthropic' ? ANTHROPIC_SUGGESTED : []); setMsg(''); }, [ai.provider]); // eslint-disable-line react-hooks/exhaustive-deps
  const test = async () => {
    setBusy(true); setMsg('');
    const t0 = Date.now();
    try { const r = await chat('You are a connection test. Reply with exactly: OK', [{ role: 'user', content: 'ping' }]); setMsg(`✓ ${t('Live answer received', 'Canlı cevap alındı')} (${ai.model}, ${((Date.now() - t0) / 1000).toFixed(1)} s): “${r.trim().slice(0, 40)}”`); }
    catch (e) { setMsg(`✗ ${explainError((e as { kind?: string }).kind ?? ((e as Error).message === 'no-key' ? 'no-key' : undefined), (e as Error).message, tr)}`); }
    finally { setBusy(false); }
  };
  const load = async () => {
    setBusy(true); setMsg('');
    const r = await listModels();
    if (r.models?.length) { setModels(r.models); setMsg(`${r.models.length} ${t('models available for this key', 'model bu anahtarla kullanılabilir')}`); }
    else setMsg(`✗ ${explainError(r.kind, r.error ?? '', tr)}`);
    setBusy(false);
  };
  const share = (k2: keyof Share, v: boolean) => saveAi({ share: { ...ai.share, [k2]: v } });
  const SHARE: [keyof Share, string, string][] = [
    ['page', 'Text of the page I am on', 'Bulunduğum sayfanın metni'], ['question', 'The current question (never during a Reference test)', 'Şu anki soru (Referans testi sırasında asla)'],
    ['lesson', 'The current lesson or article', 'Şu anki ders veya makale'], ['notes', 'My notes and highlights', 'Notlarım ve vurgularım'],
    ['mistakes', 'My previous mistakes', 'Önceki hatalarım'], ['stats', 'My statistics and performance index', 'İstatistiklerim ve performans endeksi'], ['goals', 'My study goals and curriculum', 'Çalışma hedeflerim ve müfredatım'],
  ];
  return (
    <div className="panel col" id="ai-settings">
      <div className="panel-h">{t('AI providers (optional)', 'AI sağlayıcıları (isteğe bağlı)')}</div>
      <p className="muted" style={{ margin: 0 }}>{t(
        'Adds the AI Copilot, tutor, interviewer, question generator and study reports. It only sends something when you ask, and only the context you allow below. Games, lessons, notes and statistics all work offline without it.',
        'AI Copilot, öğretmen, mülakatçı, soru üretici ve çalışma raporlarını ekler. Yalnızca siz sorduğunuzda ve yalnızca aşağıda izin verdiğiniz bağlamı gönderir. Oyunlar, dersler, notlar ve istatistikler onsuz da çevrimdışı çalışır.')}</p>
      <label className="row"><input type="checkbox" checked={ai.enabled} onChange={(e) => saveAi({ enabled: e.target.checked })} /> <b>{t('Switch on AI', 'AI’ı aç')}</b></label>
      <div className="set-grid">
        <span>{t('Provider', 'Sağlayıcı')}</span>
        <select className="field" value={ai.provider} onChange={(e) => saveAi({ provider: e.target.value as Provider })}>{PROVIDERS.map((p) => <option key={p.id} value={p.id}>{t(p.en, p.tr)}</option>)}</select>
        {ai.provider !== 'anthropic' && <><span>{t('Base URL', 'Temel URL')}</span>
          <input className="field mono" value={ai.baseUrl[ai.provider] ?? baseFor(ai)} placeholder="https://…/v1" onChange={(e) => saveAi({ baseUrl: { ...ai.baseUrl, [ai.provider]: e.target.value } })} /></>}
        <span>{t('API key', 'API anahtarı')}</span>
        <div className="row" style={{ alignItems: 'center' }}>
          {info?.set ? <span className="mono">•••• {info.tail}</span> : <span className="faint">{providerNeedsKey(ai.provider) ? t('not saved', 'kayıtlı değil') : t('optional for this provider', 'bu sağlayıcı için isteğe bağlı')}</span>}
          <input className="field mono" type="password" autoComplete="off" spellCheck={false} style={{ width: 300 }} placeholder={ai.provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'} value={k} onChange={(e) => setK(e.target.value)} />
          <button className="btn sm" disabled={!k.trim()} onClick={async () => { await setKey(k); setK(''); refresh(); setMsg(t('Key saved.', 'Anahtar kaydedildi.')); }}>{t('Save key', 'Anahtarı kaydet')}</button>
          {info?.set && <button className="btn sm ghost" onClick={async () => { await setKey(''); refresh(); setMsg(t('Key removed.', 'Anahtar silindi.')); }}>{t('Remove', 'Sil')}</button>}
        </div>
        <span>{t('Model', 'Model')}</span>
        <div className="row" style={{ alignItems: 'center' }}>
          <input className="field mono" list="ai-models" style={{ width: 280 }} value={ai.model} onChange={(e) => saveAi({ model: e.target.value.trim() })} placeholder={t('load the list or type an ID', 'listeyi yükleyin veya kimlik yazın')} />
          <datalist id="ai-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
          <button className="btn sm" disabled={busy || !ai.enabled} onClick={load}>{t('Load models', 'Modelleri yükle')}</button>
        </div>
        <span>{t('Answer length limit', 'Cevap uzunluk sınırı')}</span>
        <div className="seg">{[[1000, t('Short', 'Kısa')], [2000, t('Normal', 'Normal')], [4000, t('Long', 'Uzun')], [8000, 'XL']].map(([v, l]) => <button key={v} className={ai.maxTokens === v ? 'on' : ''} onClick={() => saveAi({ maxTokens: +v })}>{l}</button>)}</div>
        <span>{t('Timeout', 'Zaman aşımı')}</span>
        <div className="seg">{[30, 60, 120, 300].map((v) => <button key={v} className={ai.timeoutSec === v ? 'on' : ''} onClick={() => saveAi({ timeoutSec: v })}>{v} s</button>)}</div>
        <span>{t('AI answer language', 'AI cevap dili')}</span>
        <div className="seg">{([['auto', t('Same as the app', 'Uygulamayla aynı')], ['tr', 'Türkçe'], ['en', 'English']] as const).map(([v, l]) => <button key={v} className={ai.lang === v ? 'on' : ''} onClick={() => saveAi({ lang: v })}>{l}</button>)}</div>
      </div>
      <p className="faint" style={{ margin: 0, fontSize: 12 }}>{info?.where === 'desktop'
        ? t(`Keys are stored ${info.encrypted ? 'encrypted with your Windows account (OS credential protection)' : 'in the app data folder (no OS encryption available on this system)'} and requests leave from the app’s main process: the page never sees a key. Keys are never in backups, exports or logs.`, `Anahtarlar ${info.encrypted ? 'Windows hesabınızla şifreli (işletim sistemi kimlik koruması)' : 'uygulama veri klasöründe (bu sistemde işletim sistemi şifrelemesi yok)'} saklanır ve istekler uygulamanın ana sürecinden çıkar: sayfa anahtarı asla görmez. Anahtarlar yedeklerde, dışa aktarımlarda ve kayıtlarda yer almaz.`)
        : t('In the browser version the key stays in this browser only and is never in backups. OpenAI-compatible and local endpoints work in the Windows app.', 'Tarayıcı sürümünde anahtar yalnızca bu tarayıcıda kalır ve yedeklere girmez. OpenAI uyumlu ve yerel uç noktalar Windows uygulamasında çalışır.')}</p>
      <div className="row"><button className="btn sm primary" disabled={busy || !ai.enabled} onClick={test}>{busy ? t('Working…', 'Çalışıyor…') : t('Test connection (live request)', 'Bağlantıyı dene (canlı istek)')}</button>{msg && <span className="muted">{msg}</span>}</div>
      <div className="panel-h" style={{ marginTop: 8 }}>{t('What the AI may see', 'AI’ın neleri görebileceği')}</div>
      <div className="col" style={{ gap: 6 }}>{SHARE.map(([key2, en, trr]) => <label key={key2} className="row"><input type="checkbox" checked={ai.share[key2]} onChange={(e) => share(key2, e.target.checked)} /> {t(en, trr)}</label>)}</div>
      <p className="faint" style={{ margin: 0, fontSize: 12 }}>{t('Every AI answer has a “Sent context” line showing exactly what was shared. During a Reference-mode test the AI cannot read the page, the question or anything that would reveal an answer — this is enforced where the context is collected, not by a prompt.', 'Her AI cevabında tam olarak neyin paylaşıldığını gösteren bir “Gönderilen bağlam” satırı vardır. Referans modundaki bir test sırasında AI sayfayı, soruyu veya cevabı ele verecek hiçbir şeyi okuyamaz — bu, bir istemle değil bağlamın toplandığı yerde engellenir.')}</p>
    </div>
  );
}
