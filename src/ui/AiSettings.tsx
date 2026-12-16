// Settings → AI assistant. Nothing is sent anywhere until this is switched on and a key is saved.
import { useEffect, useState } from 'react';
import { AI_MODELS, chat, keyInfo, saveAi, setKey, useAi } from '../lib/ai';
import { useT } from '../lib/store';

export default function AiSettings() {
  const t = useT(); const ai = useAi();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof keyInfo>> | null>(null);
  const [k, setK] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const refresh = () => keyInfo().then(setInfo);
  useEffect(() => { refresh(); }, []);
  const test = async () => {
    setBusy(true); setMsg('');
    try { const r = await chat('Reply with exactly: OK', [{ role: 'user', content: 'ping' }]); setMsg(`${t('Connection works', 'Bağlantı çalışıyor')}: ${r.slice(0, 40)}`); }
    catch (e) { setMsg(`${t('Failed', 'Başarısız')}: ${(e as Error).message === 'no-key' ? t('no key saved', 'kayıtlı anahtar yok') : (e as Error).message}`); }
    finally { setBusy(false); }
  };
  return (
    <div className="panel col" id="ai-settings">
      <div className="panel-h">{t('AI assistant (optional)', 'AI asistanı (isteğe bağlı)')}</div>
      <p className="muted" style={{ margin: 0 }}>{t(
        'Adds an AI coach to every page (Ctrl+J or the AI button): it explains rules and solutions, analyses your mistakes and results, builds plans and runs mock interviews. It uses Anthropic’s Claude with your own API key. Only when you ask something does it send your question, the text of the page you are on and, where relevant, your recent answers. Nothing else leaves the device, and nothing is sent while it is off.',
        'Her sayfaya bir AI koç ekler (Ctrl+J veya AI düğmesi): kuralları ve çözümleri açıklar, hatalarınızı ve sonuçlarınızı analiz eder, plan hazırlar ve deneme mülakatı yapar. Anthropic’in Claude modelini kendi API anahtarınızla kullanır. Yalnızca siz bir şey sorduğunuzda sorunuzu, bulunduğunuz sayfanın metnini ve gerekiyorsa son cevaplarınızı gönderir. Başka hiçbir şey cihazdan çıkmaz; kapalıyken hiçbir şey gönderilmez.')}</p>
      <label className="row"><input type="checkbox" checked={ai.enabled} onChange={(e) => saveAi({ enabled: e.target.checked })} /> <b>{t('Switch on the AI coach', 'AI koçu aç')}</b></label>
      <div className="row" style={{ alignItems: 'center' }}>
        <span style={{ minWidth: 120 }}>{t('API key', 'API anahtarı')}</span>
        {info?.set ? <span className="mono">•••• {info.tail}</span> : <span className="faint">{t('not saved', 'kayıtlı değil')}</span>}
        <input className="field mono" type="password" autoComplete="off" spellCheck={false} style={{ width: 320 }} placeholder="sk-ant-…" value={k} onChange={(e) => setK(e.target.value)} />
        <button className="btn sm" disabled={!k.trim()} onClick={async () => { await setKey(k); setK(''); refresh(); setMsg(t('Key saved.', 'Anahtar kaydedildi.')); }}>{t('Save key', 'Anahtarı kaydet')}</button>
        {info?.set && <button className="btn sm ghost" onClick={async () => { await setKey(''); refresh(); setMsg(t('Key removed.', 'Anahtar silindi.')); }}>{t('Remove key', 'Anahtarı sil')}</button>}
      </div>
      <p className="faint" style={{ margin: 0, fontSize: 12 }}>{info?.where === 'desktop'
        ? t(`The Windows app stores the key ${info.encrypted ? 'encrypted with your Windows account' : 'in the app data folder'}; the page itself never sees it. It is not included in backups.`, `Windows uygulaması anahtarı ${info.encrypted ? 'Windows hesabınızla şifreli' : 'uygulama veri klasöründe'} saklar; sayfanın kendisi anahtarı asla görmez. Yedeklere dahil edilmez.`)
        : t('In the browser version the key stays in this browser only. It is not included in backups.', 'Tarayıcı sürümünde anahtar yalnızca bu tarayıcıda kalır. Yedeklere dahil edilmez.')}</p>
      <div className="row" style={{ alignItems: 'center' }}>
        <span style={{ minWidth: 120 }}>{t('Model', 'Model')}</span>
        <select className="field" value={ai.model} onChange={(e) => saveAi({ model: e.target.value })}>{AI_MODELS.map((m) => <option key={m.id} value={m.id}>{t(m.en, m.tr)}</option>)}</select>
        <span style={{ minWidth: 90, marginLeft: 12 }}>{t('Answer length', 'Cevap uzunluğu')}</span>
        <select className="field" value={ai.maxTokens} onChange={(e) => saveAi({ maxTokens: +e.target.value })}>{[[1000, t('Short', 'Kısa')], [2000, t('Normal', 'Normal')], [4000, t('Long', 'Uzun')]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <label className="row"><input type="checkbox" checked={ai.sendPage} onChange={(e) => saveAi({ sendPage: e.target.checked })} /> {t('Let the coach read the page I am on (recommended)', 'Koç bulunduğum sayfayı okuyabilsin (önerilen)')}</label>
      <div className="row"><button className="btn sm" disabled={busy || !ai.enabled} onClick={test}>{busy ? t('Testing…', 'Deneniyor…') : t('Test connection', 'Bağlantıyı dene')}</button>{msg && <span className="muted">{msg}</span>}</div>
      <p className="faint" style={{ margin: 0, fontSize: 12 }}>{t('During a Reference-mode test the coach pauses itself, so those results stay comparable with the original.', 'Referans modundaki bir test sırasında koç kendini duraklatır; böylece bu sonuçlar orijinalle karşılaştırılabilir kalır.')}</p>
    </div>
  );
}
