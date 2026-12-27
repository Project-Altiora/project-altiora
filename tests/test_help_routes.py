"""Help that needs no voice call: each way to reach a service is shown with its own verb, a wrong one is refused, and (once the
help-without-call module is on) a visitor can show only the services reachable without a voice call. The browser part needs
Playwright and axe (ALTIORA_AXE). The synthetic service exists only here."""
import copy
import os
import re
import subprocess
import sys
import unittest

from altiora import pages as P
from altiora import records as R
from altiora.util import load_json
from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_deadlines_browser import serve

CMAP = {c['code']: c for c in load_json(os.path.join(REPO, 'content', 'countries.json'))['countries']}
RECORD = os.path.join(REPO, 'content', 'help', '%s.json')
SIGN, MADA, LEGAL, CALM = 'qa-emergency-992-deaf-sign-language', 'qa-mada-assistive-technology', 'eg-efrr-legal-aid', 'qa-national-mental-health-helpline'
SYNTHETIC = {'id': 'synthetic-line', 'name': 'Synthetic text and chat line', 'evidence': 'Text +974 5550 0100. Chat with us: https://example.org/chat',
             'contact_routes': [{'type': 'text', 'value': '+974 5550 0100'}, {'type': 'chat', 'value': 'https://example.org/chat', 'note': 'Online'}]}


def synthetic(**kw):
    return dict(copy.deepcopy(load(RECORD % CALM)), **dict(SYNTHETIC, **kw))


def shown(page, name):
    card = next(x for x in re.findall(r'<article class="service".*?</article>', page, re.S) if name in x)
    return [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', x)).strip() for x in re.findall(r'<li>(.*?)</li>', card, re.S)], re.findall(r'<li>.*?href="([^"]*)"', card)


class Rules(unittest.TestCase):

    def test_the_records_keep_what_their_evidence_says(self):
        for rid in (SIGN, MADA, LEGAL):
            self.assertEqual(R.validate_help(load(RECORD % rid), CMAP), [], rid)
        self.assertEqual(R.validate_help(synthetic(), CMAP), [])

    def test_a_route_is_refused_unless_the_official_page_is_quoted_for_it(self):
        for kind in ('text', 'chat', 'video', 'sign_language'):
            self.assertEqual(R.validate_help(synthetic(contact_routes=[{'type': kind, 'value': '+974 5550 0199'}]), CMAP),
                             ['%s +974 5550 0199 is not quoted in evidence; quote the official page' % kind])
        self.assertEqual(R.validate_help(synthetic(contact_routes=[{'type': 'chat', 'value': 'https://example.org/other'}]), CMAP),
                         ['chat https://example.org/other is not quoted in evidence; quote the official page'])

    def test_a_route_of_the_wrong_kind_or_shape_is_named(self):
        words = 'fax 1, call us, http://example.org/chat, https://example.org/chat'
        for kind, value, why in (('fax', '1', 'contact_routes type must be one of phone, text, chat, video, sign_language, email, web, in_person'),
                                 ('text', 'https://example.org/chat', 'a text contact route must be a number'),
                                 ('chat', 'call us', 'a chat contact route must be a number or a full https:// address'),
                                 ('video', 'http://example.org/chat', 'a video contact route must be a number or a full https:// address')):
            self.assertEqual(R.validate_help(synthetic(evidence=words, contact_routes=[{'type': kind, 'value': value}]), CMAP), [why])

    def test_the_verbs(self):
        self.assertEqual(re.sub(r'<[^>]+>', '', ''.join(P.route_html({'type': k, 'value': '1'}) for k in R.ROUTES)),
                         'Call 1Text 1Chat 1Video call 1Sign language 1Email 1Website 1In person 1')

    def test_the_person_who_publishes_is_asked_to_check_the_way_too(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = subprocess.run([sys.executable, os.path.join(REPO, 'tools', 'approve.py'), 'help/' + SIGN, '--by', 'Synthetic Editor', '--content', tc.content],
                           capture_output=True, text=True, input='n\n')
        self.assertIn('Sign language: 992 (Emergency line for the Deaf)', p.stdout, p.stderr)
        self.assertIn('publish it only if the official page itself says', p.stdout)


class Pages(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        for rid in (SIGN, MADA, LEGAL, CALM):
            cls.tc.publish('help', rid)
        cls.tc.publish('opportunities', 'harvard-cs50x')
        save(cls.tc.path('help', 'synthetic-line.json'), synthetic(status='published', checks=load(cls.tc.path('help', CALM + '.json'))['checks']))

    def build(self, on):
        p = self.tc.build(env={'ALTIORA_ENABLE': 'help-without-call' if on else ''})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return self.tc.read_all()

    def test_each_way_has_its_own_verb_on_every_page(self):
        files = self.build(False)
        page = files['help/index.html']
        self.assertEqual(shown(page, 'Emergency hotline 992'), (['Sign language 992 Emergency line for the Deaf'], []))
        self.assertIn('Video call +974 3076 6755 Sign language, through Google Meet', shown(page, 'Mada Center')[0])
        self.assertIn('Chat 01272020956 WhatsApp', shown(page, 'Legal Aid' if 'Legal Aid' in page else 'EFRR')[0])
        self.assertEqual(shown(page, 'Synthetic text'), (['Text +974 5550 0100', 'Chat example.org/chat (official site) Online'], ['sms:+97455500100', 'https://example.org/chat']))
        for rel in ('help/index.html', 'start/index.html', 'opportunities/index.html'):
            text = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', files[rel]))
            self.assertIn('Sign language 992', text, rel)
            self.assertNotIn('Call 992', text, rel)
            self.assertNotIn('tel:992', files[rel], rel)

    def test_the_choice_appears_only_with_the_switch_on(self):
        for on in (False, True):
            page = self.build(on)['help/index.html']
            self.assertEqual(('data-help-quiet' in page, page.count('data-without-call')), (on, 4 if on else 0))


@unittest.skipIf(missing(), missing())
class InTheBrowser(Pages):
    test_each_way_has_its_own_verb_on_every_page = test_the_choice_appears_only_with_the_switch_on = None

    def test_a_visitor_shows_only_what_needs_no_voice_call(self):
        self.build(True)
        httpd = serve(self.tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        drive(self, 'help_routes.js', base='http://127.0.0.1:%d' % httpd.server_port)


if __name__ == '__main__':
    unittest.main()
