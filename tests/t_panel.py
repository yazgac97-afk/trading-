# The AI panel on the left: open on every screen, questions about the screen, a selection and its own answers.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();a=App('/tmp/sp',port=9364,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'});pg=a.pg;W=pg.wait_for_timeout
ids={f:a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",PDF+'/'+f) for f in('digital_tr.pdf','two_col.pdf')};pg.reload();pg.wait_for_selector('body[data-ready="1"]');[a.wait(f) for f in ids];D,E=ids['digital_tr.pdf'],ids['two_col.pdf']
box=lambda s:pg.query_selector(s).bounding_box();vis=lambda:pg.is_visible('.aip');P='.aip .cmp textarea'
def last(): return [x for x in m.log() if x['body'] and x['body'].get('stream') and not x['body'].get('output_config',{}).get('format')][-1]['body']
def idle():
    for i in range(80):
        W(100)
        if not pg.query_selector('[data-id=stop]'): return
def select(sel,n=30):
    pg.evaluate("s=>document.querySelector(s).scrollIntoView({block:'center'})",sel);W(250)
    r=pg.evaluate("([s,n])=>{const e=document.querySelector(s);const w=document.createTreeWalker(e,4);let x;while((x=w.nextNode())&&x.length<n);const r=document.createRange();r.setStart(x,0);r.setEnd(x,n);getSelection().removeAllRanges();getSelection().addRange(r);const b=r.getBoundingClientRect();x.parentElement.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,clientX:b.left+60,clientY:b.bottom}));return r.toString()}",[sel,n]);pg.wait_for_selector('.selm');return r
a.nav('#/summary/'+D,900);t(not vis(),'closed at first');pg.click('[data-id=ai]');W(500);t(vis() and pg.query_selector('.aip [data-key]') is not None,'without a key the panel asks for it')
pg.fill('.aip [data-key] input',KEY);pg.click('.aip [data-id=keysave]');W(900);t(pg.query_selector(P) is not None,'key saved, panel ready');b,c,d=box('.aip'),box('.pages'),box('.tool');t(b['x']==76 and c['x']>=b['width'] and d['x']>c['x'] and d['width']>330,f"left of the pages and the summary {b['width']:.0f} {c['width']:.0f} {d['width']:.0f}");a.shot('p1')
pg.click('[data-id=go]');W(400);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_selector('.ideas li',timeout=30000);W(2500)
t(pg.query_selector('.aip [data-chip=scr]') is not None,'screen text attached');pg.fill(P,'Bu ne demek?');pg.keyboard.press('Enter');W(400);idle();x=json.dumps(last()['messages'][-1],ensure_ascii=False);t('on_screen' in x and 'Ana fikirler' in x,'what is on screen is sent');t(pg.query_selector('.aip .msg.assistant .bb p') is not None and '#/summary/' in pg.url,'answer in the panel, page stays');a.shot('p2')
# part of the panel's own answer
q=select('.aip .msg.assistant .bb p');a.shot('p3');pg.fill('.selm input','Bu kısım neden böyle?');pg.keyboard.press('Enter');pg.wait_for_selector('.aip .inl .bb',timeout=9000);W(500);b=json.dumps(last()['messages'][-1],ensure_ascii=False);t('selected_part' in b and q[:20] in b,'part of an answer asked');t(pg.query_selector('.aip .msg.assistant .bb .inl') is not None,'reply stands inside the answer');a.shot('p4')
n=len(m.log());select('.aip .inl .bb',12);pg.click('.selm [data-sel=explain]');W(500);idle();W(600);t(len(pg.query_selector_all('.aip .inl'))==2,'a reply inside an answer can be asked about too');b=json.dumps(last()['messages'][-1],ensure_ascii=False);t('Bu kısım neden' in b,'earlier inline replies are known')
pg.click('.aip .msg.assistant [aria-label="Bu yanıta soru sor"]');W(200);t(pg.query_selector('.aip [data-chip=sel]') is not None,'whole answer attached');pg.fill(P,'Kısalt');pg.keyboard.press('Enter');W(400);idle();t('selected_text' in json.dumps(last()['messages'][-1]),'whole answer sent as the subject')
# the app's own output
q=select('.ideas li p');pg.fill('.selm input','Örnek ver');pg.keyboard.press('Enter');W(400);idle();b=json.dumps(last()['messages'][-1],ensure_ascii=False);t(q[:20] in b and 'selected_text' in b,'part of a main idea asked in the panel');k=len(pg.query_selector_all('.aip .msg'))
# keeps the talk on every screen
for s in('read','test','ask','summary'): pg.click(f'[data-tab-to={s}]');W(600);t(len(pg.query_selector_all('.msg'))==k,f'same conversation on {s}');t(vis()==(s!='ask'),f'panel on {s}')
m.ctl(slow=400);pg.fill(P,'Uzun soru');pg.keyboard.press('Enter');W(300);pg.click('[data-tab-to=test]');W(300);pg.click('[data-tab-to=ask]');m.ctl(slow=0);idle();W(300);t(len(pg.query_selector_all('.msg'))==k+2,'answer goes on while screens change')
a.nav('#/test/'+D,600);pg.click('.seg [data-v="10"]');pg.click('[data-id=start]');pg.wait_for_selector('[data-q]',timeout=30000);W(300);qt=pg.inner_text('.qt')[:25];pg.fill(P,'Bu soruyu anlamadım');pg.keyboard.press('Enter');W(400);idle();t(qt in json.dumps(last()['messages'][-1],ensure_ascii=False),'the open question is known');t(pg.query_selector('[data-q]') is not None,'test stays open');a.shot('p5')
pg.click('.aip [data-chip=scr] .x');W(100);pg.fill(P,'x');pg.keyboard.press('Enter');W(400);idle();t('on_screen' not in json.dumps(last()['messages'][-1]),'screen text can be left out')
# selection in the PDF
a.nav('#/read/'+D,900);a.pt('Alan seç ve sor');W(200);r=box('.pgv');pg.mouse.move(r['x']+80,r['y']+80);pg.mouse.down();pg.mouse.move(r['x']+380,r['y']+200,steps=5);pg.mouse.up();pg.wait_for_selector('.selm');pg.click('.selm [data-sel=ask]');W(400);t('#/read/' in pg.url and pg.query_selector('.aip [data-chip=sel]') is not None,'area of a page goes to the panel');a.shot('p6')
# other document, new chat, history, width, close
a.nav('#/summary/'+E,900);t(len(pg.query_selector_all('.aip .msg'))==0,'each document has its own talk');a.nav('#/summary/'+D,900);t(len(pg.query_selector_all('.aip .msg'))>k,'and it is still there');pg.click('.aip [data-id=newchat]');W(400);t(len(pg.query_selector_all('.aip .msg'))==0,'new chat');pg.click('.aip [data-id=hist]');W(400);pg.click('.dlg .tl button >> nth=0');W(600);t(len(pg.query_selector_all('.aip .msg'))>2 and '#/summary/' in pg.url,'old chat opens in the panel')
r=box('.air');pg.mouse.move(r['x']+2,400);pg.mouse.down();pg.mouse.move(556,400,steps=5);pg.mouse.up();W(400);t(abs(box('.aip')['width']-480)<6,'width by dragging');a.nav('#/home',600);t(vis(),'panel on the home screen');pg.fill(P,'Merhaba');pg.keyboard.press('Enter');W(400);idle();t(pg.query_selector('.aip .msg.assistant') is not None,'chat without a document')
a.nav('#/settings',500);pg.click('[data-v=en]');W(800);t('New chat' in pg.inner_html('.aip') and pg.query_selector('.aip .msg.assistant') is not None,'english, conversation kept');pg.click('[data-v=tr]');W(600);pg.click('[data-id=aiclose]');W(300);t(not vis(),'closes');pg.keyboard.press('Control+j');W(300);t(vis(),'shortcut');pg.reload();pg.wait_for_selector('body[data-ready="1"]');W(600);t(vis() and abs(box('.aip')['width']-480)<6,'state and width kept after restart')
t(not a.errs,str(a.errs[:4]));a.close();m.stop();t.end('panel')
