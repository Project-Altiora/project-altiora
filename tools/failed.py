import re,sys
t=open('/tmp/claude-0/s/060437587266/scratchpad/runs/%s/log.txt'%sys.argv[1]).read(); most=int(sys.argv[2]) if len(sys.argv)>2 else 2600
print(' | '.join(t.strip().split('\n')[-4:]))
for part in re.split(r'\n(?:FAIL|ERROR): ',t)[1:]:
    name=part.split('\n')[0]; m=re.search(r'\n\d+ problems:\n(.*?)\nafter:',part,re.S)
    print('=====',name[:190]); print((m.group(1) if m else part[-most:])[:most])
