import json, math, sys
sys.path.insert(0,'/tmp/claude-0/s/060437587266/scratchpad/tools')
from orion import plane, stars, names
D='/tmp/claude-0/s/060437587266/scratchpad/stars/pkg/package/data/'
W,H=13.4,16.7
lines=[f for f in json.load(open(D+'constellations.lines.json'))['features'] if f['id']=='Ori'][0]['geometry']['coordinates']
pt=lambda c: tuple(round(v,2) for v in plane(*c))
figure=[[pt(c) for c in l] for l in lines]
joints=[p for l in figure for p in l]
al=[]
for f in stars:
    m=f['properties']['mag']; p=plane(*f['geometry']['coordinates'])
    if m>6.1 or not p or abs(p[0])>W or abs(p[1])>H: continue
    al.append((m,round(p[0],2),round(p[1],2),float(f['properties']['bv'] or 0),(names.get(str(f['id']),{}).get('name') or names.get(str(f['id']),{}).get('desig') or str(f['id']))))
al.sort()
MAIN=['Rigel','Betelgeuse','Bellatrix','Alnilam','Alnitak','Saiph','Mintaka']
by={a[4]:a for a in al}
out=[by[n] for n in MAIN]
far=lambda a,g: all(math.hypot(a[1]-b[1],a[2]-b[2])>=g for b in out)
isj=lambda a: any(math.hypot(a[1]-j[0],a[2]-j[1])<.06 for j in joints)
sword=[a for a in al if a[4] in('Hatysa',)]
for a in sword+[a for a in al if isj(a)]:
    if a not in out and far(a,1.25): out.append(a)
n1=len(out)
for a in al:
    if a not in out and far(a,1.9): out.append(a)
print(len(out),'stars,',n1,'on the figure', file=sys.stderr)
tint=lambda bv: 1 if bv>.9 else 2 if bv<-.1 else 0
data={'stars':[[a[1],a[2],a[0],tint(a[3])] for a in out],'figure':figure}
json.dump(data,open('/tmp/claude-0/s/060437587266/scratchpad/stars/orion.json','w'),separators=(',',':'))
for i,a in enumerate(out[:30],1): print(i,a,file=sys.stderr)
print(figure,file=sys.stderr)
