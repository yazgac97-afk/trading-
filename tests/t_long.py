# The plain flow on a very long document.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();a=App('/tmp/sl',port=9361,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'});pg=a.pg;a.ev("k=>bridge.call('keySet',k)",KEY)
L=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",PDF+'/long.pdf');pg.reload();pg.wait_for_selector('body[data-ready="1"]');d=a.wait('long.pdf',240)
a.nav('#/summary/'+L,1500);print(d['pages'],'pages;',pg.inner_text('.box.start').replace('\n',' | '));pg.click('[data-id=go]');pg.wait_for_timeout(700);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');pg.wait_for_timeout(2500);a.shot('l1');t0=time.time()
while time.time()-t0<240:
    r=a.db('list','runs',{'order':'-created','limit':1})[0]
    if r['status']!='running': break
    time.sleep(.5)
R={x['tool']:x for x in a.db('list','results',{'where':{'doc':L,'cur':1}})};t(r['status']=='done' and set(R)=={'ideas','summary'},'run '+r['status']+str(r['meta'].get('why')));B=[json.dumps(x['body'],ensure_ascii=False) for x in m.log() if x['body']];print('requests',len(B),'%.0fs'%(time.time()-t0));t(not any('working notes' in b for b in B),'no separate notes are paid for');ib=[b for b in B if 'main ideas of the whole material' in b];t(len(ib)==1 and 'detailed summary' in ib[0],'ideas come from the detailed summary')
t0=time.time();a.nav('#/home',400);a.nav('#/summary/'+L,0);pg.wait_for_selector('.ideas li');dt=time.time()-t0;print('summary opens in %.1fs'%dt,len(pg.query_selector_all('.chs details')),'sections');t(dt<3,'opens fast');pg.wait_for_timeout(400);a.shot('l2')
n=len(m.log());a.nav('#/test/'+L,900);pg.click('.seg [data-v="50"]');pg.wait_for_timeout(300);print(pg.inner_text('.box.start').replace('\n',' | '));pg.click('[data-id=start]');pg.wait_for_selector('[data-q]',timeout=90000);tt=a.db('list','tests',{'order':'-created','limit':1})[0];Q=a.db('list','questions',{'where':{'id__in':tt['data']['qs']}});P=sorted(q['data']['src']['p'] for q in Q);print(len(Q),'questions,',len(m.log())-n,'requests, pages',P[0],P[len(P)//2],P[-1]);t(len(Q)==50,'fifty questions');N=d['pages'];t(P[0]<N*.2 and P[-1]>N*.8 and N*.3<P[25]<N*.7,'spread over the whole document');t(max(len(json.dumps(x['body'])) for x in m.log()[n:])<140000,'request size')
t(not a.errs,str(a.errs[:3]));a.close();m.stop();t.end('long')
