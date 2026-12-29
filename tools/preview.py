import os, shutil, sys, unittest
sys.path.insert(0, '/home/user/project-altiora'); os.chdir('/home/user/project-altiora')
from tests.test_every_page import preview
t = unittest.TestCase()
tc = preview(t)
out = '/tmp/claude-0/s/060437587266/scratchpad/every'
shutil.rmtree(out, ignore_errors=True); shutil.copytree(tc.out, out); t.doCleanups()
