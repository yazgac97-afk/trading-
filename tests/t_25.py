# Exact selection and highlights, the highlighter, and the floating note window.
import sys,json,random,time; sys.path.insert(0,__file__.rsplit('/',1)[0]); from el import *; from mk import *
import shutil
P=sys.argv[1:] or ['pick','edit','note','pop']; ok=bad=0
def t(c,n,x=''):
    global ok,bad
    if c: ok+=1
    else: bad+=1; print('FAIL',n,x)
a=App('/tmp/s25',port=9381); pg=a.pg; random.seed(7)
GP='/tmp/gp/'
def add(p): 
    d=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",p); return d
ids={}
for n,p in [('calendar',PDF+'/calendar.pdf'),('two_col',PDF+'/two_col.pdf'),('scan',PDF+'/scan_tr.pdf'),('long',PDF+'/long.pdf'),('tables',PDF+'/tables.pdf')]+[(x,GP+x+'.pdf') for x in ('a','c','real') if os.path.exists(GP+x+'.pdf')]: ids[n]=add(p)
pg.reload(); pg.wait_for_selector('body[data-ready="1"]')
for n in ('calendar.pdf','two_col.pdf','scan_tr.pdf','long.pdf','tables.pdf'): a.wait(n)
J="""const R=()=>__shTest.A.reader;"""
def geo(n=1): return a.ev("n=>{const R=__shTest.A.reader,L=R.geos.get(n);return L&&L.map(l=>({i:l.i,c:l.c,t:l.t,v:l.v,x0:l.x0,x1:l.x1,y:l.y,h:l.h,x:l.x,w:l.w}))}",n)
def scr(n,x,y): return a.ev("([n,x,y])=>{const R=__shTest.A.reader,b=R.pv.get(n).el.getBoundingClientRect(),[W,H]=R.sizes[n-1];return [b.left+x/W*b.width,b.top+y/H*b.height]}",[n,x,y])
def cur(): return a.ev("()=>{const R=__shTest.A.reader;return R.pick.sel?{t:R.pick.obj().text,c:R.pick.obj().copy,b:R.pick.obj().boxes}:null}")
def see(n,y): a.ev("([n,y])=>{const R=__shTest.A.reader;R.goto(n,y)}",[n,y]); pg.wait_for_timeout(120)
def drag(n,L1,o1,L2,o2,n2=None,steps=9):
    x1=L1['x0'][o1]; x2=L2['x1'][o2-1]; p=scr(n,x1+.25,L1['y']+L1['h']*.5); q=scr(n2 or n,x2-.25,L2['y']+L2['h']*.5); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(*q,steps=steps); pg.wait_for_timeout(40); pg.mouse.up(); pg.wait_for_timeout(60); return p,q
def esc(): pg.keyboard.press('Escape'); pg.keyboard.press('Escape')
def openp(d,w=1100): a.nav('#/read/'+ids[d],w); pg.wait_for_function("()=>__shTest.A.reader.geos.get(__shTest.A.reader.n)?.length",timeout=15000)
word=re.compile(r'[^\W_]',re.U)
if 'pick' in P:
    for d in [x for x in ('calendar','two_col','tables','a','c','real') if x in ids]:
        openp(d); L=[l for l in geo(1) if not l['v'] and len(l['t'])>3]; good=n=0; top=a.ev("()=>__shTest.A.reader.sizes[0][1]")
        for k in range(24):
            if k%2: esc()
            l=random.choice(L); i=random.randrange(0,len(l['t'])-2); j=random.randrange(i+2,len(l['t'])+1)
            if l['t'][i]==' ' or l['t'][j-1]==' ': continue
            see(1,l['y']); kn=a.ev("()=>[...document.querySelectorAll('.knob i')].map(e=>{const b=e.getBoundingClientRect();return [b.x-5,b.y-5,b.width+10,b.height+10]})"); p0=scr(1,l['x0'][i]+.25,l['y']+l['h']*.5)
            if any(q[0]-4<=p0[0]<=q[0]+q[2]+4 and q[1]-14<=p0[1]<=q[1]+q[3]+14 for q in kn) or a.ev("p=>!!document.elementFromPoint(...p)?.closest('.selm,.toast')",p0): esc()
            drag(1,l,i,l,j); c=cur(); want=l['t'][i:j]
            if ' ' in want: # several words: one missing letter at an end is taken in
                if i>0 and word.match(l['t'][i]) and word.match(l['t'][i-1]) and not(i>1 and word.match(l['t'][i-2])): want=l['t'][i-1]+want
                if j<len(l['t']) and word.match(l['t'][j-1]) and word.match(l['t'][j]) and not(j+1<len(l['t']) and word.match(l['t'][j+1])): want+=l['t'][j]
            n+=1; g=c and c['t'].replace(' ','')==want.replace(' ',''); good+=bool(g)
            if not g: print('   ',d,repr(want),repr(c and c['t']))
        t(good==n,f'{d}: every stroke gives exactly its letters',f'{good}/{n}')
    # two columns: a stroke down the left column never touches the right one
    openp('two_col'); L=geo(1); b=[l for l in L if 'disappears during' in l['t']][0]; e=[l for l in L if 'practitioners. The average' in l['t']][0]; see(1,b['y']); drag(1,b,0,e,len(e['t'])); c=cur(); t(c['t'].startswith('disappears during stress periods, which suggests that funding') and c['t'].endswith('equals 3.2') ,'down one column',c['t'][:200]); W=a.ev("()=>__shTest.A.reader.sizes[0][0]"); t(all(x[0]+x[2]<W/2+4 for x in c['b']['1']),'bars stay in the column',c['b']); bs=c['b']['1']; t(len(bs)==e['i']-b['i']+1-sum(1 for l in L[b['i']:e['i']+1] if l['y']==0) or len(bs)>=5,'one bar per line',len(bs)); t(all(bs[i][1]+bs[i][3]<=bs[i+1][1]+.02 for i in range(len(bs)-1)),'bars do not overlap',bs)
    # the white space beside and between the lines
    openp('calendar'); L=geo(1); k=[l for l in L if l['t'].startswith('Tüketici')][0]; m=[l for l in L if l['t'].startswith('olup')][0]; p=scr(1,k['x0'][0]-30,k['y']+5); q=scr(1,m['x']+m['w']+160,m['y']+m['h']+6); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(*q,steps=10); pg.mouse.up(); pg.wait_for_timeout(80); c=cur(); t(c and c['t'].startswith('Tüketici kredisi') and c['t'].endswith('arttı.') and len(c['b']['1'])==3,'from margin to margin: the whole paragraph',c)
    # words, sentences, numbers
    o=k['t'].index('3.659')+2; p=scr(1,k['x0'][o],k['y']+6); pg.mouse.dblclick(*p); pg.wait_for_timeout(80); t(cur()['t']=='3.659','double click: the whole number',cur()); esc(); o=k['t'].index('12,7')+1; p=scr(1,k['x0'][o],k['y']+6); pg.mouse.dblclick(*p); pg.wait_for_timeout(80); t(cur()['t']=='−12,7','with its sign',cur()); esc(); p=scr(1,m['x0'][8],m['y']+6); pg.mouse.click(*p,click_count=3); pg.wait_for_timeout(80); t(cur()['t']=='Toplam kredi 29.841 milyar TL olup 38,5 milyar TL arttı.','three clicks: the sentence over two lines',cur())
    # copying
    got=a.ev("()=>{const d=new DataTransfer(),e=new ClipboardEvent('copy',{clipboardData:d,bubbles:true,cancelable:true});document.dispatchEvent(e);return d.getData('text/plain')}"); t('Toplam kredi 29.841' in got and 'arttı.' in got,'copy',got); esc(); t(cur() is None,'Escape lets go')
    ta=[l for l in L if l['t'] in('TÜFE yıllık (%)','30,08')]; drag(1,ta[0],0,ta[1],5); got=a.ev("()=>{const d=new DataTransfer(),e=new ClipboardEvent('copy',{clipboardData:d,bubbles:true,cancelable:true});document.dispatchEvent(e);return d.getData('text/plain')}"); t(got=='TÜFE yıllık (%)\t29,8\t30,08','cells of a row are copied with tabs',repr(got)); esc()
    # shift click extends
    p=scr(1,k['x0'][0]+.3,k['y']+6); q=scr(1,k['x1'][15]-.3,k['y']+6); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(*q,steps=5); pg.mouse.up(); t(cur()['t']=='Tüketici kredisi',"first",cur()); z=k['t'].index('TL')+2; p=scr(1,k['x1'][z-1]-.3,k['y']+6); pg.keyboard.down('Shift'); pg.mouse.click(*p); pg.keyboard.up('Shift'); pg.wait_for_timeout(60); t(cur()['t']=='Tüketici kredisi 3.659 milyar TL','Shift and click',cur()); esc()
    # zoom and rotation
    for z in (.6,2):
        a.ev("z=>__shTest.A.reader.setZ(z)",z); pg.wait_for_timeout(700); see(1,k['y']); drag(1,k,0,k,16); t(cur()['t']=='Tüketici kredisi',f'zoom {z}',cur()); esc()
    a.ev("()=>__shTest.A.reader.setZ('auto')"); pg.wait_for_timeout(400)
    for rot in (90,180,270):
        a.ev("r=>{const R=__shTest.A.reader;R.rot=r;for(const n of [...R.pv.keys()])R.drop(n);R.relayout(true)}",rot); pg.wait_for_timeout(900)
        sc=lambda x,y:a.ev("([x,y])=>{const R=__shTest.A.reader,e=R.rect(1,x,y,0.01,0.01,'');const b=R.pv.get(1).el.getBoundingClientRect();return [b.left+parseFloat(e.style.left)/100*b.width,b.top+parseFloat(e.style.top)/100*b.height]}",[x,y])
        p=sc(k['x0'][0]+.4,k['y']+6); q=sc(k['x1'][15]-.4,k['y']+6); a.ev("([x,y])=>{const s=__shTest.A.reader.sc,b=s.getBoundingClientRect();s.scrollTop+=y-b.top-b.height/2;s.scrollLeft+=x-b.left-b.width/2}",p); pg.wait_for_timeout(150); p=sc(k['x0'][0]+.4,k['y']+6); q=sc(k['x1'][15]-.4,k['y']+6); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(*q,steps=6); pg.mouse.up(); pg.wait_for_timeout(60); t((cur() or {}).get('t')=='Tüketici kredisi',f'rotated {rot}',cur()); esc()
    a.ev("()=>{const R=__shTest.A.reader;R.rot=0;for(const n of [...R.pv.keys()])R.drop(n);R.relayout(true)}"); pg.wait_for_timeout(500)
    # over the page break, with the page moving along
    openp('long'); L=geo(1); l=[x for x in L if len(x['t'])>40][-1]; see(1,l['y']); p=scr(1,l['x0'][0]+.3,l['y']+5); b=a.ev("()=>{const b=__shTest.A.reader.sc.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}"); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(p[0]+40,b[3]-4,steps=8); pg.wait_for_timeout(1500); pg.mouse.up(); c=cur(); t(c and len(c['b'])>=2,'the page moves on and the selection runs over the break',c and (list(c['b']),c['t'][:80])); a.shot('25_long'); pg.click('.selm [data-hl=g]'); pg.wait_for_timeout(500); M=a.db('list','marks',{'where':{'doc':ids['long']},'order':'page'}); t(len(M)>=2 and M[0]['data']['q']!=M[1]['data']['q'] and M[0]['page']!=M[1]['page'],'each page keeps its own part',[(m['page'],m['data']['q'][:40]) for m in M])
    # scanned page
    openp('scan',2500); L=geo(1); t(L and len(L)>3,'scan has lines'); a.shot('25_scan0')
    l=max(L,key=lambda x:len(x['t'])); ws=l['t'].split(' '); i=l['t'].index(ws[2]); see(1,l['y']); drag(1,l,i,l,i+len(ws[2]+' '+ws[3])); t(cur()['t']==ws[2]+' '+ws[3],'scan: two words',(cur(),ws[:5])); a.shot('25_scan'); esc()
    # search marks
    openp('calendar'); pg.keyboard.press('Control+f'); pg.keyboard.type('kredi'); pg.wait_for_timeout(600); f=a.ev("()=>[...document.querySelectorAll('.hl.find')].map(e=>[e.dataset.k,e.style.left,e.style.width])"); t(len(f)>=4,'search marks',f); a.shot('25_find'); pg.keyboard.press('Escape'); t(not a.errs,'no errors',a.errs[:3])
if 'edit' in P:
    openp('calendar'); a.ev("async d=>{for(const m of await bridge.call('db','list','marks',{}))await bridge.call('db','del','marks',m.id)}"); L=geo(1); k=[l for l in L if l['t'].startswith('Tüketici')][0]; k2=[l for l in L if l['t'].startswith('ticari')][0]; drag(1,k,0,k,16); pg.click('.selm [data-hl=y]'); pg.wait_for_timeout(500); M=a.db('list','marks',{}); t(len(M)==1 and M[0]['data']['q']=='Tüketici kredisi' and abs(M[0]['data']['b'][0][0]-k['x0'][0])<.05 and abs(M[0]['data']['b'][0][0]+M[0]['data']['b'][0][2]-k['x1'][15])<.05,'highlight ends at the letter',M); t(cur() is None and a.ev("()=>!document.querySelector('.pks')"),'selection is gone afterwards')
    p=scr(1,k['x0'][5],k['y']+6); pg.mouse.click(*p); pg.wait_for_timeout(200); t(pg.locator('.selm [data-hlm]').count()==3 and pg.locator('.knob').count()==2,'a click on a highlight opens its menu and both handles'); a.shot('25_edit')
    kb=pg.locator('.knob.kb i').bounding_box(); z=k2['t'].index('krediler')+8; q=scr(1,k2['x1'][z-1],k2['y']+6); pg.mouse.move(kb['x']+5,kb['y']+5); pg.mouse.down(); pg.mouse.move(*q,steps=10); pg.wait_for_timeout(60); a.shot('25_pull'); pg.mouse.up(); pg.wait_for_timeout(300); M=a.db('list','marks',{}); t(len(M)==1 and M[0]['data']['q']=='Tüketici kredisi 3.659 milyar TL (−12,7), bireysel kart 3.524 milyar TL (−70,4), ticari ve diğer krediler' and len(M[0]['data']['b'])==2,'pulled over two lines',M[0]['data']['q'])
    ka=pg.locator('.knob.ka i').bounding_box(); z=k['t'].index('3.659'); q=scr(1,k['x0'][z],k['y']+6); pg.mouse.move(ka['x']+5,ka['y']+5); pg.mouse.down(); pg.mouse.move(*q,steps=10); pg.mouse.up(); pg.wait_for_timeout(300); M=a.db('list','marks',{}); t(M[0]['data']['q'].startswith('3.659 milyar') and M[0]['data']['q'].endswith('diğer krediler'),'the other end too',M[0]['data']['q'])
    p=scr(1,k['x0'][30],k['y']+6); pg.keyboard.press('Escape'); pg.wait_for_timeout(100); t(pg.locator('.knob').count()==0,'Escape puts the handles away'); pg.mouse.click(*p); pg.wait_for_timeout(200); pg.click('.selm [data-hlc=g]'); pg.wait_for_timeout(200); t(a.db('list','marks',{})[0]['color']=='g','colour'); pg.mouse.click(*scr(1,300,330)); pg.wait_for_timeout(150); t(pg.locator('.knob').count()==0 and pg.locator('.selm').count()==0,'a click elsewhere closes it'); pg.mouse.click(*p); pg.wait_for_timeout(200); pg.click('.selm [data-hlm=del]'); pg.wait_for_timeout(300); t(len(a.db('list','marks',{}))==0,'delete'); pg.click('.toast button:has-text("Geri al")'); pg.wait_for_timeout(300); t(len(a.db('list','marks',{}))==1,'undo')
    # a highlight made by an older version
    a.ev("async d=>{for(const m of await bridge.call('db','list','marks',{}))await bridge.call('db','del','marks',m.id);await bridge.call('db','put','marks',{id:'old1',doc:d,page:1,kind:'hl',color:'y',created:1,data:{b:[[79,258.1,60,11.2]],q:'Tüketici k',sec:'Krediler'}});await __shTest.A.reader.loadMarks()}",ids['calendar']); pg.wait_for_timeout(200); before=json.dumps(a.db('list','marks',{})); pg.mouse.click(*scr(1,100,263)); pg.wait_for_timeout(200); esc(); t(json.dumps(a.db('list','marks',{}))==before,'an old highlight is not touched by looking at it'); t(pg.locator('.knob').count()==0,'handles away')
    # highlighter
    a.ev("async d=>{for(const m of await bridge.call('db','list','marks',{}))await bridge.call('db','del','marks',m.id);await __shTest.A.reader.loadMarks()}"); pg.click('[data-id=pen]'); t(pg.locator('[data-pen]').count()==5,'pen colours'); pg.click('[data-pen=p]'); drag(1,k,0,k,8); pg.wait_for_timeout(250); drag(1,k2,0,k2,6); pg.wait_for_timeout(250); pg.click('[data-pen=u]'); z=k2['t'].index('22.657'); drag(1,k2,z,k2,z+6); pg.wait_for_timeout(300); M=sorted([(m['kind'],m['color'],m['data']['q']) for m in a.db('list','marks',{})]); t(M==[('hl','p','Tüketici'),('hl','p','ticari'),('ul','b','22.657')],'three strokes, three marks, no menu',M); t(pg.locator('.selm').count()==0,'no menu'); a.shot('25_pen'); pg.click('[data-id=pendone]'); pg.wait_for_timeout(100); t(pg.locator('[data-id=pen]').count()==1 and pg.locator('[data-pen]').count()==0,'pen away'); t(not a.errs,'no errors',a.errs[:3])
if 'note' in P:
    a.ev("async d=>{for(const m of await bridge.call('db','list','marks',{}))await bridge.call('db','del','marks',m.id)}"); openp('long'); pg.click('[data-id=notewin]'); pg.wait_for_timeout(500); t(pg.locator('.nwin.dk').is_visible(),'beside the document at first'); pg.click('[data-id=ndock]'); pg.wait_for_timeout(300); pg.click('[data-id=ncompose]'); t(pg.locator('.nwin.flt').is_visible() and a.ev("()=>document.activeElement.dataset.id")=='ncompose','the button opens it with the cursor in it')
    n0=a.ev("()=>__shTest.A.reader.n"); pg.keyboard.type('ilk düşünce'); b=a.ev("()=>{const b=__shTest.A.reader.sc.getBoundingClientRect();return [b.left+80,b.top+200]}"); pg.mouse.move(*b); pg.mouse.wheel(0,2600); pg.wait_for_timeout(900); n1=a.ev("()=>__shTest.A.reader.n"); t(n1>n0,'the document scrolls while the note is being written',(n0,n1)); t(a.ev("()=>document.activeElement.dataset.id")=='ncompose' and pg.inner_text('[data-id=ncompose]').strip()=='ilk düşünce','cursor and text stay'); t(f's.{n1}' in pg.inner_text('.ncp'),'the page follows',pg.inner_text('.ncp')); pg.keyboard.type(' devam'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500); M=a.db('list','marks',{}); t(len(M)==1 and M[0]['data']['text']=='ilk düşünce devam' and M[0]['page']==n1 and M[0]['kind']=='clip','Enter saves with the page',M); t(pg.inner_text('[data-id=ncompose]').strip()=='' and pg.locator('.nc').count()==1,'and the field is empty again')
    # a passage
    openp('calendar'); t(pg.locator('.nc').count()==0 and pg.locator('.nwin').is_visible(),'another document, its own notes'); L=geo(1); k=[l for l in L if l['t'].startswith('Tüketici')][0]; drag(1,k,0,k,16); pg.click('.selm [data-sel=note]'); pg.wait_for_timeout(600); t(pg.locator('.scr').count()==0,'no window in front of the page'); t(a.ev("()=>document.activeElement.dataset.id")=='ntext','cursor in the new note'); pg.keyboard.type('Kart borcu neden düştü?'); pg.wait_for_timeout(900); M=a.db('list','marks',{'where':{'doc':ids['calendar']}}); t(len(M)==1 and M[0]['kind']=='hl' and M[0]['data']['q']=='Tüketici kredisi' and M[0]['data']['text']=='Kart borcu neden düştü?' and M[0]['data']['sec']=='Krediler','saved while typing',M); t(pg.locator('.pin').count()==1,'sign on the page')
    # second passage while the first is open, with N
    z=k['t'].index('3.524'); drag(1,k,z,k,z+5); pg.keyboard.press('n'); pg.wait_for_timeout(600); pg.keyboard.type('ikinci'); drag(1,k,z+6,k,z+12); pg.wait_for_timeout(300); M=a.db('list','marks',{'where':{'doc':ids['calendar']}}); t(sorted(m['data'].get('text','') for m in M)==['Kart borcu neden düştü?','ikinci'],'N makes a note; clicking back into the page saves it',[m['data'] for m in M]); esc(); a.shot('25_note')
    t(pg.locator('.nc').first.inner_text().startswith('3.524') ,'newest on top',pg.locator('.nc').first.inner_text()); pg.locator('.nc').first.locator('[data-id=ncol]').click(); pg.click('.menu button:has-text("Mavi")'); pg.wait_for_timeout(300); t([m['color'] for m in a.db('list','marks',{'where':{'doc':ids['calendar']}}) if m['data']['q']=='3.524']==['b'],'colour')
    pg.locator('.nc').first.locator('[data-id=nact]').click(); pg.click('.menu button:has-text("Notu sil")'); pg.wait_for_timeout(300); t(pg.locator('.nc').count()==1,'delete'); pg.click('.toast button:has-text("Geri al")'); pg.wait_for_timeout(300); t(pg.locator('.nc').count()==2,'undo')
    # a highlight made on the page appears at once and its ends change the quotation there
    pg.locator('.pin').first.click(); pg.wait_for_timeout(300); t(a.ev("()=>document.activeElement.dataset.id")=='ntext','the sign on the page opens its note')
    # move, size, remember
    h1=pg.locator('.nhd').bounding_box(); b0=pg.locator('.nwin').bounding_box(); pg.mouse.move(h1['x']+190,h1['y']+12); pg.mouse.down(); pg.mouse.move(h1['x']-110,h1['y']-130,steps=8); pg.mouse.up(); b1=pg.locator('.nwin').bounding_box(); t(abs(b1['x']-b0['x']+300)<3 and abs(b1['y']-b0['y']+142)<3,'moves',(b0,b1)); pg.mouse.move(b1['x']+b1['width']-3,b1['y']+b1['height']-3); pg.mouse.down(); pg.mouse.move(b1['x']+b1['width']+87,b1['y']+b1['height']+37,steps=8); pg.mouse.up(); b2=pg.locator('.nwin').bounding_box(); t(abs(b2['width']-b1['width']-90)<4 and abs(b2['height']-b1['height']-40)<4,'grows',(b1,b2)); a.shot('25_moved')
    pg.wait_for_timeout(300); pg.reload(); pg.wait_for_selector('body[data-ready="1"]'); a.nav('#/summary/'+ids['calendar'],1000); b3=pg.locator('.nwin').bounding_box(); t(all(abs(b3[q]-b2[q])<2 for q in b2),'same place after a restart',(b2,b3)); t(pg.locator('.nc').count()==2,'notes are there')
    a.nav('#/notes/'+ids['calendar'],700); t(pg.locator('.clip').count()==2,'the same notes on the Notes page'); t(not pg.locator('.nwin').is_visible(),'not on top of the Notes page'); pg.click('[data-id=notewin]'); pg.wait_for_timeout(400); pg.locator('.nwin .nc .nt').first.fill('değişti'); pg.wait_for_timeout(900); t('değişti' in pg.inner_text('.tool'),'the Notes page follows'); a.nav('#/home',500); t(not pg.locator('.nwin').is_visible(),'not in the way outside a document'); a.nav('#/read/'+ids['calendar'],800); pg.click('[data-id=nclose]'); pg.wait_for_timeout(200); t(not pg.locator('.nwin').is_visible() and 'on' not in (pg.get_attribute('[data-id=notewin]','class')).split(),'closes')
    L=geo(1); drag(1,k,0,k,8); pg.click('.selm [data-hl=y]'); pg.wait_for_timeout(500); pg.click('.toast button:has-text("Not yaz")'); pg.wait_for_timeout(500); t(pg.locator('.nwin').is_visible() and a.ev("()=>document.activeElement.dataset.id")=='ntext','from the notice straight to writing')
    # area of the page
    pg.keyboard.press('Escape'); pg.click('[data-id=ptools]'); pg.click('.menu button:has-text("Alan seç")'); p=scr(1,120,135); q=scr(1,480,210); pg.mouse.move(*p); pg.mouse.down(); pg.mouse.move(*q,steps=6); pg.mouse.up(); pg.wait_for_timeout(700); pg.click('.selm [data-sel=note]'); pg.wait_for_timeout(700); t(pg.locator('.nc img').count()==1,'a picture of an area'); a.shot('25_area'); t(not a.errs,'no errors',a.errs[:3])
    # English and the light theme
    a.ev("async()=>{await bridge.call('set','lang','en');await bridge.call('set','theme','white')}"); pg.wait_for_timeout(700); t('Notes' in pg.inner_text('.nhd'),'English',pg.inner_text('.nhd')); a.shot('25_en'); a.ev("async()=>{await bridge.call('set','lang','tr');await bridge.call('set','theme','tt-dark')}"); pg.wait_for_timeout(500)
if 'pop' in P:
    openp('calendar'); 
    if not pg.locator('.nwin').is_visible(): pg.click('[data-id=notewin]')
    pg.wait_for_timeout(300); n=a.ev("()=>document.querySelectorAll('.nc').length")
    pg.click('[data-id=npop]'); pg.wait_for_timeout(1500); pp=[p for c in a.b.contexts for p in c.pages if p!=pg]; t(len(pp)==1 and pg.locator('.nwin').count()==0,'its own window',[p.url for p in pp])
    if pp:
        w=pp[0]; t(w.locator('.nc').count()==n,'with the notes'); w.fill('[data-id=ncompose]','dışarıdan yazıldı'); w.press('[data-id=ncompose]','Enter'); pg.wait_for_timeout(700); t(any(m['data'].get('text')=='dışarıdan yazıldı' for m in a.db('list','marks',{'where':{'doc':ids['calendar']}})),'writes into the library'); L=geo(1); k=[l for l in L if l['t'].startswith('ticari')][0]; drag(1,k,0,k,6); pg.click('.selm [data-sel=note]'); pg.wait_for_timeout(700); t(w.evaluate("()=>document.activeElement.dataset.id")=='ntext','a passage chosen in the app lands there'); w.screenshot(path=ROOT+'/tests/out/25_pop.png'); w.evaluate("()=>setTimeout(()=>document.querySelector('[data-id=npop]').click(),50)"); pg.wait_for_timeout(900); t(pg.locator('.nwin.flt').is_visible() and pg.locator('.nc').count()==n+2,'and back into the app',pg.locator('.nc').count())
    t(not a.errs,'no errors',a.errs[:3])
print(f'{ok}/{ok+bad}'); a.close()
