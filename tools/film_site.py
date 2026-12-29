import os, shutil, sys
sys.path.insert(0, '/home/user/project-altiora'); os.chdir('/home/user/project-altiora')
from tests.helpers import TempContent, save, sign_as
site = TempContent(); sign_as(site.content, 'Synthetic Founder')
for name in ['Person %s' % x for x in 'ABCDEFGHIJK'] + ['Synthetic Founder']:
    mid = name.lower().replace(' ', '-')
    save(site.path('members', mid + '.json'), {'id': mid, 'name': name, 'status': 'published', 'statement': 'A synthetic statement by %s.' % mid})
r = site.build(); print((r.stdout + r.stderr)[-200:])
out = '/tmp/claude-0/s/060437587266/scratchpad/film'
shutil.rmtree(out, ignore_errors=True); shutil.copytree(site.out, out); site.cleanup()
