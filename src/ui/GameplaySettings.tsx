// Settings → Gameplay: answering, feedback and keyboard play for every game.
import { FEEDBACK_OPTIONS, INACTIVITY_OPTIONS, saveGameplay, useGameplay } from '../lib/gameplay';
import { useT } from '../lib/store';

export default function GameplaySettings() {
  const t = useT(); const gp = useGameplay();
  const fb = (v: number) => (v === -1 ? t('Wait for Enter', 'Enter’ı bekle') : v === 0 ? t('Instant', 'Anında') : v < 1000 ? `${v} ms` : `${v / 1000} s`);
  return (
    <div className="panel col" id="gameplay-settings">
      <div className="panel-h">{t('Gameplay and answering', 'Oynanış ve cevaplama')}</div>
      <div className="set-grid">
        <span>{t('Game screen layout', 'Oyun ekranı düzeni')}</span>
        <div className="seg">{([['focus', t('Focus', 'Odak')], ['professional', t('Professional', 'Profesyonel')], ['terminal', t('Terminal', 'Terminal')]] as const).map(([v, l]) => <button key={v} className={gp.layout === v ? 'on' : ''} onClick={() => saveGameplay({ layout: v })} title={v === 'focus' ? t('Large question, no sidebar or status bar while playing', 'Büyük soru; oynarken kenar çubuğu ve durum çubuğu yok') : v === 'terminal' ? t('Dense, monospaced numbers, more on screen', 'Sıkı, eş aralıklı sayılar, ekranda daha çok bilgi') : t('Balanced default', 'Dengeli varsayılan')}>{l}</button>)}</div>
        <span>{t('Submit numeric answers', 'Sayısal cevabı gönder')}</span>
        <div className="seg">
          <button className={gp.submit === 'enter' ? 'on' : ''} onClick={() => saveGameplay({ submit: 'enter' })}>{t('Enter (recommended)', 'Enter (önerilen)')}</button>
          <button className={gp.submit === 'inactivity' ? 'on' : ''} onClick={() => saveGameplay({ submit: 'inactivity' })}>{t('When I stop typing', 'Yazmayı bırakınca')}</button>
        </div>
        {gp.submit === 'inactivity' && <><span>{t('Wait before sending', 'Göndermeden önce bekle')}</span>
          <div className="seg">{INACTIVITY_OPTIONS.map((v) => <button key={v} className={gp.inactivityMs === v ? 'on' : ''} onClick={() => saveGameplay({ inactivityMs: v })}>{v < 1000 ? `${v} ms` : `${v / 1000} s`}</button>)}</div></>}
        <span>{t('Coach feedback after a correct answer', 'Doğru cevaptan sonra koç geri bildirimi')}</span>
        <div className="seg">{FEEDBACK_OPTIONS.map((v) => <button key={v} className={gp.feedbackMs === v ? 'on' : ''} onClick={() => saveGameplay({ feedbackMs: v })}>{fb(v)}</button>)}</div>
        <span>{t('After a mistake', 'Hatadan sonra')}</span>
        <label className="row"><input type="checkbox" checked={gp.holdOnMistake} onChange={(e) => saveGameplay({ holdOnMistake: e.target.checked })} /> {t('Keep the explanation on screen until I press Enter', 'Enter’a basana kadar açıklama ekranda kalsın')}</label>
        <span>{t('Focus', 'Odak')}</span>
        <label className="row"><input type="checkbox" checked={gp.autoFocus} onChange={(e) => saveGameplay({ autoFocus: e.target.checked })} /> {t('Keep the cursor in the answer box (also after clicks)', 'İmleç cevap kutusunda kalsın (tıklamadan sonra da)')}</label>
        <span>{t('Choices', 'Seçenekler')}</span>
        <label className="row"><input type="checkbox" checked={gp.instantChoice} onChange={(e) => saveGameplay({ instantChoice: e.target.checked })} /> {t('1–9 or A–E pick a choice at once; Y/N and T/F answer yes/no and true/false', '1–9 veya A–E seçeneği hemen seçer; Y/N ve T/F evet/hayır ve doğru/yanlış')}</label>
        <span>{t('Trading', 'İşlem')}</span>
        <label className="row"><input type="checkbox" checked={gp.tradeKeys} onChange={(e) => saveGameplay({ tradeKeys: e.target.checked })} /> {t('B buy · S sell · P pass', 'B al · S sat · P pas')}</label>
        <span>{t('Prices and sizes', 'Fiyat ve miktar')}</span>
        <label className="row"><input type="checkbox" checked={gp.arrowStep} onChange={(e) => saveGameplay({ arrowStep: e.target.checked })} /> {t('↑/↓ step the number in a box by its last decimal (Shift = ×10)', '↑/↓ kutudaki sayıyı son basamağıyla değiştirir (Shift = ×10)')}</label>
      </div>
      <p className="faint" style={{ margin: 0, fontSize: 12 }}>{t(
        'Reference runs keep their original rules. Automatic sending never uses the hidden answer and never sends an unfinished number (a lone minus, a trailing point or a/ ); the time counted is the moment of your last keystroke, not the end of the wait.',
        'Referans oyunları kendi kurallarını korur. Otomatik gönderme gizli cevaba asla bakmaz ve yarım sayıyı (tek eksi, sondaki nokta, a/ ) göndermez; sayılan süre bekleme sonu değil, son tuşa bastığınız andır.')}</p>
    </div>
  );
}
