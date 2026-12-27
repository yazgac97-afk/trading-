import subprocess,time,json,urllib.request,os
class Mock:
    def __init__(s,port=8123):
        s.port=port; s.p=subprocess.Popen(['node','tests/mock.mjs',str(port)],stdout=subprocess.PIPE,stderr=open('/tmp/mock.err','w')); s.p.stdout.readline(); import atexit; atexit.register(s.p.kill)
    def req(s,u,d=None): return json.loads(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(f'http://127.0.0.1:{s.port}{u}',data=json.dumps(d or {}).encode(),method='POST')).read())
    def ctl(s,**k): return s.req('/ctl',k)
    def log(s): return s.req('/log')
    def reset(s): s.req('/reset')
    def stop(s): s.p.terminate()
KEY='sk-ant-test-SECRET-1234567890'
