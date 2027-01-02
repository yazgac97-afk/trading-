# Shredder 3.1 tasarım denetimi ve kendime talimat
2 Ocak 2027. Ölçümler gerçek uygulamadan, 1533 x 900 pencerede otomatik sayıldı.

## 1. Denetim: ne yanlış
| Bulgu | Ölçüm | Sonucu |
|---|---|---|
| Aynı iş iki yerde | AI ve Sor; Anlat (solda ve üstte); Not ve Notlar; Özet (solda ve üstteki düğmede) | Hangisine basılacağı belli değil, ikisi farklı şey yapıyor |
| Çok fazla düğme | Özet ekranında 56, Rakamlar ekranında 104 denetim. Üst çubuk 11, sol menü 10, AI paneli 18, okuyucu 10 | Göz nereye bakacağını bilmiyor |
| Hizasız çubuklar | Yükseklikler 56, 42, 38, 52, 90 px; her sütun başka | Sütunlar birbirine ait görünmüyor |
| Yazı ve düğme boyları dağınık | Bir ekranda 9 yazı boyu, 10-14 farklı düğme yüksekliği | Uyumsuz görüntü |
| Sol menü 10 öğe | Material önerisi 3-7 | Menü taranmıyor |
| AI sütunu sıkışık | Başlıkta 6, yazma alanında 7 düğme; araçlar iki satıra düşüyor | Sohbete az yer kalıyor |
| Vurgu rengi her yerde | Aynı ekranda 6-8 turuncu çerçeve | Asıl düğme seçilmiyor |
| Başlık tekrarı | Belge adı hem üstte hem özetin başında; bölüm adı hem menüde hem sayfada | Boşa giden yer |

## 2. Araştırmadan alınan kurallar
- NotebookLM: kaynak, sohbet, çıktı olarak üç bölme; bölmeler daralınca düğmeler kaybolmaz.
- Readwise Reader: belge ortada, yanlar tek tuşla açılıp kapanır; sağ bölmede sekmeler var.
- VS Code: gezinme tek çubukta, sohbet karşı tarafta ayrı bölmede durur.
- Apple HIG: araç çubuğunu doldurma, renklerini sade tut, bölmeler dengeli dursun.
- Material 3: ana gezinmede 3-7 öğe.
- Nielsen Norman: her şeyi bir kez yap; kopya düğme seçim yükü getirir.
- Acrobat'ın yeni tasarımına tepkiler: araçları etiketsiz küçük simgeye çevirme, yerlerini değiştirme, sık kullanılanı saklama.

## 3. Yeni iskelet
- **1. satır: nereye gidiyorum.** Solda Belgelerim, AI ve belge adı. Sağda Özet, İncele, Anlat, Çalış, Notlar. En sağda ara, alarm, ayarlar. Her öğe tek yerde ve yeri hiç değişmez.
- **2. satır: burada ne yapabilirim.** Üç bölmenin başlığı aynı yükseklikte ve aynı hizada.
- **Üç bölme:** solda AI, ortada belge, sağda çalışma. Düğmesine basınca açılır, yeniden basınca kapanır. Her bölme büyütülebilir, aradaki çizgiyle genişliği değişir.
- Sol menü, “Belge / Yan yana / Bölüm” düğmesi ve üstteki ikinci Not ile Anlat kalkar.
- Konu sekmeleri AI bölmesinin başlığında durur: Sohbet, konular, +.
- Küçük not penceresi kalır: N tuşu, seçim menüsü ve Notlar ile Anlat'taki “ayrı pencere” düğmesi.
- Telefonda alt çubuk aynı kalır.

## 4. Görsel kurallar
- Yazı: 13 bilgi, 15 arayüz, 16 okuma, 18 ara başlık, 22 başlık.
- Düğme yüksekliği: 28 küçük, 32 normal, 44 ana.
- Vurgu rengi: etkin sekme ile bölme başına tek ana düğme. Yardımcı düğmeler sessiz durur, üstüne gelince belirir.
- Sütunlar arasında tek ince çizgi; kutu içinde kutu yok.

## 5. Bitti sayılması için
- Aynı ada sahip iki gezinme düğmesi yok; bu otomatik sayılır.
- Özet ekranında, AI açıkken, denetim sayısı 56’nın altına iner. (Hedefim 42 idi; son ölçümde 50 dolayında kaldı, çünkü özetin kendi düğmeleri de sayılıyor.)
- Üç başlık aynı y konumunda ve aynı yükseklikte.
- 1024, 1280, 1366, 1533, 1920 ve telefon boylarında taşma yok.
- Eski özelliklerin hiçbiri kaybolmaz; bütün eski testler geçer.
- Belgeler, notlar, sohbetler ve ayarlar yerinde kalır.

## 6. Uygularken bulduğum ve düzelttiğim ek hatalar
- Yazı araç çubuğundaki düğmeler ile okuyucu çubuğu aynı stil adını kullanıyordu; düğmelerin altında yarım çizgiler çıkıyordu.
- AI küçük bölmeden büyütülünce son açık konuya atlıyordu; artık baktığın sohbet büyüyor.
- Belge açık değilken AI “Ana argüman ne?” gibi belgeye ait sorular öneriyordu; kalktı.
- Mesaj kutusunda resim ekleme ve internet araması iki ayrı yerdeydi; artık “+” menüsünde resim ve yapıştırma, satırda bölge seçme, internet ve derin araştırma var.
- Dar pencerede bölüm adları kesiliyordu; sığmayanlar “Diğer” menüsüne giriyor.
- AI sütunu geniş açıldığında belge kayboluyordu; artık belge ile çalışma bölmesine yer bırakıyor.
