// Explains one mental-math question two ways: the fastest mental route and the conventional written method.
// Works from the question text the generator produced, so it covers presets, custom sets and replayed mistakes.
import type { B } from '../catalog';
import { gcd } from './util';

export interface Explain { fast: B; std: B; rule?: B }

const num = (s: string) => Number(s.replace('−', '-'));
const dp = (s: string) => (s.includes('.') ? s.split('.')[1].length : 0);
const lcm = (a: number, b: number) => (a * b) / (gcd(a, b) || 1);
const r6 = (x: number) => String(Math.round(x * 1e6) / 1e6);
const both = (en: string, tr: string): B => [en, tr];

function parseFrac(s: string): [number, number] | null {
  const m = s.match(/^(-?\d+)\/(\d+)$/); if (m) return [+m[1], +m[2]];
  if (/^-?\d+$/.test(s)) return [+s, 1];
  return null;
}

function addInt(a: number, b: number): Explain {
  const u = b % 10; const c = a + b;
  if (u === 0) return { fast: both(`Only tens to add: ${a} + ${b} = ${c}.`, `Yalnızca onluklar eklenir: ${a} + ${b} = ${c}.`), std: both(`Column addition: ${a} + ${b} = ${c}.`, `Sütun toplama: ${a} + ${b} = ${c}.`) };
  const fast = u >= 6
    ? both(`Round ${b} up to ${b + 10 - u}: ${a} + ${b + 10 - u} = ${a + b + 10 - u}, then take back ${10 - u}: ${c}.`, `${b} sayısını ${b + 10 - u}'a yuvarla: ${a} + ${b + 10 - u} = ${a + b + 10 - u}, sonra ${10 - u} geri al: ${c}.`)
    : both(`Add the tens, then the units: ${a} + ${b - u} = ${a + b - u}, + ${u} = ${c}.`, `Önce onlukları, sonra birlikleri ekle: ${a} + ${b - u} = ${a + b - u}, + ${u} = ${c}.`);
  return { fast, std: both(`Column addition from the right, carrying tens: ${a} + ${b} = ${c}.`, `Sağdan sütun toplama, onlukları elde ederek: ${a} + ${b} = ${c}.`) };
}
function subInt(a: number, b: number): Explain {
  const u = b % 10; const c = a - b;
  if (c < 0) return { fast: both(`${b} is bigger, so work out ${b} − ${a} = ${b - a} and make it negative: ${c}.`, `${b} daha büyük; ${b} − ${a} = ${b - a} hesapla ve eksi yap: ${c}.`), std: both(`${a} − ${b} = −(${b} − ${a}) = ${c}.`, `${a} − ${b} = −(${b} − ${a}) = ${c}.`) };
  if (u === 0) return { fast: both(`Only tens to take away: ${a} − ${b} = ${c}.`, `Yalnızca onluklar çıkarılır: ${a} − ${b} = ${c}.`), std: both(`Column subtraction: ${a} − ${b} = ${c}.`, `Sütun çıkarma: ${a} − ${b} = ${c}.`) };
  const fast = u >= 6
    ? both(`Subtract the round number ${b + 10 - u}: ${a} − ${b + 10 - u} = ${a - b - 10 + u}, then add back ${10 - u}: ${c}.`, `Yuvarlak sayıyı çıkar: ${a} − ${b + 10 - u} = ${a - b - 10 + u}, sonra ${10 - u} geri ekle: ${c}.`)
    : both(`Take the tens, then the units: ${a} − ${b - u} = ${a - b + u}, − ${u} = ${c}.`, `Önce onlukları, sonra birlikleri çıkar: ${a} − ${b - u} = ${a - b + u}, − ${u} = ${c}.`);
  return { fast, std: both(`Column subtraction with borrowing: ${a} − ${b} = ${c}.`, `Ödünç alarak sütun çıkarma: ${a} − ${b} = ${c}.`) };
}
function mulInt(a: number, b: number): Explain {
  const c = a * b;
  const std = both(`Long multiplication: write partial products and add them: ${a} × ${b} = ${c}.`, `Uzun çarpma: kısmi çarpımları yazıp topla: ${a} × ${b} = ${c}.`);
  const [x, y] = a >= b ? [a, b] : [b, a];
  const tricks: [boolean, Explain['fast']][] = [
    [y === 5, both(`×5 = ×10 ÷ 2: ${x * 10} ÷ 2 = ${c}.`, `×5 = ×10 ÷ 2: ${x * 10} ÷ 2 = ${c}.`)],
    [y === 25, both(`×25 = ×100 ÷ 4: ${x * 100} ÷ 4 = ${c}.`, `×25 = ×100 ÷ 4: ${x * 100} ÷ 4 = ${c}.`)],
    [y === 50, both(`×50 = ×100 ÷ 2: ${x * 100} ÷ 2 = ${c}.`, `×50 = ×100 ÷ 2: ${x * 100} ÷ 2 = ${c}.`)],
    [y === 9 || y === 99, both(`×${y} = ×${y + 1} − ${x}: ${x * (y + 1)} − ${x} = ${c}.`, `×${y} = ×${y + 1} − ${x}: ${x * (y + 1)} − ${x} = ${c}.`)],
    [y === 11 && x < 100, both(`×11 for two digits: put the digit sum in the middle. ${Math.floor(x / 10)} | ${Math.floor(x / 10) + (x % 10)} | ${x % 10} (carry if the middle passes 9) = ${c}.`, `İki basamaklı ×11: rakamların toplamını ortaya koy. ${Math.floor(x / 10)} | ${Math.floor(x / 10) + (x % 10)} | ${x % 10} (ortası 9'u geçerse elde) = ${c}.`)],
    [y === 11, both(`×11 = ×10 + ×1: ${x * 10} + ${x} = ${c}.`, `×11 = ×10 + ×1: ${x * 10} + ${x} = ${c}.`)],
    [y === 12 || y === 15, both(`×${y} = ×10 + ×${y - 10}: ${x * 10} + ${x * (y - 10)} = ${c}.`, `×${y} = ×10 + ×${y - 10}: ${x * 10} + ${x * (y - 10)} = ${c}.`)],
  ];
  for (const [ok, f] of tricks) if (ok) return { fast: f, std };
  if (x >= 10 && y >= 10 && (x - y) % 2 === 0 && x - y <= 20 && x !== y) {
    const m = (x + y) / 2, d = (x - y) / 2;
    return { fast: both(`Difference of squares around the midpoint ${m}: ${m}² − ${d}² = ${m * m} − ${d * d} = ${c}.`, `Orta nokta ${m} etrafında kareler farkı: ${m}² − ${d}² = ${m * m} − ${d * d} = ${c}.`), std, rule: both('(m+d)(m−d) = m² − d²', '(m+d)(m−d) = m² − d²') };
  }
  const xu = x % 10; const up = xu >= 7;
  if (up) {
    const R = x + 10 - xu;
    return { fast: both(`Round ${x} up to ${R}: ${R} × ${y} = ${R * y}, minus ${10 - xu} × ${y} = ${(10 - xu) * y}: ${c}.`, `${x}'i ${R}'a yuvarla: ${R} × ${y} = ${R * y}, eksi ${10 - xu} × ${y} = ${(10 - xu) * y}: ${c}.`), std };
  }
  const hi = x - (x % (x >= 100 ? 100 : 10)); const lo = x - hi;
  return { fast: both(`Split ${x} = ${hi} + ${lo}: ${hi} × ${y} = ${hi * y}, ${lo} × ${y} = ${lo * y}, total ${c}.`, `${x} = ${hi} + ${lo} diye ayır: ${hi} × ${y} = ${hi * y}, ${lo} × ${y} = ${lo * y}, toplam ${c}.`), std };
}
function divInt(a: number, b: number): Explain {
  const c = a / b;
  const std = both(`Long division: ${a} ÷ ${b} = ${r6(c)}.`, `Uzun bölme: ${a} ÷ ${b} = ${r6(c)}.`);
  if ([2, 4, 8, 16].includes(b)) { const k = Math.log2(b); return { fast: both(`÷${b} = halve ${k} time${k > 1 ? 's' : ''}: ${a} → ${Array.from({ length: k }, (_, i) => a / 2 ** (i + 1)).join(' → ')}.`, `÷${b} = ${k} kez yarıya böl: ${a} → ${Array.from({ length: k }, (_, i) => a / 2 ** (i + 1)).join(' → ')}.`), std }; }
  if (b === 5) return { fast: both(`÷5 = ×2 ÷ 10: ${a * 2} ÷ 10 = ${r6(c)}.`, `÷5 = ×2 ÷ 10: ${a * 2} ÷ 10 = ${r6(c)}.`), std };
  if (b === 25) return { fast: both(`÷25 = ×4 ÷ 100: ${a * 4} ÷ 100 = ${r6(c)}.`, `÷25 = ×4 ÷ 100: ${a * 4} ÷ 100 = ${r6(c)}.`), std };
  if (Number.isInteger(c) && c >= 10) {
    const t10 = c - (c % 10);
    return { fast: both(`Chunk it: ${b} × ${t10} = ${b * t10}; the rest ${a - b * t10} = ${b} × ${c % 10}. Answer ${c}.`, `Parçala: ${b} × ${t10} = ${b * t10}; kalan ${a - b * t10} = ${b} × ${c % 10}. Cevap ${c}.`), std };
  }
  return { fast: both(`Ask "${b} times what is ${a}?" — the times table gives ${r6(c)}.`, `"${b} kaç ile çarpılınca ${a}?" — çarpım tablosu: ${r6(c)}.`), std };
}

function decimal(aS: string, op: string, bS: string): Explain {
  const a = num(aS), b = num(bS);
  const c = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
  if (op === '×') {
    const k = dp(aS) + dp(bS); const A = Math.round(a * 10 ** dp(aS)), Bn = Math.round(b * 10 ** dp(bS));
    return { fast: both(`Drop the points: ${A} × ${Bn} = ${A * Bn}. There are ${k} decimal place${k === 1 ? '' : 's'} in total, so move the point ${k} left: ${r6(c)}.`, `Virgülleri at: ${A} × ${Bn} = ${A * Bn}. Toplam ${k} ondalık basamak var, virgülü ${k} sola kaydır: ${r6(c)}.`), std: both('Multiply as whole numbers, then count decimal places in both factors.', 'Tam sayı gibi çarp, sonra iki çarpandaki ondalık basamakları say.') };
  }
  if (op === '÷') {
    const k = dp(bS); const A = a * 10 ** k, Bn = Math.round(b * 10 ** k);
    return { fast: k ? both(`Scale both by ${10 ** k} so the divisor is whole: ${r6(A)} ÷ ${Bn} = ${r6(c)}.`, `Böleni tam yapmak için ikisini de ${10 ** k} ile çarp: ${r6(A)} ÷ ${Bn} = ${r6(c)}.`) : both(`Divide as usual and keep the point in place: ${aS} ÷ ${bS} = ${r6(c)}.`, `Normal böl, virgül yerinde kalır: ${aS} ÷ ${bS} = ${r6(c)}.`), std: both('Long division after making the divisor a whole number.', 'Böleni tam sayı yaptıktan sonra uzun bölme.') };
  }
  const k = Math.max(dp(aS), dp(bS)); const f = 10 ** k;
  const A = Math.round(a * f), Bn = Math.round(b * f);
  return { fast: both(`Work in ${k === 1 ? 'tenths' : 'hundredths'}: ${A} ${op} ${Bn} = ${op === '+' ? A + Bn : A - Bn}, i.e. ${r6(c)}.`, `${k === 1 ? 'Onda birlik' : 'Yüzde birlik'} birimlerle çalış: ${A} ${op} ${Bn} = ${op === '+' ? A + Bn : A - Bn}, yani ${r6(c)}.`), std: both('Line up the decimal points and add/subtract by column.', 'Virgülleri alt alta hizala ve sütun sütun topla/çıkar.') };
}

function fraction(aS: string, op: string, bS: string, disp: string): Explain | null {
  const A = parseFrac(aS), Bf = parseFrac(bS); if (!A || !Bf) return null;
  const [n1, d1] = A, [n2, d2] = Bf;
  if (op === '+' || op === '−') {
    const L = lcm(d1, d2); const m1 = n1 * (L / d1), m2 = n2 * (L / d2);
    return { fast: both(`Common denominator ${L}: ${m1}/${L} ${op} ${m2}/${L} = ${op === '+' ? m1 + m2 : m1 - m2}/${L} = ${disp}.`, `Ortak payda ${L}: ${m1}/${L} ${op} ${m2}/${L} = ${op === '+' ? m1 + m2 : m1 - m2}/${L} = ${disp}.`), std: both(`Cross-multiply: (${n1}·${d2} ${op} ${n2}·${d1}) / (${d1}·${d2}), then simplify: ${disp}.`, `Çapraz çarp: (${n1}·${d2} ${op} ${n2}·${d1}) / (${d1}·${d2}), sonra sadeleştir: ${disp}.`), rule: both('a/b ± c/d = (ad ± bc)/bd', 'a/b ± c/d = (ad ± bc)/bd') };
  }
  if (op === '×') return { fast: both(`Cancel across first (${n1} with ${d2}, ${n2} with ${d1}), then multiply tops and bottoms: ${disp}.`, `Önce çapraz sadeleştir (${n1} ile ${d2}, ${n2} ile ${d1}), sonra pay ve paydaları çarp: ${disp}.`), std: both(`(${n1}·${n2}) / (${d1}·${d2}) = ${n1 * n2}/${d1 * d2} = ${disp}.`, `(${n1}·${n2}) / (${d1}·${d2}) = ${n1 * n2}/${d1 * d2} = ${disp}.`) };
  return { fast: both(`Flip the second and multiply: ${aS} × ${d2}/${n2} = ${disp}.`, `İkinciyi ters çevir ve çarp: ${aS} × ${d2}/${n2} = ${disp}.`), std: both(`(${n1}·${d2}) / (${d1}·${n2}) = ${n1 * d2}/${d1 * n2} = ${disp}.`, `(${n1}·${d2}) / (${d1}·${n2}) = ${n1 * d2}/${d1 * n2} = ${disp}.`), rule: both('a/b ÷ c/d = ad/bc', 'a/b ÷ c/d = ad/bc') };
}

function percent(p: number, y: number): Explain {
  const c = (p * y) / 100;
  const tenth = y / 10;
  const parts: string[] = [];
  let rest = p;
  for (const [v, w] of [[100, y], [50, y / 2], [25, y / 4], [10, tenth], [5, tenth / 2], [1, y / 100]] as [number, number][]) {
    while (rest >= v) { parts.push(`${v}% = ${r6(w)}`); rest -= v; }
  }
  const swap = y < 100 && y % 1 === 0 && [10, 20, 25, 50].includes(y) ? both(` Or swap: ${p}% of ${y} = ${y}% of ${p}.`, ` Ya da yer değiştir: ${y}'nin %${p}'i = ${p}'nin %${y}'i.`) : both('', '');
  return {
    fast: both(`Build it from easy pieces: ${parts.join(', ')} → ${r6(c)}.${swap[0]}`, `Kolay parçalardan kur: ${parts.join(', ')} → ${r6(c)}.${swap[1]}`),
    std: both(`${y} × ${p} ÷ 100 = ${r6(c)}.`, `${y} × ${p} ÷ 100 = ${r6(c)}.`),
  };
}

export function explainMath(text: string, display: string): Explain | null {
  let m: RegExpMatchArray | null;
  const T = text.trim();
  if ((m = T.match(/^(\d+)²$/))) {
    const n = +m[1]; const c = n * n;
    if (n % 10 === 5) { const k = (n - 5) / 10; return { fast: both(`Ends in 5: ${k} × ${k + 1} = ${k * (k + 1)}, then write 25: ${c}.`, `5 ile bitiyor: ${k} × ${k + 1} = ${k * (k + 1)}, sonra 25 yaz: ${c}.`), std: both(`${n} × ${n} = ${c}.`, `${n} × ${n} = ${c}.`) }; }
    const R = Math.round(n / 10) * 10; const d = n - R;
    return { fast: both(`Use the nearest ten ${R}: (${n} − ${d})(${n} + ${d}) + ${d}² = ${R} × ${n + d} + ${d * d} = ${c}.`, `En yakın onluk ${R}: (${n} − ${d})(${n} + ${d}) + ${d}² = ${R} × ${n + d} + ${d * d} = ${c}.`), std: both(`${n} × ${n} = ${c}.`, `${n} × ${n} = ${c}.`), rule: both('n² = (n−d)(n+d) + d²', 'n² = (n−d)(n+d) + d²') };
  }
  if ((m = T.match(/^√(\d+)$/))) {
    const v = +m[1]; const r = Math.round(Math.sqrt(v)); const lo = Math.floor(r / 10) * 10;
    return { fast: both(`${lo}² = ${lo * lo} and ${lo + 10}² = ${(lo + 10) ** 2}, so the root is between ${lo} and ${lo + 10}; the last digit ${v % 10} narrows it to ${r}: ${r}² = ${v}. Root ${r}.`, `${lo}² = ${lo * lo} ve ${lo + 10}² = ${(lo + 10) ** 2}; kök ${lo} ile ${lo + 10} arasında, son basamak ${v % 10} seçeneği ${r}'e indirir: ${r}² = ${v}. Kök ${r}.`), std: both(`Check by squaring: ${r} × ${r} = ${v}.`, `Kare alarak kontrol: ${r} × ${r} = ${v}.`) };
  }
  if ((m = T.match(/^(\d+)\/(\d+) = \? \(decimal\)$/))) {
    const n = +m[1], d = +m[2]; const u = 1 / d;
    return { fast: both(`1/${d} = ${r6(u)}, so ${n}/${d} = ${n} × ${r6(u)} = ${r6(n * u)}.`, `1/${d} = ${r6(u)}, yani ${n}/${d} = ${n} × ${r6(u)} = ${r6(n * u)}.`), std: both(`Long division ${n} ÷ ${d} = ${r6(n / d)}. Or scale the denominator to a power of ten: ×${(10 ** Math.ceil(Math.log10(d))) / d} top and bottom.`, `Uzun bölme ${n} ÷ ${d} = ${r6(n / d)}. Ya da paydayı 10'un kuvvetine taşı: pay ve paydayı ${(10 ** Math.ceil(Math.log10(d))) / d} ile çarp.`) };
  }
  if ((m = T.match(/^(\d+) \+ (\d+) × (\d+)$/))) {
    const [a, b, c] = [+m[1], +m[2], +m[3]];
    return { fast: both(`Multiply first: ${b} × ${c} = ${b * c}, then add ${a}: ${a + b * c}.`, `Önce çarp: ${b} × ${c} = ${b * c}, sonra ${a} ekle: ${a + b * c}.`), std: both('Order of operations: × before +.', 'İşlem önceliği: × önce, + sonra.') };
  }
  if ((m = T.match(/^\((\d+) − (\d+)\) × (\d+)$/))) {
    const [a, b, c] = [+m[1], +m[2], +m[3]];
    return { fast: both(`Bracket first: ${a} − ${b} = ${a - b}, × ${c} = ${(a - b) * c}.`, `Önce parantez: ${a} − ${b} = ${a - b}, × ${c} = ${(a - b) * c}.`), std: both(`Or distribute: ${a * c} − ${b * c} = ${(a - b) * c}.`, `Ya da dağıt: ${a * c} − ${b * c} = ${(a - b) * c}.`) };
  }
  if ((m = T.match(/^(\S+) = \?% × (\S+)$/))) {
    const y = num(m[1]), x = num(m[2]);
    return { fast: both(`What fraction of ${x} is ${y}? ${y}/${x} = ${r6(y / x)}, so ${r6((y / x) * 100)}%.`, `${y}, ${x}'in ne kadarı? ${y}/${x} = ${r6(y / x)}, yani %${r6((y / x) * 100)}.`), std: both(`${y} ÷ ${x} × 100 = ${display}.`, `${y} ÷ ${x} × 100 = ${display}.`) };
  }
  if ((m = T.match(/^(\S+)% × (\S+)$/))) return percent(num(m[1]), num(m[2]));
  if ((m = T.match(/^(\S+) ([+−×÷]) \? = (.+)$/))) {
    const [, aS, op, cS] = m;
    const how: B = op === '+' ? both(`Undo the addition: ${cS} − ${aS} = ${display}.`, `Toplamayı geri al: ${cS} − ${aS} = ${display}.`)
      : op === '−' ? both(`${aS} − ? = ${cS} means ? = ${aS} − ${cS} = ${display}.`, `${aS} − ? = ${cS} ise ? = ${aS} − ${cS} = ${display}.`)
        : op === '×' ? both(`Undo the multiplication: ${cS} ÷ ${aS} = ${display}.`, `Çarpmayı geri al: ${cS} ÷ ${aS} = ${display}.`)
          : both(`${aS} ÷ ? = ${cS} means ? = ${aS} ÷ ${cS} = ${display}.`, `${aS} ÷ ? = ${cS} ise ? = ${aS} ÷ ${cS} = ${display}.`);
    return { fast: how, std: both('Rewrite with the inverse operation and solve for the blank.', 'Ters işlemle yeniden yaz ve boşluğu çöz.') };
  }
  if ((m = T.match(/^(\S+) ([+−×÷]) (\S+)$/))) {
    const [, aS, op, bS] = m;
    if (aS.includes('/') || bS.includes('/')) return fraction(aS, op, bS, display);
    if (aS.includes('.') || bS.includes('.')) return decimal(aS, op, bS);
    const a = num(aS), b = num(bS);
    if (op === '+') return addInt(a, b);
    if (op === '−') return subInt(a, b);
    if (op === '×') return mulInt(a, b);
    return divInt(a, b);
  }
  return null;
}
