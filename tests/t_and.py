# The Android build in desktop Chromium with a simulated Java shell: every host call, phone and Fold sizes, touch.
import sys;sys.path.insert(0,'tests');from and_ import *;from el import T;import zipfile,sqlite3
t=T();a=And();pg=a.pg;L=pg.evaluate
def res(d,tool): return [r for r in a.db('list','results',{'where':{'doc':d,'cur':1}}) if r['tool']==tool]
def fin(n=90):
    for i in range(n*4):
        r=a.db('list','runs',{'order':'-created','limit':1})
        if r and r[0]['status'] not in('running','queued','waiting','new'): return r[0]
        time.sleep(.25)
    raise Exception('run '+str(r))
D=a.imp('digital_tr.pdf')['doc']['id'];TB=a.imp('tables.pdf')['doc']['id'];M=a.imp('math.pdf')['doc']['id'];SC=a.imp('scan_tr.pdf')['doc']['id'];t('dup' in a.imp('digital_tr.pdf'),'duplicate');a.go()
for i in(D,TB,M,SC): t(a.wait(i)['status']=='ready','ready')
t(len(a.db('list','tabs',{'where':{'doc':TB}}))==4,'tables');t(len(a.db('search','DURASYON',{'limit':9}))>0,'search');P=a.db('list','pages',{'where':{'doc':SC}});t(all(p['kind']=='ocr' and p['conf']>60 for p in P),'ocr '+str([p['conf'] for p in P]))
pg.wait_for_timeout(1500);t(a.state()['busy'][-1][0]=='','background notice ends '+str(a.state()['busy'][-2:]))
# no key, then key
a.nav('#/shred/'+D);pg.click('[data-id=go]');pg.wait_for_timeout(300);t(len(a.req('/log'))==0,'nothing sent without key')
a.nav('#/settings?g=ai');t('Android' in pg.inner_text('.tool') and 'Windows' not in pg.inner_text('.tool'),'wording');pg.fill('input[type=password]',KEY);pg.click('.tool .btn.pri');pg.wait_for_timeout(600);t(a.call('boot')['key']==True,'key saved');t(KEY not in pg.content() and not a.ev("k=>Object.values(localStorage).join().includes(k)",KEY),'key not in page')
pg.click('text=Bağlantıyı dene');pg.wait_for_timeout(800);t('model kullanılabilir' in pg.inner_text('#layer'),'connection test')
# summary run
a.req('/ctl',{'slow':250});a.nav('#/summary/'+D);pg.click('[data-id=go]');pg.wait_for_timeout(300);pg.query_selector('.dlg [data-id=ok]') and pg.click('.dlg [data-id=ok]');r=fin();a.req('/ctl',{'slow':0});t(r['status']=='done','run '+r['status']);t(len(res(D,'summary'))==1 and len(res(D,'ideas'))==1,'summary and ideas stored');a.nav('#/summary/'+D,900);a.shot('q1')
pg.wait_for_timeout(1000);b=a.state()['busy'];t(any('zet' in x[0] for x in b) and b[-1][0]=='','notice during AI run '+str(b[-4:]))
# citation, flip, back gesture
a.ev("()=>bridge.call('set','layout','tool')");a.nav('#/summary/'+D,700);pg.tap('.pgs .cit >> nth=2');pg.wait_for_timeout(900);t('#/read/' in pg.url and pg.query_selector('.hl.cite') is not None,'citation opens the page');a.shot('q2');pg.tap('[data-tab-to=summary]');pg.wait_for_timeout(500);t('#/summary/' in pg.url,'flip back');t(a.ev('()=>__back()')==True,'back 1');pg.wait_for_timeout(500);t('#/read/' in pg.url,'back goes one step');a.ev("()=>bridge.call('set','layout',null)")
pg.tap('[data-id=more]');pg.wait_for_timeout(300);t(pg.query_selector('.menu') is not None,'more menu opens');pg.tap('.menu button:has-text("Ayarlar")');pg.wait_for_timeout(500);t('#/settings' in pg.url,'menu navigates');a.nav('#/summary/'+D,600)
pg.tap('[data-id=more]');pg.tap('.menu button:has-text("Uygulamada ara")');pg.wait_for_timeout(300);t(pg.query_selector('.pal') is not None,'search opens');t(a.ev('()=>__back()') and not pg.query_selector('.pal'),'back closes the dialog')
for k in('summary','test','ask','read'): pg.tap(f'[data-tab-to={k}]') if k!='ask' else (pg.tap('[data-id=ai]'),pg.wait_for_timeout(700),pg.tap('[data-id=aibig]'));pg.wait_for_timeout(500);t(f'#/{k}/' in pg.url,'tab '+k);a.shot('q_'+k)
pg.tap('[data-id=home]');pg.wait_for_timeout(500);t('#/home' in pg.url,'home');a.shot('q_home')
# selection by touch
a.nav('#/read/'+D,1300);a.ev("()=>{const s=[...document.querySelectorAll('.textLayer span')].filter(e=>e.textContent.length>30)[1];const r=document.createRange();r.selectNodeContents(s);getSelection().removeAllRanges();getSelection().addRange(r)}");pg.wait_for_timeout(700);t(pg.query_selector('.selm') is not None,'selection menu');a.shot('q3');pg.tap('.selm [data-hl=g]');pg.wait_for_timeout(500);t(len(a.db('list','marks',{'where':{'doc':D}}))==1,'highlight');
# pinch
c=pg.context.new_cdp_session(pg);k0=a.ev("()=>document.querySelector('.pgv').offsetWidth");tp=lambda ty,d:c.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[] if ty=='touchEnd' else [{'x':200-d,'y':400,'id':1},{'x':200+d,'y':400,'id':2}]});tp('touchStart',40)
for d in range(45,100,5): tp('touchMove',d);pg.wait_for_timeout(15)
tp('touchEnd',0);pg.wait_for_timeout(700);k1=a.ev("()=>document.querySelector('.pgv').offsetWidth");t(k1>k0*1.7,f'pinch {k0} {k1}');a.shot('q4')
# rectangle and AI question
a.nav('#/read/'+TB,1200);a.nav('#/ask/'+D,700);pg.fill('.cmp textarea','Durasyon nedir?');pg.tap('.cmp [data-id=send]');pg.wait_for_selector('.msg.assistant .cit',timeout=9000);t(True,'chat');a.shot('q5')
a.nav('#/test/'+D,600);pg.tap('.seg [data-v="10"]');pg.tap('[data-id=start]');pg.wait_for_selector('[data-q]',timeout=30000);pg.wait_for_timeout(300);a.shot('q6');t(a.ev('()=>__back()'),'back leaves the test');pg.wait_for_timeout(500);t(pg.query_selector('[data-id=resume]') is not None,'unfinished test can be continued')
# speech, export, anki, print, clipboard
a.nav('#/summary/'+D,700)
for f in('docx','xlsx','md','html'): a.ev("f=>__shTest.report(f)",f)
sv=a.state()['saved'];t(len(sv)==4,'exports '+str(sv));z=zipfile.ZipFile(a.data+'/'+[x for x in sv if x.endswith('docx')][0]);t(z.testzip() is None and 'word/document.xml' in z.namelist(),'word file');a.ev("()=>__shTest.report('pdf')");t('KaTeX' in open(a.data+'/print.html').read() or os.path.getsize(a.data+'/print.html')>2000,'print page')
a.db('put','cards',{'id':'c1','doc':D,'front':'Soru $x^2$','back':'Yanıt','due':0,'ivl':0,'ease':2.5,'reps':0,'lapses':0,'created':1,'meta':{}});a.call('apkg',{'name':'x.apkg'},'Shredder',[{'front':'Soru $x^2$','back':'Yanıt','src':'s.1'}]);z=zipfile.ZipFile(a.data+'/x.apkg');open('/tmp/c.anki2','wb').write(z.read('collection.anki2'));q=sqlite3.connect('/tmp/c.anki2');t(q.execute('select flds,csum from notes').fetchone()[0].startswith('Soru \\(x^2\\)') and q.execute('pragma integrity_check').fetchone()[0]=='ok','anki');import hashlib;t(q.execute('select csum from notes').fetchone()[0]==int(hashlib.sha1('Soru \\(x^2\\)'.encode()).hexdigest()[:8],16),'anki checksum')
a.ev("async()=>{const l=await import('/app.js').catch(()=>0)}")
# offline
a.call('set','offline',True);n=len(a.req('/log'));x=a.call('ai','z1',{'body':{'model':'claude-haiku-5-5','max_tokens':9,'messages':[{'role':'user','content':'x'}]},'meta':{'docs':[]}});t(x['e']['code']=='offline' and len(a.req('/log'))==n,'offline');a.call('set','offline',None)
# errors and retry
a.req('/ctl',{'fail':2,'code':529});x=a.call('ai','z2',{'body':{'model':'claude-haiku-5-5','max_tokens':9,'messages':[{'role':'user','content':'x'}]},'meta':{'docs':[]}});t('r' in x,'overload retried');a.req('/ctl',{'fail':1,'code':401,'msg':'bad '+KEY});x=a.call('ai','z3',{'body':{'model':'claude-haiku-5-5','max_tokens':9,'messages':[{'role':'user','content':'x'}]},'meta':{'docs':[]}});t(x['e']['code']=='auth' and KEY not in json.dumps(x),'key hidden in errors')
# mirror, backup, restore, lost web store
a.call('backup');q=sqlite3.connect(a.data+'/backup.db');t(q.execute('pragma integrity_check').fetchone()[0]=='ok' and q.execute('select count(*) from docs').fetchone()[0]==4,'backup database');st=a.call('info')['stats'];a.call('purge',SC);t(a.call('info')['stats']['docs']==3,'purge')
a.nav('#/settings?g=storage',500);pg.click('[data-id=restore]');pg.wait_for_selector('[data-id=do-restore]');a.shot('q7');pg.click('[data-id=do-restore]');pg.wait_for_timeout(1500);pg.wait_for_selector('body[data-ready="1"]');s2=a.call('info')['stats'];t({k:v for k,v in s2.items() if k!='bytes'}=={k:v for k,v in st.items() if k!='bytes'},'restore brings everything back '+str(s2))
a.db('put','notes',{'id':'nn','doc':D,'title':'Ayna','html':'<p>ayna notu</p>','created':1,'updated':1,'meta':{}});a.ev("()=>__n('hide')");pg.wait_for_timeout(1500);t(sqlite3.connect(a.data+'/mirror.db').execute("select title from notes where id='nn'").fetchone()==('Ayna',),'mirror written')
a.close();shutil.rmtree('/tmp/and/profile');a=And(keep=True);pg=a.pg;t(a.db('get','notes','nn') is not None and a.call('info')['stats']['docs']==4,'library recovered from the mirror');t(a.call('boot')['key'],'key kept')
E1=[e for e in a.errs if not __import__('re').search('404|Estimating|too small|cannot be rec',e)];t(not E1,'console '+str(E1[:4]))
a.close();t.end('android web')
