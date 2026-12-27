const norm = p => { const o = []; for (const x of p.split('/')) { if (x === '..') o.pop(); else if (x && x !== '.') o.push(x); } return '/' + o.join('/'); };
module.exports = { join: (...a) => norm(a.join('/')), dirname: p => norm(p.split('/').slice(0, -1).join('/')), basename: p => p.split('/').pop(), sep: '/' };
