import gzip, json, pathlib, re, sys
root = pathlib.Path(sys.argv[1])
gz = lambda b: len(gzip.compress(b if isinstance(b, bytes) else b.encode(), 6))
for page in ('opportunities/index.html', 'hi/opportunities/index.html'):
    t = (root / page).read_text()
    data = re.search(r'<script[^>]*id="page-data"[^>]*>(.*?)</script>', t, re.S)
    chart = re.search(r'<div class="chart.*?(?=<div class="wrap"><div class="finder">)', t, re.S)
    print(page, 'raw', len(t), 'gz', gz(t), 'without data', gz(t.replace(data.group(1), '')), 'data raw', len(data.group(1)), 'without chart', gz(t.replace(chart.group(0), '')) if chart else '')
    D = json.loads(data.group(1))
    sizes = {}
    for k in D['opps'][0]:
        less = {**D, 'opps': [{a: b for a, b in o.items() if a != k} for o in D['opps']]}
        sizes[k] = gz(t) - gz(t.replace(data.group(1), json.dumps(less, ensure_ascii=False, separators=(',', ':'))))
    print({k: v for k, v in sorted(sizes.items(), key=lambda x: -x[1])})
    print('top', {k: gz(json.dumps(v, ensure_ascii=False)) for k, v in D.items() if k != 'opps'})
def lean(t):
    t = re.sub(r'(?m)^[ \t]+', '', t)
    t = re.sub(r'(?m)^/\*(?:(?!\*/).)*\*/\n', '', t, flags=re.S)
    return t
for f in sorted((root / 'assets').glob('*')):
    if f.suffix in ('.js', '.css'):
        b = f.read_text()
        print(f.name.split('.')[0], f.suffix, len(b), gz(b), gz(lean(b)))
