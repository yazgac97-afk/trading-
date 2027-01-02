# The phone build in a phone-sized browser: selection, pen, notes, back, connections and deep research.
import sys,os,json,subprocess,urllib.request; sys.path.insert(0,__file__.rsplit('/',1)[0]); w='http://127.0.0.1:9100'
os.environ['SHREDDER_NETMAP']=json.dumps({'https://evds3.tcmb.gov.tr/igmevdsms-dis/':w+'/evds/','https://api.github.com':w+'/gh','https://raw.githubusercontent.com':w+'/raw','https://haber.example/':w+'/site/','https://keyapi.example/v1/':w+'/key/v1/'})
from and_ import *; ok=bad=0
def t(c,n,x=''):
    global ok,bad
    if c: ok+=1
    else: bad+=1; print('FAIL',n,str(x)[:800])
W=sp.Popen(['node','tests/world.mjs','9100'],stdout=sp.PIPE,cwd=ROOT); W.stdout.readline(); import atexit; atexit.register(W.kill)
def wd(p): return json.loads(op.open(w+p).read())
a=And('/tmp/and26'); pg=a.pg; w8=pg.wait_for_timeout; D=a.imp('digital_tr.pdf')['doc']['id']; a.call('keySet',KEY); a.go(); a.wait(D); cdp=a.c.new_cdp_session(pg)
def NW():
    if pg.query_selector('[data-id=notewin]'): pg.tap('[data-id=notewin]');return
    pg.tap('[data-tab-to=notes]');pg.wait_for_timeout(700);pg.tap('[data-id=colout]');pg.wait_for_timeout(500)

def touch(k,pts): cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':x,'y':y} for x,y in pts]})
def word(s): return a.ev("s=>{for(const e of document.querySelectorAll('.textLayer span')){const i=e.textContent.indexOf(s);if(i<0)continue;const r=document.createRange();r.setStart(e.firstChild,i);r.setEnd(e.firstChild,i+s.length);const b=r.getBoundingClientRect();return [b.left,b.top,b.width,b.height]}}",s)
def back(): r=a.ev("()=>__back()"); w8(300); return r
# connections
a.nav('#/settings?g=conn',900); pg.fill('[data-id=evkey]','yanlis'); pg.click('[data-id=evsave]'); pg.wait_for_function("()=>/kabul etmedi/.test(document.querySelector('[data-id=evst]')?.innerText||'')"); pg.fill('[data-id=evkey]','EVDS-TEST-KEY-42'); pg.click('[data-id=evsave]'); pg.wait_for_function("()=>/Bağlandı/.test(document.querySelector('[data-id=evst]')?.innerText||'')"); t('dolar satış 42,' in pg.inner_text('[data-id=evst]'),'EVDS with its key'); a.shot('a26_conn'); t(a.ev("()=>document.documentElement.scrollWidth<=innerWidth"),'fits the screen')
def add(n,u_,tok=''):
    pg.click('[data-id=madd]'); t(pg.locator('.menu button:has-text("Claude Desktop")').count()==0,'nothing offered that the phone cannot do'); pg.click('.menu button:has-text("Adres ya da komutla")'); t(pg.locator('[data-id=mkind]').count()==0,'no programs on the phone'); pg.fill('[data-id=mname]',n); pg.fill('[data-id=murl]',u_); pg.fill('[data-id=mtok]',tok); pg.click('.dlg [data-id=ok]')
def st(n): return pg.locator(f'[data-mcp]:has(b:text-is("{n}"))').inner_text()
def until(n,r): pg.wait_for_function("([n,r])=>{const e=[...document.querySelectorAll('[data-mcp]')].find(x=>x.querySelector('b').innerText===n);return e&&new RegExp(r).test(e.innerText)}",arg=[n,r],timeout=15000)
add('Borsa',w+'/plain/mcp'); until('Borsa','Bağlı, 3'); add('Girişli',w+'/oauth/mcp'); until('Girişli','Tarayıcıda giriş'); w8(1000); S=a.state(); t('/authorize?' in S.get('link',''),'browser opened for the sign-in',S.get('link')); t(any('Tarayıcıda giriş' in str(b) for b in S['busy']),'kept alive while the browser is in front',S['busy']); op.open(S['link']).read(); until('Girişli','Bağlı, 3'); a.shot('a26_mcp'); t(pg.locator('[data-id=mlink]').count()==0,'all connected')
v=open('/tmp/and26/vault').read(); s=json.dumps(a.db('list','settings',{})); K=['EVDS-TEST-KEY-42','access-SECRET','refresh-SECRET']; t(all(k in v for k in K) and not any(k in s for k in K),'keys only in the vault'); t(not any(k in json.dumps(a.state()['log']) for k in K),'not in the log')
a.go(); ids=a.ev("async()=>Object.fromEntries((await bridge.call('mcpList')).map(s=>[s.name,s.id]))"); r=a.ev("async i=>bridge.call('mcpCall',i,'get_price',{symbol:'X'})",ids['Girişli']); t('142.3' in json.dumps(r),'signed in after a restart',r); wd('/_expire'); a.ev("i=>bridge.call('mcpDrop',i)",ids['Girişli']); r=a.ev("async i=>bridge.call('mcpCall',i,'get_price',{symbol:'X'})",ids['Girişli']); t('142.3' in json.dumps(r),'expired access renewed',r)
r=a.ev("async i=>bridge.call('mcpPut',{name:'Kesik',kind:'url',url:i,on:true})",w+'/cut/mcp'); wd('/_reset'); a.ev("async i=>bridge.call('mcpCall',i,'place order!',{symbol:'X',lot:1}).catch(()=>0)",r['id']); t([c for c in wd('/_st')['calls'] if c[0]=='cut']==[['cut','place order!']],'a changing step is never sent twice',wd('/_st')); a.ev("i=>bridge.call('mcpDel',i)",r['id'])
def net(u_,**o): return a.ev("([u,o])=>bridge.call('net',u,o)",[u_,o])
r=net('https://haber.example/rapor'); t('Politika faizi yüzde 38,00' in r['r']['text'] and 'Kararı' in r['r']['text'],'Turkish page',r); r=net('http://haber.example/rapor'); t(r.get('r',{}).get('status')==200,'http address is opened as https',r); r=net('https://haber.example/go'); t(r.get('e',{}).get('code')=='address','redirect into the local network stopped',r)
for u_ in ['https://192.168.1.1/','http://localhost/','https://10.0.0.5/x','https://[::1]/','https://yazici/','file:///data/data/x','content://x']: t(net(u_).get('e',{}).get('code')=='address','closed: '+u_)
r=net('https://haber.example/spa',live=True); t('Hacim 1.234' in json.dumps(r,ensure_ascii=False),'page built by scripts',r); g=[x for x in a.state()['web'] if '9100' not in x[1]]; t(all(x[2]=='true' for x in g),'every other address goes through the guard',g[:3])
a.call('set','offline',True); r=net('https://haber.example/rapor'); t(r.get('e',{}).get('code')=='offline','offline'); a.call('set','offline',None); w8(300)
# selection by finger
a.nav('#/read/'+D,1500); pg.wait_for_function("()=>document.querySelectorAll('.textLayer span').length>20"); b=word('ihraççının'); x,y=b[0]+b[2]/2,b[1]+b[3]/2; touch('touchStart',[(x,y)]); w8(480); touch('touchEnd',[]); w8(350); t(pg.locator('.selm').count()==1,'holding a word opens the menu'); sel=a.ev("()=>__shTest.A.reader.pick.obj().text"); t(sel.strip(',.')=='ihraççının','exactly the word',sel); a.shot('a26_sel')
k=a.ev("()=>{const b=document.querySelector('.knob.kb').getBoundingClientRect();return [b.left+b.width/2,b.bottom-8]}"); c=word('nakit akışlarının'); touch('touchStart',[tuple(k)]); w8(60)
for i in range(1,11): touch('touchMove',[(k[0]+(c[0]+c[2]-k[0])*i/10,k[1]+(c[1]+c[3]/2+26-k[1])*i/10)]); w8(25)
touch('touchEnd',[]); w8(400); sel=a.ev("()=>__shTest.A.reader.pick.obj().text"); t(sel.startswith('ihraççının') and len(sel)>40,'the knob extends it',sel); p0=a.ev("()=>__shTest.A.reader.n"); t(back() is True and a.ev("()=>!__shTest.A.reader.pick.sel") and pg.locator('.selm').count()==0,'back clears the selection first'); t(a.ev("()=>__shTest.A.route.name")=='read','and stays on the page')
# pen
pg.click('[data-id=pen]'); w8(250); b=word('Fiyat ile getiri'); y=b[1]+b[3]/2; touch('touchStart',[(b[0]+1,y)]); w8(30)
for i in range(1,9): touch('touchMove',[(b[0]+b[2]*i/8,y)]); w8(20)
touch('touchEnd',[]); w8(500); m=a.db('list','marks',{'where':{'doc':D}}); t(len(m)==1 and m[0]['kind']=='hl','stroke marks the words',m); a.shot('a26_pen'); t(back() is True and a.ev("()=>!__shTest.A.reader.pick.pen"),'back puts the pen away')
# page turning by swipe is not disturbed
a.call('set','view','single'); w8(900); a.ev("()=>__shTest.A.reader.sc.scrollTop=0"); touch('touchStart',[(330,500)]); 
for i in range(1,8): touch('touchMove',[(330-i*32,500)]); w8(12)
touch('touchEnd',[]); w8(600); t(a.ev("()=>__shTest.A.reader.n")==2,'swipe turns the page',a.ev("()=>__shTest.A.reader.n")); a.call('set','view','cont'); w8(600); a.ev("()=>__shTest.A.reader.goto?.(1)"); w8(500)
# notes
NW(); pg.wait_for_selector('.nwin:not(.hide) [data-id=ncompose]'); pg.fill('[data-id=ncompose]','Telefondan not'); pg.click('[data-id=nadd]'); w8(500); a.shot('a26_note'); t('Telefondan not' in [q['data'].get('text') for q in a.db('list','marks',{'where':{'doc':D}})],'note saved'); t(pg.locator('[data-id=npop]').count()==0,'no window outside the app on the phone'); t(a.ev("()=>{const n=document.querySelector('.nwin').getBoundingClientRect(),p=document.querySelector('.rs').getBoundingClientRect();return p.height>150&&n.bottom<=innerHeight+1}"),'document stays readable above the notes'); t(back() is True and pg.locator('.nwin.hide').count()==1,'back closes the notes')
# deep research
a.req('/ctl',{'qs':[['Kur nasıl seyretti?','tools']],'script':{'Kur nasıl':[{'tools':[['evds_data',{'series':['TP.DK.USD.S.YTL'],'start':'2026-12-01','end':'2026-12-31'}],['Borsa__get_price',{'symbol':'GARAN'}]]},{'text':'Kur ayı 42,5925 TL ile bitirdi. [W:https://evds3.tcmb.gov.tr/#TP.DK.USD.S.YTL]'}]}})
a.req('/ctl',{'slow':250}); a.nav('#/ask/'+D,900); pg.click('[data-id=deep]'); pg.fill('.cmp textarea','Kur neden arttı?'); pg.click('[data-id=send]'); pg.wait_for_selector('.msg.assistant .ac',timeout=30000); w8(500); x=pg.inner_text('.msg.assistant >> nth=-1'); t('Derin araştırıldı' in x,'deep research',x[:200]); a.shot('a26_deep'); L=a.req('/log'); s=json.dumps(L); t(not any(k in s for k in K) and '142.3' in s and '42.5925' in s,'both sources answered, no key sent'); t(any('Derin araştırma' in str(b) for b in a.state()['busy']),'kept alive with the screen off',a.state()['busy'][-5:]); t(a.ev("()=>document.documentElement.scrollWidth<=innerWidth"),'fits the screen')
E_=[e for e in a.errs if 'unsafe-eval' not in e]; t(not E_,'no errors',E_[:4]); print(f'{ok}/{ok+bad}'); a.close()
