"""Every public page, in a real browser at 320 and 1440 pixels: axe with the WCAG 2.2 A and AA rules, no sideways scroll, the text
spacing of WCAG 1.4.12, controls of at least 24 by 24 pixels, field borders and focus marks of 3 to 1, a name of its own for every
control, and nothing that has the focus hidden under the header, the menu or the tray. Checked on the committed site and on a preview
with every module on. The browser parts need Playwright and axe (ALTIORA_AXE). All people, apps and services here are synthetic."""
import json
import os
import re
import threading
import unittest

from altiora import site as S
from altiora.server import App, WebServer, make_handler
from altiora.util import load_json
from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save

OFF = [m['id'] for m in load_json(os.path.join(REPO, 'content', 'modules.json'))['modules'] if not m['enabled']]
LANGUAGES = [x['code'] for x in load_json(os.path.join(REPO, 'content', 'site.json'))['languages'] if x['code'] != 'en']
TITLE = 'Gates Cambridge'
APP = 'Synthetic Tide Planner'
SHOOT = ['/', '/start/', '/opportunities/', '/opportunities/gates-cambridge-scholarship/', '/help/', '/team/']


def serve(test, folder, content):
    handler = make_handler(App(folder, None, content, build=False))
    handler.log_message = lambda *a: None
    httpd = WebServer(('127.0.0.1', 0), handler)
    test.addCleanup(httpd.server_close)
    test.addCleanup(httpd.shutdown)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d' % httpd.server_port


def pages(folder, *codes):
    with open(os.path.join(folder, '.altiora-build.json'), encoding='utf-8') as f:
        built = [x[:-10] for x in json.load(f)['files'] if x.endswith('/index.html')]
    if codes:
        return ['/' + x for x in built if x.split('/')[0] in codes]
    return ['/', '/404.html'] + ['/' + x for x in built if x.split('/')[0] not in LANGUAGES]


def preview(test):
    tc = TempContent()
    test.addCleanup(tc.cleanup)
    site = load(tc.path('site.json'))
    site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
    save(tc.path('site.json'), site)
    for i, name in enumerate(('Synthetic Sam', 'Synthetic Robin', 'Synthetic Kit')):
        save(tc.path('members', 'synthetic-%d.json' % i), {'id': 'synthetic-%d' % i, 'status': 'published', 'name': name, 'statement': 'A synthetic statement.', 'bio': 'A synthetic introduction.',
             'activities': ['Synthetic activity'], 'links': [{'kind': 'website', 'url': 'https://example.org/%d' % i}], 'email_shown': True, 'contact_open': True})
    save(tc.path('apps', 'synthetic-app.json'), dict(load(tc.path('apps', '_template.json')), id='synthetic-app', status='published', title=APP, summary='A synthetic app.', url='https://example.org/app'))
    p = tc.build('--preview', env={'ALTIORA_ENABLE': ','.join(OFF)})
    test.assertEqual(p.returncode, 0, p.stdout + p.stderr)
    return tc


class Clips(unittest.TestCase):

    def test_a_video_needs_captions_and_a_transcript(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        clip = {'id': 'synthetic', 'status': 'published', 'consent_recorded_on': '2026-12-01', 'file': 'src/media/x.mp4', 'captions': 'src/media/x.vtt', 'transcript': 'Synthetic words.'}
        for missing_part in ('captions', 'transcript'):
            save(tc.path('team-media.json'), {'clips': [dict(clip, **{missing_part: ''})]})
            with self.assertRaisesRegex(S.ContentError, 'team-media.json: the clip synthetic needs captions and a transcript'):
                S.load(tc.content, os.path.join(REPO, 'src'))
        save(tc.path('team-media.json'), {'clips': [clip]})
        self.assertEqual([c['id'] for c in S.load(tc.content, os.path.join(REPO, 'src'))['clips']], ['synthetic'])


@unittest.skipIf(missing(), missing())
class EveryPage(unittest.TestCase):

    def test_the_committed_site(self):
        found = pages(REPO)
        self.assertGreater(len(found), 20)
        got = drive(self, 'every_page.js', base=serve(self, REPO, os.path.join(REPO, 'content')), pages=found, name='live', widths=[320, 1440], use=False, menu=['/', '/about/'], shoot=[], languages=True)
        self.assertGreater(got['data']['stops'], 500)

    def every_module_on(self, width):
        tc = preview(self)
        found = pages(tc.out)
        self.assertGreater(len(found), 44)
        self.assertEqual({'/contact/', '/corrections/', '/terms/', '/cookies/', '/'} - set(found), set())
        got = drive(self, 'every_page.js', base=serve(self, tc.out, tc.content), pages=found, name='all', widths=[width], use=True, menu=['/', '/about/', '/start/'], shoot=SHOOT, title=TITLE, app=APP, outside='https://example.org/app',
                    said=[('scholarship', '# results'), ('Gates Cambridge', '# result'), ('zzqx', 'No results. Need help now?'), ('suicide', 'Need help now? # results')])
        self.assertGreater(got['data']['stops'], 1000)

    def test_with_every_module_on_at_320_pixels(self):
        self.every_module_on(320)

    def test_with_every_module_on_at_1440_pixels(self):
        self.every_module_on(1440)


if __name__ == '__main__':
    unittest.main()
