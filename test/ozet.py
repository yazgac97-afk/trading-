import json, os, html, asyncio
from playwright.async_api import async_playwright
O = '/home/claude/ozet'; E = 'Ekranlar'
games = json.load(open(f'{O}/games.json'))
blurb = {g['n']: g['b'] for m in games for g in m['games']}
files = sorted(os.listdir(f'{O}/{E}'))
TRN = ['Trading Oyunu', 'Kart Oyunu', 'Zar Piyasa Yapıcılık Oyunu', 'ETF Arbitraj Oyunu', 'Olay Kontratları Oyunu', 'Büyük mü Küçük mü', 'Bahis Tahtası Oyunu', 'Fermi Tahmin Oyunu',
       'Görev Değiştirme', 'Tepki Çatışması', 'Pinkod Oyunu', 'Küp Katlama', 'Kod Eşleştirme', 'Izgara Hatırlama', 'Önleme', 'Ateşi Tut', 'Sinyal Olasılıkları', 'Kutu Arama', 'Kadran Kilidi', 'Şekil Eşleştirme',
       'Çoklu Görev', 'Güven Oyunu', 'Gizli Kurallar', 'Deseni Kur', 'Hedef Sayı', 'Pompa', 'Silüet', 'Gizemli Figür', 'Tatlı Nokta', 'Tümevarımsal Akıl Yürütme Testi',
       'Matematik Antrenörü', 'Dizi Antrenörü', 'Kesirden Ondalığa', 'Terazi Ağırlıkları', 'Olasılık Antrenörü', 'Fermi Soruları', 'Vadeli & Baz', 'Opsiyon Piyasa Yapıcılığı', 'ETF Piyasa Yapıcılığı', 'Tahmin Piyasaları']
MODS = [('Piyasa Oyunları', 0, 8), ('Bilişsel', 8, 30), ('Sayısal', 30, 34), ('Olasılık & İstatistik', 34, 35), ('Tahmin', 35, 36), ('Trading', 36, 40)]
gfiles = [f for f in files if 4 <= int(f[:2]) <= 43]
e = html.escape
def img(f, cap=None, w='100%'):
    return f'<figure><img src="{E}/{e(f)}" style="width:{w}"><figcaption>{e(cap or f[3:-4])}</figcaption></figure>'
def F(n): return next(f for f in files if f.startswith(n))

H = []
H.append('''<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Spread Desk - Uygulama Özeti</title><style>
@page{size:A4;margin:16mm 14mm}body{font:10.5pt/1.5 "Segoe UI",Roboto,Arial,sans-serif;color:#111;max-width:900px;margin:0 auto}
h1{font-size:24pt;margin:0 0 4px}h2{font-size:15pt;border-bottom:1.5px solid #111;padding-bottom:3px;margin:22px 0 8px;page-break-after:avoid}h3{font-size:12pt;margin:14px 0 4px;page-break-after:avoid}
table{border-collapse:collapse;width:100%;font-size:9.5pt}td,th{border:1px solid #999;padding:4px 6px;vertical-align:top;text-align:left}th{background:#eee}
figure{margin:8px 0 14px;page-break-inside:avoid}figure img{border:1px solid #888;display:block}figcaption{font-size:9pt;color:#333;margin-top:3px}
.g{page-break-inside:avoid;margin-bottom:12px}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.small{font-size:9pt;color:#333}.cover{text-align:left;margin:40px 0 30px}
code{font-family:Consolas,monospace;background:#f2f2f2;padding:0 3px}</style></head><body>''')
H.append(f'''<div class="cover"><h1>Spread Desk</h1><div style="font-size:13pt">Trading mülakat oyunları · Uygulama özeti</div><div class="small">Eray Yazgaç için özel sürüm · 15 Aralık 2026 · Sürüm 1.0</div></div>
<h2>1. Genel bakış</h2>
<p>Spread Desk, Eray'ın TraderMath ekran kayıtlarından çıkarılan oyun kurallarıyla sıfırdan kurulmuş, kişisel kullanım için bir trading mülakatı hazırlık platformudur. Dağıtılmaz, internete veri göndermez (AI paneli hariç, o da sadece kullanıcının kendi API anahtarıyla Anthropic'e gider).</p>
<table><tr><th>Özellik</th><th>Açıklama</th></tr>
<tr><td>Oyun sayısı</td><td>40 oyun / trainer, 6 modül: Piyasa Oyunları 8, Bilişsel 22, Sayısal 4, Olasılık & İstatistik 1, Tahmin 1, Trading 4</td></tr>
<tr><td>Çok kombinasyon</td><td>Sorular, kartlar, zarlar, bahis tahtaları, desenler, küp açınımları, sepetler ve olaylar her oturumda yeniden üretilir; aynı soru neredeyse hiç tekrar etmez.</td></tr>
<tr><td>Dil</td><td>Arayüz TR / EN (sağ üstten). Her oyunun kuralları Türkçe ve İngilizce yan yana gösterilir. Ondalıklar Türkçede de noktayla yazılır.</td></tr>
<tr><td>Temalar</td><td>TT Dark (varsayılan), TT Black, TT Blue Grid, TT Slate, TT Light ve Spread Desk.</td></tr>
<tr><td>Yapay zekâ</td><td>Her sayfada AI paneli: Koç modu ve Mülakatçı modu (canlı deneme mülakatı, 10 üzerinden puanlama, 100 üzerinden final değerlendirme).</td></tr>
<tr><td>Her oyunda</td><td>Kolay / Orta / Zor / Özel ayarlar, Kurallar & strateji (TR + EN), oyun içi 📖 Kurallar düğmesi, klavye kısayolları, sonuç ekranında tur tur inceleme ve en iyi hamle, skor geçmişi ve grafik.</td></tr>
<tr><td>Platform</td><td>Windows (Spread Desk Windows x64.zip). Android APK: GitHub'da "spread-desk" reposu açılınca otomatik derlenecek. Galaxy Z Fold kapak ve iç ekranına uyumlu arayüz.</td></tr>
<tr><td>Veri</td><td>Skorlar, ayarlar, ders ilerlemesi ve AI anahtarı sadece cihazda (yerel depolama) saklanır.</td></tr></table>
<h2>2. Kurulum ve açılış (Windows)</h2>
<ol><li><b>Spread Desk Windows x64.zip</b> dosyasını indir ve sağ tıklayıp <b>Extract All…</b> ile bir klasöre çıkar.</li>
<li><b>Spread Desk-win32-x64</b> klasöründeki <b>Spread Desk.exe</b> dosyasını çalıştır.</li>
<li>Uygulama imzasız olduğu için Windows "Windows protected your PC" uyarısı verebilir: <b>More info</b> → <b>Run anyway</b>.</li>
<li>Kısayollar: <b>F11</b> tam ekran. Oyunların kendi tuşları her oyunun kurallarında yazar (ör. B al, S sat, K geç).</li></ol>
<h2>3. Ekran yapısı</h2>
<div class="two">{img(F('01'),'Ana sayfa: modüller ve oyun kartları (oturum sayısı ve en iyi skor kartta)')}{img(F('02'),'Ana sayfa: Bilişsel ve diğer modüller')}</div>
{img(F('03'),'Oyun lobisi: solda ayarlar, sağda istatistikler ve grafik; altta Kurallar & strateji (Türkçe solda, İngilizce sağda)')}
{img(F('44'),'Sonuç ekranı: skor, özet göstergeler ve tur tur inceleme (senin hamlen ve en iyi hamle)')}
<p>Oyun ekranının üst şeridinde <b>✕ Çık</b>, <b>📖 Kurallar</b> (TR + EN, oyun sırasında açılır) ve <b>⛶</b> tam ekran bulunur. Sağ alttaki <b>AI</b> düğmesi her sayfada açıktır.</p>
<h2>4. Modüller ve oyunlar</h2>''')
for mod, a, b in MODS:
    H.append(f'<h3>{e(mod)} ({b-a})</h3><table><tr><th style="width:4%">#</th><th style="width:30%">Oyun (TraderMath adı)</th><th>Ne yapıyor?</th></tr>')
    for i in range(a, b):
        f = gfiles[i]; H.append(f'<tr><td>{i+1}</td><td><b>{e(TRN[i])}</b><br><span class="small">{e(f[3:-4])}</span></td><td>{e(blurb.get(TRN[i], ""))}</td></tr>')
    H.append('</table>')
H.append('<h2>5. Her oyunun ekranı</h2>')
for mod, a, b in MODS:
    H.append(f'<h3>{e(mod)}</h3>')
    for i in range(a, b):
        f = gfiles[i]; H.append(f'<div class="g"><b>{i+1}. {e(TRN[i])}</b> <span class="small">({e(f[3:-4])})</span><div class="small">{e(blurb.get(TRN[i], ""))}</div>{img(f, f[3:-4])}</div>')
H.append(f'''<h2>6. Trading trainer'ları</h2>
<p>Vadeli & Baz, Opsiyon Piyasa Yapıcılığı, ETF Piyasa Yapıcılığı ve Tahmin Piyasaları üç bölümden oluşur (lobideki <b>Bölüm</b> ayarı):</p>
<ul><li><b>Öğren:</b> Solda ders listesi, sağda ders: formül, zihinsel model, etkileşimli "Dene" kaydırıcıları, çözümlü örnek, "Mülakatta" kutusu (neyi ölçüyorlar / nasıl anlatırsın / sık hata) ve hızlı kontrol. İlerleme kaydedilir.</li>
<li><b>Drill'ler:</b> Her konuda yeniden üretilen sayısal sorular, her cevaptan sonra çözüm.</li>
<li><b>Süreli vaka:</b> 8 ekran, tüm konular karışık, ekran başı süre.</li></ul>
<p class="small">Ders metinleri ve sorular TraderMath'in metni kopyalanmadan, kayıtlarda görülen yapıya göre yazılmıştır.</p>
<h2>7. Yapay zekâ paneli</h2>
<div class="two">{img(F('45'),'AI Koç: açık oyunun kurallarını ve ekranını görür')}{img(F('46'),'AI Mülakatçı modu ve ⚙ ayarları (API anahtarı, model)')}</div>
<ul><li><b>Kurulum:</b> AI → ⚙ → Anthropic API anahtarını yapıştır, modeli seç (Sonnet 5.5 varsayılan). Anahtar sadece cihazda saklanır.</li>
<li><b>Koç:</b> Kurallar, matematik, en iyi strateji, hataların. Ekran görüntüsü Ctrl+V ile yapıştırılır ya da 📎 ile eklenir.</li>
<li><b>Mülakatçı:</b> "başla" yaz → tek tek soru, her cevaba 10 üzerinden puan ve karşı soru; "bitir" → güçlü/zayıf yönler, 100 üzerinden puan, çalışılacak oyunlar.</li>
<li><b>Not:</b> AI, API anahtarı olmadan test edilemedi; ilk denemede hata çıkarsa panel hata mesajını gösterir.</li></ul>
<h2>8. Temalar</h2>
<div class="two">{img(F('47'),'TT Black')}{img(F('48'),'TT Blue Grid')}{img(F('49'),'TT Slate')}{img(F('50'),'TT Light')}</div>
<p class="small">TT'nin resmi dokümanı Preferences altında "Color Theme" ve "Background" ayarlarını anlatıyor ama tema adlarının tam listesini vermiyor; buradaki adlar TT tarzında verilmiştir. TT'deki tema listesinin ekran görüntüsüyle birebir eşlenebilir.</p>
<h2>9. Telefon ve Galaxy Z Fold</h2>
<div class="two">{img(F('51'),'Kapak ekranı genişliği: ana sayfa', '70%')}{img(F('52'),'Kapak ekranı: Kart Oyunu', '70%')}</div>
{img(F('53'),'İç ekran genişliği: Bahis Tahtası', '80%')}
<h2>10. Durum ve sonraki adımlar</h2>
<table><tr><th>Konu</th><th>Durum</th></tr>
<tr><td>Windows sürümü</td><td>Hazır: Spread Desk Windows x64.zip</td></tr>
<tr><td>Android APK</td><td>Kod ve otomatik derleme (GitHub Actions) hazır; yazgac97-afk hesabında boş "spread-desk" reposu açılınca yüklenecek, APK Releases'e düşecek.</td></tr>
<tr><td>Response Conflict</td><td>Videosu 417 MB olduğu için aktarılamadı; bilinen Flanker ve Simon görevlerine göre kuruldu. Video bölünürse karşılaştırılıp düzeltilebilir.</td></tr>
<tr><td>TT tema adları</td><td>TT'deki tema listesinin ekran görüntüsüyle birebir eşlenebilir.</td></tr>
<tr><td>AI</td><td>Kullanıcının API anahtarıyla ilk deneme bekleniyor.</td></tr></table>
</body></html>''')
open(f'{O}/Spread Desk Ozet.html', 'w').write('\n'.join(H))

async def pdf():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-proxy-server'])
        pg = await b.new_page(); await pg.goto(f'file://{O}/Spread Desk Ozet.html'); await pg.wait_for_timeout(800)
        await pg.pdf(path=f'{O}/Spread Desk Ozet.pdf', format='A4', print_background=True, margin={'top': '14mm', 'bottom': '14mm', 'left': '12mm', 'right': '12mm'})
        await b.close()
asyncio.run(pdf())
print('ok')
