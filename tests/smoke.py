import sys;sys.path.insert(0,'tests');from el import *
a=App('/tmp/sh1')
print('ready',round(a.ready,2),flush=True); a.shot('01'); print('shot',flush=True)
f=PDF+'/digital_tr.pdf'
import threading
r=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",f);print(r,flush=True)
a.ev("location.reload()");a.pg.wait_for_selector('body[data-ready="1"]');d=a.wait('digital_tr.pdf',20);print(d['status'],d['meta'],flush=True); a.nav('#/read/'+d['id'],1500);a.shot('02'); print(a.errs, a.ev('location.hash'))
a.close()
