# Android build, phone and open Fold: asking inside the outputs, area by touch, photo, camera button, paste.
import faulthandler;faulthandler.dump_traceback_later(420,exit=True)
import sys;sys.path.insert(0,'tests');from and_ import *;from el import T
from PIL import Image;Image.new('RGB',(300,200),(40,120,200)).save('/tmp/ph.png')
from mk import KEY
t=T();a=And();pg=a.pg;W=pg.wait_for_timeout;D=a.imp('digital_tr.pdf')['doc']['id'];a.go();a.wait(D);a.call('keySet',KEY);a.go();a.req('/ctl',{'math':1});W(500)
def idle():
    q=0
    for i in range(100):
        W(100);q=0 if pg.query_selector('[data-id=stop]') else q+1
        if q>4: return
def wide(): return a.ev("()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('.mini,.aip,.cmp,.tls')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.className)]")
def reach(s): return a.ev("s=>{const e=document.querySelector(s);if(!e)return s+' missing';e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect(),x=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return e.contains(x)&&b.height>=28?'':s+' '+b.height+' '+(x&&x.className)}",s)
a.nav("#/summary/"+D,1500);a.shot("y0");pg.click('[data-id=go]');W(400);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_selector('.ideas li',timeout=30000);W(1500)
for (w,hh) in(tuple(tuple(map(int,x.split('x'))) for x in __import__('os').environ['SZ'].split(',')) if __import__('os').environ.get('SZ') else ((360,740),(412,900),(900,1000))):
    pg.set_viewport_size({'width':w,'height':hh});a.ev("w=>window.__n('metrics','',{w})",w);a.nav('#/home',300);a.nav('#/summary/'+D,1200);B='.ideas li:nth-child(1)';t(reach(B+' [data-id=askhere]')=='',f'{w} ask button '+reach(B+' [data-id=askhere]'));pg.click(B+' [data-id=askhere]');W(400);pg.query_selector('.qk') and pg.click('.ideas .qk .chip >> nth=0');W(500);idle();t(pg.query_selector(B+' .mini .msg.assistant .katex') is not None,f'{w} answer inside');t(wide()==[0],f'{w} width {wide()}');t(reach('.ideas .mini [data-id=send]')=='',f'{w} send '+reach('.ideas .mini [data-id=send]'));pg.click('.ideas .mini .cmp [aria-label="Bağlam ekle"]');t(pg.query_selector('.menu [data-id=camera]') is not None,'camera in the menu');pg.keyboard.press('Escape');a.shot(f'y{w}x{hh}');pg.click(B+' [data-id=askhere]');W(200)
    pg.click('[data-id=ai]');W(600);t(wide()==[0],f'{w} panel width {wide()}');[t(reach('.aip [data-id=%s]'%x)=='',f'{w} '+reach('.aip [data-id=%s]'%x)) for x in('snap','webon','deep','send')]
    pg.click('.aip [data-id=snap]');pg.wait_for_selector('[data-id=drawdone]');W(1200);r=pg.query_selector('.pgv').bounding_box();pg.mouse.move(r['x']+40,r['y']+60);pg.mouse.down();pg.mouse.move(r['x']+220,r['y']+190,steps=6);pg.mouse.up();W(1400);t(pg.query_selector('.aip [data-chip=sel] img.th') is not None,f'{w} area in the panel');a.shot(f'z{w}x{hh}')
    with pg.expect_file_chooser() as f: (pg.click('.aip .cmp [aria-label="Bağlam ekle"]'),pg.click('.menu [data-id=photo]'))
    f.value.set_files('/tmp/ph.png');W(500);n=len(pg.query_selector_all('.aip .cmp img.th'));t(n==2,f'{w} photo {n}')
    with pg.expect_file_chooser() as f: (pg.click('.aip .cmp [aria-label="Bağlam ekle"]'),pg.click('.menu [data-id=camera]'))
    t(pg.evaluate("()=>true"),'');f.value.set_files('/tmp/ph.png');W(500);a.call('clip',{'text':'panodan '+str(w)});pg.click('.aip .cmp [aria-label="Bağlam ekle"]');pg.click('.menu [data-id=paste]');W(300);t('panodan' in pg.input_value('.aip textarea'),f'{w} paste');pg.click('.aip [data-id=send]');W(500);idle();c=[x for x in a.req('/log') if x['body'] and x['body'].get('stream')][-1]['body']['messages'][-1]['content'];t(sum(x['type']=='image' for x in c)==3,f'{w} three pictures sent');pg.click('[data-id=ai]');W(300)
print(a.errs if hasattr(a,'errs') else '');a.close();t.end('and2')
