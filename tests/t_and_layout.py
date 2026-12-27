# Layout of the Android build at cover, open and turned Fold sizes, with app zoom, in both languages. Library comes from a Windows backup.
import sys,re;sys.path.insert(0,'tests');from and_ import *;from el import T
import zipfile
src=open('tests/t_crawl.py').read();AUD=re.search(r'AUD=r"""([\s\S]*?)"""',src).group(1).replace("document.querySelectorAll('.tool,.side,.top,.rb,","document.querySelectorAll('.tool,.side,.top,").replace(",.rb>button",'').replace("e.closest('.map,","e.closest('.rb,.map,")
d='/tmp/andl';shutil.rmtree(d,ignore_errors=True);os.makedirs(d+'/files');z=zipfile.ZipFile('tests/windows.shredder');open(d+'/mirror.db','wb').write(z.read('shredder.db'))
for n in z.namelist():
    if n.startswith('files/'): open(d+'/'+n,'wb').write(z.read(n))
t=T();a=And(d,port=8140,mock=8141,keep=True);pg=a.pg;D={x['name']:x['id'] for x in a.db('list','docs',{})};A,B=D['digital_tr.pdf'],D['tables.pdf'];a.call('set','navHide',None);a.call('set','layout',None)
R=['#/home','#/library',f'#/shred/{A}',f'#/shred/{A}?v=res',f'#/read/{A}',f'#/summary/{A}',f'#/arguments/{A}',f'#/arguments/{A}?v=map',f'#/numbers/{B}?v=list',f'#/numbers/{B}?v=check',f'#/tables/{B}',f'#/tables/{B}?v=work',f'#/map/{A}',f'#/test/{A}',f'#/test/{A}?t=know',f'#/notes/{A}','#/notes',f'#/ask/{A}']+['#/settings?g='+g for g in('general','look','reading','shred','tools','ai','web','test','privacy','storage','about')]
bad={};n=0;c=pg.context.new_cdp_session(pg)
SZ=[(344,840,1),(384,900,1),(412,960,1),(412,960,1.25),(412,560,1),(900,412,1),(800,740,1),(860,960,1),(860,960,1.4),(960,860,1),(600,960,1)]
for lang in('tr','en'):
    a.call('set','lang',lang);pg.wait_for_timeout(200)
    for w,h,zf in SZ:
        W,H=int(w/zf),int(h/zf);c.send('Emulation.setDeviceMetricsOverride',{'width':W,'height':H,'deviceScaleFactor':1,'mobile':True,'screenWidth':W,'screenHeight':H});a.ev("w=>__n('metrics','',{w})",W);pg.wait_for_timeout(400)
        for r in R:
            a.nav(r,230);n+=1
            for x in pg.evaluate(AUD): bad.setdefault(x,[]).append(f'{lang} {w}x{h}@{zf} {r[:22]}')
            if lang=='tr' and (w,h,zf) in((384,900,1),(860,960,1)): pg.screenshot(path=f'tests/out/L{w}_{R.index(r):02d}.png')
print('views',n);t(not bad,'problems '+str(len(bad)));[print('  ',k.replace('\n',' '),'|',len(v),v[0]) for k,v in sorted(bad.items(),key=lambda x:-len(x[1]))[:50]]
x=a.ev("()=>document.body.innerText");t(not a.errs,'console '+str(a.errs[:3]));a.close();t.end('android layout')
