# Click every button on every screen in both languages, then check layout at many sizes, zooms and themes.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();shutil.rmtree('/tmp/sc',ignore_errors=True);shutil.copytree('/tmp/sr','/tmp/sc',ignore=shutil.ignore_patterns('Singleton*','DevTools*'));a=App('/tmp/sc',port=9345,keep=True,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'},size='2600x1700x24');pg=a.pg
a.ev("()=>bridge.call('set','confirmOver',0)");D=[d for d in a.db('list','docs',{}) if d['name']=='digital_tr.pdf'][0]['id'];M=[d for d in a.db('list','docs',{}) if d['name']=='math.pdf'][0]['id'];N=a.db('list','notes',{'order':'-updated'})[0]['id'];TT=[x for x in a.db('list','tests',{'order':'-created'}) if x['status']=='done'][0]['id']
if not [d for d in a.db('list','docs',{}) if d['name']=='tables.pdf']: a.ev("async p=>{await bridge.call('importFile',p,false)}",PDF+'/tables.pdf');pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.wait('tables.pdf')
TB=[d for d in a.db('list','docs',{}) if d['name']=='tables.pdf'][0]['id'];TO=a.db('list','topics',{})[0]['id']
R=['#/home','#/library','#/library?trash=1',f'#/shred/{D}',f'#/shred/{D}?v=res',f'#/shred/{M}?v=res',f'#/read/{D}',f'#/summary/{D}',f'#/tell/{D}',f'#/tell/{D}?id={TO}',f'#/tell/{D}?id={TO}&t=test',f'#/tell/{D}?t=slips','#/settings?g=voice',f'#/arguments/{D}',f'#/numbers/{TB}?v=list',f'#/numbers/{TB}?v=check',f'#/numbers/{TB}?v=net',f'#/tables/{TB}?v=tables&t=2',f'#/tables/{M}?v=figs',f'#/tables/{TB}?v=work',f'#/map/{D}?v=str',f'#/map/{D}?v=args',f'#/map/{D}?v=cov',f'#/test/{D}',f'#/test/{D}?t=more',f'#/test/{D}?t=know',f'#/test/{D}?t=cards',f'#/test/{D}?id={TT}',f'#/notes/{D}',f'#/notes/{D}?n={N}',f'#/ask/{D}']+[f'#/settings?g={g}' for g in ['basic','general','look','reading','shred','tools','ai','web','test','keys','privacy','storage','about']]
SKIP=r'Kalıcı|for good|Sil$|Remove$|^Clear|^Temizle|Kaydı temizle|log$'
sel='.tool button, .rb button, .top button'
def errs(): e=[x for x in a.errs if 'inline event' not in x];a.errs.clear();return e
total=0;dead=[]
def closeall():
    for _ in range(3):
        if pg.query_selector('.scr,.menu,.selm'): pg.keyboard.press('Escape');pg.wait_for_timeout(40)
    pg.evaluate("()=>document.querySelectorAll('.menu,.selm,.toast,[data-listen]').forEach(e=>e.remove())")
if 'layout' not in sys.argv:
  for lang in(['tr','en'] if 'one' not in sys.argv else ['tr']):
    a.ev("l=>bridge.call('set','lang',l)",lang);a.nav('#/home',500)
    for r in R:
        a.nav('#/home',60);a.nav(r,480);n=pg.evaluate("s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent&&!e.disabled).length",sel);labs=pg.evaluate("s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent&&!e.disabled).map(e=>(e.getAttribute('aria-label')||e.title||e.innerText||'').trim().replace(/\\s+/g,' ').slice(0,60)+'|'+(e.className||'')+'|'+(e.dataset.v||e.dataset.p||''))",sel);done={}
        for i,lb in enumerate(labs):
            k=lb.split('|')[0];kind=re.sub(r'\d+','#',lb);done[kind]=done.get(kind,0)+1
            if done[kind]>1 or re.search(SKIP,k): continue
            if r!='#/home' and i and not pg.query_selector('.tool'): continue
            cur=pg.evaluate('location.hash');
            if cur!=r or pg.query_selector('.scr'): closeall();a.nav('#/home',30);a.nav(r,300)
            h=pg.evaluate_handle("([s,i,l])=>{const L=[...document.querySelectorAll(s)].filter(e=>e.offsetParent&&!e.disabled);const f=e=>(e.getAttribute('aria-label')||e.title||e.innerText||'').trim().replace(/\\s+/g,' ').slice(0,60)+'|'+(e.className||'')+'|'+(e.dataset.v||e.dataset.p||'');return (L[i]&&f(L[i])===l?L[i]:L.find(e=>f(e)===l))||null}",[sel,i,lb]).as_element()
            if not h: continue
            total+=1;pg.evaluate("()=>{window.__mu=0;window.__mo&&window.__mo.disconnect();window.__mo=new MutationObserver(l=>window.__mu+=l.length);window.__mo.observe(document.body,{childList:true,subtree:true,attributes:true,characterData:true});window.__st=[...document.querySelectorAll('.rs,.tool')].map(e=>e.scrollTop).join()}")
            try: h.evaluate('e=>e.click()')
            except Exception as x: dead.append((lang,r,k,'click '+str(x)[:80]));continue
            pg.wait_for_timeout(110);mu=pg.evaluate("()=>window.__mu+([...document.querySelectorAll('.rs,.tool')].map(e=>e.scrollTop).join()!==window.__st?1:0)")
            on=' on' in lb.split('|')[1] or lb.split('|')[1].startswith('on')
            if not mu and not on: pg.wait_for_timeout(250);mu=pg.evaluate("()=>window.__mu")
            if not mu and not on: dead.append((lang,r,k,lb))
            e=errs()
            if e: dead.append((lang,r,k,'ERR '+e[0][:200]))
            lng=pg.evaluate("()=>document.documentElement.lang")
            if lng!=lang: a.ev("l=>bridge.call('set','lang',l)",lang);pg.wait_for_timeout(200)
        closeall()
    for k,v in(('layout',None),('view',None),('pageTheme',None),('split',None),('sideMin',None),('offline',None),('theme',None),('zoom',None),('toolHide',None)): a.ev("([k,v])=>bridge.call('set',k,v)",[k,v])
    pg.reload();pg.wait_for_selector('body[data-ready="1"]')
  print('buttons clicked',total);t(not dead,'dead or failing: '+str(len(dead)));[print('  ',d) for d in dead[:60]]
AUD=r"""()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.opacity!=='0'};const name=e=>(e.className&&e.className.baseVal===undefined?e.className:'')+'<'+e.tagName+'> '+(e.innerText||e.value||'').trim().slice(0,40);
const root=document.getElementById('app');if(document.documentElement.scrollWidth>innerWidth+1)out.push('page wider than window');
for(const e of document.querySelectorAll('.ph>h1')){if(vis(e)&&e.scrollWidth>e.clientWidth+1)out.push('title squeezed: '+e.textContent)}for(const p of document.querySelectorAll('.tool,.side,.top,.rb,.aip,.dlg')){if(!vis(p))continue;const pr=p.getBoundingClientRect();if(p.scrollWidth>p.clientWidth+1&&!p.matches('.rb'))out.push('scrolls sideways: '+p.className+' '+p.scrollWidth+'>'+p.clientWidth);
for(const e of p.querySelectorAll('button,.btn,h1,h2,h3,b,p,label,.chip,.in,span,td,th,div.d')){if(!vis(e)||e.closest('.map,.textLayer,.tw,.katex,.cov,.pgv,.outl,.thumbs,.note'))continue;const r=e.getBoundingClientRect();if(r.right>pr.right+1.5&&!e.closest('.el'))out.push('outside '+p.className.split(' ')[0]+': '+name(e));const s=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+2&&s.overflowX!=='visible'&&s.textOverflow!=='ellipsis'&&!['INPUT','TEXTAREA','SELECT'].includes(e.tagName))out.push('cut text: '+name(e));if(e.matches('button')&&!e.closest('.nav')&&e.scrollWidth>e.clientWidth+2&&!e.matches('.docsw,.el')&&!e.querySelector('.el'))out.push('button text too wide: '+name(e))}}
const B=[...document.querySelectorAll('.top button,.ph>*,.rb>button,.pan>.hd>*,.cmp button,.setr .c>*')].filter(e=>vis(e)&&!e.closest('.hide'));for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){if(B[i].contains(B[j])||B[j].contains(B[i]))continue;const a=B[i].getBoundingClientRect(),b=B[j].getBoundingClientRect();const x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(x>2&&y>2)out.push('overlap: '+name(B[i])+' / '+name(B[j]))}
return [...new Set(out)].slice(0,8)}"""
if 'click' not in sys.argv:
  bad={};n=0
  def size(w,h): 
    a.cdp=getattr(a,'cdp',None) or a.b.contexts[0].new_cdp_session(pg);a.cdp.send('Emulation.setDeviceMetricsOverride',{'width':w,'height':h,'deviceScaleFactor':1,'mobile':False});pg.wait_for_timeout(160);v=pg.evaluate('[innerWidth,innerHeight]');assert abs(v[0]-w)<3 and abs(v[1]-h)<3,(v,w,h)
  # zoom z in a window w x h gives a page of w/z x h/z css pixels
  for lang in('tr','en'):
    a.ev("l=>bridge.call('set','lang',l)",lang);pg.wait_for_timeout(200)
    for (w,h,z) in [(1024,700,1),(1024,700,1.5),(1024,700,2),(1366,768,1),(1366,768,1.25),(1920,1080,1),(1920,1080,.5),(3840,2160,1),(3840,2160,2)]:
        size(int(w/z),int(h/z))
        for r in R:
            a.nav(r,230);n+=1
            for x in pg.evaluate(AUD): bad.setdefault(x,[]).append(f'{lang} {w}x{h}@{z} {r[:18]}')
  print('layout views',n);t(not bad,'layout problems '+str(len(bad)));[print('  ',k,'|',len(v),v[0]) for k,v in list(bad.items())[:50]]
  # untranslated text
  size(1440,900);a.ev("l=>bridge.call('set','lang',l)",'en');pg.wait_for_timeout(300);un=[]
  for r in R:
    a.nav(r,250);x=pg.evaluate("""()=>{const c=document.getElementById('app').cloneNode(true);c.querySelectorAll('.ret,.hcont,.tellv .townt,.tlist b,.res,.dt,.rd,.ideas,.nar>h1,.chs summary,.hl0,.dr0,.tp,.pages,.card,.qt,.orig,.tl b,.docsw,td,.note,.msgs,.map,option,.pan .hd,.chip,[data-doc],input,.t.ls').forEach(e=>e.remove());return c.innerText||c.textContent}""")
    for w in re.findall(r'[^\s]*[ğışİĞŞ][^\s]*',x):
        if 'Değişim' not in w and 'Başlangıç' not in w and w not in('Yazgaç','Türkçe','Yazgaç.'): un.append((r,w))
  t(not un,'Turkish left in English '+str(un[:10]))
  for th in('tt-dark','tt-black','tt-bluegrid','tt-slate'):
    a.ev("l=>bridge.call('set','theme',l)",th);pg.wait_for_timeout(200)
    for i,r in enumerate([f'#/summary/{D}',f'#/shred/{D}']): a.nav(r,500);a.shot(f'c_{th}_{i}')
    c=pg.evaluate("""()=>{const L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const bg=e=>{while(e){const b=getComputedStyle(e).backgroundColor;if(!/rgba\\(.*, 0\\)|transparent/.test(b)&&!/color/.test(b))return b;e=e.parentElement}return 'rgb(0,0,0)'};const o=[];for(const e of document.querySelectorAll('#app span,#app button,#app p,#app b,#app div.d,#app h1')){if(!e.offsetParent||e.children.length||!e.textContent.trim()||e.closest('.pages,.katex'))continue;const s=getComputedStyle(e);if(!/^rgb/.test(s.color))continue;const a=L(s.color),b=L(bg(e));const r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(r<4.3&&!e.closest(':disabled'))o.push(e.textContent.trim().slice(0,24)+' '+r.toFixed(1)+' '+e.className)}return [...new Set(o)].slice(0,6)}""");t(not c,f'contrast {th} {c}')
a.close();m.stop();t.end('crawl')
