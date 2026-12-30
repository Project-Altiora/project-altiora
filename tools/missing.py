import sys, json
sys.path.insert(0,'/home/user/project-altiora'); sys.path.insert(0,'/home/user/project-altiora/tools')
import translations
langs, rest = translations.survey()
out = {l.code: sorted(l.missing) for l in langs}
json.dump(out, open('/tmp/claude-0/s/060437587266/scratchpad/runs/missing.json','w'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in out.items()})
every = sorted(set().union(*out.values()))
print(len(every), sum(len(x.split()) for x in every), 'words')
for x in every: print('-', json.dumps(x, ensure_ascii=False), '' if all(x in v for v in out.values()) else [k for k, v in out.items() if x not in v])
