# The phone build: answers inside the output, the note editor, the check, the classic themes.
import sys,os,json; sys.path.insert(0,__file__.rsplit('/',1)[0]); os.environ['SHREDDER_CHECK']='1'
from and_ import *; ok=bad=0
def t(c,n,x=''):
    global ok,bad
    if c: ok+=1
    else: bad+=1; print('FAIL',n,str(x)[:800])
a=And('/tmp/and27',port=8150,mock=8151); pg=a.pg; W=pg.wait_for_timeout; D=a.imp('digital_tr.pdf')['doc']['id']; a.call('keySet',KEY); a.call('set','askCheck','off'); a.go(); a.wait(D)
def NW():
    if pg.query_selector('[data-id=notewin]'): pg.tap('[data-id=notewin]');return
    pg.tap('[data-tab-to=notes]');pg.wait_for_timeout(700);pg.tap('[data-id=colout]');pg.wait_for_timeout(500)

def back(): r=a.ev("()=>__back()"); W(300); return r
def idle(): pg.wait_for_function("()=>!document.querySelector('[data-id=stop]')",timeout=30000); W(300)
def size(w,h): pg.set_viewport_size({'width':w,'height':h}); a.ev("w=>window.__n('metrics','',{w})",w); W(350)
OUT="()=>{const o=[];for(const e of document.querySelectorAll('.talk button,.talk textarea,.nwin button,.nwin .note,.mpop button')){if(!e.offsetParent)continue;const b=e.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push((e.dataset.id||e.className)+Math.round(b.right))}return o}"
def pick(css): # text is chosen as with the phone's own handles
    a.ev("c=>{const e=document.querySelector(c),w=document.createTreeWalker(e,4);let x;while((x=w.nextNode())&&x.data.trim().length<24);e.scrollIntoView({block:'center'});const r=document.createRange();r.setStart(x,0);r.setEnd(x,18);const s=getSelection();s.removeAllRanges();s.addRange(r)}",css); W(900)
for w,h in ((416,600),(412,900),(816,700)):
    size(w,h); a.nav('#/ask/'+D,900)
    if w!=416: pg.click('.tool [data-id=newchat]') if pg.query_selector('.tool [data-id=newchat]') else a.ev("()=>{__shTest.A.chat=null}"); a.nav('#/read/'+D,300); a.nav('#/ask/'+D,900)
    pg.fill('.tool .cmp:not(.talk .cmp) textarea','Tahvil nedir?'); pg.click('.tool .cmp:not(.talk .cmp) [data-id=send]'); W(300); idle(); n0=pg.locator('.msgs:not(.talk .msgs)>.msg').count(); k0=pg.locator('.talk').count()
    pick('.msgs:not(.talk .msgs)>.msg.assistant:last-of-type .bb p'); t(pg.locator('.selm').count()==1,f'{w} menu over the answer'); pg.fill('.selm input','Ne demek?'); pg.keyboard.press('Enter'); pg.wait_for_selector('.talk .msg.assistant',timeout=15000); idle()
    t(pg.locator('.msgs:not(.talk .msgs)>.msg').count()==n0 and pg.locator('.talk').count()==k0+1,f'{w} answered inside, nothing at the bottom'); t(a.ev(OUT)==[],f'{w} fits {a.ev(OUT)}'); a.shot(f'a27_{w}_in')
size(412,900); a.nav('#/summary/'+D,1200); pg.click('[data-id=go]'); W(400); pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]'); pg.wait_for_selector('.ideas li',timeout=30000); W(1500)
pg.click('.ideas li:nth-child(1) [data-id=askhere]'); W(400); pg.query_selector('.qk') and pg.click('.ideas .qk .chip >> nth=0'); W(400); idle(); t(pg.locator('.ideas li:nth-child(1) .talk .msg.assistant, .ideas li:nth-child(1) .mini .msg.assistant').count()>0,'summary: answer in its own card'); a.shot('a27_sum')
# notes
a.nav('#/read/'+D,1200); NW(); pg.wait_for_selector('.nwin:not(.hide) [data-id=ncompose]'); pg.click('[data-id=ncompose]'); pg.keyboard.type('Likidite **önemli** ve $\\frac{a}{b}$ oran'); W(300); t(pg.locator('.nwin [data-id=ncompose] b').count()==1 and pg.locator('.nwin [data-id=ncompose] .katex').count()==1,'bold and formula while typing',pg.inner_html('[data-id=ncompose]')[:300])
pg.click('.nwin .ncp .rb[aria-label^=Formül]'); W(300); t(pg.locator('.mpop').count()==1 and a.ev(OUT)==[],f'formula box fits {a.ev(OUT)}'); a.shot('a27_mpop'); t(back() is True and pg.locator('.mpop').count()==0 and pg.locator('.nwin:not(.hide)').count()==1,'back closes the formula box only')
b=[x.bounding_box() for x in pg.query_selector_all('.nwin .ncp .rbar>.rb')]; t(max(x['y'] for x in b)-min(x['y'] for x in b)<2 and len(b)==11,'tools in one row'); pg.click('[data-id=nadd]'); W(600); m=a.db('list','marks',{'where':{'doc':D}}); t(any('önemli' in (x['data'].get('html') or '') for x in m),'kept with its shape',m)
pg.click('.nwin .ntabs [data-v=book]'); W(500); pg.click('[data-id=nbnew]') if pg.query_selector('.nwin [data-id=nbnew]:not([disabled])') else None; W(400); pg.click('.nbk .note'); pg.keyboard.type('Defter yazısı'); W(900); a.shot('a27_book'); t(any('Defter yazısı' in json.dumps(x,ensure_ascii=False) for x in a.db('list','notes',{})),'notebook keeps itself'); t(a.ev(OUT)==[],f'notebook fits {a.ev(OUT)}'); pg.click('[data-id=nclose]'); W(300)
# the check
a.call('set','askCheck','all'); a.nav('#/ask/'+D,900); pg.fill('.tool .cmp:not(.talk .cmp) textarea','Durasyonu hesapla'); pg.click('.tool .cmp:not(.talk .cmp) [data-id=send]'); W(300); idle(); W(500); L=a.req('/log'); t(len([x for x in L if x.get('body') and 'fixes' in json.dumps(x['body'].get('output_config') or {})])>0 and not any('opus' in str(x['body'].get('model')) for x in L if x.get('body')),'a second look, without the strongest model',[x['body'].get('model') for x in L if x.get('body')][-3:]); t(pg.locator('.wnote.chk,.chkl').count()>0,'says that it was checked'); a.shot('a27_chk')
# themes
for th in ('ttc','ttd','ttk','ttw','ttn','hc'):
    a.call('set','theme',th); W(250); t(a.ev("()=>[document.documentElement.dataset.theme,!!document.documentElement.dataset.flat]")==[th,True],th); t(a.state().get('look',[''])[0]==th,'phone bars told '+th,a.state().get('look'))
    if th in('ttc','hc'): a.shot('a27_'+th)
pg.click('[data-id=more]'); pg.click('.menu button:has-text("Görünüm")'); W(400); t(a.ev("()=>[...document.querySelectorAll('.tcard')].every(e=>{const b=e.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth})"),'theme cards fit'); a.shot('a27_pick'); t(back() is True and pg.locator('.scr').count()==0,'back closes it')
E_=[e for e in a.errs if 'unsafe-eval' not in e]; t(not E_,'no errors',E_[:4]); print(f'{ok}/{ok+bad}'); a.close()
