import os, sys, subprocess
sys.path.insert(0, '/home/user/project-altiora')
from tests.helpers import TempContent, save
tc = TempContent()
tc.publish('opportunities', 'harvard-cs50x')
save(tc.path('members', 'synthetic.json'), {'id': 'synthetic', 'name': 'Synthetic Person', 'status': 'published', 'statement': 'A synthetic statement for the test.', 'links': [{'url': 'https://github.com/synthetic', 'kind': 'GitHub'}], 'email_shown': True})
p = tc.build()
print(p.returncode, tc.out)
