import json, os, re, glob, html
from html.parser import HTMLParser
idx = json.load(open('assets_index.json'))
class P(HTMLParser):
    def __init__(s): super().__init__(); s.imgs=[]
    def handle_starttag(s, tag, a):
        if tag=='img':
            a=dict(a); src=a.get('src') or a.get('data-src') or ''
            s.imgs.append((a.get('alt') or '', src))
m={}
for f in glob.glob('pages/*.json'):
    d=json.load(open(f))
    p=P(); p.feed(d.get('main') or '')
    imgs=[(alt, src if src.startswith('http') else 'https://www.tradinginterview.com'+src) for alt,src in p.imgs if 'uploads' in src]
    for key in {d.get('path'), d.get('final')}:
        if key: m[key]=imgs
json.dump(m, open('/tmp/page_imgs.json','w'))
allsrc={s for v in m.values() for _,s in v}
have=[s for s in allsrc if s.split('?')[0] in idx]
size=sum(os.path.getsize('assets/'+idx[s.split('?')[0]]['path']) for s in have if os.path.exists('assets/'+idx[s.split('?')[0]]['path']))
print(len(m), len(allsrc), len(have), size/1e6)
