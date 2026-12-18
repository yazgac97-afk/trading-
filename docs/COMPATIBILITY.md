# Uyumluluk matrisi — 3.0.0

## Motor × giriş / ilerleme seçenekleri
Kaynak: `G.PROG.MATRIX` (`js/core/answer.js`). Desteklenmeyen seçenekler ayarlarda ve lobby'de gizlenir.

| Motor | Testler | Enter | Anında seçim | Sabit uzunluk | Hareketsizlik | Otomatik ilerleme | Geri bildirim | Atlama | İpucu | İşaretleme | Düzenler | Zamanlayıcı | Tuş takımı |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| linear | Mako, CTC, Maven, Da Vinci, SIG, Citadel, Wincent | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ | ✔ | ✔ |
| nav | Mako Codility, DRW | — | ✔ | — | — | ✔ | — | ✔ | — | ✔ | ✔ | ✔ | — |
| abc | Akuna ABC | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | ✔ | ✔ | ✔ |
| multi | All Options Multitasking | — | ✔ | — | — | — | — | — | — | — | — | ✔ | — |
| shape | All Options Reaction (Shape Match) | — | ✔ (M/Z) | — | — | ✔ | ✔ | — | — | — | — | ✔ | — |

## Antrenman modu kısıtları
| | Reference | Coach | Custom | Adaptive |
|---|---|---|---|---|
| Geri bildirim | kapalı | açık (bekler) | ayara göre | açık |
| İpucu | kapalı | açık | ayara göre | açık |
| Hareketsizlik / sabit uzunluk gönderimi | kapalı | açık | açık | açık |
| AI | sıkı mod (cevap vermez) | açık | açık | açık |

## Platformlar
| Platform | Durum |
|---|---|
| Windows masaüstü (Electron 33, x64) | Paketlendi; Linux/Xvfb altında Electron çalıştırıldı ve doğrulandı. Gerçek bir Windows makinesinde çalıştırılmadı. |
| Tarayıcı (Chromium) | Playwright ile test edildi (1440, 884, 412 px). |
| Galaxy Z Fold (dış 412 / iç 884 px) | Görüntü alanı olarak test edildi; gerçek cihaz yok. APK bu sürümde üretilmedi. |
| Firefox / Safari | Test edilmedi. |

## Klavye düzenleri
| Düzen | Durum |
|---|---|
| US / UK | Varsayılan atamalar `e.code` yedeğiyle eşleşir. |
| Türkçe Q | İ/ı eşleme haritası; harf komutları büyük/küçük harf duyarsız. |
| Türkçe F | `e.key` ile eşleşir; Ctrl/Alt kombinasyonlarında `e.code` yedeği. Gerçek F klavyede elle denenmedi. |
| Numpad | Rakamlar, Numpad Enter, Numpad ondalık ayırıcı. |
