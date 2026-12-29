import sys, io, itertools
from fontTools.ttLib import TTFont, woff2
from fontTools.otlLib.optimize.gpos import compact
from fontTools import subset
R='/home/user/project-altiora/src/media/fonts/'
for name in ('instrument-sans-variable','instrument-serif-regular','instrument-serif-italic'):
    base=open(R+name+'.woff2','rb').read()
    res=[len(base)]
    for level in (0,1,3,5,7,9):
        f=TTFont(R+name+'.woff2'); 
        if level: compact(f, level)
        f.flavor='woff2'; b=io.BytesIO(); f.save(b); res.append((level,len(b.getvalue()), len(f.getTableData('GPOS'))))
    print(name,res)
f=TTFont(R+'instrument-sans-variable.woff2')
g=f['GPOS'].table
print([ (x.FeatureTag, x.Feature.LookupListIndex) for x in g.FeatureList.FeatureRecord])
for i,l in enumerate(g.LookupList.Lookup):
    print(i,l.LookupType,[ (type(s).__name__, getattr(s,'Format',None), len(getattr(s,'PairSet',[]) or []) , getattr(s,'Class1Count',None), getattr(s,'Class2Count',None)) for s in l.SubTable][:8])
print(sorted(f.getBestCmap())[:5], [hex(c) for c in sorted(f.getBestCmap())][-60:])
