import json, math, sys
D='/tmp/claude-0/s/060437587266/scratchpad/stars/pkg/package/data/'
stars=json.load(open(D+'stars.6.json'))['features']
names=json.load(open(D+'starnames.json'))
A0,D0=83.2,4.6
def plane(ra,de):
    a=math.radians(((ra-A0+180)%360)-180); d=math.radians(de); d0=math.radians(D0)
    c=math.sin(d0)*math.sin(d)+math.cos(d0)*math.cos(d)*math.cos(a)
    if c<=0: return None
    k=2/(1+c)
    x=k*math.cos(d)*math.sin(a); y=k*(math.cos(d0)*math.sin(d)-math.sin(d0)*math.cos(d)*math.cos(a))
    return -math.degrees(x), math.degrees(y)
def field(w=13.2,h=16.6,gap=1.9,least=6.1):
    out=[]
    for f in sorted(stars,key=lambda f:f['properties']['mag']):
        m=f['properties']['mag']
        if m>least: break
        p=plane(*f['geometry']['coordinates'])
        if not p or abs(p[0])>w or abs(p[1])>h: continue
        if any(math.hypot(p[0]-q[0],p[1]-q[1])<gap for q in out): continue
        n=names.get(str(f['id']),{})
        out.append((p[0],p[1],m,float(f['properties']['bv'] or 0),n.get('c'),n.get('name') or n.get('desig') or f['id']))
    return out
if __name__=='__main__':
    for gap in (1.5,1.9,2.1):
        o=field(gap=gap); print(gap,len(o),sum(1 for s in o if s[4]=='Ori'))
    for i,s in enumerate(field(),1): print(i,[round(v,2) for v in s[:4]],s[4],s[5])
