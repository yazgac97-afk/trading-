# Formulas in every place where text is shown; area, picture and paste into the chat; asking inside the outputs.
import sys,base64;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();a=App('/tmp/sm',port=9365,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'});pg=a.pg;W=pg.wait_for_timeout;a.ev("k=>bridge.call('keySet',k)",KEY)
D=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",PDF+'/digital_tr.pdf');pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.wait('digital_tr.pdf');m.ctl(math=1)
RAW="()=>{const o=[];const w=document.createTreeWalker(document.querySelector('#app'),4);let n;while(n=w.nextNode()){const e=n.parentElement;if(!e.offsetParent||e.closest('annotation,script,.pages,textarea,details:not([open])>:not(summary)'))continue;if(/\\$[^$\\d\\s][^$]*\\$|\\\\(frac|sum|sigma|begin|cap|sqrt)|\\$\\$/.test(n.data))o.push(n.data.slice(0,80))}document.querySelectorAll('.katex-error').forEach(e=>o.push('ERR '+e.textContent.slice(0,60)));return [document.querySelectorAll('#app .katex').length,document.querySelectorAll('#app .mfrac').length,o]}"
def clean(n,least=1):
    W(300);k,f,o=a.ev(RAW);t(k>=least and not o,f'{n}: {k} formulas, raw left {o[:3]}');print(f'  {n}: {k} formulas, {f} stacked fractions, raw {len(o)}')
def idle(s='[data-id=stop]'):
    q=0
    for i in range(100):
        W(100);q=0 if pg.query_selector(s) else q+1
        if q>=4: return
def last(): return [x for x in m.log() if x['body'] and x['body'].get('stream') and not x['body'].get('output_config',{}).get('format')][-1]['body']
a.nav('#/summary/'+D,800);pg.click('[data-id=go]');W(400);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_selector('.ideas li',timeout=30000);W(2500);pg.query_selector('[data-id=openall]') and pg.click('[data-id=openall]');clean('summary',10);a.shot('x1')
# ask inside an idea
pg.click('.ideas li:nth-child(1) [data-id=askhere]');W(300);pg.click('.ideas .qk .chip >> nth=0');W(400);idle();b=json.dumps(last()['messages'][-1],ensure_ascii=False);t('<subject' in b and 'Tahvil, ihra' in b,'the idea itself is the subject');t(pg.query_selector('.ideas li:nth-child(1) .mini .msg.assistant .bb p') is not None,'reply inside the idea');clean('chat inside the output',12);pg.evaluate("()=>document.querySelector('.mini').scrollIntoView({block:'center'})");W(300);a.shot('x2')
pg.fill('.mini textarea','Peki sonra?');pg.keyboard.press('Enter');W(400);idle();t(len(pg.query_selector_all('.ideas .mini .msg'))==4,'the talk goes on there');t(pg.query_selector('.chs [data-id=askhere]') is not None and pg.query_selector('.lead [data-id=askhere]') is not None,'button in sections and opening')
a.nav('#/home',400);a.nav('#/summary/'+D,1200);t('(2)' in pg.inner_text('.ideas li:nth-child(1) [data-id=askhere]'),'talk remembered');pg.click('.ideas li:nth-child(1) [data-id=askhere]');W(500);t(len(pg.query_selector_all('.ideas .mini .msg'))==4,'and opens again')
# panel, streamed answer watched for raw code
pg.click('[data-id=ai]');W(500);P='.aip .cmp textarea';m.ctl(math=1,slow=60,chunks=60);pg.fill(P,'Formülleri yaz');pg.keyboard.press('Enter');bad=set()
for i in range(60):
    W(60)
    for x in a.ev("()=>{const b=document.querySelector('.aip .cur');if(!b)return [];const o=[];const w=document.createTreeWalker(b,4);let n;while(n=w.nextNode())if(!n.parentElement.closest('.mth')&&/\\\\(frac|sum|begin|sigma)|\\$\\$/.test(n.data))o.push(n.data.slice(-60));return o}"): bad.add(x)
idle();m.ctl(math=1,slow=0);t(not bad,'no raw code while streaming '+str(list(bad)[:2]));clean('panel',14);t(len(pg.query_selector_all('.aip .msg.assistant:last-child table .katex'))==2,'formulas with | in a table');t('$5 ile $10' in pg.inner_text('.aip .msg.assistant:last-child'),'money is not a formula');pg.evaluate("()=>{const l=document.querySelector('.aip .msgs');l.scrollTop=1e6}");W(200);a.shot('x3')
pg.click('.aip .msg.assistant:last-child [aria-label="Kopyala"]');W(400);c=a.ev("async()=>{const {clipboard}=window;return await bridge.call('paste')}");t('\\frac' in c['text'],'copied as LaTeX text')
sel="()=>{const e=document.querySelector('.aip .msg.assistant:last-child .bb p');const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);const d=new DataTransfer();const v=new ClipboardEvent('copy',{clipboardData:d,bubbles:true,cancelable:true});e.dispatchEvent(v);return [d.getData('text/plain'),d.getData('text/html')]}"
x=a.ev(sel);t('$P=\\frac{C}{1+r}$' in x[0] and '<math' in x[1] and '<mfrac' in x[1] and 'katex-html' not in x[1],'copying a selection gives LaTeX and real equations')
pg.evaluate("()=>{const e=document.querySelector('.aip .msg.assistant:last-child .bb p');e.scrollIntoView();}");W(300);pg.evaluate("()=>{const e=document.querySelector('.aip .msg.assistant:last-child .bb p');const b=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,clientX:b.left+40,clientY:b.bottom}))}");pg.wait_for_selector('.selm');pg.fill('.selm input','Bu formül?');pg.keyboard.press('Enter');pg.wait_for_selector('.aip .inl .bb',timeout=9000);W(600);x=json.dumps(last()['messages'][-1]);i=x.find('selected this part');t(i>0 and '\\\\frac' in x[i:],'a selected formula is sent as LaTeX',);P='.aip .cmp:not(.talk .cmp) textarea';clean('inline reply',14)
# area with the S key, two areas, photo, paste
pg.evaluate("()=>{getSelection().removeAllRanges();document.activeElement.blur()}");pg.keyboard.press('s');W(300);t(pg.query_selector('.grab') is not None,'S starts the area')
def draw(y):
    r=pg.query_selector('.pgv').bounding_box();pg.mouse.move(r['x']+60,r['y']+y);pg.mouse.down();pg.mouse.move(r['x']+360,r['y']+y+90,steps=5);pg.mouse.up();W(900)
draw(80);t(pg.query_selector('.aip [data-chip=sel] img') is not None and pg.query_selector('.selm') is None and pg.query_selector('[data-id=drawdone]') is None,'the area lands in the panel with its picture');pg.click('.aip [data-id=snap]');W(300);draw(200);t(len(pg.query_selector_all('.aip .cmp img.th'))==2,'a second area joins the first')
with pg.expect_file_chooser() as fc: (pg.click('.aip .cmp [aria-label="Bağlam ekle"]'),pg.click('.menu [data-id=photo]'))
from PIL import Image;Image.new('RGB',(300,200),(200,40,40)).save('/tmp/ph.png');fc.value.set_files('/tmp/ph.png');W(500);t(len(pg.query_selector_all('.aip .cmp img.th'))==3,'photo attached')
u='data:image/png;base64,'+base64.b64encode(open('/tmp/ph.png','rb').read()).decode();a.ev("u=>bridge.call('clip',{png:u})",u);pg.click(P);pg.keyboard.press('Control+v');W(700);t(len(pg.query_selector_all('.aip .cmp img.th'))==4,'Ctrl+V pastes a picture');pg.click('.aip .cmp [aria-label="Bağlam ekle"]');pg.click('.menu [data-id=paste]');W(700);t(len(pg.query_selector_all('.aip .cmp img.th'))==5,'paste button takes a picture');a.shot('x4')
a.ev("()=>bridge.call('clip',{text:'panodaki yazı'})");pg.click('.aip .cmp [aria-label="Bağlam ekle"]');pg.click('.menu [data-id=paste]');W(300);t('panodaki yazı' in pg.input_value(P),'paste button takes text');pg.keyboard.press('Enter');W(500);idle();c=last()['messages'][-1]['content'];t(sum(x['type']=='image' for x in c)==5,'all five pictures are sent');t(pg.query_selector('.aip .msg.user .sim') is not None,'the area is shown in the talk')
# area for a talk inside an output
pg.click('.ideas .mini [data-id=snap]');W(300);draw(80);t(pg.query_selector('.ideas .mini [data-chip=sel] img') is not None,'area goes into the output where it was asked')
# tests and all tools
a.nav('#/test/'+D,600);pg.click('.seg [data-v="20"]');pg.click('[data-id=start]');pg.wait_for_selector('[data-q]',timeout=40000);W(300);kinds=set()
for i in range(20):
    if not pg.query_selector('[data-q]'): break
    q=a.db('get','questions',pg.query_selector('[data-q]').get_attribute('data-q'));d=q['data'];k=q['type']
    if '$' in json.dumps(d.get('opts') or d.get('pairs') or d.get('items') or []) and k not in kinds: clean('question '+k)
    if k=='mc': pg.click('.tool [data-o="0"]')
    elif k=='tf': pg.click('.tool [data-o="1"]')
    elif k=='multi': pg.click('.tool [data-o="0"]');pg.click('.tool [data-id=answer]')
    elif k=='match':
        for s in pg.query_selector_all('.tool .pkr'): s.click();pg.click('.menu button >> nth=0')
        for s in pg.query_selector_all('.tool .fr select, .tool select'): s.select_option(index=1)
        pg.click('.tool [data-id=answer]')
    elif k in('order',): pg.click('.tool [data-id=answer]')
    else: pg.fill('[data-ans-in]','bir yanıt');pg.click('.tool [data-id=answer]')
    pg.wait_for_selector('[data-verdict]')
    if k not in kinds: o=a.ev(RAW)[2];t(not o,f'explanation {k} '+str(o[:2]))
    if not kinds: pg.click('.tool [data-id=askhere]');W(200);pg.click('.tool .qk .chip >> nth=0');W(400);idle();t('Doğrusu' in json.dumps(last()['messages'][-1],ensure_ascii=False),'the question can be asked about in place');a.shot('x5')
    kinds.add(k);pg.click('[data-id=next]');W(200)
pg.wait_for_selector('[data-score]');clean('result page',0);print('kinds',kinds)
t(not a.errs,str(a.errs[:4]));a.close();m.stop();t.end('math')
