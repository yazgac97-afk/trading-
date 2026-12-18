// "Maths everywhere" JSX runtime for game screens.
// Files that start with  /** @jsxImportSource ../mathjsx */  are compiled with this runtime: every run of text
// children that contains a digit or a maths symbol is rendered through MathText, so numbers, fractions,
// percentages, prices and calculations in games are typeset with KaTeX without touching each line of game code.
// A run of adjacent text/number children is joined first ("Score ", 5, " / ", 10 → "Score 5 / 10") and wrapped in
// ONE span, so flex rows keep the same number of items as before.
// Not converted: <option>, <title>, <textarea>, <style>, <script>, <kbd>, <code>, <pre>, all SVG text (cards, dice,
// charts), attributes (aria-label, title, placeholder) and children of elements marked data-plain.
import { createElement, type ReactNode } from 'react';
import { MathText } from '../ui/kit';

const SKIP = new Set(['option', 'title', 'textarea', 'style', 'script', 'text', 'tspan', 'textPath', 'svg', 'input', 'select', 'kbd', 'code', 'pre']);
const MATHY = /[0-9×÷±√π∞≤≥≈−]/;
const isText = (c: unknown): c is string | number => typeof c === 'string' || (typeof c === 'number' && Number.isFinite(c));

const wrap = (text: string, key: string) => createElement('span', { key, className: 'mt' }, createElement(MathText, { text, dfrac: true }));

export function mathProps(type: unknown, props: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!props || typeof type !== 'string' || SKIP.has(type) || props.dangerouslySetInnerHTML || props['data-plain']) return props;
  const ch = props.children as ReactNode;
  if (ch === undefined || ch === null) return props;
  if (!Array.isArray(ch)) {
    if (!isText(ch) || !MATHY.test(String(ch))) return props;
    return { ...props, children: wrap(String(ch), 'mt') };
  }
  // only touch arrays that have a mathy text child
  if (!ch.some((c) => isText(c) && MATHY.test(String(c)))) return props;
  const out: ReactNode[] = []; let run: (string | number)[] = []; let runStart = 0;
  const flush = (i: number) => {
    if (!run.length) return;
    const text = run.join('');
    out.push(MATHY.test(text) ? wrap(text, `mt${runStart}`) : text);
    run = []; runStart = i;
  };
  ch.forEach((c, i) => {
    if (isText(c)) { if (!run.length) runStart = i; run.push(c); return; }
    flush(i);
    out.push(c);
  });
  flush(ch.length);
  return { ...props, children: out };
}
