"""The picture editor in the member flow, end to end in a real browser with a canvas: a member signs in on their
account page, chooses a picture, zooms and moves it with the keyboard and by dragging, and sends it; an editor
approves it; the team page then shows exactly the picture the browser made. (The 401 the account page gets while it
checks whether anyone is signed in is the expected answer, not a fault.) Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL) and Node.js with Playwright and Chromium."""
import json
import os
import subprocess
import tempfile
import unittest

import tests.test_server as T
from tests.helpers import REPO, png
import tests.test_members as TM
from tests.test_members import _skip_inherited
from tests.test_review_editor import browser_missing
from altiora import images as I

SCRIPT = os.path.join(REPO, 'tests', 'member_picture.js')
SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the member picture test')
@unittest.skipIf(browser_missing(), browser_missing())
@_skip_inherited
class MemberPicture(TM.Accounts.__bases__[0]):

    @classmethod
    def setUpClass(cls):
        cls.env_before = os.environ.get('ALTIORA_ENABLE')
        os.environ['ALTIORA_ENABLE'] = 'accounts'
        super().setUpClass()
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': 'accounts'})
        assert p.returncode == 0, p.stdout + p.stderr

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        if cls.env_before is None:
            os.environ.pop('ALTIORA_ENABLE', None)
        else:
            os.environ['ALTIORA_ENABLE'] = cls.env_before

    def test_a_member_changes_their_picture_in_the_browser_and_an_editor_approves_it(self):
        self.account('kole')
        self.app.build_enabled = True
        wide = os.path.join(SHOTS, 'wide-gradient.png')
        with open(wide, 'wb') as f:
            f.write(png(800, 600, lambda y: bytes(v for x in range(800) for v in (x * 255 // 799, y * 255 // 599, 128))))
        cfg = {'base': 'http://127.0.0.1:%d' % self.port, 'user': 'kole', 'password': 'a long synthetic passphrase',
               'wide': wide, 'shots': SHOTS}
        p = subprocess.run(['node', SCRIPT, json.dumps(cfg)], capture_output=True, text=True, cwd=REPO, timeout=600)
        self.assertEqual(p.returncode, 0, p.stderr[-3000:])
        out = json.loads(p.stdout)
        self.assertEqual(out['problems'], [], out)
        self.assertEqual(len([s for s in out['steps'] if 'An editor will check your new picture' in s]), 2, out['steps'])

        waiting = [s for s in self.app.store.submissions('member-profile', 'waiting') if s.get('member_id') == 'kole']
        self.assertEqual(len(waiting), 1, 'the second picture replaces the first while both wait')
        newest = waiting[0]
        sent = {}
        for size, side in (('photo_full', 512), ('photo_small', 128)):
            ext, data = self.app.store.file(newest['id'], size)
            kind, w, h, _ = I.inspect_and_clean(data, 400_000, min_side=side, max_side=side, square=True)
            self.assertEqual((w, h), (side, side))
            sent[size] = data

        s, _ = self.editor('ney')
        st, j, _ = self.call('POST', '/api/editor/submissions/%s/approve' % newest['id'], session=s)
        self.assertEqual((st, j.get('ok')), (200, True), j)
        member = self.app.store.get_member('kole')
        self.assertTrue(member['photo'])
        st, team, _ = self.req('GET', '/team/')
        self.assertEqual(st, 200)
        team = team.decode()
        start = team.index('id="kole"')
        img = team[start:team.index('</article>', start)]
        src = img.split('<img src="../', 1)[1].split('"', 1)[0]
        st, served, _ = self.req('GET', '/' + src)
        self.assertEqual(st, 200)
        self.assertEqual(served, sent['photo_small'])


if __name__ == '__main__':
    unittest.main()
