import sys, re, os, base64, json, mimetypes
src, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
here = lambda *p: os.path.normpath(os.path.join(src, *p))
types = {'.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif'}
b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
uri = lambda f: 'data:%s;base64,%s' % (types.get(os.path.splitext(f)[1], 'application/octet-stream'), b64(f))
def css(f):
    d = os.path.dirname(f)
    return re.sub(r'url\((["\']?)(?!data:|#)([^)"\']+)\1\)', lambda m: 'url(%s)' % uri(os.path.join(d, m.group(2))), open(f, encoding='utf-8').read())
page = open(here('index.html'), encoding='utf-8').read()
scripts = ''.join(open(here(m), encoding='utf-8').read() + '\n' for m in re.findall(r'<script src="([^"]+)"', page))
files = {}
for root, _, names in os.walk(src):
    for n in names:
        rel = os.path.relpath(os.path.join(root, n), src).replace(os.sep, '/')
        if rel.split('/')[0] in ('stills', 'shots') or os.path.splitext(n)[1] not in ('.bin', '.webp', '.png', '.jpg', '.avif', '.gz', '.br', '.json', '.dat'): continue
        if n in scripts or os.path.splitext(n)[0] in scripts or os.path.splitext(n)[0].split('-')[0] in scripts: files[rel] = b64(os.path.join(root, n))
page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>' + css(here(m.group(1))) + '</style>', page)
shim = '''<script>
(() => {
  const FILES = %s, TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', avif: 'image/avif' }, name = (u) => String(u).replace(/^\\.\\//, '').split('?')[0];
  const bytes = (u) => Uint8Array.from(atob(FILES[name(u)]), (c) => c.charCodeAt(0)), kind = (u) => TYPES[name(u).split('.').pop()] || 'application/octet-stream';
  const real = window.fetch;
  window.fetch = (u, ...rest) => (FILES[name(u)] ? Promise.resolve(new Response(bytes(u), { headers: { 'content-type': kind(u) } })) : real(u, ...rest));
  const old = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get() { return old.get.call(this); }, set(u) { old.set.call(this, FILES[name(u)] ? `data:${kind(u)};base64,${FILES[name(u)]}` : u); } });
})();
</script>''' % json.dumps(files)
first = page.index('<script')
page = page[:first] + shim + page[first:]
page = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + open(here(m.group(1)), encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>', page)
page = re.sub(r'<title>.*?</title>', '<title>%s</title>\n<meta name="robots" content="noindex">' % title, page)
page = re.sub(r'href="/[^"]*"', 'href="#"', page)
open(out, 'w', encoding='utf-8').write(page)
print(out, round(len(page) / 1024), 'KB', len(files), 'files', list(files)[:30])
