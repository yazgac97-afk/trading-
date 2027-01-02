# Chat, tests, cards, notes, export, backup, layouts.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *;import sqlite3,zipfile,shutil as sh
t=T();m=Mock();ENV={'SHREDDER_API_BASE':'http://127.0.0.1:8123'};a=App('/tmp/sr',port=9342,env=ENV);pg=a.pg;OUT='/tmp/srout';sh.rmtree(OUT,ignore_errors=True);os.makedirs(OUT)
def imp(f): return a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/'+f)
ids={f:imp(f) for f in ['digital_tr.pdf','tables.pdf','math.pdf']};a.ev("k=>bridge.call('keySet',k)",KEY)
def reload(): pg.reload();pg.wait_for_selector('body[data-ready="1"]')
reload();[a.wait(f) for f in ids];D=ids['digital_tr.pdf'];TB=ids['tables.pdf'];W=pg.wait_for_timeout
def last(): return [q['body'] for q in m.log() if q['body']][-1]
def idle(n=60):
    q=0
    for i in range(n*10):
        q=0 if pg.query_selector('[data-id=stop]') else q+1
        if q>=5: return
        W(100)
# chat
a.nav('#/ask/'+D,600);pg.fill('.cmp:not(.talk .cmp) textarea','Ana argüman ne?');pg.keyboard.press('Enter');W(400);idle();W(300);B=last();t(len(B['system'])==2 and B['system'][1].get('cache_control') and '<material' in B['system'][1]['text'],'whole document cached in chat');t(pg.query_selector('.msg.assistant .cit') is not None,'chat citation');t(pg.query_selector('.msg.assistant .katex') is not None,'chat formula');t('[D:' not in pg.inner_text('.msgs'),'no raw markers');a.shot('r_chat')
pg.click('.msg.assistant button[aria-label="Yeniden üret"]');W(300);idle();W(300);t('2/2' in pg.inner_text('.msgs'),'regenerate branch');pg.click('button[aria-label="Önceki dal"]');W(200);t('1/2' in pg.inner_text('.msgs'),'switch branch')
pg.click('.msg.user button[aria-label="Düzenle ve yeniden gönder"]');pg.fill('.msg.user textarea','Peki riskler?');pg.click('.msg.user button:has-text("Gönder")');W(300);idle();W(300);t('Peki riskler?' in pg.inner_text('.msgs') and '2/2' in pg.inner_text('.msgs'),'edit makes a branch')
m.ctl(slow=300,chunks=10,noneed=1);pg.fill('.cmp:not(.talk .cmp) textarea','Uzun anlat');pg.keyboard.press('Enter');pg.wait_for_selector('.msg .bb.cur p',timeout=15000);W(300);pg.click('[data-id=stop]');W(500);t('Durduruldu' in pg.inner_text('.msgs'),'stop');t(pg.query_selector('button:has-text("Devam et")') is not None,'continue offered');m.ctl(slow=0,noneed=0)
# inline question about a part of the answer
e=pg.query_selector_all('.msg.assistant .bb p')[0];r=e.bounding_box();pg.mouse.move(r['x']+16,r['y']+9);pg.mouse.down();pg.mouse.move(r['x']+190,r['y']+9,steps=6);pg.mouse.up();W(300);t(pg.query_selector('.selm input') is not None,'answer selection menu');pg.fill('.selm input','Bu ne demek?');pg.keyboard.press('Enter');W(1500);t(pg.query_selector('.inl') is not None and 'Bu ne demek?' in pg.inner_text('.inl'),'inline reply');a.shot('r_inline')
# web chip
pg.click('.cmp button[aria-label="Bağlam ekle"]');pg.click('.menu button:has-text("Her soruda internette ara")');pg.fill('.cmp:not(.talk .cmp) textarea','Güncel faiz?');pg.keyboard.press('Enter');W(600);idle();W(300);w=[q['body'] for q in m.log() if q['body'] and q['body'].get('tools')];t(w and '<material' not in json.dumps(w[-1]),'chat web question only');t('<web_findings>' in json.dumps(last()),'findings used')
# history
pg.click('[data-id=hist]');W(300);pg.fill('.dlg input','riskler');W(500);t(len(pg.query_selector_all('.dlg .tl'))==1,'search chats');pg.click('.dlg button[aria-label="Adını değiştir"]');pg.fill('.scr:last-child .dlg input','Tahvil sohbeti');pg.click('.scr:last-child [data-id=ok]');W(300);t('Tahvil sohbeti' in pg.inner_text('.dlg'),'rename chat');pg.keyboard.press('Escape');reload();t(a.db('count','msgs')>=8,'chat saved')
# quick panel attached to the page
a.nav('#/read/'+D,900);pg.keyboard.press('Control+j');W(600);t(pg.is_visible('.aip'),'shortcut opens the panel');pg.keyboard.press('Control+j');a.nav('#/ask/'+D,700);pg.click('[data-id=newchat]');W(400);pg.click('.cmp button[aria-label="Bağlam ekle"]');pg.click('.menu button:has-text("Bu sayfa")');W(200);t(pg.query_selector('.cmp [data-chip=page]') is not None,'page chip');pg.fill('.cmp:not(.talk .cmp) textarea','Bu sayfa ne diyor?');pg.keyboard.press('Enter');W(600);idle();W(300);t('p2]' not in json.dumps(last()['messages']) and len(last()['system'])==1,'only page 1 sent')

# image area question
a.nav('#/read/'+D,700);a.pt('Alan seç ve sor');W(200);r=pg.query_selector('.pgv').bounding_box();pg.mouse.move(r['x']+80,r['y']+200);pg.mouse.down();pg.mouse.move(r['x']+500,r['y']+330,steps=6);pg.mouse.up();W(600);pg.click('[data-sel=ask]');W(500);pg.fill('.cmp:not(.talk .cmp) textarea','Bu ne?');pg.keyboard.press('Enter');W(600);idle();t(any(c['type']=='image' for c in last()['messages'][-1]['content']),'drawn area sent as image');t('<material' in json.dumps(last()['messages'][-1]),'and as text');t(pg.query_selector('[data-id=drawdone]') is None,'drawing ends after asking')
# ---- tests, local
def start(types,n=6,ai=False,**k):
    a.nav('#/test/'+k.get('doc',D)+'?t=more',500);pg.click('[data-mode=%s]'%k.get('mode','practice'));W(120)
    s=pg.query_selector('button[aria-label="AI ile soru yaz"]');
    if (s.get_attribute('aria-checked')=='true')!=ai: s.click();W(120)
    for b in [x.get_attribute('data-qt') for x in pg.query_selector_all('[data-qt].on')]: pg.click(f'[data-qt={b}]')
    for b in types: pg.click(f'[data-qt={b}]')
    pg.fill('.tool input[data-n]',str(n));
    if k.get('only'): pg.select_option('.dials select >> nth=1',k['only'])
    pg.click('[data-id=start]')
    try: pg.wait_for_selector('[data-q]',timeout=9000)
    except Exception: a.shot('dbg');print('NOQ',json.dumps(last()['messages'],ensure_ascii=False)[:3000]);print('NOQ',types,pg.inner_text('#layer'),a.errs,flush=True);raise
    W(150)
def cur(): return a.db('get','questions',pg.query_selector('[data-q]').get_attribute('data-q'))
n0=len(m.log());start(['mc','tf','gap','error'],8)
seenT=set();good=0
for i in range(8):
    if not pg.query_selector('[data-q]'): break
    q=cur();d=q['data'];seenT.add(q['type']);right=i%2==0
    if q['type']=='mc': pg.click('[data-o="%d"]'%(d['opts'].index(d['ans']) if right else (d['opts'].index(d['ans'])+1)%4))
    elif q['type']=='tf': pg.click('[data-o="%d"]'%((0 if d['ans'] else 1) if right else (1 if d['ans'] else 0)))
    else: pg.fill('[data-ans-in]',d['ans'] if right else 'yanlış 99999');pg.click('[data-id=answer]')
    pg.wait_for_selector('[data-verdict]',timeout=8000);v=pg.query_selector('[data-verdict]').get_attribute('data-verdict');t((v=='1')==right,f'mark {q["type"]} {d["ans"]} right={right}')
    if i==1: a.shot('r_wrong');W(1300);t(pg.query_selector('[data-verdict]') is not None,'waits for Next after a wrong answer')
    t(d['src']['p']>0 and pg.query_selector('.src .cit') is not None,'question has its page');pg.click('[data-id=next]');W(300)
W(400);sc=pg.query_selector('[data-score]');t(sc is not None and abs(float(sc.get_attribute('data-score'))-.5)<.01,'score '+str(sc and sc.get_attribute('data-score')));t(len(m.log())==n0,'local test makes no request');a.shot('r_result');t(len(seenT)>=3,'types '+str(seenT))
qs=a.db('list','questions',{});t(len({q['atom'] for q in qs})==len(qs),'no passage asked twice')
start(['table'],3,doc=TB);q=cur();pg.fill('[data-ans-in]',q['data']['ans']);pg.click('[data-id=answer]');pg.wait_for_selector('[data-verdict="1"]');t(pg.query_selector('table.t') is not None,'table shown with its question')
# ---- tests, AI: all fifteen types
ALL=['mc','tf','gap','short','essay','calc','match','order','error','table','arg','hidden','conseq','apply','explain'];got={}
for grp in (ALL[:5],ALL[5:10],ALL[10:]):
    start(grp,5,ai=True,only='all')
    for i in range(5):
        if not pg.query_selector('[data-q]'): break
        q=cur();d=q['data'];k=q['type']
        if k=='mc': pg.click('[data-o="%d"]'%d['opts'].index(d['ans']))
        elif k=='tf': pg.click('[data-o="0"]')
        elif k=='calc':
            tt=[x for x in a.db('list','tests',{'order':'-created','limit':1})][0];y=tt['data']['calc'][q['id']]['value'];pg.fill('[data-ans-in]',('%.2f'%y).replace('.',','));pg.click('[data-id=answer]')
        elif k=='match':
            for j,x in enumerate(pg.query_selector_all('.tool select')): x.select_option(d['pairs'][j]['b'])
            pg.click('[data-id=answer]')
        elif k=='order':
            for _ in range(12):
                now=[x.inner_text().strip() for x in pg.query_selector_all('.tl .gr')];bad=[j for j in range(len(now)-1) if d['items'].index(now[j])>d['items'].index(now[j+1])]
                if not bad: break
                pg.query_selector_all('button[aria-label="Aşağı"]')[bad[0]].click();W(60)
            pg.click('[data-id=answer]')
        elif k in('gap','table'): pg.fill('[data-ans-in]',str(d['ans']));pg.click('[data-id=answer]')
        else: pg.fill('[data-ans-in]','Kendi cümlelerimle anlatıyorum: ana fikir budur.');pg.click('[data-id=answer]')
        pg.wait_for_selector('[data-verdict]',timeout=9000);got[k]=pg.query_selector('[data-verdict]').inner_text()
        if k=='short': a.shot('r_open');pg.click('.src summary:has-text("Nasıl")');pg.click('button:has-text("Nota itiraz et")');pg.fill('.dlg textarea','itiraz: nedeni yazdım');pg.click('.dlg [data-id=ok]');W(900);t('8 / 10' in pg.inner_text('.tool'),'contest the mark')
        pg.click('[data-id=next]');W(250)
t(set(got)>=set(ALL),'all question types '+str(set(ALL)-set(got)));t(all('Doğru' in got[k] for k in('mc','tf','gap','calc','match','order') if k in got),'closed types marked right '+str(got))
m.ctl(badq=True);start(['mc'],6,ai=True,only='all');n=a.db('list','tests',{'order':'-created','limit':1})[0];Qs=a.db('list','questions',{'where':{'id__in':n['data']['qs']}});t(all(q['data']['ans'] in q['data']['opts'] for q in Qs),'questions without a valid answer are dropped');m.ctl(badq=False)
# exam
a.nav('#/settings',200);start(['mc'],3,ai=True,mode='exam',only='all');t(':' in pg.inner_text('.ph'),'timer');t(pg.query_selector('button:has-text("İpucu")') is None,'no hints in the exam');pg.click('[data-o="0"]');pg.click('[data-id=next]');W(300);t(pg.query_selector('[data-verdict]') is None,'no answers during the exam');pg.click('[data-id=finish]');W(200);pg.click('.dlg [data-id=ok]');pg.wait_for_selector('[data-score]')
# modes
for k in('socratic','oral','debate'):
    a.nav('#/test/'+D+'?t=more',400);pg.click(f'[data-mode={k}]');pg.click('[data-id=start]');W(400);pg.click('.tool [data-id=send]');W(500);idle();W(200);t(pg.query_selector('.tool .msg.assistant') is not None,'mode '+k)
t('opposite' in json.dumps(last()) ,'debate prompt')
a.nav('#/test/'+D+'?t=more',400);pg.click('[data-mode=teach]');W(700);t('#/tell' in a.ev('()=>location.hash'),'the old way in leads to the new section');pg.fill('.tta','Tahvil fiyatı ile faiz ters yönde hareket eder çünkü iskonto oranı artar.');pg.click('[data-id=tgo]');pg.wait_for_selector('.tent .tellout',timeout=20000);t('Eksik kalanlar' in pg.inner_text('.tool'),'teach back');a.shot('r_teach')
# cards
a.nav('#/test/'+D+'?t=more',400);pg.click('[data-mode=cards]');W(200);pg.click('button:has-text("Belgeden kart üret")');W(900);n=a.db('count','cards');t(n>3,'cards made '+str(n));a.nav('#/test/'+D+'?t=cards',600);pg.keyboard.press('Space');W(150);t(pg.query_selector('[data-back]') is not None,'flip');a.shot('r_card');pg.click('[data-id=g2]');W(200);c=[x for x in a.db('list','cards',{}) if x['reps']==1];t(len(c)==1 and c[0]['ivl']==1 and c[0]['due']>time.time()*1000,'schedule');a.nav('#/test/'+D+'?t=know',500);t('%' in pg.inner_text('.tool'),'knowledge');a.shot('r_know')
# ---- notes
a.nav('#/notes/'+D+'?new=1',600);pg.keyboard.type('Başlangıç ');pg.keyboard.press('/');W(250);t(pg.query_selector('.menu') is not None,'slash menu');pg.click('.menu button:has-text("Formül")');W(250);pg.fill('[data-id=mtex]','\\frac{a}{b}');pg.click('[data-id=mok]');W(400);t(pg.query_selector('.note .math .katex') is not None,'formula in note');pg.keyboard.type(' son ');pg.click('.ph button[aria-label="İşlemler"]') if 0 else None
pg.click('button[aria-label^="Ekle: tablo"]');pg.click('.menu button:has-text("Tablo")');W(200);pg.locator('.tgd i').nth(18).click();W(200);pg.keyboard.type('x');pg.click('button[aria-label="Yapılacak (kutucuk)"]');W(1100);N=a.db('list','notes',{'order':'-updated'})[0];t('data-tex="\\frac{a}{b}"' in N['html'] and '<table' in N['html'] and 'katex' not in N['html'],'note stored clean '+N['html'][:200]);a.shot('r_note')
a.ev("n=>bridge.call('db','put','notes',n)",{**N,'html':N['html']+'<img src=x onerror="window.__x=1"><script>window.__x=2</script>'});a.nav('#/notes/'+D+'?n='+N['id'],600);t(a.ev("window.__x")is None and 'onerror' not in pg.inner_html('.note'),'note HTML is cleaned')
# ---- run something to export
a.nav('#/shred/'+D+'?tool=args',400);pg.click('[data-id=go]');W(2500);a.nav('#/shred/'+ids['math.pdf']+'?tool=formulas',400);pg.click('[data-id=go]');W(2000);a.nav('#/shred/'+D+'?tool=summary',400);pg.click('[data-id=go]');W(2500)
a.nav('#/shred/'+ids['math.pdf']+'?v=res',600);pg.click('button:has-text("Kaydırıcılar")');W(400);t('95,238' in pg.inner_text('.dlg [data-out]'),'formula lab '+pg.inner_text('.dlg [data-out]'));pg.fill('.dlg input[type=number]','210');W(200);t('200' in pg.inner_text('.dlg [data-out]'),'slider value');a.shot('r_lab');pg.keyboard.press('Escape')
pg.evaluate("""async o=>{const m=await import('/app.js').catch(()=>0)}""",1)
# export through the real dialog; the test build writes to the given path
a.ev("p=>{window.__exp=p}",OUT)
def export(fmt):
    p=f'{OUT}/r.{fmt}';a.ev("([f,p])=>window.__shTest.report(f,p)",[fmt,p]);return p
for f in('md','html','pdf','docx','xlsx'): p=export(f);t(os.path.exists(p) and os.path.getsize(p)>800,'export '+f)
import docx,openpyxl;d=docx.Document(OUT+'/r.docx');tx='\n'.join(p.text for p in d.paragraphs);t('Tahvil' in tx and len(d.tables)>=1,'Word opens');dx=zipfile.ZipFile(OUT+'/r.docx').read('word/document.xml').decode();t('<m:f>' in dx,'Word has real fractions')
md=open(OUT+'/r.md').read();t('s.1' in md and '# ' in md,'Markdown citations');subprocess.run(['pdftotext',OUT+'/r.pdf',OUT+'/r.txt']);t('Tahvil' in open(OUT+'/r.txt').read(),'PDF text')
for f in('xlsx','csv','md','tex','png'): p=f'{OUT}/t.{f}';a.ev("([f,p,d])=>window.__shTest.tables(f,p,d)",[f,p,TB]);t(os.path.exists(p) and os.path.getsize(p)>100,'table export '+f)
wb=openpyxl.load_workbook(OUT+'/t.xlsx');ws=wb.worksheets[0];t(ws['B2'].value==1234.5 and isinstance(ws['B2'].value,float),'Excel real numbers '+str(ws['B2'].value));t(wb.worksheets[2].merged_cells.ranges,'merged cells kept')
a.ev("([p,d])=>window.__shTest.anki(d,p)",[OUT+'/c.apkg',D]);z=zipfile.ZipFile(OUT+'/c.apkg');z.extract('collection.anki2',OUT);c=sqlite3.connect(OUT+'/collection.anki2');t(c.execute('select count(*) from notes').fetchone()[0]==c.execute('select count(*) from cards').fetchone()[0]>3,'Anki package')
# listen: no voices on this machine, so the message is what we can check
# ---- layouts and second window
a.nav('#/summary/'+D,700)
for k,v in(('sec',False),('side',True)): pg.click(f'[data-view={k}]');W(500);t(pg.is_visible('.pages')==v and pg.is_visible('.tool'),'layout '+k)
a.ev("()=>bridge.call('set','layout','stack')");a.nav('#/summary/'+D,600);t(pg.query_selector('.body.stack') is not None,'layout stack');a.ev("()=>bridge.call('set','layout',null)");a.nav('#/summary/'+D,600)
r=pg.query_selector('.body>.div').bounding_box();pg.mouse.move(r['x']+2,r['y']+300);pg.mouse.down();pg.mouse.move(r['x']+160,r['y']+300,steps=5);pg.mouse.up();W(500);s1=a.db('get','settings','split')['v'];t(s1>55,'divider remembered '+str(s1))
pg.click('[data-id=more]');pg.click('.menu button:has-text("Ayrı pencerede")');W(1800);pp=[p for c in a.b.contexts for p in c.pages if 'tool=1' in p.url];t(len(pp)==1,'second window')
if pp:
    q=pp[0];q.wait_for_selector('.rd .cit');q.screenshot(path='tests/out/r_win2.png');cs=q.query_selector_all('.rd .cit[data-p]');cs[-1].click();W(900);t(pg.query_selector('.pgv .hl.cite') is not None,'citation in the second window moves the pages');pg.click('.rail [data-tab-to=study]');W(900);hh=q.evaluate('location.hash');t(any(k in hh for k in ('arguments','numbers','tables','map','visual','shred')),'menu drives the second window '+hh)
pg.click('[data-id=more]');pg.click('.menu button:has-text("Tek pencereye")');W(700);t(len([p for c in a.b.contexts for p in c.pages if 'tool=1' in p.url])==0,'second window closes')
# linked scrolling
a.ev("()=>bridge.call('set','linkScroll',true)");a.nav('#/summary/'+D,700);pg.evaluate("()=>{const s=document.querySelector('.rs');s.scrollTop=s.scrollHeight}");W(900);v=pg.evaluate("()=>{const t=document.querySelector('.tool').getBoundingClientRect();const c=[...document.querySelectorAll('.tool .cit[data-p]')].find(x=>x.getBoundingClientRect().top>t.top);return c&&c.dataset.p}");t(v in('2','1'),'linked scroll '+str(v));a.ev("()=>bridge.call('set','linkScroll',null)")
# ---- backup, restore
b=OUT+'/b.shredder';r=a.ev("p=>bridge.call('backup',{path:p})",b);z=zipfile.ZipFile(b);t(z.testzip() is None and r['files']==3 and KEY.encode() not in open(b,'rb').read(),'backup file');z.extract('shredder.db',OUT);t(KEY.encode() not in open(OUT+'/shredder.db','rb').read(),'no key in the backup')
n1={k:a.db('count',k) for k in('docs','notes','cards','results','msgs')};a.db('del','notes',{'created__gt':0});x=a.ev("p=>bridge.call('backupPick',{path:p})",b);t(x['info']['stats']['docs']==3,'backup preview');a.ev("p=>bridge.call('restore',p)",b);reload();t(n1=={k:a.db('count',k) for k in n1},'restore brings everything back');a.nav('#/read/'+D,900);t(pg.query_selector('.pgv canvas') is not None,'restored PDF opens')
open(OUT+'/bad.shredder','wb').write(b'nope');e=a.ev("p=>bridge.call('backupPick',{path:p}).catch(e=>e.message)",OUT+'/bad.shredder');t('NOT_BACKUP' in e,'bad backup refused')
# trash
a.nav('#/library',500);pg.click(f'[data-doc="{TB}"] button[aria-label="Diğer"]');pg.click('.menu button:has-text("Çöpe at")');W(500);t(pg.query_selector(f'[data-doc="{TB}"]') is None,'to trash');a.nav('#/library?trash=1',500);pg.click('button:has-text("Kalıcı sil")');W(200);pg.click('.dlg [data-id=ok]');W(600);t(a.db('count','atoms',{'doc':TB})==0 and a.db('count','docs')==2,'deleted for good')
t(not [e for e in a.errs if 'inline event handler' not in e],'console '+str(a.errs[:5]));a.close();m.stop();t.end('rest')
