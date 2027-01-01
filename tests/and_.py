import subprocess as sp,time,json,os,shutil,urllib.request as u
from playwright.sync_api import sync_playwright
ROOT='/home/claude/shredder';KEY='sk-ant-test-SECRET-1234567890'
op=u.build_opener(u.ProxyHandler({}))
class And:
    def __init__(s,data='/tmp/and',port=8130,size=(412,900),keep=False,mock=8131,dpr=2):
        os.chdir(ROOT)
        if not keep: shutil.rmtree(data,ignore_errors=True)
        s.port=port;s.data=data;sp.run(f'fuser -k {port}/tcp {mock}/tcp',shell=True,capture_output=True)
        s.m=sp.Popen(['node','tests/mock.mjs',str(mock)],stdout=sp.DEVNULL);s.h=sp.Popen(['node','tests/android_host.mjs',str(port),data,f'http://127.0.0.1:{mock}']);time.sleep(1);s.mock=mock
        s.pw=sync_playwright().start();s.c=s.pw.chromium.launch_persistent_context(data+'/profile',viewport={'width':size[0],'height':size[1]},device_scale_factor=dpr,has_touch=True,is_mobile=True,args=['--no-proxy-server']);s.errs=[]
        s.pg=s.c.pages[0];s.pg.on('pageerror',lambda e:s.errs.append('PAGE '+str(e)[:300]));s.pg.on('console',lambda m:s.errs.append('CON '+m.text[:300]) if m.type=='error' else None);s.pg.set_default_timeout(8000);s.go()
    def go(s): s.pg.goto(f'http://127.0.0.1:{s.port}/');s.pg.wait_for_selector('body[data-ready="1"]',timeout=20000);os.environ.get('SHREDDER_CHECK') or s.ev("async()=>{const b=await bridge.call('boot');if(b.settings.askCheck===undefined)await bridge.call('set','askCheck','off')}")
    def ev(s,j,a=None): return s.pg.evaluate(j,a) if a is not None else s.pg.evaluate(j)
    def call(s,*a): return s.ev("a=>bridge.call(...a)",list(a))
    def db(s,*a): return s.call('db',*a)
    def imp(s,n): return s.call('importFile',f'{ROOT}/tests/pdf/{n}')
    def wait(s,i,t=90):
        for k in range(t*4):
            d=s.db('get','docs',i)
            if d['status'] in('ready','error','locked'): return d
            time.sleep(.25)
        raise Exception('timeout')
    def state(s): return json.loads(op.open(f'http://127.0.0.1:{s.port}/_state').read())
    def req(s,p,b=None): return json.loads(op.open(u.Request(f'http://127.0.0.1:{s.mock}'+p,data=json.dumps(b).encode() if b is not None else None)).read())
    def nav(s,h,ms=600): s.ev("h=>{location.hash=h;dispatchEvent(new PopStateEvent('popstate'))}",h);s.pg.wait_for_timeout(ms)
    def shot(s,n): s.pg.screenshot(path=f'{ROOT}/tests/out/{n}.png')
    def close(s): s.c.close();s.pw.stop();s.h.kill();s.m.kill()
