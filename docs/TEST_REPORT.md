# 3.1.0 ek testleri (18 Aralık 2026)
- `node tests/automath_suite.js 60`: 156 üretici × 60 örnek, 54.804 metin; üreticilerin yazdığı 24.037 formül ve otomatik dizilen 42.924 sayı/ifade KaTeX ile hata modunda derlendi: **0 hata**.
- `python3 tests/e2e/automath3.py` (Chromium, Paper Red tema): 156 üretici × 5 soru gerçek test ekranında çizildi: 2.662 otomatik formül; **düz yazı olarak kalan sayı: 0 üretici**; dizme süresi medyan 0,40 ms, p95 1,40 ms; sayfa hatası yok.
- `node tests/gen_suite.js 300`: 119.400 soru, 416 kontrol, **0 hata** (şık tekrar kontrolü artık değer bazlı; bu kontrol 2 gerçek üretici hatasını yakaladı, ikisi de düzeltildi).
- `node tests/answer_suite.js`: 71/71. `python3 tests/e2e/keyboard3.py`: 25/25. `python3 tests/e2e/smoke3.py`: hata yok. `python3 tests/e2e/playall.py`: 75/76 (Shape Coach yalnızca adım bütçesi nedeniyle; önceki sürümde ayrıca tam oynatılıp geçti), 0 sayfa hatası.
- Görsel: Paper Red temada sayısal giriş, çoktan seçmeli, kesirli şıklar, denklem sistemi, gezinmeli test, koç geri bildirimi + açıklama, ABC, Multitasking ve lobby ekran görüntüleri kayıt kareleriyle karşılaştırıldı.

# Trader Math Assessments 3.0.0 — gerçekten çalıştırılan testler (17 Aralık 2026)

Yalnızca bu oturumda çalıştırılan testler listelenmiştir.

## 1. Üretici testi — `node tests/gen_suite.js 1000`
- Tüm üreticiler (yeni v3 üreticileri dahil), her biri 1.000 tohumlu örnek: **396.600 soru, 416 kontrol, 0 hata**.
- Yeni kontrol: v3 üreticilerinin cevapları, üreticiden bağımsız olarak soru metninden yeniden hesaplanır (bölünebilme + kalan, mod, çarpımlar, kare, ardışık yüzde, ağırlıklı ortalama, oran, Bayes doğal frekans). İlk çalıştırma bir gerçek hata buldu (Bayes “çift tura para” senaryosunda soru metniyle tutarsız sayılar); senaryo kaldırıldı, tekrar temiz.

## 2. Cevap motoru — `node tests/answer_suite.js`
- Normalizasyon (negatif, TR/EN ondalık, kesir, oran, yüzde, bilimsel, unicode eksi), yapısal tamlık (`1/`, `-`, `0.` eksik sayılır), güvenli ifade değerlendirme, kontrolcü: **71 kontrol, 0 hata**.

## 3. Klavye / otomatik gönderim uçtan uca — `python3 tests/e2e/keyboard3.py` (Chromium)
**25 kontrol, 0 hata:** Enter ve Numpad Enter gönderimi; Reference'ta geri bildirim yok; çift Enter tek kayıt; tek `type()` içinde cevap+Enter; anında seçim (rakam) ve A–E harfleri; basılı tutma tekrarı yok sayılır; anında seçim kapalıyken rakam ön seçim + Enter; sabit uzunluk (`inputLen=1`); hareketsizlik: `1/` ve `-` gönderilmez, tam cevap gecikmeden sonra gönderilir; soru başı süre dolması zaman aşımı kaydı; Coach'ta yanlış cevap geri bildirimi + Enter ile devam; gezinmeli test: F ile işaretleme, Ctrl+Enter bitirme diyaloğu, Escape iptal, onayla bitirme; Ctrl+K palet araması; ayar aramasında yazarken kısayol tetiklenmemesi; Shape M tuşu; test içinde Ctrl+R onay diyaloğu; tema geçişi (açık, graphite, yüksek kontrast, koyu); TR/EN; 412 px ve 884 px'te yatay taşma yok; sayfa hatası yok.
- Bulunup düzeltilen hatalar: açılışta AI modülü `getPref` hatası; Ctrl+R metin alanındayken çalışmıyordu; 884 px'te komut çubuğu taşması.

## 4. Tüm testlerin oynanması — `python3 tests/e2e/playall.py` (sahte saat)
- Her test × mod × antrenman modu (Reference, Coach, Custom, uygun olanlarda Adaptive) başlatıldı, rastgele cevaplarla sonuna kadar oynandı, kayıtlı oturum geri okundu: **75/76 kombinasyon tamam**; kalan Shape Coach (5 dk) ayrıca daha uzun adım bütçesiyle çalıştırıldı: tamam. Son çalıştırmada **0 sayfa hatası**.
- İlk çalıştırmanın bulduğu ve düzeltilen hatalar: Adaptive/Standard düzende “Sonraki”den sonra eski geri bildirim kutusunun kalması (8 kombinasyon takılıyordu); oturum sonrası form gönderiminde `fire` hatası; custom modda ara sıra görülen `options` hatası düzeltmelerden sonra tekrar görülmedi (kök nedeni ayrıca izole edilemedi).

## 5. Rota taraması — `python3 tests/e2e/smoke3.py`
- Kenar çubuğundaki her rota + 21 ek rota (yeni laboratuvarlar, hız oluşturucu, örnekler, beceri sayfası, ayar kategorileri, günlük plan) hatasız açıldı; yalnız klavyeyle 6 soruluk coach oturumu 6/6.

## 6. Görsel kontroller
- Ekran görüntüleri incelendi: Bayes v3 (ağaç yerleşimi düzeltildi, Türkçe olumsuzlama etiketleri düzeltildi), Küp kenar takibi (yüz numarası rozetleri eklendi), Gökdelen 3B görünüm (ipuçları artık her görünümde), EV laboratuvarı simülasyonu, AI koç modu seçimi.

## 7. Masaüstü kabuğu (Electron 33, Linux + Xvfb)
- Önyükleme köprüsü var, sayfa ağ isteği engelli (`blocked`), ayrılmış pencere açıldı (`#/t/anal`, kenar çubuğu gizli), pencere sınırları `windows.json`'a kaydedildi; ekran dışı (5000,3000) kayıtlı pencere açılışta görünür alana (240,80) taşındı. Ek kapatma anahtarlarından sonra Chromium arka plan bağlantı denemesi görülmedi.
- Windows paketi oluşturuldu ve exe meta verisi okundu; **gerçek Windows'ta çalıştırılmadı**.

## Test edilmeyenler
Gerçek Windows makinesi, gerçek Galaxy Z Fold, gerçek AI çağrıları (anahtar yok), birden fazla fiziksel monitör, Firefox/Safari, Türkçe F klavyede elle deneme, ekran okuyucu.
