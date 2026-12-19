# Trader Math Assessments — 3.3.0 (19 Aralık 2026)

## AI sohbeti baştan yapıldı
- **Telefonda tam ekran.** AI paneli telefonda tüm ekranı kaplıyor ve klavyenin üstünde kalan görünür alana göre boyutlanıyor. Yazı alanı ve Gönder düğmesi klavye açıkken de görünüyor; klavye açılınca koç modu ve hızlı düğme satırları gizlenip yer mesajlara kalıyor.
- **Cevap gelince klavye kapanmıyor.** Panel artık her cevapta baştan çizilmiyor; yalnızca mesaj listesi yenileniyor. Yazdığın taslak ve imleç yerinde kalıyor.
- **Okunur cevaplar.** Başlıklar, numaralı ve iç içe listeler, tablolar, kalın/italik, kod blokları ve alıntılar düzgün gösteriliyor. Formüller (`$…$`, `$$…$$`, `\(…\)`, `\[…\]`) KaTeX ile diziliyor; uzun formüller ve tablolar dar ekranda yatay kayıyor. Yazı 15–16 px, A−/A+ ile 12–24 px arası ayarlanıyor.
- **Cevap yazılırken akıyor.** Windows ve Android'de kendi anahtarınla gelen cevaplar kelime kelime görünüyor. Gönder düğmesi bekleme sırasında **Durdur** oluyor; durdurunca gelen kısım kalıyor.
- Hata olursa kırmızı mesaj ve **Tekrar dene**. Her cevapta **Kopyala**. Yukarı kaydırınca "↓" ile son mesaja dönülüyor. **⟲ Yeni sohbet** iki dokunuşla o konunun geçmişini siliyor.
- Masaüstünde Enter gönderir, Shift+Enter yeni satır, Esc kapatır. Pencere 520×700, boyutu köşeden değiştirilebiliyor.
- Cevap uzunluk sınırı 1500'den 4096 token'a çıktı; sınıra takılırsa "devam et" yazman söyleniyor. OpenAI'nin yeni modelleri için doğru token parametresi kullanılıyor.
- Başlıktaki "AI Kant Eğitmeni" yazım hatası "AI Quant Eğitmeni" oldu.

## Yanlışta çözümde kal
- Yanlış ya da atlanan cevaptan sonra çözüm, geri bildirim süresi kaç ms seçilmiş olursa olsun, sen **Geç**'e (Enter) basana kadar açık kalıyor. Soru-cevap testlerinde (koç, uyarlanabilir, özel, pratik), ABC testlerinin koç modunda ve ABC Akademisi drill'inde geçerli. Doğru cevaplar seçtiğin süreyle otomatik ilerlemeye devam ediyor.
- Ayarlar › Test tercihleri › Geri bildirim altında "Yanlış cevapta çözümde kal" anahtarı (varsayılan açık).

# Trader Math Assessments — 3.2.0 (19 Aralık 2026)

## Geri sayım her modda
- Koç, Uyarlanabilir, pratik drill'leri, laboratuvarlar ve kütüphane drill'leri artık **geri sayım** gösteriyor. Süre testin kendi temposundan gelir (ör. Maven Numerical koç modunda 5:00, DRW 45:00, Citadel 30:00); pratik drill'lerinde soru başı hedef süreden. Sıfıra inince oturum kesilmez: aşım süresi kırmızıyla `+0:12` diye sayılır. ABC'nin koç modunda soru başı sayaç var.
- Gerçek (Referans) testler değişmedi: resmi soru sayısı ve kesin süre.
- Ayarlar › Oyun › “Süresiz modlarda geri sayım” ile kapatılabilir.

## Oyunlar artık çok çabuk bitmiyor
- Aile drill'leri, beceri antrenmanı, laboratuvar alıştırmaları ve kütüphane drill'leri eskiden 5–15 soruydu. Yeni **Pratik uzunluğu** ayarı: Kısa ×1, **Standart ×2 (varsayılan)**, Uzun ×3, Maraton ×5. Örn. bir aile drill'i artık 20 soru.

## Telefon (Android)
- **Geri hareketi / geri tuşu her yerde bir önceki adıma gider:** açık pencere, komut paleti, AI paneli veya menü kapanır → test içindeysen “testten çık?” sorusu gelir (ikinci geri soruyu kapatır, test devam eder) → sayfa içi sekmeler (lobi sekmeleri, laboratuvar adımları, kart sekmeleri) bir önceki sekmeye döner → bir önceki ekran. Bitmiş bir teste asla geri dönülmez (sonuçtan geri = lobi). Ana ekranda ilk geri “Çıkmak için tekrar geri”, ikinci geri uygulamayı kapatır.
- **Ana sayfa düzeltmesi:** telefonda menü sütunu sayfanın üstünü kaplıyor, içerik görünmüyordu. Menü artık alttaki “Menü” düğmesiyle açılan tam ekran bir sayfa; seçim yapınca kapanıyor.
- Üst çubukta sağdaki Ayarlar ve AI düğmeleri ekran dışında kalıyordu; artık görünüyor. Alt çubuk ekrana sabitlendi; AI düğmesi “Menü”nün üstüne binmiyor.
- Dokunmatik ekranda klavye ipuçları (Ctrl+Enter, “1–5'e bas”) gizlendi; bağlı bir klavye yine çalışır.
- **KaTeX ve fontlar artık APK'nın içinde.** Önceki APK'lar matematik dizgisini internetten (cdnjs) yüklüyordu; internetsiz formüller görünmüyordu ve sayfa dışarıya bağlanıyordu.

## AI
- AI paneli hazır değilken boş ve gri duruyordu. Artık panelin içinde kurulum var: sağlayıcı (Anthropic / OpenAI) → API anahtarı → “Kaydet ve modelleri yükle” → model seç. Çevrimdışı mod açıksa panel kapatmayı teklif ediyor.
- **Android'de AI artık çalışıyor** (önceden yalnızca Windows'ta vardı). Anahtar cihazda şifreli saklanır (dışa aktarılamayan WebCrypto anahtarıyla AES-GCM); istek yalnızca sen başlattığında doğrudan seçtiğin sağlayıcıya gider.
- Telefonda Enter mesajı gönderir (Shift+Enter yeni satır); masaüstünde Ctrl+Enter.

## Düğme denetimi
- Masaüstünde 59 ekrandaki 689 düğme/bağlantı/sekme tek tek tıklandı: sayfa hatası yok, işlevsiz düğme yok.
- Telefonda 46 menü hedefinin her biri “Menü”den açıldı (412 ve 344 px): hepsi açılıyor, menü kapanıyor, hiçbir şey alt çubuğun altında kalmıyor.

# Trader Math Assessments — 3.1.0 (18 Aralık 2026)

## Her sayı matematik olarak dizilir
- Yeni `core/automath.js`: soru metinlerinde, şıklarda, geri bildirimde, ipuçlarında, açıklamalarda, kartlarda ve laboratuvar alıştırmalarında düz yazı olarak kalan **her sayı ve matematik sembolü** KaTeX ile dizilir:
  - sayılar (`1,250` → binlik ayraçlı, `.5` → `0.5`), negatif/pozitif işaretler, yüzdeler, derece, para birimleri ($ £ €),
  - **kesirler** `3/4` → kesir çizgili $\frac{3}{4}$, `½ ¼ ¾ …` karakterleri; `12/03/2025` gibi zincirler ve `50/50` olduğu gibi kalır,
  - işlemler ve ilişkiler tek ifade olarak: `83 × 90 = ?`, `X > Y`, `2^10`, `p < 0.50`, `E[X] = 3.5`, `P(A | B)`, `Var(X)`, oranlar `3:2`,
  - birim ve sıra ekleri: `30kg`, `2.5m`, `10x`, `29th` → sayı matematik, ek yazı olarak; `1-6` → `1–6` aralığı.
- Düğmeler, saatler, tuş rozetleri, tablolar ve istatistikler dokunulmadan kalır. Ayarlar › Görünüm › “Tüm sayıları matematik olarak diz” ile kapatılabilir (varsayılan açık).
- Generatörlerin kendi yazdığı `$…$` formülleri de artık her sürümde derlenerek test ediliyor.

## Yeni tema: Paper Red (Tradermath-style)
- Renkler senin ekran kayıtlarındaki karelerden piksel olarak ölçüldü (siteye gidilmedi): sayfa `#F4F0ED`, şık/giriş zemini `#FBFAF8`, giriş çerçevesi `#CAC6C3`, metin `#2D2926`, formül mürekkebi `#0A0603`, ikincil `#6F6765`, başlık grisi `#817D7A`, koyu kırmızı düğme `#9C1406`, logo kırmızısı `#D31D08`, süre çubuğu `#E63A26` / `#FFEAE3`, seçili şık `#FEECEC` + `#F3A097` çerçeve.
- Kayıtlardaki tipografi: serif başlıklar (Source Serif 4, uygulamaya gömülü), sayaç ve düğmelerde monospace, gövdede sans, tüm sayılarda KaTeX; hap biçimli koyu kırmızı “Submit” düğmesi, yuvarlak harf rozetli kâğıt kartı şıklar.
- Tema seçicide “Paper Red (Tradermath-style)”; diğer temalara dönünce eski görünüm aynen geri gelir.

## Bulunan ve düzeltilen soru hataları
- Metin içindeki **$ para birimi** (“borrow $250 with…”) KaTeX tarafından formül başlangıcı sanılıp sonraki `$`'a kadar olan cümleyi formül olarak diziyordu (mk_compound, mk_ratio, mk_simple, mk_margin, ctc_commission, ctc_discount, ctc_shares, cm_ruin). Artık para tutarları ayrı küçük formül olur; gerçek formüllere dokunulmaz.
- mk_venn: aday sayıları ondalıklı çıkabiliyordu (64.333…). Düzeltildi.
- ctc_discount: fiyatta kayan nokta gürültüsü (121.20000000000002). Düzeltildi.
- Bouncy-castle iş hızı sorusu (SIG Problem Solving): bazı sayı kombinasyonlarında cevap 270215977642229730 dakika gibi anlamsız bir sayı oluyordu. Artık yalnızca 10–1000 dakika arası tam sayı cevaplı sorular üretiliyor.
- dv_dicesum: aynı değerdeki iki şık (5/36 ve 5/36) gelebiliyordu. Şık tekrar kontrolü artık metne değil **değere** bakıyor.

# Trader Math Assessments — 3.0.0 (17 Aralık 2026)

Önceki sürüm: 2.3.0 (git etiketi `v2.3.0`, yedek arşivi `backups/oa-v2.3.0-20261217-1007.tgz`).
Bu sürüm mevcut uygulamanın üzerine kuruldu; hiçbir test, soru ailesi veya kayıtlı veri kaldırılmadı.

## Mimari
- Yeni çekirdek modüller: `core/keys.js` (klavye komut yöneticisi), `core/answer.js` (cevap normalizasyonu + otomatik gönderim motoru + ilerleme ayarları), `core/data.js` (beceri taksonomisi, ustalık seviyeleri, hazırlık göstergesi, günlük planlayıcı, CSV/ayar/kart dışa-içe aktarma), `ui/typo.js` (tipografi sistemi), `ui/workspace.js` (komut çubuğu, kenar çubuğu, sekmeler, yardım), `ui/palette.js` (Ctrl+K), `ui/lobby3.js`, `ui/pages3.js`, `ui/review3.js`, `ui/settings3.js`, `learn/library3.js`, `learn/labs3.js`, `gen/extra3.js`.
- Motorlar (`engines.js`) yeniden yazıldı: katmanlı klavye, gizli sekmede geçen sürenin cevap süresinden düşülmesi, olay günlüğü (`sess.meta.ev`), oturum sürümü `v:3`, üretici sürümü `gv:3`.

## Klavye öncelikli mimari
- Tek komut kaydı; öncelik katmanları (global 0 → sayfa 10 → lab 20 → oyun 30 → test 40 → palet 80 → diyalog 90), modal katmanlar alttakileri kapatır.
- Metin alanında yazarken global kısayollar çalışmaz (izinli olanlar hariç: Ctrl+K, Ctrl+R gibi değiştirici tuşlu komutlar).
- Basılı tutulan tuş tekrar eylem üretmez; düzen-toleranslı eşleşme (Türkçe Q/F, İ/ı, ABD/UK, numpad).
- Ayarlar › Klavye: profiller, tuş yakalama ile atama, alternatif tuşlar, komut bazında sıfırlama, çakışma uyarısı, içe/dışa aktarma. Eski `oa2.keys` atamaları `oa3.keys.profiles`'a taşınır.

## Evrensel otomatik gönderim motoru
- Modlar: Enter (Enter/Numpad Enter), anında seçim (1–9, A–E, Y/N, T/F), sabit uzunluk (yalnızca sorunun `inputLen` meta verisinden — gizli cevaptan asla), hareketsizlik (250–2000 ms, isteğe bağlı; `1/`, `-`, `0.` gibi eksik girişleri asla göndermez), manuel inceleme.
- Bağımsız anahtarlar: otomatik ilerleme, otomatik temizleme, otomatik odak, geri bildirim süresi (anında/100/250/500/1000/2000 ms/bekle), doğruyu göster, yanlışta açıkla, atlama (izinli/onaylı/asla), ses, düzen, zamanlayıcı stili, tuş takımı.
- Reference modunda geri bildirim, ipucu ve hareketsizlik gönderimi kapalıdır. Test bazında geçersiz kılma (lobby › Yapılandır).
- Sağlam sayısal giriş: negatif, ondalık (TR virgül / EN nokta / otomatik), kesir, oran (a:b), yüzde, bilimsel gösterim, izinli sorularda ifade; çift gönderim ve yarış koşulları engellenir.

## Arayüz
- Tipografi sistemi: rol bazında yazı tipi (Inter, IBM Plex Sans/Mono, JetBrains Mono, Roboto, Segoe UI yerel), boyutlar, ağırlık, satır yüksekliği, %80–200 yakınlaştırma; kompakt/dengeli/rahat ön ayarları.
- Komut çubuğu (breadcrumb, palet, dil, tema, AI, yardım, tam ekran), gruplu ve katlanabilir kenar çubuğu (favoriler, sabitlemeler Ctrl+1–9, sürükle-bırak sıralama, yeniden boyutlandırma, ok tuşlarıyla gezinme), uygulama sekmeleri (Ctrl+Tab).
- Ctrl+K komut paleti: bulanık arama (Türkçe karakter katlama, TR→EN eş anlamlılar), testler, firmalar, aileler, kütüphane, laboratuvarlar, geçmiş oturumlar, hatalar, kartlar, eylemler; test sırasında yalnızca teste ait komutlar.
- Düzenler: Odak / Standart / Sınav / Koç; zamanlayıcı stilleri; F1 bağlamsal yardım; odak modu.
- Temalar: Graphite ve Yüksek Kontrast eklendi; canlı önizlemeli tema düzenleyici.
- 412 px (telefon / Fold dış ekran) ve 884 px (Fold iç ekran) düzenleri; dokunmatikte 44 px hedefler.

## Sayfalar
- Test kütüphanesi: tablo / liste / kart görünümü, filtreler (firma, beceri, süre, hiç çalışılmamış, en zayıf, favori, son), sütun seçimi, gruplama.
- Firma hazırlık sayfaları: bağımsızlık uyarısı, beceriler, hazırlık sırası, kişisel notlar, şeffaf hazırlık göstergesi (nasıl hesaplandığı yazılı; uydurma işe alım olasılığı, eşik, sıralama veya yüzdelik yok).
- Lobby: Genel bakış / Yapılandır / Öğren / Pratik / Analiz sekmeleri; 4 antrenman modu (Alt+1–4); ön ayarlar.
- Sonuç ekranı, hata defteri (yeni kategoriler, elle sınıflandırma, tekrar sayısı), SRS kartları (Again/Hard/Good/Easy, aralık önizlemesi, şeffaf zamanlama), günlük planlayıcı (5–90 dk, hedefler, değiştir/atla, rapor), analiz terminali (P90/P95, histogram, aile×hafta ısı haritası, filtreler, örneklem sayıları, CSV), beceri matrisi.

## Öğrenme
- Formül kütüphanesi: 10 yeni teknik (2–20 bölünebilme kuralları ara koşul + bölüm + kalan ile, kalan, çapraz çarpım, yuvarlak sayıya yakın çarpım, 50'ye yakın kare, tamamlayıcılar, ardışık yüzdeler, ağırlıklı ortalama, oran paylaştırma, trading aritmetiği); Hızlı Başvuru görünümü (Q); 5 açıklama derinliği gerçekten farklı (5. derinlikte matematiksel gerekçe).
- Hız oluşturucu (ör. 5 dakikada 50 soru, 100 toplama).
- Yeni üreticiler: `ld_divis`, `ld_rem`, `ld_cross`, `ld_round`, `ld_sq50`, `ld_rainbow`, `ld_pctchg`, `ld_wavg`, `ld_ratio`, `ld_trade`, `ld_bayes3`.

## Laboratuvarlar
- Bayes v3: kaydırıcı + sayı girişi, 2×2 tablo, olasılık ağacı, 100'lük frekans ızgarası, formül ve sayılarla çözüm, adım adım doğal frekanslar, taban oranı ihmali açıklaması, P(B)=0 tanımsız durumu, 7 senaryo, drill'ler.
- Küp: klavye ile döndürme/yakınlaştırma/kamera sıfırlama, etiket aç-kapa, kenar takibi (katlanınca birleşen kenarlar aynı renkte), 4 antrenman modülü (karşı yüz, komşu yüz, kenar eşleştirme, en hızlı eleme). Cevaplar katlanmış geometriden hesaplanır.
- Gökdelen v3: klavyeyle ızgara gezintisi, kalem (aday) modu, çakışma işaretleme, geri al/yinele, kademeli ipucu (1 nereye bak, 2 gerekçe, 3 yerleştir), sayı + 2B blok + 3B silüet görünümleri, tek satır teknik drill'i.
- ABC eğitmeni v3: harf↔sayı, ara toplam, ızgara tarama (2/3/4/6 sütun), satır K/Z, uyaran süresi, harf bazında istatistik, en yavaş harflere hedefli drill.
- Yeni 8 bölümlü laboratuvarlar (Sezgi, Temel, Gösterim, Rehberli, Bağımsız, Süreli, Hata analizi, Ustalık): Beklenen değer, Kombinatorik, Kesir, Yüzde, Bölünebilme, Tahmin.

## AI
- Koç modları: hızlı, başlangıç, ayrıntılı, uzman, kısayol, Sokratik, hata teşhisi, benzer sorular, strateji, kişisel analiz (yalnızca toplu yerel istatistik, gönderilecek bağlam önizlemede görünür), mülakat pratiği. Sıkı sınav modunda yalnızca cevap vermeyen modlar açıktır.
- Mülakatçı tarzları (nötr, samimi, hızlı, şüpheci, takip sorulu); değerlendirme ölçütleri yazılı; doğruluk yerelde doğrulanır, diğer AI puanları "öznel" olarak etiketlenir.

## Masaüstü (Electron 33)
- Ayrılabilir pencereler: kenar çubuğu sağ tık veya Ctrl+K › "Yeni pencerede aç". Aynı yerel veri; ayrılmış pencerede yalnızca içerik.
- Pencere konum/boyutları kaydedilir; bağlantısı kesilmiş monitörde kalan pencere en yakın ekrana geri getirilir (çalışırken de).
- Ek Chromium arka plan trafiği kapatma anahtarları; sayfanın ağ erişimi yine tamamen kapalı.
- Sürüm 3.0.0; veri klasörü yine `OA Lab` (eski sonuçlar, ayarlar, saklanan anahtar korunur).

## Düzeltilen hatalar (bu sürüm sırasında bulunan)
- Uyarlanabilir/standart düzende “Sonraki”den sonra eski geri bildirim kutusu ekranda kalıyor ve test ilerlemiyordu.
- Oturum bittikten sonra formun Enter ile gönderilmesi `fire` hatası veriyordu.
- AI modülü yüklenirken `getPref` henüz tanımlı olmadığı için açılışta hata.
- Laboratuvarlar arası geçişte önceki sayfanın klavye katmanı yeni sayfanınkini siliyordu.
- 884 px genişlikte komut çubuğu yatay taşma yapıyordu.
- Bayes senaryo üreticisinde “çift tura para” senaryosu soru metniyle tutarsız sayılar üretebiliyordu (kaldırıldı).
