# Fetching the speech model: asks first, goes on where it stopped, refuses a damaged file, says so when offline. A small stand-in package from a server on this machine.
import sys,http.server,threading,hashlib,tarfile,io,os,time;from el import *
t=T();R=os.urandom
files={'turbo-encoder.int8.onnx':R(900000),'turbo-decoder.int8.onnx':R(700000),'turbo-tokens.txt':b'x 1\n'*500}
b=io.BytesIO();T_=tarfile.open(fileobj=b,mode='w:bz2')
for n,d in {**files,'extra.wav':b'0'*5000}.items(): i=tarfile.TarInfo('sherpa-onnx-whisper-turbo/'+n);i.size=len(d);T_.addfile(i,io.BytesIO(d))
T_.close();PK=b.getvalue();st={'bad':0,'slow':0,'cut':0,'ranges':[]}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):
        r=s.headers.get('range');a=int(r.split('=')[1].split('-')[0]) if r else 0;st['ranges'].append(a);d=(PK[:-4]+b'ABCD' if st['bad'] else PK)[a:];s.send_response(206 if r else 200);s.send_header('content-length',str(len(d)));s.end_headers()
        try:
            for k in range(0,len(d),60000):
                s.wfile.write(d[k:k+60000]);s.wfile.flush()
                if st['cut'] and k>300000: st['cut']=0;s.connection.close();return
                if st['slow']: time.sleep(.15)
        except OSError: pass
S=http.server.ThreadingHTTPServer(('127.0.0.1',8198),H);threading.Thread(target=S.serve_forever,daemon=True).start()
env={'SHREDDER_SPEECH':json.dumps({'url':'http://127.0.0.1:8198/m','size':len(PK),'sha':hashlib.sha256(PK).hexdigest(),'files':{n:len(d) for n,d in files.items()}})}
a=App('/tmp/s31',port=9399,env=env);pg=a.pg;W=pg.wait_for_timeout;P='/tmp/s31/speech/'
def wait(f,n=100):
    for i in range(n):
        if f(): return True
        W(150)
    return False
a.nav('#/tell',700);t(pg.is_visible('.tta'),'works without any document');t('ters' not in pg.inner_text('.tool'),'');pg.click('.tcmp .mic');W(400);x=pg.inner_text('.dlg');t('MB indirilir' in x and 'bilgisayarından çıkmaz' in x,'asks before fetching, says where the voice stays');t(not st['ranges'],'nothing fetched before the click')
a.ev("()=>bridge.call('set','offline',true)");W(200);pg.click('[data-id=spgo]');t(wait(lambda:'Çevrimdışı mod açık' in pg.inner_text('.dlg')),'offline mode is respected');t(not st['ranges'],'no request while offline');a.ev("()=>bridge.call('set','offline',false)");W(200)
st['bad']=1;pg.click('[data-id=spgo]');t(wait(lambda:'bozuk' in pg.inner_text('.dlg')),'a damaged file is refused');t(not os.path.exists(P+'whisper-turbo.part') and not os.path.exists(P+'whisper-turbo'),'and deleted');st['bad']=0
st['slow']=1;pg.click('[data-id=spgo]');W(1200);a.shot('t31_get');t('İndiriliyor' in pg.inner_text('.dlg'),'progress is shown');pg.click('[data-id=spstop]');t(wait(lambda:'Durduruldu' in pg.inner_text('.dlg')),'can be stopped');sz=os.path.getsize(P+'whisper-turbo.part');t(0<sz<len(PK),'the part stays');st['slow']=0;st['cut']=1;st['ranges']=[];pg.click('[data-id=spgo]');t(wait(lambda:a.ev("()=>bridge.call('speechState')")['ready']),'fetched and unpacked');t(st['ranges'][0]==sz and len(st['ranges'])==2 and st['ranges'][1]>sz,'goes on where it stopped, also after a cut: %s of %s'%(st['ranges'],sz));t(sorted(os.listdir(P+'whisper-turbo'))==sorted([*files,'ok']),'only the needed files are kept');t(not os.path.exists(P+'whisper-turbo.part'),'the package is removed');W(300);t(pg.query_selector('.dlg') is None,'the window closes by itself')
# the stand-in model is no real one: the error must be told and the button come back
W(1500);t(wait(lambda:'Konuş' in pg.inner_text('.tcmp .mic'),120),'a failing start gives the button back: '+pg.inner_text('.tcmp .mic'));t(pg.query_selector('.toast.err') is not None,'and says so')
a.nav('#/settings?g=voice',500);pg.click('[data-id=spdel]');pg.click('.dlg [data-id=ok]');W(700);t(not os.path.exists(P+'whisper-turbo') and 'İndir' in pg.inner_text('.tool'),'model can be removed')
t(not [e for e in a.errs if 'PAGEERR' in e],'%s'%a.errs[:3]);a.close();sys.exit(0 if t.end('t_speech') else 1)
