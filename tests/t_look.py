# Themes, accent, document switcher, contents bar, web on request, whole words, words instead of signs.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();a=App('/tmp/sk',port=9373,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'});pg=a.pg;W=pg.wait_for_timeout;a.ev("k=>bridge.call('keySet',k)",KEY)
D=a.ev("async p=>{const r=await bridge.call('importFile',p,false);await bridge.call('importFile',p.replace('digital_tr','tables'),false);return r.doc.id}",PDF+'/digital_tr.pdf');pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.wait('digital_tr.pdf');a.wait('tables.pdf')
def idle():
    q=0
    for i in range(100):
        W(100);q=0 if pg.query_selector('[data-id=stop]') else q+1
        if q>=4: return
def web(): return len([1 for x in m.log() if x['body'] and x['body'].get('tools')])
a.nav('#/summary/'+D,900);pg.click('[data-id=go]');W(400);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_selector('.ideas li',timeout=30000);W(2500)
# contrast in every theme and accent
C="""([p,w])=>{const g=getComputedStyle(document.documentElement),c=x=>{const d=document.createElement('canvas').getContext('2d');d.fillStyle=g.getPropertyValue(x).trim();d.fillRect(0,0,1,1);return [...d.getImageData(0,0,1,1).data].slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4})},L=x=>{const [r,g,b]=c(x);return .2126*r+.7152*g+.0722*b},a=L(p),b=L(w);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}"""
pg.click('[data-id=more]');pg.click('.menu button:has-text("Görünüm")');low=[];n=0
for th in('ttc','ttd','ttk','ttw','ttn','hc','tt-dark','tt-black','tt-bluegrid','tt-slate','forest','white','paper','silver'):
    pg.click(f'[data-theme-pick={th}]');W(80);t(a.ev("()=>document.documentElement.dataset.theme")==th,th)
    for ac in('none','amber','blue','teal','green','violet','red'):
        pg.click(f'[data-acc-pick={ac}]');W(40)
        for f,b,mn in [('--tx','--bg',7),('--tx','--sel',5.5),('--mu','--pn',4.5),('--mu','--bg',4.5),('--mu','--pn2',4.4),('--dim','--bg',4.4),('--dim','--pn',4.4),('--acc','--pn',4.5),('--acc','--bg',4.5),('--ink','--acc',4.5),('--red','--pn',4.0),('--grn','--pn',4.5),('--blu','--pn',4.5)]:
            v=a.ev(C,[f,b]);n+=1
            if v<mn: low.append((th,ac,f,b,round(v,1)))
        
print(n,'pairs, low:',sorted(set((x[0],x[1] if 'acc' in x[2]+x[3] else '',x[2],x[3],x[4]) for x in low)));t(not low,'contrast')
pg.click('[data-theme-pick=auto]');t(a.ev("()=>document.documentElement.dataset.theme") in('white','tt-dark'),'auto');pg.click('[data-theme-pick=paper]');pg.click('[data-acc-pick=green]');W(200);pg.keyboard.press('Escape');pg.reload();pg.wait_for_selector('body[data-ready="1"]');W(500);t(a.ev("()=>[document.documentElement.dataset.theme,document.documentElement.dataset.accent]")==['paper','green'],'choice kept');a.shot('k1')
# navigation
a.nav('#/summary/'+D,1000);pg.click('[data-id=jideas]');W(200);pg.click('.menu button >> nth=4');W(900);y=a.ev("()=>{const l=document.querySelectorAll('.ideas>li')[4].getBoundingClientRect(),b=document.querySelector('.jump').getBoundingClientRect();return [l.top-b.bottom,b.top-document.querySelector('.tool').getBoundingClientRect().top]}");t(-6<y[0]<60 and abs(y[1])<2,'jump to idea 5, bar stays '+str(y))
pg.click('[data-id=jsecs]');W(200);pg.click('.menu button >> nth=2');W(900);t(a.ev("()=>document.querySelectorAll('.chs details')[2].open"),'section opens');t(pg.is_visible('[data-id=totop]'),'to top shown');pg.click('[data-id=totop]');W(1200);t(a.ev("()=>document.querySelector('.tool').scrollTop")<5,'to top')
pg.click('[data-id=docsw]');W(200);pg.click('.menu button >> nth=0');W(900);t('Faaliyet' in pg.inner_text('[data-id=docsw]') and '/summary/' in pg.url,'switched');a.nav('#/numbers/'+D,600);t(pg.query_selector('[data-sub=numbers].on') is not None,'the open tool has its own tab')
# the picture he sent: half word, web, labels
a.nav('#/summary/'+D,800);pg.click('[data-id=ai]');W(400);n0=web();pg.fill('.aip textarea','Bunu açıkla');pg.keyboard.press('Enter');W(400);idle();t(web()==n0,'no web unless asked')
def sel(i,j): pg.evaluate("([i,j])=>{const p=document.querySelector('.aip .msg.assistant .bb p');p.scrollIntoView({block:'center'});const w=document.createTreeWalker(p,4);let n;while((n=w.nextNode())&&n.length<20);const r=document.createRange();r.setStart(n,i);r.setEnd(n,j);const s=getSelection();s.removeAllRanges();s.addRange(r);const b=p.getBoundingClientRect();p.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,clientX:b.left+40,clientY:b.bottom}))}",[i,j]);pg.wait_for_selector('.selm input')
txt=a.ev("()=>{const w=document.createTreeWalker(document.querySelector('.aip .msg.assistant .bb p'),4);let n;while((n=w.nextNode())&&n.length<20);return n.data}");print(repr(txt[:60]));sel(1,14);t(txt.startswith(a.ev("()=>getSelection().toString()")),'widened to whole words');pg.fill('.selm input','internetten kontrol eder misin');pg.keyboard.press('Enter');pg.wait_for_selector('.aip .inl .bb',timeout=15000);W(500);t(web()>n0,'inline question searches the web');b=[x for x in m.log() if x['body'] and 'selected this part' in json.dumps(x['body'])][-1]['body'];t('find' in json.dumps(b['messages']).lower(),'findings are given to the answer');q=pg.inner_text('.aip .inl .thq .el');t(txt.split()[0] in q,'quote '+q);a.shot('k2')
w=a.ev("()=>[...document.querySelectorAll('.tool,.aip')].map(e=>e.innerText).join(' ')");t('⚠' not in w and 'tahmin,' not in w,'no bare signs')
t(not a.errs,str(a.errs[:4]));a.close();m.stop();t.end('look')
