"""Picture delivery at build time and the journey in a real browser when available."""
import http.server
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import unittest

from build import Assets, picture_tiers
from tests.helpers import REPO, TempContent, fixture


class Exports(unittest.TestCase):
    def test_tiers_use_real_dimensions_and_fingerprinted_urls(self):
        with tempfile.TemporaryDirectory() as temp:
            home = Path(temp)
            tiers = home / 'tiers'
            tiers.mkdir()
            assets = Assets(str(home))
            # Only a throwaway catalogue needs these square test images.
            (home / 'sphere9.webp').write_bytes(fixture('avatar-128-exif.webp'))
            large = tiers / 'sphere9-512.webp'
            large.write_bytes(fixture('avatar-512-exif.webp'))
            result = picture_tiers(assets, str(tiers))
            self.assertEqual(set(result), {'sphere9'})
            self.assertIsNone(result['sphere9'][128])
            url = result['sphere9'][512]
            self.assertRegex(url, r'^assets/sphere9-512\.[a-f0-9]{10}\.webp$')
            self.assertEqual((home / url).read_bytes(), large.read_bytes())
            large.rename(tiers / 'sphere9-2048.webp')
            with self.assertRaisesRegex(SystemExit, 'Wrong resolution'):
                picture_tiers(assets, str(tiers))


class Journey(unittest.TestCase):
    def test_directed_navigation(self):
        if not shutil.which('node'):
            self.skipTest('Node.js is needed for the browser checks')
        site = TempContent()
        self.addCleanup(site.cleanup)
        result = site.build()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        class Handler(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=site.out, **kwargs)

            def log_message(self, *args):
                pass

        with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                p = subprocess.run(['node', os.path.join(REPO, 'tests', 'journey_browser.js'),
                                    'http://127.0.0.1:%d/' % server.server_port],
                                   capture_output=True, text=True, cwd=REPO, timeout=80)
            finally:
                server.shutdown()
        if p.returncode == 77:
            self.skipTest('Playwright and Chromium are needed for the browser checks')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
