# With many documents, thumbnails must never close the document that is being read.
import sys;sys.path.insert(0,'tests');from el import *
t=T();a=App('/tmp/sb',port=9367);pg=a.pg
ids=[a.imp(n)['doc']['id'] for n in('long.pdf','digital_tr.pdf','tables.pdf','math.pdf','two_col.pdf')];pg.reload();pg.wait_for_selector('body[data-ready="1"]')
for n in('long.pdf','digital_tr.pdf','tables.pdf','math.pdf','two_col.pdf'): a.wait(n)
L=ids[0];a.nav(f'#/read/{L}',1500)
for k,p in enumerate((300,650,900)):
    a.nav('#/library',1500);a.nav('#/home',800);a.nav(f'#/read/{L}?p={p}',2500);r=a.ev("p=>{const c=document.querySelector(`.pgv[data-n='${p}'] canvas`);if(!c)return 0;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=40)if(d[i]<128)n++;return n}",p);t(r>50,f'page {p} after library: {r}')
th=a.nav('#/library',2500) or a.ev("()=>[...document.querySelectorAll('[data-doc] img')].filter(i=>i.naturalWidth>5).length");t(th==5,f'thumbnails {th}');t(not a.errs,str(a.errs[:2]));a.close();t.end('blank')
