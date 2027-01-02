import re, subprocess, os, time, shutil, json, signal
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF=os.path.join(ROOT,'tests','pdf')
class App:
    def __init__(s,data,port=9333,env=None,args=(),size='1440x900x24',keep=False,exe=None):
        if not keep: shutil.rmtree(data,ignore_errors=True)
        os.makedirs(data,exist_ok=True); s.data=data; s.port=port
        e={**os.environ,'SHREDDER_DATA':data,'SHREDDER_TEST':'1',**(env or {})}
        disp=100+port%1000; s.x=subprocess.Popen(['Xvfb',f':{disp}','-screen','0',size],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.6); e['DISPLAY']=f':{disp}'
        for k in list(e):
            if k.lower() in('https_proxy','http_proxy','all_proxy','no_proxy'): e.pop(k)
        s.t0=time.time(); s.p=subprocess.Popen([exe or ROOT+'/node_modules/electron/dist/electron','--no-sandbox',*(['--use-angle=swiftshader'] if os.environ.get('GL') else ['--disable-gpu']),'--password-store=basic',f'--remote-debugging-port={port}']+([] if exe else [ROOT])+list(args),env=e,stdout=open(data+'/out.log','w'),stderr=subprocess.STDOUT,preexec_fn=os.setsid)
        s.pw=sync_playwright().start(); s.errs=[]
        import urllib.request
        for i in range(400):
            try:
                if 'app://shredder' in urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://127.0.0.1:{port}/json',timeout=2).read().decode(): break
            except Exception: pass
            time.sleep(.05)
        for i in range(120):
            try: s.b=s.pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}'); break
            except Exception: time.sleep(.1)
        for i in range(200):
            pp=[p for c in s.b.contexts for p in c.pages if p.url.startswith('app://')]
            if pp: break
            time.sleep(.05)
        s.pg=pp[0]; s.pg.on('pageerror',lambda x:s.errs.append('PAGEERR '+str(x)[:400])); s.pg.on('console',lambda m:s.errs.append('CONSOLE '+m.text[:400]) if m.type=='error' and not re.search('Estimating resolution|Image too small|Line cannot be rec',m.text) else None)
        s.pg.set_default_timeout(6000); s.pg.wait_for_selector('body[data-ready="1"]',timeout=20000); s.ready=time.time()-s.t0; s.pg.evaluate("async()=>{const b=await bridge.call('boot');if(b.settings.aiOpen===undefined)await bridge.call('set','aiOpen',false);if(%s&&b.settings.askCheck===undefined)await bridge.call('set','askCheck','off')}"%('false' if (env or {}).get('SHREDDER_CHECK') else 'true'))
    def ev(s,js,a=None): return s.pg.evaluate(js,a) if a is not None else s.pg.evaluate(js)
    def db(s,*a): return s.ev("a=>bridge.call('db',...a)",list(a))
    def imp(s,name,wait=True,t=120):
        r=s.ev("p=>bridge.call('importFile',p,false)",os.path.join(PDF,name)); return r
    def add(s,name,wait=120):
        f=os.path.join(PDF,name); s.p2=subprocess.run([ROOT+'/node_modules/electron/dist/electron','--no-sandbox','--disable-gpu',ROOT,f],env={**os.environ,'SHREDDER_DATA':s.data,'DISPLAY':f':{100+s.port%1000}'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=30)
        return s.wait(name,wait)
    def wait(s,name,wait=120,st=('ready','error','locked')):
        for i in range(wait*5):
            d=[x for x in s.db('list','docs',{}) if x['name']==name]
            if d and d[0]['status'] in st: return d[0]
            time.sleep(.2)
        raise Exception('timeout '+name+str(d))
    def pt(s,k): s.pg.click('[data-id=ptools]'); s.pg.click(f'.menu button:has-text("{k}")')
    def shot(s,n): s.pg.screenshot(path=f'{ROOT}/tests/out/{n}.png'); return n
    def nav(s,h,ms=350): s.ev("h=>{location.hash=h;dispatchEvent(new PopStateEvent('popstate'))}",h); s.pg.wait_for_timeout(ms)
    def key(s,k,ms=600): s.ev('()=>document.activeElement?.blur()');s.pg.keyboard.press(k);s.pg.wait_for_timeout(ms)
    def close(s):
        try: s.b.close()
        except Exception: pass
        s.pw.stop()
        try: os.killpg(os.getpgid(s.p.pid),signal.SIGTERM); s.p.wait(8)
        except Exception:
            try: os.killpg(os.getpgid(s.p.pid),signal.SIGKILL)
            except Exception: pass
        s.x.terminate(); s.x.wait(5); time.sleep(.4)
class T:
    def __init__(s): s.ok=0; s.bad=[]
    def __call__(s,c,n):
        if c: s.ok+=1
        else: s.bad.append(n); print('FAIL',n)
    def end(s,n): print(f'{n}: {s.ok}/{s.ok+len(s.bad)}'); return not s.bad

import atexit,sys as _s
_apps=[]
_o=App.__init__
def _i(self,*a,**k): _apps.append(self); _o(self,*a,**k)
App.__init__=_i
def _x():
    for q in _apps:
        try:
            if q.p.poll() is None:
                try: q.shot('_crash')
                except Exception: pass
                os.killpg(os.getpgid(q.p.pid),signal.SIGKILL)
            q.x.terminate()
        except Exception: pass
atexit.register(_x)
