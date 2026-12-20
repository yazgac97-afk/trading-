# Trader Math Games 1.8.0 — değişiklikler

Bu sürüm, 1.7.2 tanıtımı ve kullanım analizi üzerine hazırlandı. Ayrıntılı bulgu listesi AUDIT.md'de, 41 oyunluk kapsam tablosu COVERAGE.md'de duruyor.

## Cevap ve puanlama (P0)
- Yanlıştan sonra tek geçiş: Enter, tıklama ve eski düğme aynı anda gelse de tek soru ilerliyor. 1.7.2'de bir soru atlanabiliyordu.
- Çözüm ekranında sadece "Sonraki" var. Yazdığın cevap kutuda kalıyor, yanında "Senin cevabın / Doğru cevap" görünüyor.
- Süre bittikten sonra gelen cevap puanlanmıyor, oturum bir kez kapanıyor.
- Yarım giriş ("-", "12.", "3/") yanlış sayılmıyor, "Eksik giriş" uyarısı çıkıyor.
- "0,375" artık 0,375 okunuyor. Önceden 375 okunuyordu. Türkçe arayüzde tek virgül ondalık ayırıcı.
- Kesirden Ondalığa: kural her sorunun altında yazıyor (en az 4 hane, kesilmiş ya da yuvarlanmış). "6/16" yazınca "ondalık gir" uyarısı geliyor, yanlış sayılmıyor. "0,16666" gibi daha uzun doğru cevaplar kabul ediliyor.
- 44 + 81 için açıklama: "44 + 80 = 124, sonra 1 ekle → 125". Yüzler basamağıyla ilgili genel tavsiye kaldırıldı.

## Piyasa oyunları
- Kart ve Zar oyunu: "Sat 10 [S]" alış fiyatının, "Al 13 [B]" satış fiyatının altında, ayrıca "Pas [K]". Eski düğme sırası ayarlardan seçilebiliyor.
- Pas ile süre dolması ayrı yazılıyor. K/Z sorusu sorulmadıysa "sorulmadı" görünüyor. "2/2" gibi yanıltıcı sayım kaldırıldı.

## Tepki Çatışması
- Raporun başında hataların hangi koşulda toplandığı yazıyor, örneğin "uyumlu 20/21 · uyumsuz 16/19". Yanında iki düğme var: "aynı hataları tekrar çöz" ve "yeni uyaranlarla dene".
- "Net/dk" hesabı açıkça gösteriliyor. Ortalamalar yuvarlanmamış veriden, 0,1 ms hassasiyetle hesaplanıyor.
- Oturum başlamadan önce bu oturumun harf/şekil eşleşmesi büyük yazıyla gösteriliyor.

## Ana ekran ve lobi
- "Devam et" kutusunda soru numarası ve kalan süreyle "Devam et ▶" ile "Yeni tur" var. Kayıt yoksa "Son ayarla başla".
- İlk açılışta sadece 3 kutu görünüyor. Düzen değişikliği ayrı bir "Düzeni düzenle" modunda yapılıyor; ← → ile taşıma ve "Geri al" var.
- En zayıf ve en güçlü beceriler aynı listede çıkmıyor. Sıralama için her beceride en az 10 cevap gerekiyor. Ustalık seviyesi yüzde olarak değil, "Başlangıç · 1/6 · 1 oturum" diye yazıyor.
- Lobi: tek başlatma düğmesi, Yapılandırma'nın en üstünde. Hemen üstünde Puanlı/Pratik seçimi ve bir özet satırı var ("Orta · 1 dk veya 40 deneme · önce dolan bitirir · istatistiğe yazılır"). Ana sekmeler: Oyna · Öğren · Tekrar & Analiz · AI Koç.
- Ctrl+K araması Türkçe harfleri tanıyor: "bolunebilme" yazınca "BÖLÜNEBİLME" bulunuyor.

## Telefon ve Fold
- Tur sırasında üst menü, arama ve AI düğmesi gizleniyor. Kontroller ve istatistikler sıkıştırıldı; 320 px genişlikte bile tuş takımı ekrana sığıyor.
- Ekran tuş takımı varken sistem klavyesi açılmıyor. Yanlış cevapta karşılaştırma ve "Sonraki" tuş takımının üstüne çıkıyor; ↵ tuşu "Sonraki" olarak çalışıyor.
- ☰ menüsü açılınca odak menünün içine geçiyor ve arka plana dokunulamıyor. Geri hareketi menüyü kapatıp odağı ☰ düğmesine geri veriyor.

## Hata defteri, kartlar, ayarlar
- Hata defterinde her satır tek satır: soru · senin cevabın · doğru cevap · durum · "Tekrar çöz". Diğer her şey "Ayrıntılar" altında.
- "Ustalaşıldı" yalnızca 2 farklı günde 3 doğru tekrar varsa yazıyor. Elle kapatılan hatalar "Elle kapatıldı" diye ayrı gösteriliyor.
- Kartlar: deste sayıları, zamanı gelen tekrarlar ve günlük yeni kart hakkı ayrı ayrı adlandırıldı. Deste ve tip adları Türkçe.
- Tarihler Türkçe biçimde, süreler dk:sn olarak yazıyor.
- "Tüm tercihleri sıfırla" artık Veri & yedek bölümünün sonunda ve neyi etkilediği yazıyor. Geçmişe dokunmuyor.

## Yedek ve güncelleme güvenliği
- İçe aktarmada önce dosyanın tamamı kontrol ediliyor ve bir özet gösteriliyor. Ardından "Birleştir (güvenli)" ya da "Değiştir" seçiliyor; Değiştir önce bir geri yükleme noktası kaydediyor. Bozuk dosyada hiçbir şey değişmiyor. Aynı yedeği tekrar yüklemek kopya oluşturmuyor.
- Android'de yedek, kopyalanabilir metin olarak veriliyor. İçe aktarma yapıştırılan metni de kabul ediyor.
- Windows: kaydedilen pencere konumu ekran dışında kalırsa kullanılmıyor. Chromium'un arka planda yaptığı bağlantılar kapatıldı.
- Android (yerelde hazır, push edilmedi): imza anahtarı olmayan derleme ayrı bir "TMG Test" uygulaması olarak kuruluyor, asıl uygulamanın yerine geçmiyor.
