# The model sometimes returns nothing at all (documented: after a tool result). The reader must always see an answer or an error with a way on.
import sys;sys.path.insert(0,'tests');from el import *;from mk import *
t=T();m=Mock(8178);shutil.rmtree('/tmp/sem',ignore_errors=True);a=App('/tmp/sem',port=9398,env={'SHREDDER_API_BASE':'http://127.0.0.1:8178'},size='2000x1250x24');pg=a.pg;W=pg.wait_for_timeout;pg.set_viewport_size({'width':1533,'height':900})
D=a.ev("async p=>{const r=await bridge.call('importFile',p,false);return (r.doc||r.dup).id}",PDF+'/digital_tr.pdf');a.ev("async k=>{await bridge.call('keySet',k);await bridge.call('set','theme','ttc');await bridge.call('set','askNet','off')}",KEY);pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.wait('digital_tr.pdf');a.nav('#/read/'+D,900);pg.query_selector('.aip:not(.hide)') or pg.click('[data-id=ai]');W(500)
P='.aip>.chatp .cmp textarea' if pg.query_selector('.aip>.chatp .cmp textarea') else '.aip .cmp textarea'
def idle():
    q=0
    for i in range(200):
        W(100);q=0 if pg.query_selector('[data-id=stop]') else q+1
        if q>5: return
def ask(q,**k): m.ctl(**{'void':0,'calc':None,'pre':None,'voidStop':None,'voidAlways':False,**k});n=len(m.log());pg.fill(P,q);pg.keyboard.press('Enter');W(300);idle();W(200);return m.log()[n:]
LAST="()=>{const l=[...document.querySelectorAll('.aip .msgs .msg')].at(-1);return [l.className,l.innerText]}"
LONG='Swap hariç net rezerv, ödünç alınan dövizi dışarıda bırakır. '*12
L_=ask('Swap hariç net rezerv neden bakılır?',calc='40-25',pre=LONG,void=1);c,x=a.ev(LAST);t('assistant' in c and 'Swap hariç net rezerv' in x,'written before the calculation, empty afterwards: the answer is shown '+x[:60]);t(x.count('Swap hariç net rezerv, ödünç')==12,'once and whole')
L_=ask('Peki ya net rezerv?',calc='40-25',pre='Önce hesaplayayım.',void=1);c,x=a.ev(LAST);t('assistant' in c and 'Tahvil' in x and 'Önce hesap' not in x,'nothing but a remark before, empty afterwards: asked once more');t(any('Write the complete answer' in json.dumps(z['body']['messages'][-1]) for z in L_),'with a clear request');t(all(z['body']['messages'][-1]['role']=='user' for z in L_),'valid order')
L_=ask('Kısaca?',void=1,voidAlways=True);c,x=a.ev(LAST);t('assistant' in c and 'Tahvil' in x,'empty at once: asked once more')
L_=ask('Düşünürken sınıra takılırsa?',void=1,voidAlways=True,voidStop='max_tokens');c,x=a.ev(LAST);t('assistant' in c and 'Tahvil' in x,'all room used for thinking: asked once more');t(any(z['body']['max_tokens']>16000 for z in L_),'with more room')
L_=ask('Hep boş dönerse?',void=99,voidAlways=True);c,x=a.ev(LAST);t('boş' in x and len(L_)<=4,f'always empty: said plainly after {len(L_)} requests: '+x[:80]);a.shot('te_err');m.ctl(void=0);t(pg.locator('.aip .msgs [data-id=askagain]').count()==1,'button to ask again');pg.click('.aip .msgs [data-id=askagain]');W(300);idle();W(300);c,x=a.ev(LAST);t('assistant' in c and 'Tahvil' in x,'and it answers')
# a question left without an answer by an earlier version, or by closing the app in the middle
ch=a.db('list','chats',{'order':'-updated','limit':1})[0];a.ev("([c,p])=>bridge.call('db','put','msgs',{id:'mq',chat:c.id,parent:p,role:'user',created:Date.now(),data:{text:'Yanıtsız kalan soru',imgs:[],chips:{}}}).then(()=>bridge.call('db','patch','chats',c.id,{meta:{...c.meta,leaf:'mq'}}))",[ch,ch['meta']['leaf']]);pg.reload();pg.wait_for_selector('body[data-ready="1"]');a.nav('#/read/'+D,1200);c,x=a.ev(LAST);t('Yanıtsız kalan soru' in x and 'Yeniden sor' in x,'old unanswered question offers to ask again');a.shot('te_old');pg.click('.aip .msgs [data-id=askagain]');W(300);idle();W(300);c,x=a.ev(LAST);t('assistant' in c and 'Tahvil' in x,'answered now')
# nothing pushes the talk sideways, at any text size
for z in(1,1.3,1.6):
    a.ev("z=>bridge.call('set','aiZ',z)",z);W(200);m.ctl(math=1);ask('Formül ve tablo ver');m.ctl(math=None);w=a.ev("()=>{const l=document.querySelector('.aip .msgs');return [l.scrollWidth,l.clientWidth,getComputedStyle(l).overflowX]}");t(w[0]<=w[1]+1 or w[2]=='hidden',f'no sideways scrolling at {z}: {w}')
a.shot('te_zoom');t(not a.errs,'no errors %s'%a.errs[:3]);a.close();sys.exit(0 if t.end('t_empty') else 1)
