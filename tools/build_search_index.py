#!/usr/bin/env python3
"""Refresh search-index.js from the HTML pages. Dry-run; --write applies; --refresh-text also re-extracts body text.
Listing and FAQ entries are kept from the current index. Run from the repo root."""
import re,json,glob,html,sys,os
def rd(p): return open(p,encoding='utf-8').read()
def clean(s): return ' '.join(html.unescape(re.sub(r'<(script|style|nav|form)\b.*?</\1>|<[^>]+>',' ',s,flags=re.S)).split())
def path(u):
    u=u.split('#')[0].split('?')[0].strip('/')
    return next((p for p in (u+'/index.html' if u else 'index.html',u+'.html') if os.path.exists(p)),None)
src=rd('search-index.js'); start=src.index('['); old,end=json.JSONDecoder().raw_decode(src[start:])
pages={}
for p in glob.glob('**/*.html',recursive=True):
    t=rd(p)
    if p.startswith('tools/') or p=='404.html' or 'noindex' in t: continue
    u='/'+(p[:-10] if p.endswith('index.html') else p[:-5]); pages[u]=t
out=[];seen=set();broken=[];removed=0
for e in old:
    u=e['u']; p=path(u)
    if not p: removed+=1; continue
    if '#' in u and not re.search(r'\bid="%s"'%re.escape(u.split('#')[1]),rd(p)): broken.append(u); continue
    if e['g'] in ('صفحه','راهنما','محله') and u in pages:
        t=pages[u]; h=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S); d=re.search(r'name="description" content="([^"]*)"',t); k=re.search(r'<title>(.*?)</title>',t,re.S)
        if h: e['t']=clean(h[1])
        if d: e['d']=html.unescape(d[1])
        if k: e['k']=clean(k[1]).split('|')[0].strip()
        if '--refresh-text' in sys.argv: e['x']=clean(t.split('<main',1)[-1].split('>',1)[-1].split('</main>')[0])[:400]
    out.append(e); seen.add(u)
added=0
for u,t in sorted(pages.items()):
    h=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S)
    if not h: continue
    title=clean(h[1]); body=t.split('<main',1)[-1].split('>',1)[-1].split('</main>')[0]
    if u not in seen:
        g='راهنما' if u.startswith('/guides/') else 'محله' if u.startswith('/region-10/') else 'صفحه'
        d=re.search(r'name="description" content="([^"]*)"',t)
        out.append({'t':title,'u':u,'g':g,'d':html.unescape(d[1]) if d else '','x':clean(body)[:400]}); added+=1
    for a,head in re.findall(r'<h2[^>]*\bid="([^"]+)"[^>]*>(.*?)</h2>',body,re.S):
        if u+'#'+a not in seen:
            out.append({'t':clean(head),'u':u+'#'+a,'g':'بخش','p':title,'x':''}); added+=1
print(f'entries {len(old)} -> {len(out)}; added {added}; removed pages {removed}; broken anchors dropped {len(broken)}')
for u in broken: print(' ',u)
if '--write' in sys.argv:
    open('search-index.js','w',encoding='utf-8').write(src[:start]+json.dumps(out,ensure_ascii=False,separators=(',',':'))+src[start+end:]); print('written')
