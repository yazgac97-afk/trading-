# The phone build: tables in notes by touch, above the keyboard too.
import sys,os; sys.path.insert(0,__file__.rsplit('/',1)[0])
from and_ import *; ok=bad=0
def t(c,n,x=''):
    global ok,bad
    if c: ok+=1
    else: bad+=1; print('FAIL',n,str(x)[:800])
a=And('/tmp/and28',port=8152,mock=8153); pg=a.pg; W=pg.wait_for_timeout; D=a.imp('digital_tr.pdf')['doc']['id']; a.go(); a.wait(D)
def NW():
    if pg.query_selector('[data-id=notewin]'): pg.tap('[data-id=notewin]');return
    pg.tap('[data-tab-to=notes]');pg.wait_for_timeout(700);pg.tap('[data-id=colout]');pg.wait_for_timeout(500)

def back(): r=a.ev("()=>__back()"); W(300); return r
def size(w,h): pg.set_viewport_size({'width':w,'height':h}); a.ev("w=>window.__n('metrics','',{w})",w); W(350)
OUT="()=>{const o=[];for(const e of document.querySelectorAll('.nwin button,.nwin .note,.mpop button,.mpop input,.mpop i,.tbar button')){if(!e.offsetParent&&getComputedStyle(e).position!='fixed')continue;const b=e.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1||b.bottom>innerHeight+1&&e.closest('.mpop')))o.push((e.dataset.id||e.className||e.tagName)+Math.round(b.right)+'/'+Math.round(b.bottom))}return o}"
for w,h in ((360,740),(412,900),(416,600),(816,700)):
    size(w,h); a.nav('#/read/'+D,1000); pg.query_selector('.nwin:not(.hide)') or NW(); pg.wait_for_selector('.nwin:not(.hide) [data-id=ncompose]'); W(300); pg.tap('[data-id=ncompose]'); W(200); pg.tap('.ncp .rb-t'); W(300); t(a.ev(OUT)==[],f'{w} size window fits',a.ev(OUT)); a.shot(f'a28_{w}_size'); t(back() is True and not pg.query_selector('.mpop') and pg.query_selector('.nwin:not(.hide)'),f'{w} back closes only the small window')
    pg.tap('.ncp .rb-t'); W(250); pg.locator('.tgd i').nth(8*2+1).tap(); W(300); t(a.ev("()=>[...document.querySelector('[data-id=ncompose] table').rows].map(r=>r.cells.length).join()")=='2,2,2',f'{w} 3 x 2 by one tap')
    for x in('Ad','Değer','Faiz','%12,5'): pg.keyboard.insert_text(x+str(w) if x=='Ad' else x); pg.keyboard.press('Tab')
    t(pg.locator('.ncp .tbar').is_visible() and a.ev(OUT)==[],f'{w} table tools fit',a.ev(OUT)); b=[x.bounding_box() for x in pg.query_selector_all('.ncp .tbar>button')]; t(len(b)==8 and max(x['y'] for x in b)-min(x['y'] for x in b)<3 and min(x['width'] for x in b)>=27 and min(x['height'] for x in b)>=36,f'{w} in one row, large enough',[(round(x['width']),round(x['height']),round(x['y'])) for x in b])
    pg.locator('[data-id=ncompose] th').first.tap(); W(200); pg.tap('.ncp [data-id=tbg]'); W(250); t('Başlık' in pg.inner_text('.tpop b') and a.ev(OUT)==[],f'{w} colours fit',a.ev(OUT)); a.shot(f'a28_{w}_col'); pg.tap('.tprs [data-pair="#1f3a5f"]'); W(250); t(a.ev("()=>[...document.querySelectorAll('[data-id=ncompose] th')].map(e=>getComputedStyle(e).backgroundColor).join('|')")=='rgb(31, 58, 95)|rgb(31, 58, 95)',f'{w} heading coloured')
    pg.tap('.ncp [data-id=tcol]'); W(200); pg.tap('.ncp [data-id=tmore]'); W(200); pg.tap('.menu button:has-text("Sütunu sil")'); W(250); t(a.ev("()=>document.querySelector('[data-id=ncompose] table').rows[0].cells.length")==2,f'{w} column added and deleted'); a.shot(f'a28_{w}')
    kb={740:410,900:520,600:310,700:380}[h]; size(w,kb); pg.locator('[data-id=ncompose] td').first.tap(); W(300); y=pg.query_selector('[data-id=nadd]').bounding_box(); z=pg.query_selector('.ncp [data-id=tbg]').bounding_box(); t(y['y']+y['height']<=kb+1 and z['y']+z['height']<=kb+1,f'{w} tools and Add above the keyboard',(y,z,kb)); a.shot(f'a28_{w}_kb'); size(w,h); pg.tap('[data-id=nadd]'); W(600)
    l=[x for x in a.db('list','marks',{'where':{'doc':D}}) if 'Ad'+str(w) in (x['data'].get('text') or '')]; t(l and 'data-bg="#1f3a5f"' in l[0]['data']['html'],f'{w} kept',l); pg.tap('[data-id=nclose]'); W(300)
a.nav('#/notes/'+D,900); t(pg.locator('.clip table').count()==4,'on the notes page'); a.shot('a28_page')
E_=[e for e in a.errs if 'unsafe-eval' not in e]; t(not E_,'no errors',E_[:4]); print(f'{ok}/{ok+bad}'); a.close()
