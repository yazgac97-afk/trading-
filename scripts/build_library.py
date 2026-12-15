"""Build the offline Library data for Spread Desk from the TradingInterview capture database.
Inputs: the capture DB and the live company-tag scan (15 Dec 2026). Output: src/content/library/*.json"""
import sqlite3, json, re, sys, collections, os, io, base64, hashlib
from PIL import Image
DB = '/home/claude/ti/out/TradingInterview.db'
QCOMP = '/home/claude/scan/qcomp.json'
OUT = '/home/claude/spread-desk/src/content/library'
c = sqlite3.connect(DB); c.row_factory = sqlite3.Row
BASE = 'https://www.tradinginterview.com'
SITE = '/home/claude/ti/site'
ASSETS = json.load(open(f'{SITE}/assets_index.json'))
PAGE_IMGS = json.load(open('/tmp/page_imgs.json'))   # page path -> [(alt, src)] from the captured page HTML

def norm(s): return re.sub(r'[^a-z0-9]', '', (s or '').lower())

class ImageStore:
    """Local copies of the site's figures, shrunk to WebP and kept once per file."""
    def __init__(self): self.data = {}
    def add(self, src):
        k = src.split('?')[0]
        if k not in ASSETS: return None
        fp = f"{SITE}/assets/{ASSETS[k]['path']}"
        if not os.path.exists(fp): return None
        iid = hashlib.sha1(k.encode()).hexdigest()[:10]
        if iid in self.data: return iid
        if fp.endswith('.svg'):
            self.data[iid] = 'data:image/svg+xml;base64,' + base64.b64encode(open(fp, 'rb').read()).decode()
        else:
            im = Image.open(fp); im.thumbnail((1000, 1000))
            if im.mode in ('P', 'LA', 'CMYK'): im = im.convert('RGBA')
            b = io.BytesIO(); im.save(b, 'WEBP', quality=72)
            self.data[iid] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
        return iid

def with_images(text, path, store):
    """Replace [image: alt] placeholders by the page's real figures: matched by alt text, else in page order."""
    imgs = list(PAGE_IMGS.get(path) or [])
    used = set()
    def rep(m):
        alt = m.group(1)
        j = next((i for i, (a, _) in enumerate(imgs) if i not in used and norm(a) == norm(alt)), None)
        if j is None: j = next((i for i in range(len(imgs)) if i not in used), None)
        if j is None: return m.group(0)
        used.add(j)
        iid = store.add(imgs[j][1])
        return f'\n\n![{alt}](img:{iid})\n\n' if iid else m.group(0)
    return re.sub(r'\[image: ([^\]]*)\]', rep, text)
def with_img_urls(text, store):
    def rep(m):
        iid = store.add(m.group(1))
        return f'\n\n![figure](img:{iid})\n\n' if iid else m.group(0)
    return re.sub(r'\[IMG ([^\]\s]+)\]', rep, text)

def clean(t):
    t = (t or '').replace('\r', '')
    t = re.sub(r'[ \t]+\n', '\n', t)
    t = re.sub(r'\n{3,}', '\n\n', t)
    return t.strip()

def page_body(t):
    """Strip the breadcrumb first line, progress widgets and empty TOC headings from a captured page."""
    t = clean(t)
    lines = t.split('\n')
    if lines and not lines[0].startswith('#'): lines = lines[1:]
    t = '\n'.join(lines)
    t = re.sub(r'\n?Lesson Progress\n+\d+% Complete\n?', '\n', t)
    t = re.sub(r'\n## Table of Contents\n', '\n', t)
    t = re.sub(r'^\s*# [^\n]*\n', '', t, count=1)  # title is shown separately
    t = re.sub(r'(?m)^\d+% Complete$\n?', '', t)
    t = re.sub(r'(?m)^Last activity on [^\n]*$\n?', '', t)
    return clean(t)

def course_intro(t):
    """A course page without its outline (the app shows the outline itself) and without site buttons."""
    t = page_body(t)
    t = re.split(r'(?m)^## Course Content\s*$', t)[0]
    t = re.sub(r'(?m)^(Free|Example|Expand All|Play Multiplayer)$\n?', '', t)
    return clean(t)

# ---------------- questions ----------------
qc = json.load(open(QCOMP))
COMPS = list(qc['comp'])
qcomp = collections.defaultdict(list)
for ci, k in enumerate(COMPS):
    for i in qc['comp'][k]: qcomp[qc['rows'][i][0]].append(ci)
bt = {r['url']: dict(r) for r in c.execute('select * from brain_teasers')}
rules = [dict(r) for r in c.execute('select * from bt_rules')]
QIMG = ImageStore()
Q = []
for r in c.execute('select * from questions order by category, subcategory, title'):
    path = r['url'].replace(BASE, '')
    cat = r['category'].replace('Probability and Statistics Theory', 'Probability and Statistics')
    q = {'id': int(r['id']), 's': path.split('/')[-2], 't': r['title'], 'c': cat, 'u': r['subcategory'] or 'General', 'd': r['difficulty'] or '',
         'q': with_images(clean(r['question']), path, QIMG), 'h': with_images(clean(r['hint']), path, QIMG), 'a': clean(r['answer']), 'sol': with_images(with_img_urls(clean(r['solution']), QIMG), path, QIMG), 'co': sorted(qcomp[path])}
    b = bt.get(r['url'])
    if b:
        if not q.get('sol') and b['site_solution']: q['sol'] = with_img_urls(clean(b['site_solution']), QIMG)
        q['bt'] = {'n': int(b['book_number']), 'a': clean(str(b['answer'] or '')), 'x': clean(b['explanations']), 'r': [k.strip() for k in (b['rules_used'] or '').split(',') if k.strip()], 'k': clean(b['takeaway'])}
    Q.append({k: v for k, v in q.items() if v not in ('', [], None)})
assert len(Q) == 1071, len(Q)
assert sum(len(q.get('co', [])) for q in Q) == 2217

# ---------------- study plans ----------------
plans = collections.OrderedDict()
for r in c.execute('select * from study_plans order by id'):
    p = plans.setdefault(r['plan'], {'name': r['plan'], 'intro': clean(r['intro']), 'items': []})
    p['items'].append(int(r['question_id']))
qids = {q['id'] for q in Q}
for p in plans.values(): assert all(i in qids for i in p['items']), p['name']

# ---------------- courses ----------------
SLUG2GAME = {
 'round-1-trading-test-akuna': 'co-akuna-tt', 'akuna-assessment': 'co-akuna-abc', 'all-options-multitasking-test': 'cg-multi', 'all-options-reaction-test': 'cg-reaction',
 'round-1-math-test-all-options': 'mt-ao', 'citadel-securities-online-assessment': 'co-citadel', 'da-vinci-derivatives-test': 'co-davinci', 'drw-online-assessment': 'co-drw',
 'five-rings-online-assessment': 'co-fiverings', 'imc-attention-test': 'cg-attention', 'imc-cannon-interception-test': 'cg-cannon', 'imc-connect-test': 'cg-connect',
 'imc-hackerrank-test': 'co-imc', 'imc-memory-grid-test': 'cg-memory', 'imc-neurolympics-full-run': 'cg-full', 'shl-inductive-reasoning-test': 'cg-shl', 'mako-aptitude-test': 'co-mako',
 'arctic-shores-arrow-game': 'cg-arrow', 'arctic-shores-balloon-game': 'cg-balloon', 'arctic-shores-expressions-game': 'cg-expr', 'arctic-shores-order-game': 'cg-order',
 'arctic-shores-security-door': 'cg-door', 'round-1-numerical-test-maven': 'co-maven', 'sig-problem-solving-assessment': 'co-sig', 'basketball-market-making-game': 'basketball',
 'cards-market-making-game': 'cards', 'dice-and-cards-market-making-game': 'dicecards', 'etf-challenge': 'etf', 'fermi-questions': 'fermi', 'fruit-market-making-game': 'fruit',
 'marble-olympics': 'marble', 'market-making-game': 'mmm', 'market-of-cards-group-market-making-game': 'moc', 'next-card-betting': 'nextcard', 'probability-betting-game': 'probbet',
 'akuna-capital-math-test': 'mt-akuna', 'all-options-math-test': 'mt-ao', 'decimals-test': 'mm-dec', 'flow-traders-math-test': 'mt-flow', 'fractions-test': 'mm-frac',
 'full-math-test': 'mm-full', 'integers-test': 'mm-int', 'mental-math-practice': 'mm-custom', 'akuna-capital-sequences-test': 'st-akuna', 'all-options-sequences-test': 'st-ao',
 'flow-traders-sequences': 'st-flow', 'quiz-easy-sequences': 'seq-easy', 'quiz-medium-sequences': 'seq-med', 'quiz-hard-sequences': 'seq-hard', 'futures-basis-exercises': 'dv-fut',
 'options-breakeven-calculations': 'dv-be', 'options-market-making-exercises': 'dv-omm', 'round-1-math-test-akuna': 'mt-akuna', 'round-1-sequences-test-akuna-capital': 'st-akuna',
 'round-1-sequences-all-options': 'st-ao', 'ao-market-making-game': 'mmm', 'round-3-options-breakeven-calculations': 'dv-be', 'citadel-securities-market-making-game': 'mmm',
 'citsec-cards-market-making-game': 'cards', 'group-market-making-game-market-of-cards': 'moc', 'da-vinci-market-making-game': 'dicecards', 'five-rings-fermi-questions': 'fermi',
 'five-rings-market-making-game': 'mmm', 'round-1-mental-math-test': 'mt-flow', 'round-1-sequences-test': 'st-flow', 'etf-market-making-exercises': 'dv-etf',
 'imc-business-course-market-making-game': 'mmm', 'imc-market-making-game': 'mmm', 'maven-cards-market-making-game': 'cards',
 'maven-facts-and-guesstimates-market-making-game': 'mmm', 'sig-cards-market-making-game': 'cards',
}
CIMG = ImageStore()
courses = collections.OrderedDict(); extra = []
unmapped = []
for r in c.execute('select c.*, p.url, p.path, p.text from courses c left join pages p on p.id = c.page_id order by c.id'):
    if r['kind'] == 'Course':
        courses[r['course']] = {'name': r['course'], 'intro': with_images(course_intro(r['text']), r['path'], CIMG), 'items': []}
        continue
    slug = (r['url'] or '').rstrip('/').split('/')[-1]
    it = {'k': r['kind'][0], 't': r['title'], 'dp': r['depth'], 'b': with_images(page_body(r['text']), r['path'], CIMG)}
    if r['kind'] == 'Quiz':
        g = SLUG2GAME.get(slug)
        if g: it['g'] = g
        else: unmapped.append((r['title'], slug))
    if r['course'].startswith('Company course game pages') and '/courses/sequences/' in (r['url'] or ''):
        courses['Sequences']['items'].insert(0, {**it, 'k': 'L', 'dp': 1}); continue
    if r['course'].startswith('Company course game pages') and '/courses/derivatives-theory/' in (r['url'] or ''):
        items = courses['Derivatives Theory']['items']
        pos = next((i + 1 for i, x in enumerate(items) if x['t'].startswith('ETF Pricing')), len(items))
        items.insert(pos, {**it, 'dp': 2}); continue
    if r['course'].startswith('Company course game pages'): extra.append((r['url'], it))
    else: courses[r['course']]['items'].append(it)
# attach the company-course game pages under their firm lesson, by URL
co = courses['Company Preparation Courses']['items']
firm_of = {}
for url, it in extra:
    m = re.search(r'/lessons/([^/]+)/', url or '')
    if m: firm_of.setdefault(m.group(1), []).append(it)
newco = []; cur = None
lesson_slugs = {r['title']: (r['url'] or '').rstrip('/').split('/')[-1] for r in c.execute("select c.title, p.url from courses c join pages p on p.id=c.page_id where c.course='Company Preparation Courses' and c.kind='Lesson'")}
for it in co:
    if it['k'] == 'L':
        if cur: newco.extend({**x, 'dp': 2, 'x': 1} for x in firm_of.pop(cur, []))
        cur = lesson_slugs.get(it['t'])
    newco.append(it)
if cur: newco.extend({**x, 'dp': 2, 'x': 1} for x in firm_of.pop(cur, []))
courses['Company Preparation Courses']['items'] = newco
leftover = [it for v in firm_of.values() for it in v]
if leftover: courses['Company Preparation Courses']['items'].extend({**x, 'dp': 1, 'x': 1} for x in leftover)

# ---------------- reading: firms and articles ----------------
RIMG = ImageStore()
reading = []
for r in c.execute("select * from pages where section in ('Firms and Companies','Articles') and kind='Page' order by section, grp, position"):
    reading.append({'sec': 'firms' if r['section'].startswith('Firms') else 'articles', 'g': r['grp'], 't': r['h1'] or r['title'], 'b': with_images(page_body(r['text']), r['path'], RIMG)})
videos = [{'t': r['page_title'], 'u': r['youtube_url']} for r in c.execute('select * from videos')]

json.dump({'companies': COMPS, 'questions': Q, 'plans': list(plans.values()), 'imgs': QIMG.data, 'rules': [{'key': r['key'], 'name': r['name'], 'fam': r['family'], 'idea': r['idea'], 'tex': r['formula'], 'exp': r['explanation'], 'ex': r['example']} for r in rules]},
          open(f'{OUT}/questions.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'courses': list(courses.values()), 'imgs': CIMG.data}, open(f'{OUT}/courses.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'reading': reading, 'videos': videos, 'imgs': RIMG.data}, open(f'{OUT}/reading.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('questions', len(Q), 'plans', {k: len(v['items']) for k, v in plans.items()}, 'rules', len(rules))
print('courses', {k: len(v['items']) for k, v in courses.items()}, 'unmapped quizzes', unmapped)
print('images', len(QIMG.data), len(CIMG.data), len(RIMG.data), 'left as placeholders', sum(x['b'].count('[image: ') for x in reading) + sum(it['b'].count('[image: ') for c_ in courses.values() for it in c_['items']))
print('reading', collections.Counter(x['sec'] for x in reading), 'videos', len(videos))
