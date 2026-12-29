import concurrent.futures as cf, re, subprocess, sys, urllib.parse
B='https://projectaltiora.org/'
def get(u, body=True):
    r=subprocess.run(['curl','-s','-m','30','--compressed','-w','\n%{http_code} %{size_download} %{time_total}',u],capture_output=True)
    t=r.stdout.rsplit(b'\n',1); return t[1].decode(), t[0]
pages=['','team/','opportunities/','programmes/','programmes/global-health-literacy/','start/','volunteer/','help/','about/','contact/','cookies/','ar/','ar/team/','ur/opportunities/','ru/opportunities/','fr/']
files={}
with cf.ThreadPoolExecutor(8) as ex:
    got=dict(zip(pages,ex.map(lambda p:get(B+p),pages)))
    for p,(c,b) in got.items():
        h=b.decode('utf-8','replace'); print(c, '/'+p, 'orbit seats %d, rows %d, listing cards %d' % (h.count('class="who'), h.count('class="profile-link"'), h.count('<article class="opp"')))
        for a in re.findall(r'(?:src|href)="([^"]*assets/[^"]+)"',h)+re.findall(r'(?:src|href)=([^\s">]*assets/[^\s">]+)',h): files[urllib.parse.urljoin(B+p,a)]=p
        if p=='opportunities/':
            for a in re.findall(r'href="([a-z0-9-]+/)#?"',h)[:0]: pass
            extra=sorted(set(re.findall(r'<h3><a[^>]*href="([^"]+)"',h)))[:3]
    more=[urllib.parse.urljoin(B+'opportunities/',e) for e in extra]
    for u,(c,b) in zip(more,ex.map(get,more)): print(c,u[len(B)-1:],'pager',b.count(b'class="pager'))
    bad=[(c,u) for u,(c,b) in zip(files,ex.map(get,files)) if not c.startswith('200')]
print(len(files),'files asked for, not 200:',bad[:10])
