import re, sys, importlib.util
spec = importlib.util.spec_from_file_location('trace_tool', '/home/user/project-altiora/tools/trace.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
f = '/home/user/project-altiora/src/media/home/film/'
t = open(f + 'print-three.svg', encoding='utf-8').read()
parts = re.findall(r'<svg x="\d+" width="1250" height="4800">(.*?)</svg>', t)
assert len(parts) == 3
m.three(f, [(n, b) for (n, _), b in zip(m.THREE, parts)], 480)
assert open(f + 'print-three.svg', encoding='utf-8').read() == t, 'the plain one changed'
