// Playing cards and dice for every card/dice game. Vector-drawn (sharp at any size), original designs.
// Hidden values are never rendered: a face-down card or covered die contains no rank, suit or pips in the DOM,
// no tooltip and no accessible label that could give it away. Animations are visual only; game engines decide
// every outcome before anything moves, and timing/scoring never wait for an animation.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { rankLabel, type Card } from '../lib/cards';
import { useUi, type TableSet } from '../lib/ui';
import { useT } from '../lib/store';

// ---------- suit shapes (drawn on a 100 × 100 box) ----------
export const SUIT_PATH: Record<number, string> = {
  0: 'M50 4 C66 26 96 40 96 63 C96 79 82 88 68 86 C61 85 56 81 53 76 C54 86 58 93 66 98 L34 98 C42 93 46 86 47 76 C44 81 39 85 32 86 C18 88 4 79 4 63 C4 40 34 26 50 4 Z', // spade
  1: 'M50 96 C35 80 4 60 4 33 C4 16 16 5 30 5 C40 5 47 11 50 19 C53 11 60 5 70 5 C84 5 96 16 96 33 C96 60 65 80 50 96 Z', // heart
  2: 'M50 3 C60 20 74 36 92 50 C74 64 60 80 50 97 C40 80 26 64 8 50 C26 36 40 20 50 3 Z', // diamond
  3: 'M50 4 C63 4 72 14 72 26 C72 33 69 38 65 42 C70 39 75 38 79 38 C90 38 98 47 98 58 C98 70 89 79 77 79 C68 79 60 74 55 67 C56 80 60 90 68 98 L32 98 C40 90 44 80 45 67 C40 74 32 79 23 79 C11 79 2 70 2 58 C2 47 10 38 21 38 C25 38 30 39 35 42 C31 38 28 33 28 26 C28 14 37 4 50 4 Z', // club
};
const SUIT_NAME = { en: ['spades', 'hearts', 'diamonds', 'clubs'], tr: ['maça', 'kupa', 'karo', 'sinek'] };
const RANK_NAME: Record<string, [string, string]> = { A: ['Ace', 'As'], J: ['Jack', 'Vale'], Q: ['Queen', 'Kız'], K: ['King', 'Papaz'] };

interface Design { face: string; edge: string; ink: string; red: string; blue: string; green: string; back1: string; back2: string; backEdge: string; index: number; court: string }
const DESIGNS: Record<TableSet['cardDesign'], Design> = {
  classic: { face: '#fbfaf6', edge: '#cfcac0', ink: '#16181c', red: '#c1272d', blue: '#1f5fbf', green: '#1d8a45', back1: 'var(--card-back-1)', back2: 'var(--card-back-2)', backEdge: '#f4f2ec', index: 1, court: '#c1272d' },
  minimal: { face: '#ffffff', edge: '#d9dce1', ink: '#202329', red: '#d0353a', blue: '#2a6fd0', green: '#23934f', back1: '#2b3038', back2: '#3a414b', backEdge: '#ffffff', index: 1, court: '#202329' },
  midnight: { face: '#1b2230', edge: '#33405a', ink: '#e8edf6', red: '#ff7a7a', blue: '#7fb0ff', green: '#67d79a', back1: '#0f1522', back2: '#1f2b45', backEdge: '#33405a', index: 1, court: '#9db4dc' },
  blackgold: { face: '#121212', edge: '#b8913a', ink: '#e2c275', red: '#e2c275', blue: '#e2c275', green: '#e2c275', back1: '#0c0c0c', back2: '#b8913a', backEdge: '#b8913a', index: 1, court: '#e2c275' },
  highvis: { face: '#ffffff', edge: '#000000', ink: '#000000', red: '#d1001c', blue: '#0047c2', green: '#007a33', back1: '#000000', back2: '#555555', backEdge: '#ffffff', index: 1.35, court: '#000000' },
  fourcolor: { face: '#fbfaf6', edge: '#cfcac0', ink: '#16181c', red: '#c1272d', blue: '#1f5fbf', green: '#1d8a45', back1: 'var(--card-back-1)', back2: 'var(--card-back-2)', backEdge: '#f4f2ec', index: 1, court: '#c1272d' },
};
const suitColor = (s: number, d: Design, four: boolean) => (four ? [d.ink, d.red, d.blue, d.green][s] : s === 1 || s === 2 ? d.red : d.ink);

/** Pip centres for 2..10 on a 250 × 350 card (standard layouts, lower half drawn upside down). */
export const PIPS: Record<number, [number, number][]> = (() => {
  const L = 78, C = 125, R = 172; const y = (k: number) => 70 + k * 35; // rows 0..6 → 70..280
  return {
    2: [[C, y(0)], [C, y(6)]], 3: [[C, y(0)], [C, y(3)], [C, y(6)]],
    4: [[L, y(0)], [R, y(0)], [L, y(6)], [R, y(6)]], 5: [[L, y(0)], [R, y(0)], [C, y(3)], [L, y(6)], [R, y(6)]],
    6: [[L, y(0)], [R, y(0)], [L, y(3)], [R, y(3)], [L, y(6)], [R, y(6)]],
    7: [[L, y(0)], [R, y(0)], [C, y(1.5)], [L, y(3)], [R, y(3)], [L, y(6)], [R, y(6)]],
    8: [[L, y(0)], [R, y(0)], [C, y(1.5)], [L, y(3)], [R, y(3)], [C, y(4.5)], [L, y(6)], [R, y(6)]],
    9: [[L, y(0)], [R, y(0)], [L, y(2)], [R, y(2)], [C, y(3)], [L, y(4)], [R, y(4)], [L, y(6)], [R, y(6)]],
    10: [[L, y(0)], [R, y(0)], [C, y(1)], [L, y(2)], [R, y(2)], [L, y(4)], [R, y(4)], [C, y(5)], [L, y(6)], [R, y(6)]],
  };
})();

function Suit({ s, x, y, size, fill, flip }: { s: number; x: number; y: number; size: number; fill: string; flip?: boolean }) {
  return <path d={SUIT_PATH[s]} fill={fill} transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100})${flip ? ' rotate(180 50 50)' : ''}`} />;
}

/** Court figure: an original geometric design (crown / tiara / plume over the monogram), mirrored like a real court card. */
function Court({ r, s, d, col }: { r: string; s: number; d: Design; col: string }) {
  const half = (
    <g>
      {r === 'K' && <path d="M88 92 L100 62 L114 84 L125 56 L136 84 L150 62 L162 92 Z" fill="none" stroke={d.court} strokeWidth="4" strokeLinejoin="round" />}
      {r === 'Q' && <path d="M90 92 Q107 66 125 80 Q143 66 160 92 M100 74 a5 5 0 1 0 0.1 0 M150 74 a5 5 0 1 0 0.1 0 M125 62 a6 6 0 1 0 0.1 0" fill="none" stroke={d.court} strokeWidth="4" strokeLinecap="round" />}
      {r === 'J' && <path d="M92 92 Q118 60 150 58 Q140 72 158 92" fill="none" stroke={d.court} strokeWidth="4" strokeLinecap="round" />}
      <text x="125" y="150" textAnchor="middle" fontSize="62" fontWeight="600" fill={col} style={{ fontFamily: 'var(--font-ui)' }}>{r}</text>
      <Suit s={s} x={92} y={128} size={24} fill={col} /><Suit s={s} x={158} y={128} size={24} fill={col} />
    </g>
  );
  return (
    <g>
      <rect x="58" y="56" width="134" height="238" rx="6" fill="none" stroke={d.court} strokeOpacity=".55" strokeWidth="2" />
      <line x1="62" y1="175" x2="188" y2="175" stroke={d.court} strokeOpacity=".35" strokeWidth="1.5" />
      {half}
      <g transform="rotate(180 125 175)">{half}</g>
    </g>
  );
}

function CardFace({ card, d, four }: { card: Card; d: Design; four: boolean }) {
  const r = rankLabel(card.r); const col = suitColor(card.s, d, four);
  const idx = (
    <g>
      <text x="24" y={58 * d.index - 2} fontSize={44 * d.index} fontWeight="600" fill={col} textAnchor="middle" style={{ fontFamily: 'var(--font-ui)', letterSpacing: r === '10' ? '-3px' : undefined }} transform={`translate(${d.index > 1 ? 8 : 6} 0)`}>{r}</text>
      <Suit s={card.s} x={30 + (d.index > 1 ? 2 : 0)} y={62 * d.index + 14} size={26 * d.index} fill={col} />
    </g>
  );
  const n = card.r === 14 || card.r === 1 ? 1 : card.r;
  return (
    <g>
      {idx}
      <g transform="rotate(180 125 175)">{idx}</g>
      {n === 1 && <Suit s={card.s} x={125} y={175} size={card.s === 0 ? 104 : 86} fill={col} />}
      {n >= 2 && n <= 10 && PIPS[n].map(([x, y], i) => <Suit key={i} s={card.s} x={x} y={y} size={44} fill={col} flip={y > 175} />)}
      {n >= 11 && n <= 13 && <Court r={r} s={card.s} d={d} col={col} />}
    </g>
  );
}

function CardBack({ d }: { d: Design }) {
  const id = useRef(`cb${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <g>
      <defs>
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill={d.back1} /><rect width="7" height="14" fill={d.back2} opacity=".55" />
        </pattern>
      </defs>
      <rect x="14" y="14" width="222" height="322" rx="8" fill={`url(#${id})`} />
      <rect x="24" y="24" width="202" height="302" rx="5" fill="none" stroke={d.backEdge} strokeOpacity=".5" strokeWidth="2" />
    </g>
  );
}

const SIZE_W: Record<TableSet['cardSize'], string> = { auto: 'clamp(52px, 4.4vw, 118px)', sm: '44px', md: '64px', lg: '88px', xl: '116px' };

/** One playing card. `back` = face down. Flips with a 3D turn when it is revealed (unless animations are off). */
export function PlayingCard({ card, back, small, mark, size }: { card?: Card; back?: boolean; small?: boolean; mark?: 'win' | 'loss'; size?: TableSet['cardSize'] }) {
  const t = useT(); const { table: ts } = useUi();
  const d = DESIGNS[ts.cardDesign];
  const four = ts.fourColor || ts.cardDesign === 'fourcolor' || ts.cardDesign === 'highvis';
  const down = back || !card;
  const [flip, setFlip] = useState(false);
  const was = useRef(down);
  useEffect(() => { if (was.current && !down && ts.anim) { setFlip(true); const id = setTimeout(() => setFlip(false), 380); return () => clearTimeout(id); } was.current = down; return undefined; }, [down, ts.anim]);
  useEffect(() => { was.current = down; });
  const w = small ? (size ? SIZE_W[size] : '40px') : SIZE_W[size ?? ts.cardSize];
  const label = down ? t('face-down card', 'kapalı kart') : (() => { const r = rankLabel(card!.r); const nm = RANK_NAME[r]; const rn = nm ? t(nm[0], nm[1]) : r; return t(`${rn} of ${SUIT_NAME.en[card!.s]}`, `${SUIT_NAME.tr[card!.s]} ${rn}`); })();
  return (
    <span className={`ti-card ${mark ?? ''} ${flip ? 'flip' : ''} ${ts.anim ? 'anim' : ''}`} style={{ width: small ? w : `calc(${w} * var(--card-k, 1))` } as CSSProperties} role="img" aria-label={label}>
      <svg viewBox="0 0 250 350" width="100%" height="100%">
        <rect x="2" y="2" width="246" height="346" rx="16" fill={down ? d.backEdge : d.face} stroke={d.edge} strokeWidth="2.5" />
        {!down && <rect x="2" y="2" width="246" height="346" rx="16" fill="url(#ti-paper)" opacity=".5" />}
        {down ? <CardBack d={d} /> : <CardFace card={card!} d={d} four={four} />}
      </svg>
    </span>
  );
}

/** Shared SVG defs (paper grain) — rendered once in the app root. */
export function TableDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="ti-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".06" /></linearGradient>
      </defs>
    </svg>
  );
}

// ---------- dice ----------
export const DICE_MATERIALS: Record<TableSet['dice'], { face: string; pip: string; edge: string; en: string; tr: string; alpha?: number }> = {
  ivory: { face: '#f4ecd8', pip: '#1b1a17', edge: '#d8cdb2', en: 'Classic Ivory', tr: 'Klasik Fildişi' },
  red: { face: '#b3161c', pip: '#ffffff', edge: '#7e0f14', en: 'Casino Red', tr: 'Kumarhane Kırmızı', alpha: 0.92 },
  black: { face: '#1c1c1f', pip: '#f2f2f2', edge: '#0c0c0d', en: 'Matte Black', tr: 'Mat Siyah' },
  blue: { face: '#1d2f57', pip: '#e9eef7', edge: '#121e38', en: 'Midnight Blue', tr: 'Gece Mavisi' },
  ceramic: { face: '#fbfbfb', pip: '#111111', edge: '#dedede', en: 'White Ceramic', tr: 'Beyaz Seramik' },
  blackgold: { face: '#121212', pip: '#d4af37', edge: '#3a2f12', en: 'Black and Gold', tr: 'Siyah ve Altın' },
  ruby: { face: 'rgba(170,20,40,.78)', pip: '#ffffff', edge: 'rgba(110,10,25,.9)', en: 'Transparent Ruby', tr: 'Şeffaf Yakut', alpha: 0.78 },
};
/** Standard die: opposite faces add up to 7. Front 1, back 6, top 2, bottom 5, right 3, left 4. */
export const FACE_ROT: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 2: [-90, 0], 5: [90, 0], 3: [0, -90], 4: [0, 90] };
/** Which face looks at the viewer after rotating the cube by (rx, ry) degrees (used by the tests). */
export function frontFace(rx: number, ry: number): number {
  // face normals in CSS space (x right, y down, z towards the viewer), matching the .f1–.f6 transforms in styles.css
  const N: Record<number, [number, number, number]> = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [0, -1, 0], 5: [0, 1, 0], 3: [1, 0, 0], 4: [-1, 0, 0] };
  const a = (rx * Math.PI) / 180, b = (ry * Math.PI) / 180;
  let best = 0, bz = -2;
  for (const [f, [x, y, z]] of Object.entries(N)) {
    // transform: rotateX(a) rotateY(b) → p' = Rx(a) · Ry(b) · p
    const z1 = -x * Math.sin(b) + z * Math.cos(b);
    const z2 = y * Math.sin(a) + z1 * Math.cos(a);
    if (z2 > bz) { bz = z2; best = +f; }
  }
  return best;
}
const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[27, 27], [50, 50], [73, 73]], 4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[27, 25], [73, 25], [27, 50], [73, 50], [27, 75], [73, 75]],
};
function DieFace({ n, m, light }: { n: number; m: (typeof DICE_MATERIALS)[keyof typeof DICE_MATERIALS]; light: number }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <rect x="1" y="1" width="98" height="98" rx="18" fill={m.face} stroke={m.edge} strokeWidth="2" />
      <rect x="1" y="1" width="98" height="98" rx="18" fill="url(#ti-die-light)" opacity={light} />
      {n === 0 && <text x="50" y="66" textAnchor="middle" fontSize="44" fontWeight="600" fill={m.pip} opacity=".45" style={{ fontFamily: 'var(--font-ui)' }}>?</text>}
      {n > 0 && DIE_PIPS[n].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y + 1} r="9" fill="#000" opacity=".25" /><circle cx={x} cy={y} r="8.4" fill={m.pip} /><circle cx={x - 2} cy={y - 2.5} r="3" fill="#000" opacity=".18" /></g>
      ))}
    </svg>
  );
}

/** A die showing `v` (1..6). Covered (back) dice show no pips at all. The value is decided by the game first;
 *  the roll only turns the cube to that predetermined face. */
export function Die({ v, back, size }: { v?: number; back?: boolean; size?: number }) {
  const t = useT(); const { table: ts } = useUi();
  const m = DICE_MATERIALS[ts.dice]; const px = size ?? ts.diceSize;
  const covered = back || !v;
  const [rot, setRot] = useState<[number, number]>(covered ? [0, 0] : FACE_ROT[v!]);
  const [rolling, setRolling] = useState(false);
  const prev = useRef<number | undefined>(covered ? undefined : v);
  useEffect(() => {
    if (covered) { prev.current = undefined; setRot([0, 0]); return; }
    const target = FACE_ROT[v!];
    if (!ts.anim || ts.rollMs <= 0 || prev.current === v) { setRot(target); prev.current = v; return; }
    // extra whole turns make it roll; whole turns of 360° keep the target face in front
    const spinX = 360 * (1 + Math.floor(Math.random() * 2)), spinY = 360 * (1 + Math.floor(Math.random() * 2));
    setRolling(true); setRot([target[0] + spinX, target[1] + spinY]);
    const id = setTimeout(() => { setRolling(false); setRot(target); }, ts.rollMs);
    prev.current = v;
    return () => clearTimeout(id);
  }, [v, covered, ts.anim, ts.rollMs]); // eslint-disable-line react-hooks/exhaustive-deps
  const faces = [1, 6, 2, 5, 3, 4];
  return (
    <span className="ti-die" style={{ width: px, height: px, ['--half' as string]: `${px / 2}px` }} role="img" aria-label={covered ? t('covered die', 'kapalı zar') : t(`die showing ${v}`, `zar: ${v}`)}>
      <span className={`cube ${rolling ? 'rolling' : ''}`} style={{ transform: `rotateX(${rot[0]}deg) rotateY(${rot[1]}deg)`, transitionDuration: rolling ? `${ts.rollMs}ms` : '0ms' }}>
        {faces.map((f) => <span key={f} className={`f f${f}`}><DieFace n={covered ? 0 : f} m={m} light={ts.light} /></span>)}
      </span>
      <span className="shadow" />
    </span>
  );
}
export function DiceDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs><radialGradient id="ti-die-light" cx=".3" cy=".25" r=".9"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" /></radialGradient></defs>
    </svg>
  );
}
