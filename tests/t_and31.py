# The phone build: explaining by voice (Android's recogniser stands in), subject tabs with pictures, notebook with sections, the new frame closed and open.
import faulthandler;faulthandler.dump_traceback_later(200,exit=True)
import sys;sys.path.insert(0,'tests');from and_ import *;from el import T
from mk import KEY
from PIL import Image
Image.new('RGB',(640,360),(40,120,200)).save('/tmp/ph1.png');Image.new('RGB',(300,500),(200,60,60)).save('/tmp/ph2.png')
t=T();a=And('/tmp/and31',port=8152,mock=8153);pg=a.pg;W=pg.wait_for_timeout;D=a.imp('digital_tr.pdf')['doc']['id'];a.go();a.wait(D);a.call('keySet',KEY);a.go()
def size(w,h): pg.set_viewport_size({'width':w,'height':h});a.ev("w=>window.__n('metrics','',{w})",w);W(400)
def idle():
    q=0
    for i in range(120):
        W(100);q=0 if pg.query_selector('[data-id=stop]') else q+1
        if q>4: return
for (w,h) in((412,900),(932,630)):
    size(w,h);a.nav('#/tell/'+D,900);pg.tap('.tcmp .mic');W(900);x=pg.input_value('.tta');t('ters yönde' in x,f'{w} speech becomes text: {x[:60]}');t('Bitir' in pg.inner_text('.tcmp .mic'),f'{w} listening');pg.tap('.tcmp .mic');W(900);x=pg.input_value('.tta');t('Duration measures' in x,f'{w} the last words arrive after the stop');a.shot(f'a31_tell{w}');pg.tap('[data-id=tgo]');pg.wait_for_selector('.tent .tellout',timeout=25000);t(True,f'{w} checked');W(400);a.shot(f'a31_checked{w}');a.nav('#/tell/'+D,500)
    # a subject with two pictures and a question
    a.nav('#/summary/'+D,700);pg.tap('[data-id=ai]');W(700);pg.tap('.aip [data-id=bnew]');W(900);t('#/ask/' in pg.url and pg.is_visible('.bdrop'),f'{w} a subject opens from the panel')
    for f_ in('/tmp/ph1.png','/tmp/ph2.png'):
        with pg.expect_file_chooser() as f: pg.tap('[data-id=bfile] >> visible=true')
        f.value.set_files(f_);W(900)
    t(len(pg.query_selector_all('.bshot'))==2,f'{w} two pictures');pg.fill('.bchat .cmp textarea','Bu iki görüntüyü açıkla');pg.tap('.bchat .cmp [data-id=send]');W(600);idle();W(900);c=max((sum(z.get('type')=='image' for m_ in x['body']['messages'] if isinstance(m_['content'],list) for z in m_['content']) for x in a.req('/log') if x['body'] and x['body'].get('messages')),default=0);t(c==2,f'{w} both pictures are sent');t(pg.query_selector('.bchat .msg.assistant .katex') is not None or pg.query_selector('.bchat .msg.assistant') is not None,f'{w} answered');a.shot(f'a31_board{w}')
    ov=a.ev("()=>{const o=[];for(const e of document.querySelectorAll('.tool button,.tool textarea,.tool input')){if(!e.offsetParent||e.closest('.btabs,.bshots,.msgs'))continue;const b=e.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1||b.bottom>innerHeight+1))o.push((e.dataset.id||e.textContent).slice(0,20))}return o}");t(ov==[],f'{w} everything reachable {ov}')
    pg.tap('.bchat .msg.assistant >> nth=0 >> [data-id=tobook]');W(900);t('Deftere eklendi' in pg.inner_text('.toasts'),f'{w} answer goes to the notebook')
    pg.tap('[data-id=aibig]');W(800);t('/summary/' in pg.url and pg.is_visible('.aip'),f'{w} back to the small panel');pg.tap('[data-id=aiclose]');W(500);t(not pg.is_visible('.aip'),f'{w} closed')
    # the notebook
    a.nav('#/notes/'+D+'?f=1',900);pg.query_selector('[data-id=nbback] >> visible=true') and pg.tap('[data-id=nbback] >> visible=true');W(400);pg.tap('[data-id=nbsplit]');W(600);t('BÖLÜM 3' in pg.inner_text('.nbt_'),f'{w} sections of the document');a.shot(f'a31_book{w}');pg.tap('.nbp >> nth=0');W(900);t(pg.is_visible('.nbpane .note'),f'{w} page opens');a.shot(f'a31_page{w}')
    t(a.ev("()=>document.documentElement.scrollWidth<=innerWidth+1"),f'{w} nothing wider than the screen')
# one tool, one place
size(412,900);a.nav('#/summary/'+D,700);t(len(pg.query_selector_all('.bnav .tabs button'))==6 and not pg.query_selector('.bnav [data-tab-to=ask]'),'six places at the bottom, AI at the top');size(932,630);a.nav('#/notes/'+D,800);pg.tap('[data-id=colout]');W(900);t(pg.is_visible('.nwin') and 'notes' not in pg.url.split('#')[1].split('/')[1],'open Fold: notes as a small window');a.shot('a31_float')
t(a.ev('()=>__back()')==True,'back gesture');t(not a.errs,'no errors %s'%a.errs[:3]);a.close();sys.exit(0 if t.end('and31') else 1)
