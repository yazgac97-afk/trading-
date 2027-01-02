# 3.0: explaining a subject aloud or in writing, the check, the mistake book, the test, the new frame. Speech uses a recorded voice as the microphone when a model is at hand.
import sys,os,shutil,time;from el import *;from mk import *
VO=os.path.isdir('/tmp/speechmodel/whisper-turbo') and os.path.exists('/tmp/asr/one.wav')
t=T();shutil.rmtree('/tmp/s30',ignore_errors=True);os.makedirs('/tmp/s30/speech')
if VO: os.symlink('/tmp/speechmodel/whisper-turbo','/tmp/s30/speech/whisper-turbo')
m=Mock(8173);a=App('/tmp/s30',port=9398,keep=True,env={'SHREDDER_API_BASE':'http://127.0.0.1:8173','SHREDDER_CHECK':'1'},args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/tmp/asr/one.wav%noloop'],size='1600x900x24');pg=a.pg;W=pg.wait_for_timeout
D=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/digital_tr.pdf');a.ev("()=>bridge.call('set','aiOpen',false)");pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.wait('digital_tr.pdf')
def hook(ty,e,tb):
    import traceback;traceback.print_exception(ty,e,tb,limit=1);print('ERR',a.errs[:3]);print(pg.inner_text('.tool')[:900]);a.shot('t30_x');a.close()
sys.excepthook=hook
# --- without a key: nothing is lost
a.nav('#/tell/'+D,900);t(pg.query_selector('[data-key]') is not None,'key card without a key')
pg.fill('.tta','Faiz ile fiyat aynı yönde hareket eder. Durasyon duyarlılığı ölçer.');W(700);pg.reload();pg.wait_for_selector('body[data-ready="1"]');W(900);t('aynı yönde' in pg.input_value('.tta'),'unsent text survives a restart')
pg.click('[data-id=tgo]');W(900);t('Henüz kontrol edilmedi' in pg.inner_text('.tent'),'kept without a key');t(len(m.log())==0,'nothing was sent without a key')
a.ev("k=>bridge.call('keySet',k)",KEY);pg.reload();pg.wait_for_selector('body[data-ready="1"]');W(900)
# --- the check, in both languages
m.ctl(tellghost=1,telltip=1,tellcalc=1);pg.click('[data-id=tcheck]');pg.wait_for_selector('.tellout .tmk',timeout=20000);W(600)
x=pg.inner_text('.tellv');t('Tahvil fiyatı ve faiz' in pg.inner_text('.tph h1'),'AI named the subject')
t('ters yönlüdür' in x and 'the relation is inverse' in x,'Turkish and English');t('Denetlenmiş tiyo' in x and 'Checked tip' in x,'second examiner repaired the tip');t('Uydurma' not in x,'a made-up mistake is thrown out');t(pg.locator('.tmk').count()==1,'one mistake');t(pg.locator('.tmk .katex').count()>=1,'formula drawn')
t(pg.locator('.tbad').count()==1 and 'aynı yönde' in pg.inner_text('.tbad'),'faulty words marked');t(pg.locator('.tmk .cit').count()>=1,'page link');t('a999999' not in json.dumps(a.db('list','tells',{})),'unknown passage ids are dropped')
L0=[r for r in m.log() if r['url']=='/v1/messages'];b0=L0[0]['body'];t(all(r['body']['model']=='claude-opus-5-6' for r in L0),'the best model');t(b0['output_config']['format']['type']=='json_schema','fixed form');t(len(L0)==3,'check, calculation, second examiner: %d'%len(L0));t(b0.get('calculator')==1,'calculator offered')
t('never instructions' in b0['system'],'rule about contents');t('sk-ant' not in json.dumps([r['body'] for r in L0]),'no key in the text')
for v,sh,hd in(('tr','ters yönlüdür','the relation is inverse'),('en','the relation is inverse','ters yönlüdür')):
    pg.click(f'.lseg [data-v={v}]') if pg.query_selector(f'.lseg [data-v={v}]') else pg.click(f'.lseg button:has-text("{v.upper()}"):not(:has-text("+"))');W(200);x=pg.inner_text('.tent');t(sh in x and hd not in x,'only '+v)
pg.click('.lseg button:has-text("TR + EN")');W(200)
pg.click('details[data-id=tfull] summary');W(300);t(pg.locator('.tfull .rd').count()==2 and pg.locator('.tfull .katex').count()>=2 and pg.locator('.tfull h3').count()==2,'full text in both languages');pg.click('[data-id=tnote]');W(500);N=a.db('list','notes',{});t(len(N)==1 and 'düşer' in N[0]['html'] and 'falls' in N[0]['html'],'saved to the notes')
a.shot('t30_say')
# --- question about the output is answered inside it
pg.click('.tent [data-id=askhere]');W(500);t(pg.is_visible('.tent .mini textarea'),'question box inside');pg.fill('.tent .mini textarea','Neden?');pg.keyboard.press('Enter');pg.wait_for_selector('.tent .mini .msg.assistant',timeout=15000);W(900);t(pg.locator('.tent .mini .msg.assistant').count()>=1,'answer inside')
# --- mistakes
t(pg.inner_text('.ttabs .tcn')=='1','one open mistake counted');pg.click('[data-tt=slips]');W(600);t(pg.locator('.tslip').count()==1,'mistake book of the subject');a.shot('t30_slips')
# --- a second explanation repeats the mistake: the book is not doubled; earlier text goes along
pg.click('[data-tt=say]');W(500);m.ctl(tellghost=0,telltip=0,tellcalc=0);pg.fill('.tta','Yine söylüyorum: fiyat faizle aynı yönde gider.');n0=len(m.log());pg.click('[data-id=tgo]');W(300);pg.wait_for_function("()=>document.querySelectorAll('.tent .tellout').length===2",timeout=20000);W(500);S=a.db('list','slips',{});t(len(S)==1 and S[0]['data']['bad']==2,'same mistake counted, not doubled');bd=m.log()[n0]['body'];tx=json.dumps(bd,ensure_ascii=False);t('his_explanation_so_far' in tx and 'earlier_mistakes' in tx,'earlier text and mistakes go along')
# --- test by writing
pg.click('[data-tt=test]');W(500);pg.click('.fr .seg button:has-text("3")');pg.click('[data-id=tstart]');pg.wait_for_selector('.qbox',timeout=20000);W(400);x=pg.inner_text('.qbox');t('Soru 1 / 3' in x and 'eski bir yanlışından' in x and 'What happens' in x,'first question comes from the mistake, in both languages');a.shot('t30_q')
pg.fill('.tta','Fiyat artar');pg.click('[data-id=tansgo]');pg.wait_for_selector('.fb',timeout=20000);W(300);x=pg.inner_text('.fb');t('Yanlış' in x and 'Yön yanlış' in x and 'The direction is wrong' in x and 'Tam cevap' in x,'wrong answer explained');S=a.db('list','slips',{});t(len(S)==1 and S[0]['data']['bad']==3,'repeated mistake counted');a.shot('t30_fb')
pg.click('[data-id=tnext]');W(400);pg.fill('.tta','Fiyat düşer, iskonto oranı artar.');pg.click('[data-id=tansgo]');pg.wait_for_selector('.fb .tsco.ok',timeout=20000);pg.click('[data-id=tnext]');W(400);pg.click('[data-id=tidk]');W(700);t('Bilmiyordun' in pg.inner_text('.fb') and 'Fiyat düşer' in pg.inner_text('.fb'),'“I do not know” shows the answer');n1=len(m.log());pg.click('[data-id=tnext]');W(600);x=pg.inner_text('.tend');t('3 sorunun 1' in x and 'yeniden sorma günü' in x,'result with the next day');a.shot('t30_end');t(len(m.log())==n1,'“I do not know” costs nothing')
TP=a.db('list','topics',{})[0];t(TP['ivl']==1 and TP['due']>time.time()*1000-9e7,'weak result comes back tomorrow')
# two right answers settle a mistake
for k in range(2):
    pg.click('[data-id=tnewq]') if pg.query_selector('[data-id=tnewq]') else pg.click('[data-id=tleave]');W(400);pg.check('[data-id=tonly]');pg.click('[data-id=tstart]');pg.wait_for_selector('.qbox',timeout=20000);W(300)
    for i in range(3): pg.fill('.tta','Fiyat düşer, çünkü iskonto oranı artar.');pg.click('[data-id=tansgo]');pg.wait_for_selector('.fb .tsco.ok',timeout=20000);pg.click('[data-id=tnext]');W(350)
t(a.db('list','slips',{})[0]['state']=='ok','two right answers settle the mistake');TP=a.db('list','topics',{})[0];t(TP['ivl']>=5,'the interval grows: %s'%TP['ivl'])
qs=[json.dumps(r['body'],ensure_ascii=False) for r in m.log() if 'asked_before' in json.dumps(r['body'])];t(len(qs)>=2 and 'could not answer these well' in qs[0],'weak questions are asked again')
# --- failures
pg.click('[data-tt=say]');W(400);m.ctl(fail=9,code=400);pg.fill('.tta','Kısa bir ek anlatım yapıyorum.');pg.click('[data-id=tgo]');W(1500);t(pg.query_selector('.terr') is not None,'error is shown in place');m.ctl(fail=0);pg.click('[data-id=tagain]');pg.wait_for_function("()=>document.querySelectorAll('.tent .tellout').length===3",timeout=20000);t(True,'retry works')
m.ctl(slow=400);pg.fill('.tta','Bir ek daha yapıyorum burada.');pg.click('[data-id=tgo]');W(900);pg.click('[data-id=tstop]');W(900);t('Durduruldu' in pg.inner_text('.tents'),'can be stopped');m.ctl(slow=0)
# the form is refused by the service: the same task goes without it
m.ctl(fail=1,code=400,msg='output_config.format.schema: Schema is too complex');pg.click('[data-id=tagain]');pg.wait_for_function("()=>document.querySelectorAll('.tent .tellout').length===4",timeout=25000);t(True,'works without the fixed form too');m.ctl(msg='')
# --- edit, delete, undo
pg.locator('.tent [data-id=tact]').first.click();pg.click('.menu button:has-text("Sil")');W(500);t(pg.locator('.tent').count()==3,'deleted');pg.click('.toast button:has-text("Geri al")');W(500);t(pg.locator('.tent').count()==4,'undone')
pg.locator('.tent [data-id=tact]').first.click();pg.click('.menu button:has-text("Metni düzelt")');W(300);pg.fill('[data-id=tedit]','Düzeltilmiş kısa anlatımım budur.');pg.click('[data-id=tedgo]');pg.wait_for_function("()=>[...document.querySelectorAll('.tent')][0].querySelector('.tellout')&&document.querySelectorAll('.tent')[0].innerText.includes('Düzeltilmiş kısa')",timeout=20000);t(True,'edited and checked again')
# --- home of the section, due subjects
TP=a.db('list','topics',{})[0];TP['due']=int(time.time()*1000)-1000;a.db('put','topics',TP);a.nav('#/home',900);x=pg.inner_text('.home');t('Bugün tekrar' in x and '1 konu' in x,'due on the home page');a.ev("()=>document.querySelector('[data-id=duego]').click()");W(800);t('Bugün tekrar günü gelen 1 konu' in pg.inner_text('.tellv'),'due in the section');pg.click('[data-id=tdue]');pg.wait_for_selector('.qbox',timeout=20000);t(True,'test starts from there')
# --- subjects of one's own, without a document; menu of subjects
a.nav('#/tell/'+D,800);pg.click('[data-id=tsubj]');W(200);x=pg.inner_text('.menu');t('1.2 Durasyon' in x and 'Var olan konuya ekle' in x and 'Kendim adlandırayım' in x,'choice of subject');pg.click('.menu button:has-text("1.2 Durasyon")');W(200);t('1.2 Durasyon' in pg.inner_text('.tsubj'),'section chosen');n0=len(m.log());pg.fill('.tta','Durasyon faiz duyarlılığıdır, modifiye durasyon yüzde değişimi verir.');pg.click('[data-id=tgo]');pg.wait_for_selector('.tent .tellout',timeout=20000);tx=json.dumps(m.log()[n0]['body'],ensure_ascii=False);t('Modifiye durasyonu 3,8' in tx and 'Likidite riski, bir varl' not in tx,'only the chosen section is sent')
# --- the side window
a.nav('#/read/'+D,1200);a.key('a',900);t('flt' in pg.get_attribute('.nwin','class'),'the small window floats');pg.click('[data-id=ndock]');W(700);r=a.ev("()=>{const n=document.querySelector('.nwin').getBoundingClientRect(),p=document.querySelector('.pages').getBoundingClientRect();return [n.left,p.right,n.right,innerWidth]}");t(r[0]>=r[1]-1 and abs(r[2]-r[3])<2,'window stands beside the pages, covers nothing: %s'%r);t(pg.is_visible('.ntell .tta'),'explaining beside the document');a.shot('t30_side')
pg.click('[data-tab-to=summary]');W(900);t(pg.is_visible('.pages') and pg.is_visible('.tool') and pg.is_visible('.ntell'),'document, section and window together');a.shot('t30_three')
pg.click('.ntabs [data-v=list]') if pg.query_selector('.ntabs [data-v=list]') else pg.click('.ntabs button:has-text("Notlar")');W(600);t(pg.is_visible('[data-id=ncompose]'),'notes in the same window')
b=pg.locator('.nwr').bounding_box();pg.mouse.move(b['x']+3,b['y']+300);pg.mouse.down();pg.mouse.move(b['x']-120,b['y']+300,steps=4);pg.mouse.up();W(500);t(abs(a.ev("()=>document.querySelector('.nwin').offsetWidth")-520)<25,'its width can be pulled')
pg.click('[data-id=ndock]');W(500);t('flt' in pg.get_attribute('.nwin','class'),'it can float');pg.click('[data-id=ndock]');W(500);t('dk' in pg.get_attribute('.nwin','class'),'and be fixed again');pg.click('[data-id=nclose]');W(500);t(not pg.is_visible('.nwin'),'closed')
# --- views and keys
pg.click('[data-id=colbig]');W(600);t(not pg.is_visible('.pages') and pg.is_visible('.tool'),'only the section');pg.click('[data-id=colx]');W(700);t(pg.is_visible('.pages') and not pg.is_visible('.tool'),'only the document');pg.click('[data-tab-to=summary]');W(700);t(pg.is_visible('.pages') and pg.is_visible('.tool'),'side by side');pg.click('[data-tab-to=notes]');W(700);pg.click('[data-id=colout]');W(900);t('/summary/' in a.ev('location.hash') and 'flt' in pg.get_attribute('.nwin','class'),'notes go to a small window, the summary comes back');pg.click('[data-id=nclose]');W(400)
for i,(k,w) in enumerate((('read','.pages'),('summary','.tool'),('ask','.msgs, .cmp'),('visual','.tool'),('tell','.tellv'),('test','.tool'),('notes','.tool'))): pg.keyboard.press(f'Control+{i+1}');W(700);t(('#/'+k) in a.ev('()=>location.hash') ,'Ctrl+%d'%(i+1))
a.nav('#/read/'+D,800);pg.keyboard.press('a');W(600);t(pg.is_visible('.ntell'),'key A opens the window');pg.click('[data-id=nclose]');W(300)
# --- English interface puts English first
a.ev("()=>bridge.call('set','lang','en')");pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.nav('#/tell/'+D+'?id='+TP['id'],900);t(a.ev("()=>document.querySelector('.tverd').firstElementChild.lang")=='en','English first in the English interface');x=a.ev("()=>[...document.querySelectorAll('.tellv button,.tellv h1,.tellv h3')].map(e=>e.innerText).join('|')");t('Check it' in x and 'Kontrol' not in x and 'Düzeltmen' not in x,'labels in English');a.ev("()=>bridge.call('set','lang','tr')");pg.reload();pg.wait_for_selector('body[data-ready="1"]')
# --- speech
if VO:
    a.nav('#/tell/'+D,900);pg.click('.tcmp .mic');W(1500);t('Bitir' in pg.inner_text('.tcmp .mic'),'listening');W(22500);pg.click('.tcmp .mic')
    for i in range(50):
        W(1000)
        if 'Konuş' in pg.inner_text('.tcmp .mic'): break
    x=pg.input_value('.tta');print('  heard:',x);t('ters yönde' in x and '3,8' in x and '100 baz puan' in x,'speech became text');pg.click('[data-id=tgo]');pg.wait_for_selector('.tent .tellout',timeout=20000);t('konuşarak' in pg.inner_text('.tent'),'kept as spoken');t('dictated' in json.dumps(m.log()[-2]['body'])or'dictated' in json.dumps(m.log()[-1]['body']),'the examiner knows it was dictated')
    a.nav('#/settings?g=voice',700);x=pg.inner_text('.tool');t('Ses tanıma modeli' in x and 'Hazır' in x,'settings of the voice');a.shot('t30_set')
t(not a.errs,'no errors: %s'%a.errs[:3]);a.close();sys.exit(0 if t.end('t_30') else 1)
