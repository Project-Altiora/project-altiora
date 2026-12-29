import json, sys
L = 'zh hi es ar fr bn pt id ur ru'.split()
def add(new, after):
    for i, l in enumerate(L):
        p = 'content/i18n/%s.json' % l
        s = open(p, encoding='utf-8').read()
        d = json.loads(s)['strings']
        line = '  %s: %s,\n' % (json.dumps(after, ensure_ascii=False), json.dumps(d[after], ensure_ascii=False))
        assert s.count(line) == 1, (l, after, s.count(line))
        out = ''
        for k, v in new.items():
            assert len(v) == 10, (k, len(v))
            if k in d:
                old = '  %s: %s' % (json.dumps(k, ensure_ascii=False), json.dumps(d[k], ensure_ascii=False))
                assert s.count(old) == 1
                s = s.replace(old, '  %s: %s' % (json.dumps(k, ensure_ascii=False), json.dumps(v[i], ensure_ascii=False)))
            else:
                out += '  %s: %s,\n' % (json.dumps(k, ensure_ascii=False), json.dumps(v[i], ensure_ascii=False))
        s = s.replace(line, line + out)
        json.loads(s)
        open(p, 'w', encoding='utf-8').write(s)
