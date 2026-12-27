import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();ENV={'SHREDDER_API_BASE':'http://127.0.0.1:8123'};R={}
a=App('/tmp/sp',port=9343,env=ENV);pg=a.pg;truth=json.load(open(PDF+'/truth.json'))['long']
a.ev("k=>bridge.call('keySet',k)",KEY);L=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",PDF+'/long.pdf');a.ev("()=>bridge.call('set','autoEngine',false)");pg.reload();pg.wait_for_selector('body[data-ready="1"]')
R['first page ms']=pg.evaluate("""async id=>{const t=performance.now();location.hash='#/read/'+id;for(;;){await new Promise(r=>requestAnimationFrame(r));if(document.querySelector('.pgv[data-n="1"] canvas'))return Math.round(performance.now()-t)}}""",L)
a.ev("()=>bridge.call('set','autoEngine',null)");t0=time.time();pg.reload();pg.wait_for_selector('body[data-ready="1"]');
# interface stays responsive while analysing
pg.wait_for_timeout(300);R['longest frame gap while analysing ms']=pg.evaluate("""async()=>{let l=performance.now(),g=0;const e=l+3500;while(performance.now()<e){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();g=Math.max(g,n-l);l=n}return Math.round(g)}""")
d=a.wait('long.pdf',200);R['extraction s (in the app)']=round(d['meta']['ms']/1000,1);R['ready after s']=round(time.time()-t0,1);R['atoms']=d['meta']['atoms']
A=a.db('list','atoms',{'where':{'doc':L}});tx={}
for x in A: tx.setdefault(x['page'],[]).append(' '.join(x['text'].split()))
miss=[f for f in truth if not any(f['text']==x for x in tx.get(f['page'],[]))];R['planted facts extracted']=f'{200-len(miss)}/200';t(not miss,'facts '+str(miss[:3]))
pg.reload();pg.wait_for_selector('body[data-ready="1"]');pg.evaluate("id=>{location.hash='#/read/'+id}",L);pg.wait_for_selector('.pgv canvas');pg.wait_for_timeout(1500)
# search
S=[]
for q in ['market liquidity','Aldermoor100','treaty was signed','structural','hidden supply','index reached']:
    S.append(pg.evaluate("async q=>{const t=performance.now();await bridge.call('db','search',q,{doc:q[1],kind:'page',limit:200});return performance.now()-t}",q) if 0 else pg.evaluate("async ([q,d])=>{const t=performance.now();await bridge.call('db','search',q,{doc:d,kind:'page',limit:200});return performance.now()-t}",[q,L]))
R['search ms max']=round(max(S));pg.keyboard.press('Control+f');pg.fill('.findb input','treaty');pg.wait_for_function("()=>/\\d+ \\/ \\d+/.test(document.querySelector('.findb').innerText)");R['find in document ms']=pg.evaluate("""async()=>{const i=document.querySelector('.findb input');i.value='archive';const t=performance.now();i.dispatchEvent(new Event('input'));for(;;){await new Promise(r=>setTimeout(r,5));const s=document.querySelector('.findb').innerText;if(/ \\/ 50/.test(s))return Math.round(performance.now()-t);if(performance.now()-t>4000)return s}}""");pg.keyboard.press('Escape')
# scrolling: how long is the visible page blank
R['scroll']=pg.evaluate("""async()=>{const s=document.querySelector('.rs');let blank=0,worst=0,l=performance.now(),gap=0;s.scrollTop=0;const end=l+6000;while(performance.now()<end){s.scrollTop+=26;await new Promise(r=>requestAnimationFrame(r));const n=performance.now();gap=Math.max(gap,n-l);const mid=s.getBoundingClientRect(),y=mid.top+mid.height/2;const p=[...document.querySelectorAll('.pgv')].find(e=>{const b=e.getBoundingClientRect();return b.top<=y&&b.bottom>=y});if(p&&!p.querySelector('canvas')){blank+=n-l;worst=Math.max(worst,blank)}else blank=0;l=n}return {pages:Math.round(s.scrollTop/950),blank_ms:Math.round(worst),frame_ms:Math.round(gap)}}""")
R['jump to page 700 ms']=pg.evaluate("""async()=>{const i=document.querySelector('.pn');i.value='700';const t=performance.now();i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));for(;;){await new Promise(r=>requestAnimationFrame(r));if(document.querySelector('.pgv[data-n="700"] canvas'))return Math.round(performance.now()-t);if(performance.now()-t>5000)return 'timeout'}}""")
pg.wait_for_timeout(9000);i=a.ev("bridge.call('info')");R['memory MB idle']={x['t']+str(k):x['mb'] for k,x in enumerate(i['mem'])};R['memory total MB']=sum(x['mb'] for x in i['mem'])
# full-detail summary of 1000 pages, simulated
t0=time.time();a.nav('#/shred/'+L+'?tool=summary',800);pg.select_option('[data-dial=length]','full');pg.wait_for_timeout(1500);print('estimate',pg.inner_text('.pan:last-child').replace('\n',' | '));a.shot('p_est');pg.click('[data-id=go]');pg.wait_for_timeout(500);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]')
for k in range(1200):
    r=a.db('list','runs',{'order':'-created'})[0]
    if r['status'] in('done','paused','cancelled'):break
    time.sleep(.4)
R['full summary simulated s']=round(time.time()-t0);x=a.db('list','results',{'where':{'doc':L,'tool':'summary'}})[0];st=[s['t'] for b in x['data']['full'] for s in b['s']];J='\n'.join(st)
ms=[f for f in truth if f['text'][:590] not in J];cov=x['data']['cov'][L];R['facts in the summary (simulated)']=f'{200-len(ms)}/200';R['coverage']=cov;t(r['status']=='done',str(r));led={q['atom']:q['state'] for q in a.db('list','ledger',{'where':{'run':r['id']}})}
an={' '.join(x2['text'].split()):x2['n'] for x2 in A};hon=[f for f in ms if led.get(an[f['text']]) in('missing','dismissed','partial')];t(len(hon)==len(ms),'every missing fact is reported by the ledger');t(cov['pct']<100 or not ms,'never 100% when something is missing')
a.nav('#/summary/'+L,2500);a.shot('p_cov');t(not a.errs,'console '+str(a.errs[:3]));a.close()
s=[]
for k in range(3): a=App('/tmp/sp',port=9343,env=ENV,keep=True);s.append(a.ready);a.close()
R['cold start s']=[round(x,2) for x in s];print(json.dumps(R,indent=1,ensure_ascii=False));json.dump(R,open('tests/out/perf.json','w'),ensure_ascii=False);m.stop();t.end('perf')
