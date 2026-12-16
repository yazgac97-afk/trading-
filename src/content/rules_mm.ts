import type { Rules } from './types';

// Rules, scoring and strategy for the Market Making Games, written for Trading Interview's own implementation.
export const RULES_MM: Record<string, Rules> = {
  mmm: {
    summary: [
      'The most common trading-interview exercise. You get a fact or a guesstimate, give a 95% interval, then quote two-sided markets while an interviewer who knows the answer trades against you. The maximum spread halves every round, a news headline can move the value, and technical questions check that you understand your own position.',
      'Trading mülakatlarının en yaygın egzersizi. Bir bilgi ya da tahmin sorusu gelir; önce %95 aralık verirsiniz, sonra cevabı bilen bir mülakatçı size karşı işlem yaparken iki yönlü piyasa kurarsınız. Maksimum spread her tur yarıya iner, bir haber değeri oynatabilir ve teknik sorular kendi pozisyonunuzu anlayıp anlamadığınızı ölçer.',
    ],
    steps: [
      { t: ['Pick a scenario', 'Senaryo seç'], d: ['Choose facts, guesstimates or both, a category, the final spread (predefined per question or a fixed 5 / 10 / 20% of your estimate), how many market rounds, and whether to face technical questions, news and trader language.', 'Bilgi, tahmin veya karışık; kategori; son spread (soruya özel hazır değer ya da tahmininizin sabit %5 / 10 / 20\'si); tur sayısı; teknik soru, haber ve trader dili seçeneklerini belirleyin.'] },
      { t: ['Give a 95% interval', '%95 aralık ver'], d: ['A low and a high that you are 95% sure contain the answer. It should be wide enough that no one would trade against it.', 'Cevabı %95 ihtimalle içeren bir alt ve üst değer. Kimsenin karşı işlem yapmayacağı kadar geniş olmalı.'] },
      { t: ['Quote a market', 'Piyasa kur'], d: ['Enter a bid, an ask and a size (1–10) within the round\'s maximum spread. If the true value is above your ask the interviewer buys from you; below your bid they sell to you; inside, they sometimes trade either way or pass.', 'Turun maksimum spread\'i içinde alış, satış ve miktar (1–10) girin. Gerçek değer satışınızın üstündeyse mülakatçı sizden alır; alışınızın altındaysa size satar; aradaysa bazen iki yönde de işlem yapar ya da geçer.'] },
      { t: ['Hold your ground, answer the technicals', 'Fikrini koru, teknik soruları cevapla'], d: ['Sometimes you are asked "Are you sure?". After trades you may be asked your position, your P&L at a hypothetical value, or your break-even. Then the next round starts with a tighter spread.', 'Bazen "Emin misin?" diye sorulur. İşlemden sonra pozisyonunuz, varsayımsal bir değerde K/Z\'niz veya başabaş noktanız sorulabilir. Sonra daha dar spread ile yeni tur başlar.'] },
    ],
    scoring: [
      ['Start at 1,000.', '1.000 ile başlarsınız.'],
      ['Each trade adds its edge against the settlement value as a percentage of that value, times size: a sell at $p$ earns $100\\,(p-V)/V$ per lot, a buy earns $100\\,(V-p)/V$.', 'Her işlem, uzlaşma değerine karşı avantajını o değerin yüzdesi olarak ve miktarla çarparak ekler: $p$\'den satış lot başına $100\\,(p-V)/V$, alış $100\\,(V-p)/V$ kazandırır.'],
      ['95% interval: +20 if it contains the answer, −20 if not.', '%95 aralık: cevabı içerirse +20, içermezse −20.'],
      ['Technical question: +10 right, −10 wrong (0.5% tolerance).', 'Teknik soru: doğru +10, yanlış −10 (%0,5 tolerans).'],
      ['Pressure test: standing by a market that contains the value +10; backing off from it −10 (intimidated). If the value is outside your market, adjusting is worth +5.', 'Baskı testi: değeri içeren piyasanın arkasında durmak +10; geri adım atmak −10. Değer piyasanızın dışındaysa düzeltmek +5.'],
      ['A news headline moves the settlement value by 10% in its direction. Your score is the final balance.', 'Haber, uzlaşma değerini kendi yönünde %10 oynatır. Skorunuz son bakiyedir.'],
    ],
    formulas: [
      { tex: '\\text{P\\&L}(V) = \\sum_{\\text{sells}} (p_i - V)\\,q_i + \\sum_{\\text{buys}} (V - p_j)\\,q_j', note: ['Profit and loss against a settlement value $V$.', '$V$ uzlaşma değerine karşı kâr/zarar.'] },
      { tex: '\\text{Position} = \\sum q_{\\text{buys}} - \\sum q_{\\text{sells}}' },
      { tex: 'V_{\\text{BE}} = \\frac{\\sum_{\\text{buys}} p_j q_j - \\sum_{\\text{sells}} p_i q_i}{\\text{Position}}', note: ['The value at which the whole book breaks even (for a pure short of $n$ lots it is the average sell price).', 'Defterin tamamının başabaş olduğu değer (yalnız $n$ lotluk açık satışta ortalama satış fiyatıdır).'] },
    ],
    tricks: [
      ['Anchor before you quote: break a guesstimate into factors (population × share × rate) and cross-check with a second route.', 'Kotasyondan önce çapa atın: tahmini çarpanlara ayırın (nüfus × pay × oran) ve ikinci bir yolla kontrol edin.'],
      ['Make the 95% interval wide; make the market tight and centred on your best estimate.', '%95 aralığı geniş, piyasayı dar ve en iyi tahmininizin ortasında tutun.'],
      ['Being lifted (they buy) means the value is probably higher: move your next market up. Being hit means move down. Being left alone means you are close.', 'Satışınızın alınması değerin muhtemelen daha yüksek olduğunu gösterir: sonraki piyasayı yukarı taşıyın. Alışınıza satılması aşağı, işlem olmaması yakın olduğunuzu gösterir.'],
      ['Shortcut for P&L after a price move: position × change in price.', 'Fiyat hareketinden sonra K/Z kısayolu: pozisyon × fiyat değişimi.'],
      ['On "Are you sure?": if nothing new happened, answer yes. Changing a sound market under pressure is exactly what the interviewer is testing.', '"Emin misin?" sorusunda yeni bir bilgi yoksa evet deyin. Baskı altında sağlam bir piyasayı değiştirmek tam da test edilen şeydir.'],
      ['Read the news line: good news for the quantity, move up; bad news, move down.', 'Haberi okuyun: büyüklük için iyi haber yukarı, kötü haber aşağı demektir.'],
    ],
    mistakes: [
      ['Quoting wider than the round\'s maximum spread.', 'Turun maksimum spread\'inden geniş kotasyon vermek.'],
      ['Getting the sign of the position wrong after mixed buys and sells.', 'Karışık alış satışlardan sonra pozisyonun işaretini karıştırmak.'],
      ['Ignoring repeated one-sided trading: two lifts in a row is strong information.', 'Tek yönlü işlemleri görmezden gelmek: art arda iki alım güçlü bir bilgidir.'],
    ],
    example: [
      'You are short 1 at 105 and long 1 at 95, then short 2 at 110. Position = 1 − 1 − 2 = −2. If the value is 100: P&L = (105−100) + (100−95) + 2·(110−100) = 30. Break-even = (95 − 105 − 220)/(−2) = 115.',
      '105\'ten 1 sattınız, 95\'ten 1 aldınız, sonra 110\'dan 2 sattınız. Pozisyon = 1 − 1 − 2 = −2. Değer 100 ise K/Z = (105−100) + (100−95) + 2·(110−100) = 30. Başabaş = (95 − 105 − 220)/(−2) = 115.',
    ],
  },

  probbet: {
    summary: [
      'The house quotes net odds on events from two dice, two cards (one deck, no replacement) and three coins. Convert every price to a probability, bet only where the house pays more than fair, size each stake with Kelly, and use Insurance or Boost to lock in profit whichever way the round goes.',
      'Kasa iki zar, iki kart (tek deste, iadesiz) ve üç para olaylarına net oran verir. Her fiyatı olasılığa çevirin, yalnızca kasanın adilden fazla ödediği yerde oynayın, her bahsi Kelly ile boyutlayın ve Sigorta ya da Boost ile tur nasıl biterse bitsin kârı kilitleyin.',
    ],
    steps: [
      { t: ['Price every event', 'Her olayı fiyatla'], d: ['Net odds $X{:}1$ pay $X$ per 1 staked. Fair odds are $(1-p)/p$: a one-in-four event is fair at 3:1.', 'Net oran $X{:}1$, yatırılan 1 için $X$ öder. Adil oran $(1-p)/p$\'dir: dörtte bir olasılıklı olay 3:1\'de adildir.'] },
      { t: ['Bet only with an edge', 'Sadece avantaj varsa oyna'], d: ['Bet when $p\\,(1+X) > 1$. About half the events are priced exactly fair: skipping them costs nothing.', '$p\\,(1+X) > 1$ ise oynayın. Olayların yaklaşık yarısı tam adil fiyatlanır: onları geçmek bedavadır.'] },
      { t: ['Size with Kelly', 'Kelly ile boyutla'], d: ['Stake $f^* = (bp - q)/b$ of your balance. Generous odds on a long shot still mean a small stake.', 'Bakiyenizin $f^* = (bp - q)/b$ kadarını yatırın. Uzak bir ihtimale cömert oran bile küçük bahis demektir.'] },
      { t: ['Use the special bets', 'Özel bahisleri kullan'], d: ['Insurance pays if your regular bets lose money overall, Boost if they make money. Sized right, Insurance makes every outcome profitable.', 'Sigorta normal bahisleriniz toplamda zarar ederse, Boost kâr ederse öder. Doğru boyutlanan Sigorta her sonucu kârlı yapar.'] },
    ],
    scoring: [
      ['Start with $1,000; winning bets pay stake × odds, losing bets cost the stake.', '$1.000 ile başlarsınız; kazanan bahis miktar × oran öder, kaybeden miktarı kaybettirir.'],
      ['Decision quality 0–7: each bet adds its edge × 10 (negative edges subtract), divided by what the favourable events offered.', 'Karar kalitesi 0–7: her bahis avantajı × 10 ekler (negatif avantaj düşer), favorable olayların sunduğu toplama bölünür.'],
      ['Sizing 0–3: closeness of each favourable stake to Kelly, times the share of favourable events you took.', 'Boyutlama 0–3: her avantajlı bahsin Kelly\'ye yakınlığı × alınan avantajlı olay oranı.'],
      ['+0.5 per round where Insurance/Boost made every outcome profitable; round bonus +0.5 (5–6 rounds), +1 (7–8), +1.5 (9–10).', 'Sigorta/Boost ile her sonucun kârlı olduğu her tur +0,5; tur bonusu +0,5 (5–6 tur), +1 (7–8), +1,5 (9–10).'],
      ['Fixed-bet mode: decision quality counts out of 10, no sizing or arbitrage. Score = skill × PnL.', 'Sabit bahis modunda karar kalitesi 10 üzerinden, boyutlama ve arbitraj yok. Skor = beceri × K/Z.'],
    ],
    formulas: [
      { tex: '\\text{fair odds} = \\frac{1-p}{p}, \\qquad \\text{edge} = \\frac{\\text{offered}}{\\text{fair}} - 1' },
      { tex: 'f^* = \\frac{b\\,p - (1-p)}{b}' },
      { tex: 'P(\\text{both black}) = \\frac{26}{52}\\cdot\\frac{25}{51}, \\qquad P(\\text{at least one die} \\ge 5) = 1 - \\left(\\tfrac{4}{6}\\right)^2', note: ['Cards come from one deck without replacement.', 'Kartlar tek desteden iadesiz çekilir.'] },
    ],
    tricks: [
      ['Quick test: bet when $p \\times (1 + \\text{odds}) > 1$.', 'Hızlı test: $p \\times (1 + \\text{oran}) > 1$ ise oyna.'],
      ['Memorise the dice sum table: 7 has 6 ways, 6 and 8 have 5, 5 and 9 have 4.', 'Zar toplamı tablosunu ezberleyin: 7\'nin 6, 6 ve 8\'in 5, 5 ve 9\'un 4 yolu var.'],
      ['Three coins: all heads 1/8, exactly two heads 3/8, at least one tail 7/8.', 'Üç para: üç tura 1/8, tam iki tura 3/8, en az bir yazı 7/8.'],
      ['Arbitrage: stake Insurance so that its payout covers your worst regular loss plus the Insurance stake, while the best regular win still covers the Insurance stake.', 'Arbitraj: Sigorta\'yı, ödemesi en kötü normal zararınızı ve sigorta miktarını karşılayacak, en iyi normal kazanç da sigorta miktarını karşılayacak şekilde ayarlayın.'],
    ],
    mistakes: [['Betting fairly priced events: risk with no reward.', 'Adil fiyatlı olaylara oynamak: getirisi olmayan risk.'], ['Over-betting long shots: Kelly on long odds is small.', 'Uzak ihtimallere fazla yatırmak: uzun oranlarda Kelly küçüktür.']],
    example: [
      'Sum divisible by 3 has $p = 12/36 = 1/3$, fair odds 2.00:1. Offered 2.59:1 → edge 29.5%, Kelly $f^* = (2.59/3 - 2/3)/2.59 = 7.6\\%$ of your balance.',
      'Toplamın 3\'e bölünmesi $p = 12/36 = 1/3$, adil oran 2,00:1. Teklif 2,59:1 → avantaj %29,5; Kelly $f^* = (2.59/3 - 2/3)/2.59 = \\%7,6$.',
    ],
  },

  cards: {
    summary: [
      'Classic card-EV question as a live game. Each round deals face-down cards and quotes a market on their sum. Buy, sell or pass, watch the cards flash, then book your own P&L from memory. Cards are not replaced, so the expected value drifts as the deck empties.',
      'Klasik kart beklenen değer sorusu, canlı oyun olarak. Her tur kapalı kartlar dağıtılır ve toplamları için piyasa verilir. Alın, satın veya pas geçin; kartlar kısa süre görünür, sonra K/Z\'nizi hafızadan yazarsınız. Kartlar desteye dönmez, bu yüzden beklenen değer deste azaldıkça kayar.',
    ],
    steps: [
      { t: ['Read the market', 'Piyasayı oku'], d: ['Compute the expected sum from the cards still in the deck (and any market event) and compare it with the bid and ask.', 'Destede kalan kartlardan (ve varsa piyasa olayından) beklenen toplamı hesaplayıp alış/satış ile karşılaştırın.'] },
      { t: ['Buy, sell or pass', 'Al, sat ya da pas'], d: ['Buy if your EV is above the ask, sell if below the bid, pass if inside. Size up to about balance / 55.', 'BD satışın üstündeyse alın, alışın altındaysa satın, aradaysa pas geçin. Miktar yaklaşık bakiye / 55\'e kadar.'] },
      { t: ['Watch the reveal', 'Açılışı izle'], d: ['The cards show for a few seconds (setting) and turn back over.', 'Kartlar birkaç saniye (ayar) görünür ve kapanır.'] },
      { t: ['Book your P&L', 'K/Z\'ni yaz'], d: ['Type the exact P&L: $(\\text{sum} - \\text{ask})\\times q$ for a buy, $(\\text{bid} - \\text{sum})\\times q$ for a sell.', 'Tam K/Z\'yi yazın: alışta $(\\text{toplam} - \\text{satış})\\times q$, satışta $(\\text{alış} - \\text{toplam})\\times q$.'] },
    ],
    scoring: [
      ['Start at 500. Correct profit: +P. Correct loss: −L.', '500 ile başlarsınız. Doğru kâr: +P. Doğru zarar: −L.'],
      ['Wrong profit: 0 (the gain is lost). Wrong loss: −2L.', 'Yanlış kâr: 0 (kazanç kaybolur). Yanlış zarar: −2L.'],
      ['Medium/Hard open with a value-of-information question (+10 if right). The last question asks your final balance: right = +10%.', 'Orta/Zor bilgi değeri sorusuyla başlar (doğruysa +10). Son soru son bakiyenizi sorar: doğruysa +%10.'],
      ['Presets: Easy 3 cards / 5 rounds / no events; Medium 3 / 7 / events; Hard 5 / 9 / events. EV hint and custom setups are saved under their own label.', 'Hazır ayarlar: Kolay 3 kart / 5 tur / olay yok; Orta 3 / 7 / olaylı; Zor 5 / 9 / olaylı. BD ipucu ve özel ayarlar kendi etiketiyle kaydedilir.'],
    ],
    formulas: [
      { tex: '\\mathbb{E}[\\text{sum}] = n \\cdot \\bar v_{\\text{remaining}}', note: ['Drawing without replacement does not change the expected sum: $n$ times the mean of the cards left.', 'İadesiz çekiş beklenen toplamı değiştirmez: kalan kartların ortalamasının $n$ katı.'] },
      { tex: 'V_{\\text{info}} = \\mathbb{E}_c\\big[\\max(c+\\mu_{\\text{rest}}-a,\\; b-c-\\mu_{\\text{rest}})\\big] - \\max(\\mu-a,\\; b-\\mu)' },
    ],
    tricks: [
      ['Full deck mean: 8 with ace high (2–14), 7 with ace low (1–13). Three cards: 24 or 21.', 'Tam deste ortalaması: as yüksekte 8 (2–14), düşükte 7 (1–13). Üç kart: 24 veya 21.'],
      ['Track the running total of cards seen: remaining mean = (deck total − seen total) / cards left.', 'Görülen kartların toplamını tutun: kalan ortalama = (deste toplamı − görülen toplam) / kalan kart.'],
      ['Apply the event to the values before averaging: "Q worth 3", "black faces negative", "only even", "below X are 0", "range is 0".', 'Olayı ortalamadan önce değerlere uygulayın: "Q 3 değerinde", "siyah resimliler negatif", "sadece çiftler", "X altı 0", "aralık 0".'],
      ['Precision on losses matters most: a wrong loss costs double.', 'Zarar hesabında hassasiyet en önemlisi: yanlış zarar iki kat yazılır.'],
    ],
    mistakes: [['Trading when your EV sits inside the spread.', 'BD spread içindeyken işlem yapmak.'], ['Forgetting the round\'s event when computing EV.', 'BD hesaplarken turun olayını unutmak.']],
    example: [
      '3 cards, ace high, full deck: EV = 24. Market 26–28: the bid 26 is above your value, so SELL at 26. If the cards are 5, 9, K: sum 27, P&L = (26 − 27) × size.',
      '3 kart, as yüksek, tam deste: BD = 24. Piyasa 26–28: alış 26 değerinizin (24) üstünde → alışa SATIN. Kartlar 5, 9, K ise toplam 27; K/Z = (26 − 27) × miktar.',
    ],
  },

  dicecards: {
    summary: [
      'A market on the PRODUCT of every card and die, which is far wider than a sum. Each round opens with a standard-deviation question, then you trade, watch the reveal and book your P&L. Start at 500,000; cards are not replaced.',
      'Tüm kart ve zarların ÇARPIMI üzerine piyasa; toplamdan çok daha geniş dağılır. Her tur standart sapma sorusuyla açılır, sonra işlem yapar, açılışı izler ve K/Z\'nizi yazarsınız. Başlangıç 500.000; kartlar desteye dönmez.',
    ],
    steps: [
      { t: ['Answer the SD question', 'SS sorusunu cevapla'], d: ['Standard deviation of the product with cards uniform on the 13 ranks (with replacement) and fair dice. Within 1% counts.', 'Kartlar 13 değerde eşit olasılıklı (iadeli) ve zarlar adil iken çarpımın standart sapması. %1 içinde doğru sayılır.'] },
      { t: ['Price the product', 'Çarpımı fiyatla'], d: ['$E[XY] = E[X]E[Y]$ for independent factors; for two cards without replacement use the remaining deck.', 'Bağımsız çarpanlarda $E[XY] = E[X]E[Y]$; iadesiz iki kartta kalan desteyi kullanın.'] },
      { t: ['Trade and remember', 'İşlem yap ve hatırla'], d: ['Buy above-value asks, sell below-value bids, pass otherwise. Size 1–20.', 'Değerin altındaki satıştan alın, üstündeki alışa satın, yoksa pas. Miktar 1–20.'] },
      { t: ['Book your P&L', 'K/Z\'yi yaz'], d: ['Same rule as the Cards game: wrong losses cost double.', 'Kart oyunuyla aynı kural: yanlış zarar iki kat yazılır.'] },
    ],
    scoring: [
      ['Correct profit +P, correct loss −L, wrong profit 0, wrong loss −2L.', 'Doğru kâr +P, doğru zarar −L, yanlış kâr 0, yanlış zarar −2L.'],
      ['Presets: Easy 1 card × 1 die, 4 rounds; Medium 1 × 2, 6 rounds; Hard 2 × 2, 8 rounds. Final score = balance.', 'Hazır ayarlar: Kolay 1 kart × 1 zar, 4 tur; Orta 1 × 2, 6 tur; Zor 2 × 2, 8 tur. Son skor = bakiye.'],
    ],
    formulas: [
      { tex: '\\operatorname{Var}(XY) = E[X^2]E[Y^2] - E[X]^2E[Y]^2' },
      { tex: 'E[\\text{card}] = 8,\\; E[\\text{card}^2] = 78 \\;(2..14); \\qquad E[\\text{die}] = 3.5,\\; E[\\text{die}^2] = \\tfrac{91}{6}' },
      { tex: 'E[c_1 c_2] = \\frac{S^2 - \\sum v_i^2}{N(N-1)}', note: ['Two cards without replacement from a deck with values $v_i$, sum $S$, $N$ cards.', 'Değerleri $v_i$, toplamı $S$, $N$ kartlık desteden iadesiz iki kart.'] },
    ],
    tricks: [
      ['SD values (ace high): 1 card × 1 die ≈ 19.97; 1 × 2 ≈ 91.3; 2 × 1 ≈ 205.2; 2 × 2 ≈ 885.9.', 'SS değerleri (as yüksek): 1 kart × 1 zar ≈ 19,97; 1 × 2 ≈ 91,3; 2 × 1 ≈ 205,2; 2 × 2 ≈ 885,9.'],
      ['Two cards are slightly negatively correlated without replacement, so $E[c_1c_2]$ is a touch below $\\bar v^2$.', 'İadesiz iki kart hafif negatif ilişkilidir; $E[c_1c_2]$, $\\bar v^2$\'nin biraz altındadır.'],
      ['Size smaller than in the Cards game: the product\'s spread of outcomes is huge relative to the edge.', 'Kart oyunundan küçük boyutlayın: çarpımın sonuç yelpazesi avantaja göre çok geniş.'],
    ],
    mistakes: [['Treating the product as a sum.', 'Çarpımı toplam gibi düşünmek.']],
    example: [
      'Medium (1 card × 2 dice), full deck: EV = 8 × 3.5 × 3.5 = 98. Market 112–114 → sell at 112. Reveal 6, 4, 3 → value 72, P&L = (112 − 72) × size.',
      'Orta (1 kart × 2 zar), tam deste: BD = 8 × 3,5 × 3,5 = 98. Piyasa 112–114 → 112\'den satın. Açılış 6, 4, 3 → değer 72, K/Z = (112 − 72) × miktar.',
    ],
  },

  fruit: {
    summary: [
      'Two bags of apples and oranges. The settlement value is (all apples) × (all oranges), after any market event. A new market appears every 15 seconds: hit the side that is wrong as early as you can, and skip when the value is inside the spread.',
      'İki torba elma ve portakal. Uzlaşma değeri, varsa piyasa olayı uygulandıktan sonra (tüm elmalar) × (tüm portakallar). Her 15 saniyede yeni piyasa gelir: yanlış tarafı olabildiğince erken vurun, değer spread içindeyse geçin.',
    ],
    steps: [
      { t: ['Count the bags', 'Torbaları say'], d: ['Add the apples across both bags, then the oranges. Contents drift between markets; a count above the maximum resets to 3–8.', 'İki torbadaki elmaları, sonra portakalları toplayın. İçerik piyasalar arasında değişir; maksimumu aşan sayı 3–8\'e döner.'] },
      { t: ['Apply the event first', 'Önce olayı uygula'], d: ['Inflation doubles a fruit; deflation halves it rounded up; "no X in bag A" removes that count; rounding rounds the final value to the nearest 10 (5 rounds up).', 'Enflasyon bir meyveyi ikiye katlar; deflasyon yarıya indirir (yukarı yuvarlanır); "A torbasında X sayılmaz" o sayıyı çıkarır; yuvarlama son değeri en yakın 10\'a yuvarlar (5 yukarı).'] },
      { t: ['Compare to the quote', 'Kotasyonla karşılaştır'], d: ['Value above the ask → BUY (B). Below the bid → SELL (S). Inside → skip.', 'Değer satışın üstünde → AL (B). Alışın altında → SAT (S). Arada → geç.'] },
      { t: ['Be first and right', 'İlk ve doğru ol'], d: ['Your first correct trade earns the edge × the share of the 15-second window still left; each repeat pays 85% of the one before.', 'İlk doğru işleminiz avantaj × 15 saniyelik pencereden kalan pay kazandırır; her tekrar bir öncekinin %85\'ini öder.'] },
    ],
    scoring: [
      ['Correct direction: edge × time share, decaying 15% per repeat.', 'Doğru yön: avantaj × kalan süre payı, her tekrarda %15 azalır.'],
      ['Wrong direction (or no edge): the full difference is lost, no discount.', 'Yanlış yön (veya avantaj yok): farkın tamamı kaybedilir, indirim yok.'],
      ['Final score = raw profit × first-click accuracy (share of traded markets where your first click was profitable).', 'Son skor = ham kâr × ilk tık doğruluğu (işlem yaptığınız piyasalarda ilk tıkın kârlı olma oranı).'],
      ['Easy: max 15 per kind, no events. Medium: 20, events. Hard: 25, events, no market timer.', 'Kolay: türde maks. 15, olay yok. Orta: 20, olaylı. Zor: 25, olaylı, piyasa sayacı yok.'],
    ],
    formulas: [{ tex: 'V = \\Big(\\textstyle\\sum \\text{apples}\\Big) \\times \\Big(\\textstyle\\sum \\text{oranges}\\Big)' }, { tex: '\\text{Score} = \\text{raw profit} \\times \\text{first-click accuracy}' }],
    tricks: [
      ['You usually only need the direction: 12 × 14 cannot reach 180, so a 180 bid is an instant sell.', 'Genelde sadece yön gerekir: 12 × 14, 180\'e ulaşamaz; 180 alış anında satılır.'],
      ['Count in groups of five; read the event before you count.', 'Beşerli gruplar halinde sayın; saymadan önce olayı okuyun.'],
      ['One confident click per market beats many: accuracy multiplies everything.', 'Piyasa başına tek emin tık, çok tıktan iyidir: doğruluk her şeyi çarpar.'],
    ],
    mistakes: [['Applying the event after multiplying (deflation rounds each fruit total, not the product).', 'Olayı çarpımdan sonra uygulamak (deflasyon çarpımı değil meyve toplamını yuvarlar).'], ['Clicking during the "market updating" gap.', '"Piyasa güncelleniyor" aralığında tıklamak.']],
    example: ['A: 7🍎 5🍊, B: 2🍎 4🍊, Apple inflation → apples 18, oranges 9, value 162. Market 150–156 → BUY at 156, edge 6.', 'A: 7🍎 5🍊, B: 2🍎 4🍊, elma enflasyonu → elma 18, portakal 9, değer 162. Piyasa 150–156 → 156\'dan AL, avantaj 6.'],
  },

  nextcard: {
    summary: [
      'Cards are dealt face up from a deck of 1–4 suits that is never reshuffled. Each cycle asks about the next card: higher or lower than the reference, inside or outside the last two cards, and (with two or more suits) a new or an already-seen suit. Every bet pays even money, so the skill is counting the deck and sizing with Kelly.',
      'Kartlar 1–4 renk gruplu ve hiç karılmayan desteden açık dağıtılır. Her döngüde sıradaki kart sorulur: referanstan yüksek mi düşük mü, son iki kartın arasında mı dışında mı, ve (iki veya daha fazla renkte) yeni mi görülmüş renk mi. Her bahis eşit oranda öder; beceri desteyi saymak ve Kelly ile boyutlamaktır.',
    ],
    steps: [
      { t: ['Count the deck', 'Desteyi say'], d: ['Every dealt card stays on the table. The cards left are the original deck minus everything you see.', 'Dağıtılan her kart masada kalır. Kalan kartlar, orijinal deste eksi gördüğünüz her şeydir.'] },
      { t: ['Pick a side', 'Taraf seç'], d: ['"Same" covers exact ties and is offered when a tie is still possible; ties lose Higher/Lower and Inside/Outside.', '"Aynı" tam eşitliği kapsar ve hâlâ mümkünse sunulur; eşitlikte Yüksek/Düşük ve İç/Dış kaybeder.'] },
      { t: ['Size with Kelly', 'Kelly ile boyutla'], d: ['At even money stake $f^* = 2P - 1$ of your balance: 60% → 20%, 70% → 40%, certainty → 100%.', 'Eşit oranda bakiyenin $f^* = 2P - 1$ kadarını yatırın: %60 → %20, %70 → %40, kesinlik → %100.'] },
      { t: ['Lock in', 'Kilitle'], d: ['The next card is dealt and the bet settles. The last card of a cycle becomes the next cycle\'s reference.', 'Sıradaki kart açılır ve bahis sonuçlanır. Döngünün son kartı sonraki döngünün referansı olur.'] },
    ],
    scoring: [
      ['Start with 1,000. Bets win or lose their stake (1:1).', '1.000 ile başlarsınız. Bahisler miktarı kadar kazanır ya da kaybeder (1:1).'],
      ['Decision quality 0–3: share of positive-EV bets (best side above 50%) you took on a winning-probability side.', 'Karar kalitesi 0–3: pozitif BD\'li (en iyi taraf %50 üstü) bahislerden kazanma olasılığı yüksek tarafta aldıklarınızın oranı.'],
      ['Sizing 0–7: closeness of each stake to $2P-1$, averaged over all positive-EV bets (skipped ones count 0).', 'Boyutlama 0–7: her bahsin $2P-1$\'e yakınlığı, tüm pozitif BD\'li bahisler üzerinden ortalama (geçilenler 0).'],
      ['Cycle bonus: +1 for 2 suits, +2 for 3, +3 for 4. Score = balance × skill ÷ 10.', 'Döngü bonusu: 2 renk +1, 3 renk +2, 4 renk +3. Skor = bakiye × beceri ÷ 10.'],
    ],
    formulas: [{ tex: 'f^* = 2P - 1' }, { tex: 'P(\\text{higher}) = \\frac{\\#\\{\\text{left} > r\\}}{\\#\\text{left}}' }, { tex: 'P(\\text{new suit}) = \\frac{\\#\\text{left in unseen suits}}{\\#\\text{left}}' }],
    tricks: [
      ['Never reset your count between cycles: the deck carries over.', 'Döngüler arasında saymayı sıfırlamayın: deste devam eder.'],
      ['If every suit in the deck has already appeared this cycle, "seen suit" is certain: bet 100%.', 'Destedeki her renk bu döngüde göründüyse "görülmüş renk" kesindir: %100 oynayın.'],
      ['A losing bet can still be a perfect decision; judge yourself on P and f, not the outcome.', 'Kaybeden bahis de mükemmel karar olabilir; kendinizi sonuçla değil P ve f ile değerlendirin.'],
      ['Turn on "show true probabilities" to check your counting while learning, then turn it off.', 'Öğrenirken saymanızı kontrol etmek için "gerçek olasılıkları göster"i açın, sonra kapatın.'],
    ],
    mistakes: [['Skipping a 55% side: any edge above 50% is worth a small stake.', '%55\'lik tarafı geçmek: %50 üstü her avantaj küçük bir bahse değer.']],
    example: ['Reference Q (12), ace high, 40 cards left of which 9 are higher than Q and 28 lower → P(lower) = 70%, stake 40%.', 'Referans Q (12), as yüksek, kalan 40 kartın 9\'u Q\'dan yüksek, 28\'i düşük → P(düşük) = %70, bahis %40.'],
  },

  moc: {
    summary: [
      'You and up to five bots each hold two private cards; 3–5 centre cards flip one per round. The market settles at the value of every card in play. Each round every player quotes once in turn; you can trade bot quotes and bots trade yours. Read hands from markets.',
      'Siz ve en fazla beş bot ikişer gizli kart tutarsınız; 3–5 orta kart her tur bir tane açılır. Piyasa oyundaki tüm kartların değerinde uzlaşır. Her tur herkes sırayla bir kez kotasyon verir; bot kotasyonlarına işlem yapabilirsiniz, botlar da sizinkine. Elleri piyasalardan okuyun.',
    ],
    steps: [
      { t: ['Value your hand', 'Elini değerle'], d: ['2–10 are worth 10 × rank; red J/Q/K +110/+120/+130, black ones negative; ace ±140 (highest: red +, black −) or +10 (lowest).', '2–10 değerin 10 katı; kırmızı J/Q/K +110/+120/+130, siyahlar negatif; as ±140 (en yüksek: kırmızı +, siyah −) veya +10 (en düşük).'] },
      { t: ['Estimate the table', 'Masayı tahmin et'], d: ['Your hand + revealed centre + unknown cards × the deck average (41.54 highest, 42.31 lowest). Better: replace the bots\' unknown hands with what their quotes imply.', 'Eliniz + açık orta kartlar + bilinmeyen kart × deste ortalaması (en yüksekte 41,54, en düşükte 42,31). Daha iyisi: botların bilinmeyen ellerini kotasyonlarının ima ettiğiyle değiştirin.'] },
      { t: ['Quote and trade', 'Kotasyon ver ve işlem yap'], d: ['On your turn post a bid and ask (spread ≤ 20) before the timer. When a bot quotes you get first shot: buy its ask, sell its bid or pass.', 'Sıranız geldiğinde süre bitmeden alış ve satış girin (spread ≤ 20). Bir bot kotasyon verdiğinde ilk hak sizindir: satışından alın, alışına satın veya pas geçin.'] },
      { t: ['Adapt', 'Uyum sağla'], d: ['After each round a centre card flips. Re-price before your next quote.', 'Her turdan sonra bir orta kart açılır. Sıradaki kotasyondan önce yeniden fiyatlayın.'] },
    ],
    scoring: [
      ['Each buy earns table value − price; each sell earns price − table value.', 'Her alış masa değeri − fiyat, her satış fiyat − masa değeri kazandırır.'],
      ['Missing your quote deadline: −50.', 'Kotasyon süresini kaçırmak: −50.'],
      ['Score = total P&L, compared within the same bots / rounds / ace setting.', 'Skor = toplam K/Z; aynı bot / tur / as ayarında karşılaştırılır.'],
    ],
    formulas: [
      { tex: '\\text{Table} = \\sum_{\\text{all cards in play}} v(c)' },
      { tex: '\\widehat{h}_j \\approx \\text{mid}_j - R - N^{(j)}_{\\text{unknown}}\\,\\bar v', note: ['A player\'s hand read from their market: mid minus revealed centre $R$ minus the cards unknown to them times the average.', 'Bir oyuncunun eli piyasasından okunur: orta fiyat eksi açık orta kartlar $R$ eksi onun için bilinmeyen kartlar × ortalama.'] },
    ],
    tricks: [
      ['Deck averages: $2160/52 = 41.54$ (ace ±140) and $2200/52 = 42.31$ (ace +10).', 'Deste ortalamaları: $2160/52 = 41{,}54$ (as ±140) ve $2200/52 = 42{,}31$ (as +10).'],
      ['Trade a bot only when its quote is at least ~5 away from your fair value.', 'Botla sadece kotasyonu adil değerinizden en az ~5 uzaksa işlem yapın.'],
      ['Skew your market against your position to stay flat; quoting exactly your own value gives your hand away.', 'Düz kalmak için piyasanızı pozisyonunuzun tersine kaydırın; tam kendi değerinizden kotasyon elinizi ele verir.'],
      ['Pre-compute your value before your turn so you never miss the deadline.', 'Sıranız gelmeden değerinizi hesaplayın, süreyi hiç kaçırmayın.'],
    ],
    mistakes: [['Using only your own hand and ignoring the information in quotes.', 'Sadece kendi elinizi kullanıp kotasyonlardaki bilgiyi yok saymak.'], ['Preparing a quote early and not updating it after the round\'s other quotes.', 'Kotasyonu erken hazırlayıp turun diğer kotasyonlarından sonra güncellememek.']],
    example: ['3 bots, 4 centre, ace highest. You hold 9♥ (90) and K♦ (+130) = 220. Unknown: 6 bot cards + 4 centre = 10 × 41.54 = 415. Naive value ≈ 635.', '3 bot, 4 orta, as en yüksek. Elinizde 9♥ (90) ve K♦ (+130) = 220. Bilinmeyen: 6 bot kartı + 4 orta = 10 × 41,54 = 415. Basit değer ≈ 635.'],
  },

  etf: {
    summary: [
      'Eight ETFs, each the sum of its 2–4 component stocks. Whenever the executable sides cross, execute the package in one click: buy the ETF and sell the stocks, or the reverse. Bots hunt the same gaps; news knocks one side out of line for a few seconds.',
      'Sekiz ETF, her biri 2–4 bileşen hissenin toplamı. Uygulanabilir taraflar kesiştiğinde paketi tek tıkla işleyin: ETF al hisseleri sat ya da tersi. Botlar aynı boşlukları kovalar; haberler bir tarafı birkaç saniyeliğine bozar.',
    ],
    steps: [
      { t: ['Read the board', 'Tahtayı oku'], d: ['Each panel shows the ETF\'s bid/ask above its stocks\' bids/asks.', 'Her panelde ETF\'nin alış/satışı, hisselerinin alış/satışlarının üstünde görünür.'] },
      { t: ['Sum the executable sides', 'Uygulanabilir tarafları topla'], d: ['Buy ETF / sell stocks earns Σ stock bids − ETF ask. Sell ETF / buy stocks earns ETF bid − Σ stock asks.', 'ETF al / hisse sat: Σ hisse alış − ETF satış kazandırır. ETF sat / hisse al: ETF alış − Σ hisse satış kazandırır.'] },
      { t: ['Click the package', 'Paketi tıkla'], d: ['100 ETF units against 100 of each stock at the current prices; your trade closes the gap.', 'Güncel fiyatlardan 100 ETF birimine karşı her hisseden 100 adet; işleminiz boşluğu kapatır.'] },
      { t: ['React to news', 'Habere tepki ver'], d: ['A gold border marks a news-hit ETF: one side over-reacts and the gap decays over about 15 seconds.', 'Altın çerçeve haber alan ETF\'yi gösterir: bir taraf aşırı tepki verir ve boşluk ~15 saniyede kapanır.'] },
    ],
    scoring: [['Each package earns its edge × 100 in dollars; crossing the spreads with no gap loses money.', 'Her paket avantaj × 100 dolar kazandırır; boşluk yokken spread geçmek para kaybettirir.'], ['Score = total P&L, compared within the same duration / bots / tick / update / news settings.', 'Skor = toplam K/Z; aynı süre / bot / adım / güncelleme / haber ayarında karşılaştırılır.']],
    formulas: [{ tex: '\\text{Buy ETF if } \\sum_i \\text{bid}_i > \\text{ask}_{\\text{ETF}}, \\qquad \\text{Sell ETF if } \\text{bid}_{\\text{ETF}} > \\sum_i \\text{ask}_i' }],
    tricks: [
      ['Compare executable sides, never mids.', 'Orta fiyatları değil, uygulanabilir tarafları karşılaştırın.'],
      ['Scan the 2-stock ETFs first: they are fastest to add.', 'Önce 2 hisseli ETF\'lere bakın: toplaması en hızlı onlar.'],
      ['With few or slow bots, small 1–6¢ gaps appear on almost every update; with fast bots, wait for news.', 'Az veya yavaş botta neredeyse her güncellemede 1–6¢\'lik boşluklar çıkar; hızlı botlarda haberi bekleyin.'],
      ['Practice with "show basket sums", then turn it off.', '"Sepet toplamlarını göster" ile çalışın, sonra kapatın.'],
    ],
    mistakes: [['Clicking a package because the ETF "looks" cheap without adding the stocks.', 'Hisseleri toplamadan ETF "ucuz görünüyor" diye paketi tıklamak.']],
    example: ['ENRG ask 112.40; PETR bid 61.25 + GASX bid 51.22 = 112.47 → buy ETF / sell stocks earns 7¢ × 100 = $7.', 'ENRG satış 112,40; PETR alış 61,25 + GASX alış 51,22 = 112,47 → ETF al / hisse sat 7¢ × 100 = $7 kazandırır.'],
  },

  basketball: {
    summary: [
      'A simulated four-quarter game between the Lions and the Tigers. Markets open on the game total, team scores, the margin, quarter and half totals and the biggest lead; each stays open about two game minutes. Buy if you think the outcome will finish above the price, sell if below; every trade is one unit and settles at the true outcome.',
      'Lions ile Tigers arasında simüle edilmiş dört çeyreklik maç. Maç toplamı, takım skorları, fark, çeyrek ve yarı toplamları ve en büyük fark için piyasalar açılır; her biri yaklaşık iki oyun dakikası açık kalır. Sonucun fiyatın üstünde biteceğini düşünüyorsanız alın, altında bitecekse satın; her işlem bir birimdir ve gerçek sonuçta uzlaşır.',
    ],
    steps: [
      { t: ['Watch the game', 'Maçı izle'], d: ['Clock, scores, possession share and each team\'s fitness. Tired teams shoot worse; fitness recovers a little at quarter breaks and more at half time.', 'Saat, skorlar, top payı ve takım kondisyonları. Yorgun takım daha kötü atar; kondisyon çeyrek aralarında biraz, devrede daha çok toparlanır.'] },
      { t: ['Price the market', 'Piyasayı fiyatla'], d: ['Expected final = current points + scoring rate × time left, adjusted for fatigue.', 'Beklenen son = mevcut sayı + sayı hızı × kalan süre, yorgunluğa göre düzeltilmiş.'] },
      { t: ['Take positions', 'Pozisyon al'], d: ['Each click trades one unit; you can trade several times while the market is open and hold many markets at once.', 'Her tık bir birim işler; piyasa açıkken birden çok kez işlem yapabilir, aynı anda çok piyasa tutabilirsiniz.'] },
      { t: ['Manage the book', 'Defteri yönet'], d: ['Team totals and the game total are correlated: use one to hedge the other.', 'Takım toplamları ile maç toplamı ilişkilidir: birini diğeriyle hedge edin.'] },
    ],
    scoring: [['Every position settles at the true outcome; score = combined P&L.', 'Her pozisyon gerçek sonuçta uzlaşır; skor = toplam K/Z.'], ['Easy shows live P&L and each market\'s expected value once you hold it; Hard hides them until the end.', 'Kolay modda pozisyon aldığınız piyasanın beklenen değeri ve canlı K/Z görünür; Zor modda sona kadar gizlidir.']],
    formulas: [{ tex: '\\widehat{T} = S_{\\text{now}} + r \\cdot t_{\\text{left}}' }],
    tricks: [
      ['Estimate each team\'s rate from points per game minute so far, then shade it down as fitness drops.', 'Her takımın hızını şimdiye kadarki dakika başı sayıdan çıkarın, kondisyon düştükçe biraz azaltın.'],
      ['Quarter and half markets settle early: they free your risk sooner.', 'Çeyrek ve yarı piyasaları erken uzlaşır: riskinizi daha çabuk serbest bırakır.'],
      ['The biggest lead can only go up: never sell it below the current lead.', 'En büyük fark sadece artabilir: mevcut farkın altında asla satmayın.'],
    ],
    mistakes: [['Trading early markets in Hard mode without any rate model.', 'Zor modda hiçbir hız modeli olmadan erken piyasalarda işlem yapmak.']],
    example: ['Q3 with 4:00 left, 118 total points in 26 minutes (4.5/min). 14 minutes left at ~4.3/min → ≈ 178. A 171–173 total market is a buy.', '3. çeyrek, 4:00 kala, 26 dakikada 118 toplam sayı (dk\'da 4,5). Kalan 14 dakika ~4,3 hızla → ≈ 178. 171–173 toplam piyasası alım.'],
  },

  marble: {
    summary: [
      'A marble football final over 90 game minutes. The main market settles at Orange\'s total × Red\'s total. Team strength is hidden; the bracket and the market maker\'s quote are your information. After each goal the quote lags for about two seconds; side bets arrive in batches, each live for 60 seconds and tradable once.',
      '90 oyun dakikalık bilye futbolu finali. Ana piyasa Turuncu toplamı × Kırmızı toplamında uzlaşır. Takım gücü gizlidir; eşleşme geçmişi ve piyasa yapıcının kotasyonu bilginizdir. Her golden sonra kotasyon ~2 saniye geride kalır; yan bahisler gruplar halinde gelir, her biri 60 saniye açık ve bir kez işlenebilir.',
    ],
    steps: [
      { t: ['Study the bracket', 'Eşleşmeleri incele'], d: ['Each finalist\'s quarter- and semi-final used the same shot rate and accuracy as the final: goals ÷ shots estimates accuracy.', 'Her finalistin çeyrek ve yarı finali finaldeki şut hızı ve isabetle oynandı: gol ÷ şut isabeti tahmin eder.'] },
      { t: ['Trade the main market', 'Ana piyasada işlem yap'], d: ['Buy the ask or sell the bid in size 1, 5 or 10, as often as you like.', 'Satıştan alın veya alışa satın; 1, 5 ya da 10 miktarla istediğiniz kadar.'] },
      { t: ['Snipe stale quotes', 'Eski kotasyonu yakala'], d: ['A goal by Orange raises the product by about Red\'s expected final total; the quote catches up after ~2 s.', 'Turuncu golü çarpımı yaklaşık Kırmızı\'nın beklenen son toplamı kadar artırır; kotasyon ~2 sn sonra yetişir.'] },
      { t: ['Pick off side bets', 'Yan bahisleri seç'], d: ['Binary "over k.5" bets pay 10, "exactly k" pays 20, others pay a square or an absolute difference: price them with the variance in mind.', '"k,5 üstü" ikili bahisler 10, "tam k" 20 öder; diğerleri kare veya mutlak fark öder: varyansı hesaba katarak fiyatlayın.'] },
    ],
    scoring: [['At 90:00 the main market settles at Orange × Red and every side bet pays out. Score = total settled P&L.', '90:00\'da ana piyasa Turuncu × Kırmızı\'da uzlaşır ve tüm yan bahisler ödenir. Skor = toplam uzlaşmış K/Z.'], ['You can pause; trading is disabled while paused.', 'Duraklatabilirsiniz; duraklatınca işlem kapanır.']],
    formulas: [
      { tex: 'E[A_{90} B_{90}] = E[A_{90}]\\,E[B_{90}] \\quad (\\text{independent teams})' },
      { tex: 'E[X^2] = E[X]^2 + \\operatorname{Var}(X)', note: ['Why a squared payout is worth more than the square of the mean.', 'Kare ödemenin neden ortalamanın karesinden değerli olduğu.'] },
      { tex: '\\Delta V \\approx E[B_{90}] \\text{ per Orange goal}' },
    ],
    tricks: [
      ['Trust the opening quote more than your bracket average; it is based on the true rates with only a small bias.', 'Açılış kotasyonuna eşleşme ortalamanızdan çok güvenin; gerçek oranlara dayanır, sadece küçük bir sapması var.'],
      ['Snipe: after a goal buy the stale ask (or sell the stale bid after a goal against), then trade back once the quote moves.', 'Yakalama: golden sonra eski satıştan alın (karşı golden sonra eski alışa satın), kotasyon oynayınca ters işlemle kapatın.'],
      ['Goals are roughly Poisson: variance ≈ mean, so $E[A^2] \\approx \\mu^2 + \\mu$.', 'Goller yaklaşık Poisson: varyans ≈ ortalama, yani $E[A^2] \\approx \\mu^2 + \\mu$.'],
    ],
    mistakes: [['Taking a big outright position on the bracket estimate alone.', 'Sadece eşleşme tahminine dayanarak büyük yönlü pozisyon almak.']],
    example: ['60\', score 3–2, each team expected to add 1 more → E[final] ≈ 4 × 3 = 12. An Orange goal now lifts it to ≈ 5 × 3 = 15: a stale 12.0 ask is a buy.', '60\', skor 3–2, her takımdan 1 gol daha beklenir → E[son] ≈ 4 × 3 = 12. Şimdi Turuncu golü bunu ≈ 5 × 3 = 15\'e çıkarır: eski 12,0 satış alınır.'],
  },

  fermi: {
    summary: [
      'One numeric estimate per round, facts or guesstimates, against the clock. Points are on a log scale, so the order of magnitude matters far more than the leading digit. Your average factor off is tracked so you can watch your estimates sharpen.',
      'Her tur tek sayısal tahmin; bilgi veya tahmin soruları, süreye karşı. Puanlar logaritmik ölçekte; büyüklük mertebesi ilk rakamdan çok daha önemli. Ortalama sapma çarpanınız takip edilir, tahminlerinizin keskinleştiğini görürsünüz.',
    ],
    steps: [
      { t: ['Read the question', 'Soruyu oku'], d: ['A badge marks a fact (a real, look-up-able number) or a guesstimate (estimate from first principles).', 'Rozet bilgi (gerçek, bakılabilir sayı) ya da tahmin (ilk ilkelerden kestirim) olduğunu gösterir.'] },
      { t: ['Break it down', 'Parçala'], d: ['Population × share × rate; think in powers of ten first, then refine.', 'Nüfus × pay × oran; önce onun kuvvetleriyle düşünün, sonra inceltin.'] },
      { t: ['Lock in', 'Kilitle'], d: ['Type a positive number (k / M / B allowed) before the timer. You cannot change it.', 'Süre bitmeden pozitif bir sayı yazın (k / M / B kullanılabilir). Değiştirilemez.'] },
      { t: ['Learn from the reveal', 'Açıklamadan öğren'], d: ['The answer and, for guesstimates, a worked top-down estimate appear.', 'Cevap ve tahmin sorularında çözümlü yukarıdan-aşağı kestirim görünür.'] },
    ],
    scoring: [['Within ~12%: 10 points; 2× off: 4; 10× off: 1; beyond 10×: 0 (smooth in between on a log scale).', '~%12 içinde: 10 puan; 2 kat sapma: 4; 10 kat: 1; 10 kattan fazla: 0 (arada logaritmik geçiş).'], ['Blank: −2. Leaving the app during a round forfeits it (0).', 'Boş: −2. Tur sırasında uygulamadan çıkmak turu yakar (0).']],
    formulas: [{ tex: '\\text{factor off} = \\max\\!\\left(\\frac{\\text{guess}}{\\text{true}},\\, \\frac{\\text{true}}{\\text{guess}}\\right)' }],
    tricks: [
      ['Anchors: world ~8.1bn, US ~335m, EU ~450m, India ~1.4bn, Turkey ~85m; 86,400 s a day; 31.5m s a year.', 'Çapalar: dünya ~8,1 milyar, ABD ~335 milyon, AB ~450 milyon, Hindistan ~1,4 milyar, Türkiye ~85 milyon; günde 86.400 sn; yılda 31,5 milyon sn.'],
      ['Cross-check a top-down estimate with a bottom-up one; take the geometric mean if they differ.', 'Yukarıdan-aşağı tahmini aşağıdan-yukarı ile kontrol edin; farklıysa geometrik ortalamayı alın.'],
      ['Never leave it blank: any answer beats −2.', 'Asla boş bırakmayın: her cevap −2\'den iyidir.'],
    ],
    mistakes: [['Unit slips: millions vs units, km vs m.', 'Birim hataları: milyon / adet, km / m.']],
    example: ['Piano tuners in Chicago: 2.7m people ÷ 2.5 per household × 1 in 20 households with a piano × 1 tuning a year ÷ (4 a day × 250 days) ≈ 54.', 'Chicago\'daki piyano akortçuları: 2,7 milyon kişi ÷ hane başı 2,5 × 20 haneden 1\'inde piyano × yılda 1 akort ÷ (günde 4 × 250 gün) ≈ 54.'],
  },
};
