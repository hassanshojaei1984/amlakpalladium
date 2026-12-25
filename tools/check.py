#!/usr/bin/env python3
"""Pre-publish checks (stdlib only). Not a full W3C validation. Run from repo root."""
import glob,re,json,os,sys
from html.parser import HTMLParser
from urllib.parse import urljoin,urlparse,unquote
B='https://www.amlakpalladium.ir/'
VOID=set('area base br col embed hr img input link meta source track wbr'.split())
E=[];W=[];canon={};page_ids={};page_refs={}
class P(HTMLParser):
    def __init__(s,f): super().__init__(); s.f=f;s.st=[];s.ids=set();s.ref=[];s.h=[];s.ld=[];s.inld=False;s.can=None;s.opt=[]
    def handle_starttag(s,t,a):
        a=dict(a)
        if 'id' in a:
            if a['id'] in s.ids: E.append(f"{s.f}: duplicate id {a['id']}")
            s.ids.add(a['id'])
        for k in ('href','src'):
            if a.get(k): s.ref.append(a[k])
        if a.get('data-src'): s.opt.append(a['data-src'])
        if t=='link' and a.get('rel')=='canonical': s.can=a['href']
        if t=='img' and 'alt' not in a: E.append(f'{s.f}: img without alt')
        if re.fullmatch('h[1-6]',t): s.h.append(int(t[1]))
        if t=='script' and a.get('type')=='application/ld+json': s.inld=True
        if t=='option' and s.st[-1:]==['option']: s.st.pop()
        if t not in VOID: s.st.append(t)
    def handle_startendtag(s,t,a):
        s.handle_starttag(t,a)
        if t not in VOID: s.st.pop()
    def handle_endtag(s,t):
        if t in VOID: return
        if t in ('datalist','select','optgroup') and s.st[-1:]==['option']: s.st.pop()
        if not s.st or s.st[-1]!=t: E.append(f'{s.f}: unexpected </{t}> (open: {s.st[-1:]})')
        if t in s.st:
            while s.st.pop()!=t: pass
        s.inld=False
    def handle_data(s,d):
        if s.inld: s.ld.append(d)
pages=sorted(p for p in glob.glob('**/*.html',recursive=True) if not p.startswith(('tools/','docs/')))
for f in pages:
    t=open(f,encoding='utf-8').read(); p=P(f); p.feed(t)
    page_ids[f]=set(p.ids); page_refs[f]=list(p.ref)
    if p.st: E.append(f'{f}: unclosed {p.st}')
    if p.h.count(1)!=1: E.append(f'{f}: h1 count {p.h.count(1)}')
    if any(b-a>1 for a,b in zip(p.h,p.h[1:])): W.append(f'{f}: heading level skip')
    if 'dir="rtl"' not in t: E.append(f'{f}: not rtl')
    for x in p.ld:
        try: json.loads(x)
        except ValueError: E.append(f'{f}: bad JSON-LD')
    if f!='404.html':
        if not p.can or not p.can.startswith(B): E.append(f'{f}: canonical')
        elif p.can in canon: (W if f.startswith(('request','search')) else E).append(f'{f}: shared canonical with {canon[p.can]}')
        canon[p.can]=f
    for u,opt in [(u,False) for u in p.ref]+[(u,True) for u in p.opt]:
        x=urlparse(urljoin(B+f,u))
        if x.scheme not in('http','https') or x.netloc!='www.amlakpalladium.ir': continue
        path=unquote(x.path).lstrip('/')
        if not path or path.endswith('/'):
            path=path+'index.html'
        elif os.path.isfile(path+'.html'):
            path=path+'.html'
        elif os.path.isfile(path):
            pass
        else:
            (W if opt else E).append(f'{f}: missing {u}')
# Validate local fragment links (the bare '#' anchors are intentional JS controls).
for f,refs in page_refs.items():
    for u in refs:
        if not u or u=='#': continue
        x=urlparse(urljoin(B+f,u))
        if x.scheme not in ('http','https') or x.netloc!='www.amlakpalladium.ir' or not x.fragment: continue
        target=unquote(x.path).lstrip('/') or 'index.html'
        if target.endswith('/'): target += 'index.html'
        elif not os.path.isfile(target) and os.path.isfile(target+'.html'): target += '.html'
        if target in page_ids and unquote(x.fragment) not in page_ids[target]:
            E.append(f'{f}: missing fragment {u}')
# Validate local assets referenced from CSS as well as HTML.
for css in glob.glob('**/*.css',recursive=True):
    text=open(css,encoding='utf-8').read()
    for u in re.findall(r'url\(\s*[\"\']?([^\"\')]+)',text):
        u=u.strip()
        if not u or u.startswith(('data:','http:','https:','#')): continue
        path=unquote(urlparse(u).path).lstrip('/')
        if path and not os.path.isfile(path): W.append(f'{css}: missing CSS asset {u}')

for u in re.findall('<loc>(.*?)</loc>',open('sitemap.xml').read()):
    path=u[len(B):]
    if not path or path.endswith('/'): path+='index.html'
    elif os.path.isfile(path+'.html'): path=path+'.html'
    if not os.path.isfile(path): E.append(f'sitemap: missing {u}')
for x in W: print('WARN',x)
for x in E: print('ERROR',x)
print(f'{len(pages)} pages, {len(E)} errors, {len(W)} warnings'); sys.exit(bool(E))
