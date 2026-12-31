# The plain flow as a person uses it: add, read, summary with main ideas, broad test, ask.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock();a=App('/tmp/ss1',port=9360,env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'});pg=a.pg;W=pg.wait_for_timeout
a.shot('s00');t(pg.query_selector('.addpdf.big') is not None and len([b for b in pg.query_selector_all('#app button') if b.is_visible() and b.is_enabled()])<=7,'empty start has one thing to do')
ids={f:a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/'+f) for f in('digital_tr.pdf','math.pdf','two_col.pdf','tables.pdf')};pg.reload();pg.wait_for_selector('body[data-ready="1"]');[a.wait(f) for f in ids];W(500);a.nav('#/home',900);a.shot('s01');D=ids['digital_tr.pdf']
pg.click(f'[data-doc="{D}"] .go');W(1200);t('#/summary/' in pg.url,'a document opens on its summary');t(pg.query_selector('[data-key]') is not None and pg.query_selector('.hl0 li') is not None,'no key: key box and key sentences');a.shot('s02')
# offline test
pg.click('[data-tab-to=test]');W(500);a.shot('s03');pg.click('.seg [data-v="10"]');pg.click('[data-id=start]');pg.wait_for_selector('[data-q]');W(200);a.shot('s04');t(len(m.log())==0,'nothing sent without a key')
def answer(right=True):
    q=a.db('get','questions',pg.query_selector('[data-q]').get_attribute('data-q'));d=q['data'];k=q['type']
    if k=='mc': pg.click('[data-o="%d"]'%((d['opts'].index(d['ans'])+(0 if right else 1))%4))
    elif k=='multi':
        for x in (d['ans'] if right else [o for o in d['opts'] if o not in d['ans']][:1]): pg.click('[data-o="%d"]'%d['opts'].index(x))
        pg.click('[data-id=answer]')
    elif k=='tf': pg.click('[data-o="%d"]'%(0 if d['ans']==right else 1))
    elif k=='match':
        for j,x in enumerate(pg.query_selector_all('.tool select')): x.select_option(d['pairs'][j if right else (j+1)%len(d['pairs'])]['b'])
        pg.click('[data-id=answer]')
    elif k in('gap','table'): pg.fill('[data-ans-in]',str(d['ans']) if right else 'zzz');pg.click('[data-id=answer]')
    elif k=='calc':
        y=a.db('list','tests',{'order':'-created','limit':1})[0]['data']['calc'][q['id']]['value'];pg.fill('[data-ans-in]',('%.2f'%(y if right else y+99)).replace('.',','));pg.click('[data-id=answer]')
    elif k=='order': pg.click('[data-id=answer]')
    else: pg.fill('[data-ans-in]','Kendi cümlelerimle: ana fikir budur, nedeni de şudur.');pg.click('[data-id=answer]')
    pg.wait_for_selector('[data-verdict]');return k,pg.query_selector('[data-verdict]').get_attribute('data-verdict')
n=0
while pg.query_selector('[data-q]') and n<12:
    k,v=answer(n%3!=0);t((v=='1')==(n%3!=0),f'offline {k} marked');n==1 and a.shot('s05');n+=1;pg.click('[data-id=next]');W(250)
t(n==10,f'offline test has ten questions {n}');pg.wait_for_selector('[data-score]');W(200);a.shot('s06')
# key where it is needed
pg.click('[data-tab-to=summary]');W(500);pg.fill('[data-key] input',KEY);pg.click('[data-id=keysave]');W(900);t(pg.query_selector('[data-key]') is None and pg.query_selector('[data-id=go]') is not None,'key saved in place');W(500);a.shot('s07');t('$' in pg.inner_text('.box.start'),'price shown')
m.ctl(slow=250);pg.click('[data-id=go]');W(900);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');W(500);a.shot('s08');t(pg.query_selector('[data-st=running]') is not None,'progress shown');pg.wait_for_selector('.ideas li',timeout=30000);m.ctl(slow=0);pg.wait_for_selector('.chs,.rd.lead',timeout=30000);W(1200);a.shot('s09')
R={r['tool']:r for r in a.db('list','results',{'where':{'doc':D,'cur':1}})};t(set(R)=={'ideas','summary'} and R['summary']['data']['show']=='chap' and R['summary']['data']['full'],'one run gives ideas and sections');q=[x['body'] for x in m.log() if x['body']];t(any('main ideas of the whole' in json.dumps(b) for b in q) and any('instead of the document' in json.dumps(b) for b in q),'prompts');t(not any('Coverage check' in json.dumps(b) for b in q),'no audit loop in the plain summary')
pg.click('.ideas .cit >> nth=0');W(600);t(pg.query_selector('.hl.cite') is not None,'page link highlights');pg.evaluate("()=>document.querySelector('.tool').scrollTo(0,1e5)");W(300);a.shot('s10')
t(len(pg.query_selector_all('.chs details'))>=3 and len(pg.query_selector_all('.chs details[open]'))==1,'sections open one by one');pg.click('.chs details:nth-child(2) summary');W(200);a.shot('s10b');pg.click('[data-id=openall]');W(200);t(pg.query_selector('.chs details:not([open])') is None,'all sections open');pg.click('[data-id=cov]');W(500);a.shot('s11');t(pg.query_selector('.dlg .cov') is not None,'what was left out');pg.keyboard.press('Escape')
# stop and continue
pg.click('[data-id=home]');W(500);M=ids['two_col.pdf'];pg.click(f'[data-doc="{M}"] .go');W(900);m.ctl(slow=500);pg.click('.seg [data-v=full]');W(300);pg.click('[data-id=go]');W(900);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');W(700);pg.click('[data-id=pause]');W(900);a.shot('s12');m.ctl(slow=0);pg.click('[data-id=continue]');pg.wait_for_selector('.ideas li',timeout=30000);t(True,'continues after a stop');W(2500)
# broad test with AI
a.nav('#/test/'+D,700);a.shot('s13');m.reset();pg.click('.seg [data-v="20"]');pg.click('[data-id=start]');pg.wait_for_selector('[data-q]',timeout=60000);W(300);tt=a.db('list','tests',{'order':'-created','limit':1})[0];Q=a.db('list','questions',{'where':{'id__in':tt['data']['qs']}});ty={}
for x in Q: ty[x['type']]=ty.get(x['type'],0)+1
print('types',ty,'requests',len(m.log()));t(len(Q)==20,'twenty questions '+str(len(Q)));t(len(ty)>=7,'many kinds');q=[json.dumps(x['body'],ensure_ascii=False) for x in m.log()];t(any('At least half of the questions must need reasoning' in x and 'main ideas of the whole document' in x for x in q),'test prompt knows the ideas');t(any('Answer each question using only the material' in x for x in q),'answers checked blind')
seen=set();n=0
while pg.query_selector('[data-q]') and n<22:
    k,v=answer(n%4!=1);(k in('mc','multi','match','apply') and k not in seen) and a.shot('s14_'+k);seen.add(k)
    if k in('mc','multi','tf','match','calc'): t((v=='1')==(n%4!=1),f'{k} marked')
    n+=1;pg.click('[data-id=next]');W(200)
pg.wait_for_selector('[data-score]');W(300);a.shot('s15');pg.click('[data-id=redo]');pg.wait_for_selector('[data-q]');t(True,'mistakes can be redone')
# ask
pg.click('[data-tab-to=ask]');W(500);a.shot('s16');pg.fill('.cmp textarea','Ana fikir ne?');pg.keyboard.press('Enter');pg.wait_for_selector('.msg.assistant .bb p',timeout=9000);W(900);a.shot('s17');pg.click('[data-tab-to=summary]');W(400);pg.click('[data-tab-to=ask]');W(500);t(pg.query_selector('.msg.assistant') is not None,'the chat is still there after switching tabs')
pg.click('.cmp [aria-label="Bağlam ekle"]');W(200);a.shot('s18');pg.keyboard.press('Escape');pg.click('[data-id=more]');W(200);a.shot('s19');t(len(pg.query_selector_all('.menu button'))==4 and len(pg.query_selector_all('.menu .lb'))==2 and len(pg.query_selector_all('.rail button'))==14,'one menu for the rest');pg.keyboard.press('Escape')
pg.click('[data-id=ptools]');W(200);a.shot('s20');pg.keyboard.press('Escape');pg.click('[data-id=pages]');W(500);a.shot('s21');t(not pg.is_visible('.pages'),'pages can be hidden');pg.click('[data-id=pages]');W(400)
pg.click('.rail [data-id=settings]');W(500);a.shot('s22');pg.click('[data-tab-to=read]') if pg.query_selector('[data-tab-to=read]') else a.nav('#/read/'+D,700);W(700);a.shot('s23')
t(not a.errs,'console '+str(a.errs[:4]));a.close();m.stop();t.end('simple')
