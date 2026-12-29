#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad
cd /home/user/project-altiora
export ALTIORA_AXE=$S/npm/node_modules/axe-core/axe.min.js ALTIORA_SHOTS=$S/runs/glass; mkdir -p $ALTIORA_SHOTS
python3 -W ignore - "$@" <<'P'
import json, os, subprocess, sys, threading
from altiora.server import App, WebServer, make_handler
from tests.helpers import REPO
site = os.environ.get('SITE', '/tmp/claude-0/s/060437587266/scratchpad/site')
h = make_handler(App(site, None, os.path.join(REPO, 'content'), build=False)); h.log_message = lambda *a: None
s = WebServer(('127.0.0.1', 0), h); threading.Thread(target=s.serve_forever, daemon=True).start()
cfg = {'base': 'http://127.0.0.1:%d/' % s.server_port, 'check': sys.argv[1], 'tray': 'http://127.0.0.1:4804/', 'axe': os.environ['ALTIORA_AXE'], 'shots': os.environ['ALTIORA_SHOTS']}
if os.environ.get('PAGES'):
    from tests.test_every_page import pages
    a, b = map(int, os.environ['PAGES'].split('/')); cfg['pages'] = [p[1:] for p in pages(REPO) if p != '/'][a::b]
r = subprocess.run(['node', '/tmp/claude-0/s/060437587266/scratchpad/tools/glass_scan.js', json.dumps(cfg)], capture_output=True, text=True, timeout=900)
try: g = json.loads(r.stdout); print('problems', len(g['problems'])); [print(' -', p[:int(os.environ.get('LONG', 330))]) for p in g['problems']]; print('steps', len(g['steps'])); print(json.dumps(g['data'])[:int(os.environ.get('MUCH', 1800))])
except Exception as e: print(e, r.stdout[-500:], r.stderr[-1500:])
P
