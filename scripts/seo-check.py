# Comprobación SEO de las páginas públicas (solo lectura). Uso: python3 scripts/seo-check.py [base_url]
import re, sys, json, html, urllib.request, collections

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000').rstrip('/')
UA = {'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)'}

def get(u):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60)
        return r.status, r.read().decode('utf8', 'ignore')
    except urllib.error.HTTPError as e:
        return e.code, ''

code, sm = get(BASE + '/sitemap.xml')
locs = re.findall(r'<loc>([^<]+)</loc>', sm)
mods = dict(re.findall(r'<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>', sm))
paths = [re.sub(r'^https?://[^/]+', '', l) or '/' for l in locs]
print(f'sitemap {code}: {len(paths)} URLs; lastmod distintos: {len(set(mods.values()))}')

titles, descs, problems = collections.defaultdict(list), collections.defaultdict(list), []
inbound = collections.defaultdict(set)
for p in paths + ['/auth/signup']:
    c, h = get(BASE + p)
    g = lambda pat: (re.search(pat, h, re.S) or [None, None])[1]
    t = html.unescape(g(r'<title>(.*?)</title>') or '')
    d = html.unescape(g(r'<meta name="description" content="([^"]*)"') or '')
    canon = g(r'<link rel="canonical" href="([^"]*)"')
    robots = g(r'<meta name="robots" content="([^"]*)"') or ''
    h1 = len(re.findall(r'<h1[\s>]', h))
    lds = re.findall(r'<script type="application/ld\+json">(.*?)</script>', h, re.S)
    types = []
    for ld in lds:
        try:
            data = json.loads(ld)
            for it in (data if isinstance(data, list) else [data]):
                types.append(it.get('@type'))
        except Exception as e:
            problems.append(f'{p}: JSON-LD inválido ({e})')
    m = re.search(r'<main.*?</main>', h, re.S)
    for href in set(re.findall(r'href="(/[^"#?]*)"', m.group(0) if m else '')):
        if (href.rstrip('/') or '/') != p:
            inbound[href.rstrip('/') or '/'].add(p)
    noindex = 'noindex' in robots
    if c != 200: problems.append(f'{p}: HTTP {c}')
    if h1 != 1: problems.append(f'{p}: {h1} H1')
    if len(t) > 60: problems.append(f'{p}: title de {len(t)} caracteres')
    if not (70 <= len(d) <= 170): problems.append(f'{p}: description de {len(d)} caracteres')
    if not noindex and not canon: problems.append(f'{p}: sin canonical')
    if not noindex: titles[t].append(p); descs[d].append(p)
    print(f'{c} {p:50} T{len(t):>3} D{len(d):>3} h1={h1} {"noindex" if noindex else "index"} LD={",".join(sorted(set(filter(None, types))))}')

for k, v in titles.items():
    if len(v) > 1: problems.append(f'title duplicado en {v}')
for k, v in descs.items():
    if len(v) > 1: problems.append(f'description duplicada en {v}')
print('\nEnlaces internos desde el contenido (páginas del sitemap):')
for p in paths:
    n = len(inbound[p])
    print(f'  {n:>2}  {p}' + ('  <- HUÉRFANA' if n == 0 else ''))
print('\nPROBLEMAS:' if problems else '\nSin problemas detectados.')
for x in problems: print(' -', x)
