import http.server
import shutil
import tempfile
import threading
import unittest

from tests.browser_kit import BrowserArea, drive, missing
from tests.helpers import TempContent
from tests.test_accounts import PASSWORD, People
from tests.test_members import _skip_inherited
from altiora.server import App, make_handler


@_skip_inherited
class PasswordFields(People, BrowserArea):

    def test_every_password_can_be_shown_and_is_hidden_again(self):
        for width in (390, 1440):
            with self.subTest(width=width):
                self.setUp()
                self.card('pat', 'Synthetic Pat')
                self.card('robin', 'Synthetic Robin')
                setup = self.post('/api/manage/accounts', {'member_id': 'robin'})[1]['path']
                self.drive('password_fields.js', part='pages', width=width, session=self.make('pat'), setup=setup, password=PASSWORD)


@unittest.skipIf(missing(), missing())
class TheRetiredReviewPage(unittest.TestCase):

    def test_its_password_can_be_shown_and_is_hidden_again(self):
        tc, data = TempContent(), tempfile.mkdtemp(prefix='altiora-data-')
        self.addCleanup(shutil.rmtree, data, ignore_errors=True)
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview')
        self.assertEqual(p.returncode, 0, p.stderr)
        handler = make_handler(App(tc.out, data, tc.content, admin_token='test-admin-token-0123456789abcdef', preview=True, build=False))
        handler.log_message = lambda *a: None
        httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        for width in (390, 1440):
            with self.subTest(width=width):
                drive(self, 'password_fields.js', part='review', width=width, base='http://127.0.0.1:%d' % httpd.server_address[1])


if __name__ == '__main__':
    unittest.main()
