# Galaxy Z Fold8 shapes: 1248x1972 cover, 1828x2448 inside, at the likely densities, system bars taken off; every tab, and the keyboard open.
import sys;sys.path.insert(0,'tests');from and_ import *;from el import T
from mk import KEY
t=T();a=And();pg=a.pg;W=pg.wait_for_timeout;D=a.imp('digital_tr.pdf')['doc']['id'];a.go();a.wait(D);a.call('keySet',KEY);a.go();a.req('/ctl',{'vis':'system'})
def size(w,h): pg.set_viewport_size({'width':w,'height':h});a.ev("w=>window.__n('metrics','',{w})",w);W(350)
BAD="()=>{const o=[];for(const e of document.querySelectorAll('#app button,#app input,#app select,#app textarea,.stage,.clip,.vplay')){if(!e.offsetParent||e.closest('.pages,.rb,.menu,.subt'))continue;const b=e.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push((e.dataset.id||e.className||e.textContent).slice(0,30)+Math.round(b.right))}return o}"
SEE="s=>{const e=document.querySelector(s);if(!e)return s+' missing';const b=e.getBoundingClientRect();if(b.top<0||b.bottom>innerHeight+1)return s+' off '+Math.round(b.top)+'-'+Math.round(b.bottom)+'/'+innerHeight;const x=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return e.contains(x)?'':s+' covered by '+(x&&(x.className||x.tagName))}"
size(416,600);a.nav('#/summary/'+D,1200);pg.click('[data-id=go]');W(400);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_selector('.ideas li',timeout=30000);W(1500)
for w,h,kb in((416,600,310),(475,700,400),(932,630,330),(816,555,270),(696,860,520),(609,745,440)):
    n=f'{w}x{h}';size(w,h)
    if pg.query_selector('.aip .cmp'): pg.click('[data-id=ai]');W(400)
    for r in('read','summary','visual','test','notes','ask'):
        a.nav('#/'+r+'/'+D,800);b=a.ev(BAD);t(b==[],f'{n} {r} {b}');x='' if r=='ask' or (r=='read' and w>=700) else a.ev(SEE,f'[data-tab-to={dict(visual="study").get(r,r)}]');t(x=='',f'{n} {r} tab {x}');a.shot(f'f_{n}_{r}')
    a.nav('#/read/'+D,800);pg.click('[data-id=ai]');W(600);pr=a.ev("()=>{const p=document.querySelector('.pages').getBoundingClientRect();return [Math.round(p.width),Math.round(p.height)]}");t(pr[0]>250 and pr[1]>110,f'{n} page still visible beside the panel {pr}');a.shot(f'f_{n}_panel');pg.focus('.aip .cmp textarea');size(w,kb);W(300);x=[a.ev(SEE,'.aip .cmp textarea'),a.ev(SEE,'.aip [data-id=send]')];t(x==['',''],f'{n} keyboard, panel {x}');a.shot(f'f_{n}_kb');size(w,h);pg.click('[data-id=ai]');W(400)
    a.nav('#/ask/'+D,700);pg.focus('.tool .cmp textarea');size(w,kb);x=[a.ev(SEE,'.tool .cmp textarea'),a.ev(SEE,'.tool .cmp [data-id=send]')];t(x==['',''],f'{n} keyboard, ask {x}');size(w,h)
    a.nav('#/notes/'+D,700);pg.click('[data-id=addclip]');W(400);pg.focus('.nwin [data-id=ncompose]');size(w,kb);x=[a.ev(SEE,'.nwin [data-id=ncompose]'),a.ev(SEE,'.nwin [data-id=nadd]')];t(x==['',''],f'{n} keyboard, note form {x}');a.shot(f'f_{n}_note');size(w,h);pg.click('.nwin [data-id=nclose]');W(300)
    pg.click('[data-id=more]' if w<700 else '[data-id=docsw]');W(300);x=a.ev("()=>{const m=document.querySelector('.menu').getBoundingClientRect();return [m.top>=0,m.bottom<=innerHeight+1,m.right<=innerWidth+1]}");t(all(x),f'{n} menu fits {x}');pg.keyboard.press('Escape');W(200)
a.close();t.end('fold8')
