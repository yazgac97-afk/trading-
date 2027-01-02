# 2.4: fixed navigation, data alarms with a simulated Terminal and mail server, charts, next questions, symbols, OneNote copy, free panel, screen selection.
import sys,socket,threading,base64,datetime,email,email.policy;sys.path.insert(0,'tests');from el import *;from mk import *
class Smtp(threading.Thread):
    def __init__(s,port):
        super().__init__(daemon=True);s.mail=[];s.auth=[];s.ok=True;s.k=socket.socket();s.k.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1);s.k.bind(('127.0.0.1',port));s.k.listen(8);s.start()
    def run(s):
        while True:
            c,_=s.k.accept();threading.Thread(target=s.one,args=(c,),daemon=True).start()
    def one(s,c):
        f=c.makefile('rb');w=lambda x:c.sendall((x+'\r\n').encode());w('220 test ESMTP')
        try:
            while True:
                l=f.readline().decode().strip();u=l.upper()
                if not l: return
                if u.startswith('EHLO'): w('250-test');w('250 AUTH PLAIN LOGIN')
                elif u.startswith('AUTH PLAIN'): p=base64.b64decode(l.split()[2]).decode().split('\0');s.auth.append(p[1:]);w('235 ok' if s.ok and p[2]=='abcdefghijklmnop' else '535 5.7.8 Username and Password not accepted '+p[2])
                elif u.startswith('DATA'):
                    w('354 go');d=b''
                    while not d.endswith(b'\r\n.\r\n'): d+=f.readline()
                    s.mail.append(email.message_from_bytes(d[:-5],policy=email.policy.default));w('250 ok')
                elif u.startswith('QUIT'): w('221 bye');return
                else: w('250 ok')
        except Exception: pass
t=T();m=Mock();sm=Smtp(2526);FB='/tmp/fakeblp.json';now=datetime.datetime.now()
rel=lambda d:d.strftime('%Y/%m/%d %H:%M:00')
ST={'up':True,'secs':{'TUCPIY Index':{'NAME':'Turkey CPI YOY %','PX_LAST':30.08,'LAST_UPDATE_DT':'2029-11-30','OBSERVATION_PERIOD':'Dec','ECO_FUTURE_RELEASE_DATE':'2030/01/04 10:00:00','INDX_FREQ':'Monthly','COUNTRY_ISO':'TR','PX_YEST_CLOSE':29.77,'BN_SURVEY_MEDIAN':29.7,'BN_SURVEY_NUMBER_OBSERVATIONS':10},
 'TUTBAL Index':{'NAME':'Turkey Trade Balance','PX_LAST':-6706.38,'LAST_UPDATE_DT':'2029-10-31','OBSERVATION_PERIOD':'Nov','ECO_FUTURE_RELEASE_DATE':'2030/01/04 10:00:00','INDX_FREQ':'Monthly','COUNTRY_ISO':'TR','PX_YEST_CLOSE':-5163.39},
 'INJCJC Index':{'NAME':'US Initial Jobless Claims SA','PX_LAST':181.0,'LAST_UPDATE_DT':'2029-12-19','OBSERVATION_PERIOD':'Dec 26','ECO_FUTURE_RELEASE_DATE':'2030/01/03 16:30:00','INDX_FREQ':'Weekly on Friday','COUNTRY_ISO':'US','PX_YEST_CLOSE':181.0,'BN_SURVEY_MEDIAN':192},
 'FDTR Index':{'NAME':'Federal Funds Target Rate - Up','PX_LAST':4.25,'LAST_UPDATE_DT':'2029-12-30','OBSERVATION_PERIOD':'Jan 27','ECO_FUTURE_RELEASE_DATE':'2030/01/27 22:00:00','INDX_FREQ':'Intraday','COUNTRY_ISO':'US','PX_YEST_CLOSE':4.25},
 'USDTRY Curncy':{'NAME':'USD-TRY X-RATE','PX_LAST':51.8336,'LAST_UPDATE_DT':'2029-12-31'}}}
save=lambda:(open(FB+'.t','w').write(json.dumps(ST)),os.replace(FB+'.t',FB));save()
ENV={'SHREDDER_API_BASE':'http://127.0.0.1:8123','SHREDDER_BBG':ROOT+'/assets/bbg.py','PYTHONPATH':ROOT+'/tests/fakeblp','FAKE_BLP':FB,'SHREDDER_PACE':'0.1'}
a=App('/tmp/s24',port=9344,env=ENV);pg=a.pg
def imp(f): return a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/'+f)
C=imp('calendar.pdf');D=imp('digital_tr.pdf');a.ev("k=>bridge.call('keySet',k)",KEY)
def reload(): a.ev("location.reload()");pg.wait_for_timeout(500);pg.wait_for_selector('body[data-ready="1"]')
reload();a.wait('calendar.pdf');a.wait('digital_tr.pdf')
def go(sel): pg.click(sel);pg.wait_for_timeout(450)
part=sys.argv[1] if len(sys.argv)>1 else 'all'
# ---- navigation
if part in('all','nav'):
    a.nav('#/summary/'+C,700);pos=lambda:a.ev("()=>[...document.querySelectorAll('.wt button')].map(b=>{const r=b.getBoundingClientRect();return [b.innerText.trim(),Math.round(r.x),Math.round(r.y)]})")
    p0=pos();t(len(p0)==5,'5 tools '+str(len(p0)))
    go('.wt [data-tab-to=study]')
    for s in ['numbers','tables','arguments','map','shred','visual']:
        go(f'.subt [data-sub={s}]');t(s in a.ev('location.hash') and pg.locator(f'.subt [data-sub={s}].on').count()==1 and pg.locator('.subt .on').count()==1 and pg.locator('.wt [data-tab-to=study].on').count()==1,'part '+s)
    go('.subt [data-sub=tables]');go('[data-id=colx]');t('/read/' in a.ev('location.hash'),'closing leaves the document');go('.wt [data-tab-to=study]');t('tables' in a.ev('location.hash'),'the last part is remembered');go('.wt [data-tab-to=test]')
    for s in ['cards','more','know','test']: go(f'.subt [data-sub={s}]');t(pg.locator(f'.subt [data-sub={s}].on').count()==1 and pg.locator('.wt [data-tab-to=test].on').count()==1,'practise '+s)
    for s in ['tell','study','test','notes','summary']:
        go(f'.wt [data-tab-to={s}]');t(pg.locator('.wt button.on').count()==1 and pg.locator(f'.wt [data-tab-to={s}].on').count()==1,'lit '+s);t(pos()==p0,'bar does not move on '+s);t(a.ev("()=>{const r=document.querySelector('[data-id=ai]').getBoundingClientRect();return r.x<180&&r.width>0}"),'AI button stays on '+s);t(pg.locator('.phd [data-id=colx]').count()==1 and a.ev("()=>new Set(['.chh','.rb','.phd'].map(q=>document.querySelector(q)).filter(e=>e&&e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return r.top+'/'+r.height})).size")==1,'heads on one line on '+s)
    go('[data-id=navback]');t('notes' in a.ev("location.hash"),'back');go('[data-id=navfwd]');t('summary' in a.ev("location.hash"),'forward');t(pg.locator('[data-id=navfwd]').is_disabled(),'forward off at the end')
    go('.wt .on');t('/read/' in a.ev('location.hash'),'a second click closes');go('[data-id=navback]');go('.top [data-id=home]');t(pg.locator('[data-id=ret]').count()==1,'way back to the document');go('[data-id=ret]');t('summary/'+C in a.ev("location.hash"),'returned')
    go('.top [data-id=settings]');a.nav('#/settings?g=general',500);a.ev("()=>{document.querySelector('.tool').scrollTop=260}");pg.wait_for_timeout(100);go('[data-id=ret]');a.shot('v_nav')
    a.nav('#/tables/'+C,700);
# ---- alarms
if part in('all','alarm'):
    go('.top [data-id=alarms]');t('Veri alarmları' in pg.inner_text('.tool'),'alarm page');go('[data-id=btest]');pg.wait_for_timeout(1200);t('Bağlı' in pg.inner_text('.pan'),'Terminal reached through the helper');a.shot('v_al0')
    # mail account
    go('[data-id=mset]');pg.fill('[data-id=muser]','eray@test.local');pg.fill('[data-id=mpass]','wrong');pg.select_option('.dlg select','other');pg.fill('[data-id=mhost]','127.0.0.1');pg.fill('[data-id=mport]','2526');go('.dlg [data-id=ok]');pg.wait_for_timeout(900);x=pg.inner_text('.dlg');t('kabul etmedi' in x and 'wrong' not in x,'refused password explained');a.shot('v_mail')
    pg.fill('[data-id=mpass]','abcd efgh ijkl mnop');go('.dlg [data-id=ok]');pg.wait_for_timeout(1200);t(len(sm.mail)==1 and sm.mail[0]['to']=='eray@test.local' and sm.auth[-1][1]=='abcdefghijklmnop','test mail arrived, spaces of the app password removed');t(pg.locator('.dlg').count()==0,'form closed')
    raw=open('/tmp/s24/mail.bin','rb').read();t(b'abcdefgh' not in raw,'password encrypted on disk');t('abcdefgh' not in json.dumps(a.db('list','settings',{})) and not any('abcdefgh' in open(f,errors='ignore').read() for f in ['/tmp/s24/shredder.log'] if os.path.exists(f)),'password not in settings or log')
    # from the report
    a.nav('#/summary/'+C,600);a.nav('#/alarms',500);go('[data-id=afrom]');pg.wait_for_selector('.alr',timeout=15000);pg.wait_for_timeout(300);a.shot('v_al1');x=pg.inner_text('.dlg');t(pg.locator('.alr').count()==3,'three figures found');t('TUCPIY Index' in x and 'TUTBAL Index' in x and 'INJCJC Index' in x,'matched with Bloomberg');t(x.count('Önceki değer raporla aynı')==3,'previous values agree, billions and millions too');t('Raporda 05.01.2030, Bloomberg’de 04.01.2030' in x,'different date is pointed out');t('−7,2 = ' in x.replace('-7,2','−7,2') and '7.200' in x,'unit shown');t(m.log()[-1]['body']['model']=='claude-sonnet-5-6','model used')
    go('.dlg [data-id=ok]');pg.wait_for_timeout(600);A=a.ev("()=>bridge.call('alarms')")['alarms'];t(len(A)==3 and all(z['state']=='wait' for z in A),'three alarms waiting');by={z['sec']:z for z in A};t(by['TUTBAL Index']['scale']==1000 and by['TUTBAL Index']['forecast']==-7.2,'scale kept');t(datetime.datetime.fromtimestamp(by['TUCPIY Index']['at']/1000)==datetime.datetime(2030,1,4,10,0),'Bloomberg time used');t(by['INJCJC Index']['kind']=='cons','own forecast and market expectation told apart')
    a.nav('#/alarms',600);a.shot('v_al2');t(pg.locator('.apb .bdg').inner_text()=='3','count on the bar')
    # release: moved close, then the figure comes
    def near(sec,s=3,**k): z={**{q['sec']:q for q in a.ev("()=>bridge.call('alarms')")['alarms']}[sec],'at':int((time.time()+s)*1000),'auto':False,**k};a.ev("z=>bridge.call('alarmPut',z)",z);return z['id']
    def get(i): return next(z for z in a.ev("()=>bridge.call('alarms')")['alarms'] if z['id']==i)
    def until(f,n=25):
        for _ in range(n*5):
            if f(): return True
            time.sleep(.2)
        return False
    i=near('TUTBAL Index');time.sleep(4.2);t(get(i)['state'] in('watch','late') and len([q for q in sm.mail if 'açıklandı' in q['subject']])==0,'no mail before the figure '+get(i)['state']);s=ST['secs']['TUTBAL Index'];s.update({'PX_LAST':-7010.2,'LAST_UPDATE_DT':'2029-11-30','OBSERVATION_PERIOD':'Dec','ECO_FUTURE_RELEASE_DATE':'2030/01/31 10:00:00','PX_YEST_CLOSE':-6720.1});save();t0=time.time()
    ok=until(lambda:any('açıklandı' in q['subject'] for q in sm.mail));q=[q for q in sm.mail if 'açıklandı' in q['subject']];t(ok,'mail after the release');print('mail after',round(time.time()-t0,1),'s')
    if q: b=q[-1].get_body(('plain',)).get_content();print(q[-1]['subject']);print(b);t('−7,01' in q[-1]['subject'] and 'tahmin −7,2' in q[-1]['subject'] and 'fark +0,18' in q[-1]['subject'],'subject '+q[-1]['subject']);t('Önceki: −6,706' in b.replace('−6,70638','−6,706') and 'revize' in b and 'TUTBAL Index' in b and 'Haftalık Bülten' in b,'body');t('medyan' not in b.lower(),'survey stays out of the mail')
    # unchanged rate
    a.ev("z=>bridge.call('alarmPut',z)",{'title':'Fed faizi','sec':'FDTR Index','mode':'eco','at':int((time.time()+3)*1000),'forecast':4.5,'ftext':'4,5','unit':'%','base':None});time.sleep(4.5);n=len(sm.mail);ST['secs']['FDTR Index'].update({'OBSERVATION_PERIOD':'Mar 17','ECO_FUTURE_RELEASE_DATE':'2030/03/17 21:00:00'});save();t(until(lambda:any('Fed faizi açıklandı' in q['subject'] for q in sm.mail),20),'unchanged rate reported after a pause');q=[q for q in sm.mail if 'Fed faizi açıklandı' in q['subject']];t(q and 'aynı' in q[-1].get_body(('plain',)).get_content(),'says the value is the same')
    # price at a time
    a.ev("z=>bridge.call('alarmPut',z)",{'title':'USDTRY','sec':'USDTRY Curncy','mode':'px','at':int((time.time()+2)*1000),'forecast':51.9,'ftext':'51,90'});t(until(lambda:any(q['subject'].startswith('USDTRY: 51,8336') for q in sm.mail),15),'price at the chosen time')
    # Terminal closed, then opened
    ST['up']=False;save();i=near('INJCJC Index',5);t(until(lambda:any('Terminal’e ulaşamıyorum' in q['subject'] for q in sm.mail),15),'warning mail when the Terminal is closed');time.sleep(4);ST['up']=True;ST['secs']['INJCJC Index'].update({'PX_LAST':188.0,'LAST_UPDATE_DT':'2029-12-26','OBSERVATION_PERIOD':'Jan 2','ECO_FUTURE_RELEASE_DATE':'2030/01/10 16:30:00'});save();t(until(lambda:get(i)['state']=='done',30),'figure still caught after the Terminal came back');t(get(i)['res']['v']==188 and get(i)['res']['prev']==181,'values')
    # mail server down: the mail waits and goes out later
    sm.ok=False;i=near('TUCPIY Index',2);time.sleep(3);ST['secs']['TUCPIY Index'].update({'PX_LAST':29.61,'LAST_UPDATE_DT':'2029-12-31','ECO_FUTURE_RELEASE_DATE':'2030/02/03 10:00:00'});save();until(lambda:get(i)['state']=='done');time.sleep(1);t(any(o['err']=='auth' for o in get(i)['out']),'mail error kept');a.nav('#/alarms',700);t('Maili yeniden gönder' in pg.inner_text('.tool'),'can be sent again');sm.ok=True;t(until(lambda:any('TÜFE yıllık açıklandı' in q['subject'] and '%29,61' in q['subject'] for q in sm.mail),20),'sent when the account works again');pg.wait_for_timeout(400);a.nav('#/alarms',700);a.shot('v_al3')
    # closing the window keeps waiting alarms alive; without any the app ends
    a.ev("z=>bridge.call('alarmPut',z)",{'title':'Arka plan','sec':'USDTRY Curncy','mode':'px','at':int((time.time()+6)*1000)});a.ev("()=>setTimeout(()=>window.close(),50)");time.sleep(2.5);t(a.p.poll() is None,'still running without a window');t(until(lambda:any(q['subject'].startswith('Arka plan') for q in sm.mail),15),'mail sent with the window closed')
    print('mails',len(sm.mail));a.close();a=App('/tmp/s24',port=9345,env=ENV,keep=True);pg=a.pg;t(len(a.ev("()=>bridge.call('alarms')")['alarms'])==6,'alarms kept after a restart')
# ---- chat engine
if part in('all','chat'):
    a.nav('#/ask/'+C,900);send=lambda q:(pg.fill('.cmp:not(.talk .cmp) textarea',q),pg.click('[data-id=send]'))
    def done(n=60): pg.wait_for_selector('[data-id=send]',timeout=n*1000);pg.wait_for_timeout(500)
    m.reset();m.ctl(noneed=True);send('Tüketici kredisi ne kadar değişmiş?');done();L=m.log();t(len(L)==2 and not any(q['body'].get('tools') for q in L),'automatic: decided without a search');t(pg.locator('.msgs .nxq button').count()==3,'three questions under the answer');t('>>>' not in pg.inner_text('.msgs') and '||' not in pg.inner_text('.msgs'),'marks hidden');t(any('"ttl": "1h"' in json.dumps(q['body']) for q in L),'document kept ready for an hour');a.shot('v_ch1')
    m.reset();m.ctl(noneed=False);pg.click('.msgs .nxq button >> nth=1');done();t('Riski kim taşıyor?' in pg.inner_text('.msgs'),'a click asks it');L=m.log();t(any(q['body'].get('tools') for q in L),'automatic: searched');W=[q['body'] for q in L if q['body'].get('tools')];t(all('<material' not in json.dumps(w) and 'Tüketici' not in json.dumps(w,ensure_ascii=False) for w in W),'only the question goes to the search');t(all(w['model']=='claude-sonnet-5-6' and w['tools'][0]['max_uses']==5 for w in W),'one model below the answering one, five searches each');t(re.search(r'İnternette arandı, \d+ kaynak',pg.inner_text('.msgs')),'sources told');pg.click('.wnote summary');t(pg.locator('.srl button').count()>=1,'source list')
    m.reset();send('Bunu kısaca açıkla');done();t(len(m.log())==1,'explaining starts at once, without asking the web')
    # symbols
    m.reset();m.ctl(plain=True,noneed=True);send('Formülü ve sembolleri yaz');done();b=pg.locator('.msgs [data-ans]').last;t(b.locator('.mth').count()>=5,'symbols are formulas '+str(b.locator('.mth').count()));t(b.locator('li b .mth').count()==4,'also inside the bold labels');t('Vi,t−1' not in a.ev("()=>{const e=[...document.querySelectorAll('.msgs [data-ans]')].pop().cloneNode(true);e.querySelectorAll('.mth').forEach(x=>x.remove());return e.innerText}"),'no plain symbol left');a.shot('v_math');m.ctl(plain=False)
    # OneNote
    pg.locator('.msgs [data-id=one]').last.click();pg.wait_for_timeout(1200);H=a.ev("async()=>{const [{copyOffice,officeHtml}]=[window.__on||{}];return ''}")
    # charts on a right click
    m.reset();b=pg.locator('.msgs [data-ans]').first.locator('p').first;b.click(button='right');pg.wait_for_timeout(300);a.shot('v_ctx');t('Grafiklendir' in pg.inner_text('.menu'),'right click menu');pg.click('.menu button:has-text("Grafiklendir") >> nth=0');pg.wait_for_selector('.chc',timeout=20000);done();n=pg.locator('.inl .chc').count();t(n==3,'three charts under the part '+str(n));t(pg.locator('.inl .plot>svg').count()==3,'drawn');t('kaynaklarda bulunamadı' in pg.inner_text('.inl'),'invented figure marked');t(pg.locator('.inl .chc >> nth=1').locator('pattern').count()==0,'calculated total accepted');pg.locator('.inl .ctb summary').first.click();t(pg.locator('.inl .ctb .cit').count()>=2,'every figure leads to its page');pg.locator('.inl .chc').first.scroll_into_view_if_needed();pg.wait_for_timeout(300);a.shot('v_chart1');pg.locator('.inl .chc').nth(1).scroll_into_view_if_needed();pg.wait_for_timeout(200);a.shot('v_chart2');pg.locator('.inl .chc').nth(2).scroll_into_view_if_needed();pg.wait_for_timeout(200);a.shot('v_chart3')
    pg.locator('.inl .chc [data-id=cpng]').first.click();pg.wait_for_timeout(1200);t('Grafik kopyalandı' in pg.inner_text('#layer'),'chart copied as a picture')
    k=pg.locator('.inl .chc .mk').first;k.hover();pg.wait_for_timeout(200);t(pg.locator('.ctip:not(.hide)').count()==1,'value on hover')
    reload();a.nav('#/ask/'+C+'?c='+[x for x in a.db('list','chats',{'order':'-updated'}) if x['id'][0]=='h'][0]['id'],1500);t(pg.locator('.inl .plot>svg').count()==3,'charts kept')
    m.ctl(nochart=True);pg.locator('[data-id=mchart]').last.click();done();t('Grafiklendir' in pg.inner_text('.msgs'),'chart of a whole answer');m.ctl(nochart=False)
# ---- panel, selection, summary
if part in('all','panel'):
    a.nav('#/summary/'+C,700);a.ev("()=>bridge.call('set','aiOpen',true)");reload();a.nav('#/summary/'+C,900);box=lambda:a.ev("()=>{const r=document.querySelector('.aip').getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}")
    b0=box();t(b0[0]==0,'panel at the left edge');fs=lambda:a.ev("()=>document.querySelector('.aip .cmp textarea').getBoundingClientRect().height");f0=fs();go('[data-id=aifl]');pg.click('.menu button:has-text("Büyüt")');pg.click('.menu button:has-text("Büyüt")');pg.keyboard.press('Escape');pg.wait_for_timeout(200);t(fs()>f0*1.1,'panel text larger');go('[data-id=aifl]');pg.click('.menu button:has-text("Küçült")');pg.keyboard.press('Escape');pg.wait_for_timeout(300);t(a.ev("()=>bridge.call('db','get','settings','aiZ')")['v']==1.1,'zoom kept')
    go('[data-id=aifl]');pg.click('.menu button:has-text("Ayrı: taşı")');pg.wait_for_timeout(500);b1=box();t(pg.locator('.aip.flt').count()==1 and a.ev("()=>document.querySelector('.body').getBoundingClientRect().x")==0,'loose panel gives its place back');h=a.ev("()=>{const r=document.querySelector('.aip .chh .pbt').getBoundingClientRect();return [r.x-14,r.y+8]}")
    pg.mouse.move(*h);pg.mouse.down();pg.mouse.move(h[0]+300,h[1]+60,steps=6);pg.mouse.up();pg.wait_for_timeout(200);b2=box();t(abs(b2[0]-b1[0]-300)<4 and abs(b2[1]-b1[1]-60)<4,'moved '+str(b1)+str(b2))
    pg.mouse.move(b2[0]+b2[2]-6,b2[1]+b2[3]-6);pg.mouse.down();pg.mouse.move(b2[0]+b2[2]+114,b2[1]+b2[3]-106,steps=6);pg.mouse.up();pg.wait_for_timeout(200);b3=box();t(abs(b3[2]-b2[2]-120)<6 and abs(b3[3]-b2[3]+100)<6,'wider and shorter '+str(b3));a.shot('v_float')
    # S anywhere: over the output, then over the page
    a.ev("()=>document.activeElement.blur()");pg.keyboard.press('s');pg.wait_for_timeout(200);t(pg.locator('.grab').count()==1,'S starts the selection');a.shot('v_grab');r=a.ev("()=>{const r=document.querySelector('.tool h1,.tool h2').getBoundingClientRect();return [r.x,r.y,r.width,r.height]}");pg.mouse.move(r[0]+2,r[1]);pg.mouse.down();pg.mouse.move(r[0]+260,r[1]+90,steps=5);pg.mouse.up();pg.wait_for_timeout(900);t(pg.locator('.aip .cw img.th, .aip .chip img.th').count()>=1,'picture in the panel');a.shot('v_grab2')
    pg.keyboard.press('Escape');a.ev("()=>document.activeElement.blur()");go('[data-id=aifl]');pg.click('.menu button:has-text("Solda sabit")');pg.wait_for_timeout(600);t(pg.locator('.aip.flt').count()==0,'docked again')
    a.ev("()=>document.activeElement.blur()");pg.keyboard.press('Control+Shift+S');pg.wait_for_timeout(200);v=a.ev("()=>{const r=document.querySelector('.pgv canvas').getBoundingClientRect();return [r.x,r.y,r.width,r.height]}");pg.mouse.move(v[0]+40,v[1]+60);pg.mouse.down();pg.mouse.move(v[0]+v[2]-40,v[1]+230,steps=5);pg.mouse.up();pg.wait_for_timeout(1200);s=a.ev("()=>document.querySelector('.aip .cmp').innerText");t(pg.locator('.aip .chip img.th').count()>=1,'part of the page in the panel')
    m.reset();pg.fill('.aip .cmp:not(.talk .cmp) textarea','Bu nedir?');pg.click('.aip .cmp:not(.talk .cmp) [data-id=send]');pg.wait_for_timeout(1500);t(any('"type": "image"' in json.dumps(q['body']) and 'TÜFE' in json.dumps(q['body'],ensure_ascii=False) for q in m.log()),'picture and its text sent')
t(not [e for e in a.errs if 'ResizeObserver' not in e],'errors '+str(a.errs[:4]));a.close();sys.exit(0 if t.end('2.4 '+part) else 1)
