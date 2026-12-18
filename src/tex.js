// Centralised, locally bundled KaTeX rendering.
// tex(src, display) -> element. mathify(root) renders \( ... \) and \[ ... \] inside text nodes.
// (Plain $ is not used as a delimiter in app content because prices are written with $.)
import katex from 'katex';

export function tex(src, display = false) {
  const el = document.createElement(display ? 'div' : 'span');
  el.className = display ? 'mathd' : 'mathi';
  try { katex.render(String(src), el, { displayMode: display, throwOnError: false, output: 'html', strict: 'ignore' }); }
  catch { el.textContent = String(src); }
  return el;
}
export const texHTML = (src, display = false) => { try { return katex.renderToString(String(src), { displayMode: display, throwOnError: false, output: 'html', strict: 'ignore' }); } catch { return String(src); } };

const RX = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
export function mathify(root) {
  if (!root) return root;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => {
    const p = n.parentElement; if (!p) return NodeFilter.FILTER_REJECT;
    if (p.closest('.katex, code, pre, textarea, input, script, style')) return NodeFilter.FILTER_REJECT;
    return RX.test(n.nodeValue) ? (RX.lastIndex = 0, NodeFilter.FILTER_ACCEPT) : (RX.lastIndex = 0, NodeFilter.FILTER_REJECT);
  } });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const s = n.nodeValue; const frag = document.createDocumentFragment(); let last = 0; RX.lastIndex = 0; let m;
    while ((m = RX.exec(s))) { if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index))); frag.appendChild(tex(m[1] ?? m[2], m[1] != null)); last = RX.lastIndex; }
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    n.replaceWith(frag);
  }
  return root;
}
// AI answers: $$...$$ and $...$ (a $ followed by a digit is treated as currency, not maths)
export function mathifyAI(html) {
  return html.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => texHTML(unesc(m), true)).replace(/\$(?!\d)([^$\n<]+?)\$/g, (_, m) => texHTML(unesc(m), false))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => texHTML(unesc(m), true)).replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => texHTML(unesc(m), false));
}
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/<br>/g, ' ');
