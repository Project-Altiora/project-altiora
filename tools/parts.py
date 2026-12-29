import re, gzip, sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
z=lambda t: len(gzip.compress(t.encode(),6))
full=z(s); print('raw',len(s.encode()),'gz',full)
def cut(name,pat,flags=re.S):
    m=re.findall(pat,s,flags); raw=sum(len(x if isinstance(x,str) else x[0]) for x in m); t=re.sub(pat,'',s,flags=flags)
    print('%-28s n=%3d raw %6d  gz saved %6d'%(name,len(m),raw,full-z(t)))
cut('stars',r'<a class="star.*?</a>')
cut('page-data',r'<script type="application/json" id="page-data">.*?</script>')
cut('cards',r'<article class="opp.*?</article>')
cut('countries select',r'<select id="live".*?</select>')
cut('head',r'<head>.*?</head>')
cut('style in head',r'<style>.*?</style>')
cut('header',r'<header class="bar.*?</header>')
cut('footer',r'<footer.*?</footer>')
cut('inline scripts',r'<script>(?:.*?)</script>')
cut('words',r'<script[^>]*id="words".*?</script>')
cut('need-now template',r'<template id="need-now">.*?</template>')
cut('hreflang',r'<link rel="alternate"[^>]*>')
cut('opp facts',r'<ul class="facts.*?</ul>')
cut('opp actions',r'<div class="opp-actions.*?</div>')
d=re.search(r'<script type="application/json" id="page-data">(.*?)</script>',s,re.S)
if d:
    import json
    D=json.loads(d[1]); 
    for k,v in D.items():
        print('   data.',k, len(json.dumps(v,ensure_ascii=False)), z(json.dumps(v,ensure_ascii=False)))
    o=D['opps'][0]; print(json.dumps(o,ensure_ascii=False)[:1500])
