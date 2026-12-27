import sys;sys.path.insert(0,'/home/claude/shredder/tests');from el import *
import subprocess as sp
sp.run('fuser -k 8125/tcp',shell=True,capture_output=True)
m=sp.Popen(['node','tests/mock.mjs','8125'],stdout=sp.DEVNULL);time.sleep(1)
a=App('/tmp/sc2',port=9349,keep=True,env={'SHREDDER_API_BASE':'http://127.0.0.1:8125'});pg=a.pg
a.ev("k=>bridge.call('keySet',k)",'sk-ant-test-SECRET-1234567890');pg.reload();pg.wait_for_selector('body[data-ready="1"]')
D=[d for d in a.db('list','docs',{}) if d['name']=='digital_tr.pdf'][0]['id'];bad=0
for i in range(90):
    k=('socratic','oral','debate')[i%3]
    try:
        a.nav('#/test/'+D,400);pg.click(f'[data-mode={k}]');pg.click('[data-id=start]');pg.wait_for_timeout(400);pg.click('[data-id=send]')
        t0=time.time();pg.wait_for_selector('.msg.assistant',timeout=6000)
        while pg.query_selector('[data-id=stop]'): time.sleep(.05)
        dt=time.time()-t0
        if dt>1: print(i,k,'slow %.2f'%dt)
    except Exception as x:
        bad+=1;a.shot(f'soc{i}');print(i,k,'FAIL',pg.url,pg.evaluate("()=>[document.querySelectorAll('.msg').length,[...document.querySelectorAll('.toast')].map(e=>e.textContent),document.querySelector('.tool')?.innerText.slice(0,200)]"),str(x)[:120])
print('bad',bad,a.errs[:3]);a.close();m.kill()
