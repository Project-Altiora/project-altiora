import json
import os
import subprocess
import tempfile
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO
from tests.test_members import _skip_inherited
from tests.test_review_editor import browser_missing

SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')
AXE = os.environ.get('ALTIORA_AXE') or '/tmp/axe/node_modules/axe-core/axe.min.js'


def missing():
    if browser_missing():
        return browser_missing()
    if not os.path.exists(AXE):
        return 'set ALTIORA_AXE to the path of axe.min.js to run the browser tests'
    return ''


def drive(test, script, **cfg):
    cfg = dict({'shots': SHOTS, 'axe': AXE}, **cfg)
    p = subprocess.run(['node', os.path.join(REPO, 'tests', script), json.dumps(cfg, ensure_ascii=False)],
                       capture_output=True, text=True, cwd=REPO, timeout=600)
    test.assertEqual(p.returncode, 0, p.stderr[-3000:])
    got = json.loads(p.stdout)
    test.assertFalse(got['problems'], '\n%d problems:\n%s\nafter: %s' % (len(got['problems']), '\n'.join(got['problems'])[:9000], got['steps'][-6:]))
    test.assertGreater(len(got['axe']), 0)
    return got


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the browser tests of the account pages')
@unittest.skipIf(missing(), missing())
@_skip_inherited
class BrowserArea(TA.RoleLimits.__bases__[0]):

    def drive(self, script, **cfg):
        self.app.limits.hits.clear()
        return drive(self, script, base='http://127.0.0.1:%d' % self.port, **cfg)
