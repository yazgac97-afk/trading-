# Trading Interview — kalıcı yükseltme kontrol listesi (16 Ara 2026, "Ultimate Professional Upgrade")

Durum: **✓ tamam** · **◐ kısmen** (eksik kısım yazılı) · **✗ yapılmadı** (neden yazılı). "Tamam" yalnızca test edilen özellik içindir; arayüzün var olması yeterli sayılmadı.

## Faz 1 — Denetim, yeniden adlandırma, veri
- ✓ §1 Kullanıcıya görünen her yerde "TRADING INTERVIEW": pencere başlığı, üst bar, ürün adı, exe/kurulum adı, kısayol, Hakkında, ayarlar, raporlar, yedek dosya adları, Android uygulama adı, belgeler.
- ✓ §1 Logo: Eray'ın verdiği `TI_Navy_Diagonal.ico` — exe'ye gömüldü (7 boyut, bayt bayt aynı; pefile ile doğrulandı), kurulum/kaldırma simgesi, uygulama içi logo, favicon, Android başlatıcı simgeleri.
- ✓ §1 Veri kaybı yok: localStorage anahtarları (`spreaddesk.v1.*`) korundu, Electron veri klasörü eski "Spread Desk" klasörüne sabitlendi, eski `spread-desk` yedekleri içe aktarılabiliyor (test var).
- ✓ §2 İşlev karşılaştırma matrisi: `FUNCTIONALITY_MATRIX.md` (52 oyun; parametreler, puanlama, eğitim içeriği, kaynak notu, test sonucu). Belgelenmemiş kural "orijinal" diye eklenmedi.
- ✓ §2 Üç mod korunuyor; yeni yardımlar (istatistik paneli, defter, geniş masa, kurallar yanda, izle-öğren) birbirinden bağımsız açılıp kapanıyor.

## Faz 2 — Tasarım, yazı tipleri, temalar, gezinme
- ✓ §4 Paketlenmiş yazı tipleri (çevrimdışı): Roboto, Inter, IBM Plex Sans, Source Sans 3, IBM Plex Mono, JetBrains Mono (+Roboto Mono). Arayüz / sayı / soru yazı tipi, boyut, kalınlık, satır aralığı, tablo yoğunluğu, soru boyutu, matematik boyutu ayrı ayrı. Tabular rakamlar. Ölçek %80–150.
- ✓ §4 Varsayılan arayüz yazı tipi Roboto (Eray 16 Ara'da "fontu Roboto yap" dedi); diğerleri seçilebilir.
- ✓ §5 6 eski tema + Midnight Gold, Graphite, Carbon Black, Institutional Navy, Amber Terminal, Custom. Özel tema düzenleyici (22 renk: arka planlar, başlık, ızgara, çizgi, metin, seçim, alış/satış, K/Z, sayaç, rekor, grafik, kart arkası, masa, zar). Tema değişimi oturumu sıfırlamaz.
- ✓ §9 Kenar çubuğu: Çalışma alanı / Antrenman / Kütüphane / Performans / Sistem grupları, SVG simgeler. Ctrl+K: bulanık arama, son kullanılanlar, favoriler, formül, soru, ders, makale arama. Her oyun en fazla 2 eylemde. Kısayollar ayarlanabilir (çakışma uyarısı).
- ◐ §3 Piksel düzeyinde cila: ana ekranlar, tablolar, kartlar, zarlar, boş durumlar elden geçirildi; 52 oyunun her iç ekranı tek tek yeniden çizilmedi.

## Faz 3 — Kartlar, zarlar, masalar
- ✓ §6 SVG oyun kartları: 6 tasarım (Classic Casino, Modern Minimal, Midnight, Black & Gold, High Visibility, Four-Colour), iki/dört renk, S/M/L/XL/Otomatik, doğru pip düzeni (test), aynalı köşe indeksleri, kağıt dokusu, gölge, desenli arka yüz, açılma animasyonu (kapatılabilir). Kapalı kart sayfada hiçbir değer taşımaz (erişilebilirlik etiketi "kapalı kart").
- ✓ §7 3B zar: CSS 3B küp, eğimli köşe, gömülü pipler, ışık, gölge, 7 malzeme, boyut/süre/ışık ayarı, animasyon kapatılabilir. Sonuç önceden belirlenir, küp her zaman o yüzde durur (tüm yüzler × tüm ek turlar testte doğrulandı); karşı yüzler toplamı 7.
- ◐ §7 WebGL yok: CSS 3B kullanıldı (her cihazda çalışır, GPU gerektirmez).
- ✓ §8 Masa yüzeyleri (yeşil çuha, lacivert, grafit, mat siyah, bordo, özel). Bölünmüş görünüm: tahta + sağda canlı istatistik paneli (genişliği sürüklenir) + altta defter + geniş masa; hepsi kaydedilir.
- ◐ §8 Sol yapılandırma sütunu ayrı panel olarak taşınmadı (oyunların kendi kurulum ekranı korunuyor).

## Faz 4 — Oyunlar
- ✓ 52 oyun × 3 mod otomatik test (açılış, başlatma, etkileşim, bitirme, konsol hatası, dış istek): sonuçlar matriste.
- ◐ §20 Oyunların her biri ayrı ayrı yeniden tasarlanmadı; ortak katmanlar (kart/zar motoru, paneller, izle-öğren, skor paneli) hepsine eklendi.

## Faz 5 — Veritabanı ve puanlama
- ✓ §10 Her cevap/işlem/pas/ipucu/zaman aşımı anında kaydedilir; kaldığı yer (gezinme yığını) yeniden açılışta geri gelir; yarıda kalan oturum "yarıda kaldı" olarak işaretlenir, teste ek süre verilmez.
- ✓ §11 İkinci yerel depo (IndexedDB) dakikada bir eşlenir, ana depo kaybolursa geri yükler; Windows'ta günlük disk yedeği (14 adet). Aynı yedeği iki kez içe aktarmak çoğaltmaz (test). Sorular metin + doğru cevapla saklanır; tekrar izlerken asla yeniden üretilmez.
- ◐ §11 SQLite kullanılmadı: localStorage + IndexedDB + disk yedeği. Excel için CSV (Excel'de doğrudan açılır, `sep=;`).
- ✓ §12 Orijinal skorlar korunuyor. Doğruluk, Hız, Tutarlılık, Karar Kalitesi, Ustalık, Kişisel Gelişim skorları formülleriyle; güncel/son/en iyi/ortalama/medyan/önceki/Δ/kayan ortalama/deneme/toplam süre. Farklı ayarlar ayrı tutulur; "düşük daha iyi" oyunlar doğru yönde.
- ✓ §13 TRADING INTERVIEW PERFORMANCE INDEX (0–1000), 16 beceri, yöntem sayfası, güven ve örnek sayısı, "yetersiz veri", denenmeyen beceri sıfır sayılmaz, Koç modu/ipucu bağımsız sayılmaz (test). Resmi/psikometrik değildir.

## Faz 6 — Analiz ve antrenman
- ✓ §14 Dönemler: Bugün, Dün, 7/14/30/90 gün, yılbaşından beri, tümü, özel aralık. İstatistik ızgarası (ortalama, medyan, SS, P10/25/75/90/95, en iyi, en kötü, n). Oturum çubukları tıklanınca o oturumun tekrarını açar. Kategori, firma, mod, saat, yorgunluk, süre dağılımı, takvim ısı haritası.
- ◐ §14 Grafiklerde yakınlaştırma ve artı imleci yok (ipucu ve tıklama var).
- ✓ §15 Piyasa yapıcılık atfı: hacimler, ortalama giriş/çıkış, gerçekleşen K/Z, beklenen avantaj, en büyük envanter, düşüş, isabet oranı, ortalama kazanç/kayıp, kâr faktörü, kaçırılan fırsat, gereksiz işlem, 4 karar/sonuç kadranı; beklenen değerin modele bağlı olduğu yazılı.
- ✓ §16 Oturum tekrarı: önceki/sonraki/oynat/duraklat/baştan, 0,25–4×, sonraki hataya/işleme/zaman aşımına atla, kümülatif skor; soruyu tekrar çöz (matematik), benzer sorular çalış. Orijinal kayıt hiç değişmez.
- ◐ §16 Piyasa işlemlerini "kontrolü alıp" yeniden oynama yok (benzer çalışma var).
- ✓ §17 Günlük plan: süre (5–90 dk/özel), odak (zihinden, kant, MM, olasılık, bilişsel, türev, karışık, zayıflık, firma), her maddenin nedeni, otomatik güncelleme.
- ✓ §18 Hata veritabanı: otomatik sınıflama (zaman aşımı, işaret, basamak, payda, dikkatsizlik, aritmetik, örüntü, hafıza, tepki, tahmin, formül, olasılık, adil değer/yön, kaçırılan fırsat) + elle düzeltme, açıklama, önceki denemeler, aralıklı tekrar (Leitner 0/1/3/7/21/60 gün).

## Faz 7 — Eğitim ve tekrar
- ✓ §21 Her oyunda "İzle ve öğren": kurallar, puanlama, formül, örnek, strateji, sık hatalar animasyonlu; duraklat/geri al/hız/kontrolü al. 14 matematik ve dizi oyununda oyunun kendi üreticisinden canlı çözüm (geri alınca aynı soru).
- ✓ §19 KaTeX çevrimdışı (sorular, kurallar, çözümler, dersler, formül kütüphanesi).
- ✓ §22 Kütüphane envanteri test ile doğrulandı: 1.071 soru, 11 kategori, 67 alt kategori, 15 firma, 2.217 firma etiketi, 110 beyin jimnastiği, 47 teknik, 4 plan, 13 kurs, 237 ders, 71 oyun sayfası, 125 makale. Kişisel notlar + vurgulama (soru, ders, makale), yer imleri sayfasında listelenir.

## Faz 8 — Masaüstü ve mobil
- ✓ §23 Tam ekran, odak modu, klavye, dokunma; Z Fold kapak/açık ekran testi (oturum katlama sırasında korunuyor). 1080p'de tüm sayfalar test edildi.
- ◐ §23 Pencere konumu/boyutu kaydediliyor ve bağlı olmayan monitördeki konum atılıyor (kodlandı; çoklu monitörde gerçek Windows'ta denenmedi).
- ◐ §23 Ayrılabilir/yüzen pencereler yok.

## Faz 9 — Test ve derleme
- ✓ §24 Gizlilik: dış istek 0 (her testte ölçüldü), izleme/analitik/reklam yok, bulut senkronu yok, tek dosya HTML'de CSP her ağ isteğini engelliyor. Windows uygulamasında http/https/ws isteklerinin tamamı engellendi; Chromium'un yazım denetimi sözlüğü indirmesi kapatıldı (test sırasında yakalandı ve düzeltildi).
- ✓ vitest (tümü geçiyor), tsc, gezinme duman testi (35 sayfa), 52×3 oyun testi, yeniden başlatma kalıcılığı, notlar/vurgular kalıcılığı.
- ✓ Windows taşınabilir exe (`Trading Interview-2.0.0-portable.exe`), simge ve sürüm bilgisi gömülü; Electron kabuğu Linux'ta çalıştırılıp başlık, veri klasörü, disk yedeği ve ağ engeli doğrulandı.
- ◐ Kurulum programı (setup.exe) bu ortamda üretilemedi (NSIS kaldırıcı adımı Wine altında çöküyor). Taşınabilir exe kurulum gerektirmez.
- ◐ Android APK bu sürümde derlenmedi (Eray: "şu an sadece desktop, apk sonra").

## 2.1.0 — 16 Ara 2026 akşam
- ✓ Düz metinle yazılmış hesaplar (örn. "P&L = (105−100) + … = 30") otomatik olarak KaTeX ile dizilir; düzyazıdaki sayılar matematik yazı tipiyle gösterilir. 52 oyunun kural metinlerinde 508 ifade dönüştürüldü, hepsi KaTeX'te hatasız; aralıklar (1–9), tarihler, saatler, listeler ve seçenek listeleri (2 / 6 / 8) metin olarak kalır (birim testleri var).
- ✓ AI koç her sayfada (üst bardaki AI düğmesi veya Ctrl+J): sayfanın modülünü bilir (oyun, kütüphane, performans, sistem), sayfa metnini ve gerektiğinde son cevaplarınızı veri olarak alır, modüle göre hazır eylemler sunar (kuralları anlat, strateji, son hatamı açıkla, sonuçlarımı analiz et, ipucu, adım adım çözüm, benzer soru, özet, beni sına, zayıf alanlarım, 30 dakikalık plan…). Cevaplar Markdown + KaTeX ile gösterilir; tüm formüller LaTeX ile istenir.
- ✓ Deneme mülakat modu: firma (15 seçenek), konu (9), seviye, soru sayısı; tek tek soru, geri bildirim, puan kartı.
- ✓ Gizlilik: AI varsayılan olarak kapalı; Ayarlar'dan açılır ve Eray'ın kendi Anthropic API anahtarıyla çalışır. Windows'ta anahtar ana süreçte Windows hesabıyla şifreli saklanır, sayfa anahtarı hiç görmez ve kendisi hâlâ hiçbir ağ isteği yapamaz; istek yalnızca ana süreçten api.anthropic.com'a gider. Anahtar yedeklere girmez. Referans modunda test sürerken koç kendini duraklatır.
- ✓ Testler: sahte API ile uçtan uca (açma, anahtar, bağlantı testi, oyun hızlı eylemi, KaTeX'li cevap, deneme mülakat, kütüphane ve performans bağlamı, referans kilidi); Electron'da IPC (anahtar yok → hata, sahte anahtar → API'den 401, sayfadan doğrudan istek engelli).
