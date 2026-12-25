#!/usr/bin/env python3
"""Sync shared components (head, header, footer, scripts, JSON-LD) into every page. Idempotent; stdlib only.
Source of truth: tools/partials/ . Run from the repo root: python3 tools/standardize.py"""
import re,glob,json,html
V='20261226'; BASE='https://www.amlakpalladium.ir/'; AG=BASE+'#agency'
def rd(p): return open(p,encoding='utf-8').read()
HEADER=rd('tools/partials/header.html').strip(); FOOTER=rd('tools/partials/footer.html').strip()
AGENCY=json.loads(rd('tools/partials/agency.json'))
PAGES=sorted(p for p in glob.glob('**/*.html',recursive=True) if not p.startswith(('tools/','docs/')))
def url(p): return BASE+(p[:-10] if p.endswith('index.html') else p)
def text(s): return html.unescape(re.sub(r'<[^>]+>','',s)).strip()
def clean(o):
    if isinstance(o,dict):
        if o.get('@type') in ('Organization','RealEstateAgent') and ('پالاد' in str(o.get('name','')) or o.get('@id')==AG): return {'@id':AG}
        return {k:clean(v) for k,v in o.items() if k!='@context'}
    return [clean(v) for v in o] if isinstance(o,list) else o
for p in PAGES:
    t=rd(p); nf=p=='404.html'
    top=p.split('/')[0]; cur='/' if p=='index.html' else f'/{top}/'
    hd=HEADER.replace(f'href="{cur}"',f'href="{cur}" aria-current="page"',1) if not nf else HEADER
    t=re.sub(r'<header class="site-header">.*?</header>',lambda m:hd,t,count=1,flags=re.S)
    t=re.sub(r'\s*<div class="mobile-cta".*?</div>','',t,flags=re.S)
    t=re.sub(r'<footer class="site-footer">.*?</footer>',lambda m:FOOTER,t,count=1,flags=re.S)
    # breadcrumb
    title=text(re.search(r'<title>(.*?)</title>',t,re.S)[1]).split('|')[0].split('؛')[0].strip()
    if p!='index.html' and not nf and 'class="breadcrumb"' not in t:
        bc=f'<nav class="breadcrumb" aria-label="مسیر صفحه"><a href="/">خانه</a><span>/</span><span>{html.escape(title)}</span></nav>'
        t,n=re.subn(r'(<main[^>]*>.*?<div class="container[^"]*"[^>]*>)',lambda m:m[1]+bc,t,count=1,flags=re.S); assert n,p
    # head
    add=[]
    
    if 'name="theme-color"' not in t: add.append('<meta name="theme-color" content="#0a1426" />')
    if 'rel="icon"' not in t: add.append('<link rel="icon" type="image/webp" href="/assets/logo.webp" />')
    desc=re.search(r'name="description" content="([^"]*)"',t)
    og={'type':'website','locale':'fa_IR','site_name':'املاک پالادیوم','title':html.escape(title),'description':desc[1] if desc else '','url':url(p),'image':BASE+'assets/logo.webp'}
    if not nf: add+=[f'<meta property="og:{k}" content="{v}" />' for k,v in og.items() if f'property="og:{k}"' not in t]
    if add: t=t.replace('</head>','\n'.join(add)+'\n</head>',1)
    # JSON-LD
    if not nf:
        nodes=[]
        for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>',t,re.S):
            d=json.loads(m); nodes+=d.get('@graph',[d]) if isinstance(d,dict) else d
        rest=[clean(n) for n in nodes if n.get('@type') not in ('RealEstateAgent','BreadcrumbList','Organization')]
        graph=[AGENCY]
        nav=re.search(r'<nav class="breadcrumb"[^>]*>(.*?)</nav>',t,re.S)
        if nav:
            items=re.findall(r'<a href="([^"]*)"[^>]*>(.*?)</a>|<span(?: [^>]*)?>(?!/<)(.*?)</span>',nav[1],re.S)
            L=[(BASE+h.lstrip('/'),text(n)) if n else (url(p),text(s)) for h,n,s in items]
            graph.append({'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i+1,'name':n,'item':u} for i,(u,n) in enumerate(L)]})
        ld='<script type="application/ld+json">'+json.dumps({'@context':'https://schema.org','@graph':graph+rest},ensure_ascii=False,separators=(',',':'))+'</script>'
        t=re.sub(r'[ \t]*<script type="application/ld\+json">.*?</script>\n?','',t,flags=re.S)
        t=t.replace('</head>',ld+'\n</head>',1)
    # assets
    t=re.sub(r'((?:href|src)="/[\w./-]+\.(?:css|js))(?:\?v=\w+)?"',rf'\1?v={V}"',t).replace('20261216',V) if True else t
    for js in ('analytics','app'):
        if f'/{js}.js' not in t: t=t.replace('</body>',f'<script src="/{js}.js?v={V}" defer></script>\n</body>',1)
    open(p,'w',encoding='utf-8').write(t)
print(len(PAGES),'pages')
