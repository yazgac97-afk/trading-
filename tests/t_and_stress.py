# Jumping between library, home and six documents at random moments: the page must always be drawn.
import sys,random;sys.path.insert(0,'tests');from and_ import *
a=And('/tmp/ands',port=8150,mock=8151);pg=a.pg;random.seed(int(sys.argv[1]) if len(sys.argv)>1 else 7);ids=[a.imp(n)['doc']['id'] for n in('digital_tr.pdf','tables.pdf','math.pdf','two_col.pdf','long.pdf','inject.pdf')];a.go()
for i in ids: a.wait(i)
c=pg.context.new_cdp_session(pg);c.send('Emulation.setCPUThrottlingRate',{'rate':5});bad=0;slow=[]
for k in range(40):
    a.nav(random.choice(['#/home','#/library','#/numbers/'+random.choice(ids)]),random.randint(0,900));d=random.choice(ids);t0=time.time();a.nav('#/read/'+d,0)
    if random.random()<.3: pg.wait_for_timeout(random.randint(0,300));d=random.choice(ids);t0=time.time();a.nav('#/read/'+d,0)
    try: pg.wait_for_function("()=>{const v=document.querySelector('.pgv canvas');return v&&v.width>50&&document.querySelector('.textLayer')}",timeout=15000);slow.append(time.time()-t0)
    except Exception: bad+=1;print(k,d,a.ev("()=>[document.querySelectorAll('.pgv').length,document.querySelectorAll('.pgv canvas').length,location.hash]"))
print('blank',bad,'of 40, slowest %.1f s'%max(slow),[e for e in a.errs if '404' not in e][:3]);a.close()
