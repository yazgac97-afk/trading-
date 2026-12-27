import sys;sys.path.insert(0,'tests');from el import *;from mk import *
m=Mock();a=App('/tmp/sh1',env={'SHREDDER_API_BASE':'http://127.0.0.1:8123'})
ids={}
for f in ['digital_tr.pdf','tables.pdf','math.pdf','two_col.pdf']:
    ids[f]=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return r.doc.id}",PDF+'/'+f)
a.ev("k=>bridge.call('keySet',k)",KEY); a.ev("location.reload()");a.pg.wait_for_selector('body[data-ready="1"]')
for f in ids: print(f,a.wait(f)['status'],flush=True)
D=ids['digital_tr.pdf'];a.nav('#/home',900);a.shot('v_home');a.nav('#/library',1200);a.shot('v_lib')
a.nav('#/shred/'+D,900);a.shot('v_shred');a.pg.click('[data-p=full]');a.pg.wait_for_timeout(500);a.shot('v_shred2');a.pg.click('[data-id=go]');a.pg.wait_for_timeout(700)
if a.pg.query_selector('[data-id=ok]'): a.pg.click('[data-id=ok]')
for i in range(150):
    r=a.db('list','runs',{})
    if r and r[0]['status'] not in('running','ready'):break
    time.sleep(.2)
print(r[0]['status'],r[0]['meta'],r[0]['cost'],flush=True);a.pg.wait_for_timeout(800);a.shot('v_res')
for s in ['summary','arguments','numbers','map']: a.nav(f'#/{s}/{D}',1100);a.shot('v_'+s)
a.pg.click('[data-v=map]') if 0 else None
a.nav('#/arguments/'+D,700);a.pg.click('button[data-v=map]');a.pg.wait_for_timeout(700);a.shot('v_argmap')
T=ids['tables.pdf'];a.nav('#/tables/'+T,900);a.pg.click('[data-tab="2"] button[aria-expanded]');a.pg.wait_for_timeout(900);a.shot('v_tables');a.nav('#/numbers/'+T+'?v=check',800);a.shot('v_check');a.nav('#/numbers/'+T+'?v=net',900);a.shot('v_net')
a.nav('#/test/'+D,700);a.shot('v_test');a.nav('#/ask/'+D,700);a.shot('v_ask');a.nav('#/settings?g=ai',700);a.shot('v_setai');a.nav('#/settings?g=privacy',700);a.shot('v_priv')
print('\n'.join(a.errs[:20]));a.close();m.stop();print(open('/tmp/mock.err').read()[:800])
