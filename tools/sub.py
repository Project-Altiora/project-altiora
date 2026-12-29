import sys


def sub(path, *pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        n = s.count(old)
        if n != 1:
            sys.exit('%s: found %d times: %r' % (path, n, old[:120]))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)
