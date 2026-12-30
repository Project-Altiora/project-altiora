import re,ast,sys,collections
s=open(sys.argv[1],encoding='utf-8',errors='replace').read()
want=sys.argv[2].split(',')
for b in re.split(r'\n={70}\n',s)[1:]:
    head=b.split('\n')[0]
    if not any(w in head for w in want): continue
    m=re.search(r'AssertionError: (\[.*?\]) is not false',b,re.S)
    print('#',head[:170])
    if not m: print('  ?',b[b.find('AssertionError'):][:600]); continue
    try: items=ast.literal_eval(m[1])
    except Exception as e: print('  cannot read',e, m[1][:200]); continue
    kinds=collections.OrderedDict()
    for it in items:
        k=re.sub(r'^(\S+ )?(/\S* )',lambda n:'',it,1)
        k=re.sub(r'\b(320|360|390|768|1440|844)\b','N',k)
        k=re.sub(r' (data-night="[^"]*"|style="[^"]*"|data-at="[^"]*")','',k)
        kinds.setdefault(k[:190],[]).append(it.split(' ')[0]+' '+(it.split(' ')[1] if ' ' in it else ''))
    print('  items',len(items),'kinds',len(kinds))
    for k,v in sorted(kinds.items(),key=lambda x:-len(x[1])): print('  %4d'%len(v),k,'|',', '.join(v[:4]))
