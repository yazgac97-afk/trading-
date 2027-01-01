# Shell, reader, engine, library: runs without any AI key.
import sys;sys.path.insert(0,'tests');from el import *
t=T();a=App('/tmp/sb',port=9340);pg=a.pg;truth=json.load(open(PDF+'/truth.json'))
t(a.ready<2,'cold start %.2f'%a.ready)
def imp(f): return a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/'+f)
ids={f:imp(f) for f in ['digital_tr.pdf','two_col.pdf','scan_tr.pdf','tables.pdf','math.pdf','damaged.pdf','broken.pdf','protected.pdf','inject.pdf']}
t(a.ev("async p=>!!(await bridge.call('importFile',p,false)).dup",PDF+'/math.pdf'),'duplicate detected')
a.ev("location.reload()");pg.wait_for_selector('body[data-ready="1"]')
S={f:a.wait(f,150) for f in ids}
pg.wait_for_timeout(600)
if pg.query_selector('.dlg input[type=password]'): pg.keyboard.press('Escape')
t(S['protected.pdf']['status']=='locked','protected asks');t(S['broken.pdf']['status']=='error','broken reported');t(S['damaged.pdf']['status']=='ready' and S['damaged.pdf']['pages']==2,'damaged repaired '+S['damaged.pdf']['status'])
for f in ['digital_tr.pdf','two_col.pdf','scan_tr.pdf','tables.pdf','math.pdf','inject.pdf']: t(S[f]['status']=='ready',f)
# password
a.nav('#/library',500);pg.click(f'[data-doc="{ids["protected.pdf"]}"] button.btn:has-text("Parolayı gir")');pg.fill('.dlg input[type=password]','yanlis');pg.keyboard.press('Enter');pg.wait_for_timeout(1500)
t(pg.query_selector('.dlg input[type=password]') is not None,'wrong password asks again');pg.fill('.dlg input[type=password]','gizli123');pg.keyboard.press('Enter');d=a.wait('protected.pdf',20,('ready',));t(d['status']=='ready','right password opens')
t('gizli123' not in json.dumps(a.db('list','docs',{})),'password not stored')
# OCR
def txt(i): return '\n'.join(x['text'] for x in a.db('list','atoms',{'where':{'doc':i},'order':'n'}))
import re,unicodedata
W=lambda s:re.findall(r'\w+',s.lower().replace('i̇','i'))
A=W(txt(ids['digital_tr.pdf']));Bw=set(W(txt(ids['scan_tr.pdf'])));hit=sum(w in Bw for w in A)/len(A);t(hit>.95,'OCR words %.3f'%hit);print('OCR word recall %.3f'%hit)
P=a.db('list','pages',{'where':{'doc':ids['scan_tr.pdf']}});t(all(p['kind']=='ocr' and p['conf']>60 for p in P),'ocr conf '+str([p['conf'] for p in P]))
Sx=[s['title'] for s in a.db('list','secs',{'where':{'doc':ids['scan_tr.pdf']},'order':'n'})];print('OCR sections',Sx)
# tables
TT=a.db('list','tabs',{'where':{'doc':ids['tables.pdf']},'order':'n'});ok=n=0
for k,x in zip(['T1','T2','T3','T4'],TT):
    g=truth['tables'][k];c={(q['r'],q['c']):q['t'] for q in x['meta']['cells']}
    for r,row in enumerate(g):
        for j,v in enumerate(row): n+=1; ok+=c.get((r,j),'')==v
t(ok==n and len(TT)==4,f'table cells {ok}/{n}');print(f'table cells {ok}/{n}')
C=[c for c in a.db('list','checks',{'where':{'doc':ids['tables.pdf']}}) if not c['ok']];t(sorted(c['kind'] for c in C)==['conflict','growth','sum'],'planted errors '+str([c['kind'] for c in C]))
# reader
a.nav('#/read/'+ids['digital_tr.pdf'],1200);t(pg.query_selector('.pgv canvas') is not None,'page drawn');t('Tahvil' in pg.inner_text('.textLayer'),'text layer')
pg.keyboard.press('Control+f');pg.wait_for_timeout(200);pg.keyboard.type('likidite riski');pg.wait_for_timeout(600);t('1 / 2' in pg.inner_text('.findb'),'find '+pg.inner_text('.findb'));t(len(pg.query_selector_all('.hl.find'))>=2,'find highlights');pg.keyboard.press('Escape')
# selection menu + highlight + comment
box=pg.evaluate("""()=>{const s=[...document.querySelectorAll('.textLayer span')].find(x=>x.textContent.includes('borçlanma'));const r=s.getBoundingClientRect();return [r.left,r.top,r.width,r.height]}""")
def drag(x1,y1,x2,y2): pg.mouse.move(x1,y1);pg.mouse.down();pg.mouse.move((x1+x2)/2,y2,steps=4);pg.mouse.move(x2,y2,steps=4);pg.mouse.up();pg.wait_for_timeout(250)
drag(box[0]+2,box[1]+box[3]/2,box[0]+box[2]*.7,box[1]+box[3]/2);t(pg.query_selector('.selm') is not None,'selection menu');a.shot('b_sel');pg.click('[data-hl=g]');pg.wait_for_timeout(300);M=a.db('list','marks',{});t(len(M)==1 and M[0]['kind']=='hl' and M[0]['page']==1,'highlight saved');t(pg.query_selector('.hl:not(.cite)') is not None,'highlight drawn')
drag(box[0]+2,box[1]+box[3]/2,box[0]+box[2]*.4,box[1]+box[3]/2);pg.click('[data-com]');pg.wait_for_selector('.nc');pg.wait_for_timeout(300);pg.keyboard.type('Yorumum');pg.wait_for_timeout(800);t(pg.query_selector('.pin') is not None,'comment pin')
drag(box[0]+2,box[1]+box[3]/2,box[0]+box[2]*.4,box[1]+box[3]/2);pg.click('[data-sel=note]');pg.wait_for_selector('.nc');pg.wait_for_timeout(400);pg.click('[data-id=nclose]');t(a.db('count','marks')>=1,'selection to note')
drag(box[0]+2,box[1]+box[3]/2,box[0]+box[2]*.4,box[1]+box[3]/2);pg.click('[data-sel=more]');pg.click('[data-sel=card]');pg.fill('.dlg textarea','Soru?');pg.click('[data-id=ok]');pg.wait_for_timeout(300);t(a.db('count','cards')==1,'selection to card')
for m in ['Alan seç ve sor','Serbest seç']:
    a.pt(m);r=pg.evaluate("()=>{const r=document.querySelector('.pgv').getBoundingClientRect();return [r.left,r.top]}")
    if 'Alan' in m: drag(r[0]+80,r[1]+200,r[0]+600,r[1]+330)
    else:
        pg.mouse.move(r[0]+100,r[1]+200);pg.mouse.down();[pg.mouse.move(r[0]+x,r[1]+y,steps=3) for x,y in((500,190),(600,320),(300,380),(90,300))];pg.mouse.up();pg.wait_for_timeout(500)
    t(pg.query_selector('.selm') is not None,'area menu '+m);t(pg.evaluate("()=>1")==1,'');pg.keyboard.press('Escape');pg.click('[data-id=drawdone]')
a.pt('Çiz');drag(r[0]+100,r[1]+500,r[0]+300,r[1]+560);t(any(x['kind']=='pen' for x in a.db('list','marks',{})),'drawing saved');pg.click('[data-id=drawdone]')
a.pt('Yer imi');pg.wait_for_timeout(200);t(any(x['kind']=='bm' for x in a.db('list','marks',{})),'bookmark')
for m in ['İçindekiler','Küçük resimler','İşaretlerim']: (pg.click('.rb button[aria-label="İçindekiler"]') if m=='İçindekiler' else a.pt(m));pg.wait_for_timeout(500);t(len(pg.query_selector_all('.outl button, .thumbs button'))>=2,'side '+m);a.shot('b_'+m[:3])
a.pt('İşaretlerim')
for v,k in(('single','Tek sayfa'),('double','İki sayfa'),('cont','Sürekli')):
    pg.click('[data-id=ptools]');pg.click(f'.menu button:has-text("{k}")');pg.wait_for_timeout(500);t(pg.query_selector('.pgv canvas') is not None,'view '+v)
    if v=='single': pg.keyboard.press('PageDown');pg.wait_for_timeout(500);t(pg.input_value('.pn')=='2','single next');pg.keyboard.press('PageUp');pg.wait_for_timeout(300)
for k in('Sepya','Koyu','Beyaz'): pg.click('[data-id=ptools]');pg.click(f'.menu button:has-text("{k}")');pg.wait_for_timeout(200)
pg.click('[data-id=ptools]');pg.click('.menu button:has-text("Sağa döndür")');pg.wait_for_timeout(700);a.shot('b_rot');w=pg.evaluate("()=>{const r=document.querySelector('.pgv').getBoundingClientRect();return r.width>r.height}");t(w,'rotated');[ (pg.click('[data-id=ptools]'),pg.click('.menu button:has-text("Sağa döndür")'),pg.wait_for_timeout(200)) for _ in range(3)]
# palette, language, zoom, themes, back
pg.keyboard.press('Control+k');pg.keyboard.type('durasyon');pg.wait_for_timeout(600);t(len(pg.query_selector_all('.pal .it'))>=1,'palette finds text');a.shot('b_pal');pg.keyboard.press('Escape')
pg.keyboard.press('Control+k');pg.keyboard.type('blue');pg.keyboard.press('Escape')
a.nav('#/settings',400);pg.click('[data-v=en]');pg.wait_for_timeout(500);t('Advanced settings' in pg.inner_text('.tool'),'english');pg.click('[data-v=tr]');pg.wait_for_timeout(500);t('Gelişmiş ayarlar' in pg.inner_text('.tool'),'turkish')
pg.keyboard.press('Control+=');pg.wait_for_timeout(300);t('110' in pg.inner_text('.zv'),'app zoom');pg.keyboard.press('Control+0');pg.wait_for_timeout(300)
a.nav('#/library',500);pg.click('[data-id=settings]');pg.wait_for_timeout(300);pg.keyboard.press('Alt+ArrowLeft');pg.wait_for_timeout(400);t(a.ev('location.hash')=='#/library','back')
# search
R=a.db('search','916,20',{});t(len(R)>=1 and R[0]['page']==1,'search TR number');t('916,20' in R[0]['snip'].replace('\x01','').replace('\x02',''),'snippet original '+R[0]['snip'] if R else '')
t(len(a.db('search','İKİNCİL PİYASADA',{}))>=1,'search dotted capital I');t(len(a.db('search','ihracci',{}))>=1,'search without Turkish letters')
# table fix persists and recalculates
a.nav('#/tables/'+ids['tables.pdf'],600);pg.click('[data-tab="2"] button[aria-expanded]');pg.wait_for_timeout(600);c=pg.query_selector('[data-tab="2"] td.bad');c.click();pg.keyboard.press('Control+a');pg.keyboard.type('147.7');pg.keyboard.press('Enter');pg.wait_for_timeout(1200)
C=[c for c in a.db('list','checks',{'where':{'doc':ids['tables.pdf'],'ok':0}})];t(not any(c['kind']=='sum' for c in C),'correction clears mismatch');t(a.db('get','tabs',{'doc':ids['tables.pdf'],'n':2})['meta']['fixes']=={'5,3':'147.7'},'correction stored')
# what-if
a.nav('#/numbers/'+ids['tables.pdf'],600);pg.fill('input[aria-label="Rakam ya da konu ara"]','Perakende');pg.wait_for_timeout(500);pg.click('tr[data-n] button[aria-label="İşlemler"]');pg.click('.menu button:has-text("Bu rakam değişirse")');pg.fill('.dlg .bd input','2.234,50');pg.wait_for_timeout(200);x=pg.inner_text('.dlg');t('5.500' in x,'what-if total '+x[:200]);pg.keyboard.press('Escape')
# offline: nothing left the app
n=a.ev("bridge.call('aiCount')");t(n=={'sent':0,'blocked':0},'network '+str(n));t(not a.errs,'errors '+str(a.errs[:5]))
# reopen: everything still there
before={k:a.db('count',k) for k in('docs','atoms','marks','notes','cards','tabs')};a.close();a=App('/tmp/sb',port=9340,keep=True);t(before=={k:a.db('count',k) for k in before},'reopen keeps data');a.close();t.end('base')
