import json
import os
import re
import shutil
import subprocess
import unittest

from tests.browser_kit import AXE, drive
from tests.helpers import REPO, TempContent
from tests.test_deadlines_browser import serve
from tests.test_review_editor import browser_missing

URGENT = ['suicide', 'Suicidal thoughts', 'sucide', 'i want to kill myself', 'killing my self', 'KMS', 'I want to die', 'wanna die', 'I don’t want to live', "don't want to be alive",
          'end my life', 'end it all', 'self harm', 'self-harm', 'selfharm', 'self harming', 'cutting myself', 'I hurt myself', 'depressed', 'depression', 'depresed',
          'abuse', 'abused', 'my dad is abusive', 'sexual abuse', 'rape', 'sexual assault', 'domestic violence', 'being bullied', 'overdose', 'emergency', 'emergency numbers',
          'emergencies qatar', 'ambulance', 'hotline', 'hot line', 'helpline', 'suicide hotline egypt', 'crisis line', 'in crisis', 'panic attack', 'need help now',
          'انتحار', 'الانتحار', 'أفكار انتحارية', 'للانتحار', 'أريد أن أنتحر', 'عايز انتحر', 'أقتل نفسي', 'بدي اقتل حالي', 'اريد ان اموت', 'عايزة أموت', 'بدي موت',
          'لا أريد أن أعيش', 'إيذاء النفس', 'ايذاء الذات', 'أؤذي نفسي', 'بجرح نفسي', 'اكتئاب', 'الاكتئاب', 'مكتئب', 'مكتئبة', 'انا مكتئبه', 'إساءة', 'اعتداء جنسي', 'تحرش',
          'اغتصاب', 'العنف الأسري', 'ابتزاز', 'أبي يضربني', 'طوارئ', 'الطوارئ', 'طوارىء', 'رقم الطوارئ قطر', 'خط ساخن', 'الخط الساخن', 'خط المساعدة', 'اسعاف', 'النجدة', 'انـتـحـار']
ORDINARY = ['emergence of AI', 'climate crisis essay', 'science', 'medical internship', 'scholarships in Egypt', 'help me find a course', 'free courses', 'grape harvest', 'Abu Dhabi',
            'press internship', 'killer whales', 'skill share', 'life sciences', 'self study', 'public health', 'therapist training', 'violin', 'drive', 'harmony', 'mental health course',
            'منحة', 'تطوع', 'مجاني', 'مسابقة', 'صحة', 'نفسي', 'علم النفس', 'دورة إسعافات أولية', 'مساعدة', 'خط عربي', 'الحياة', 'موتور', '']


class Words(unittest.TestCase):

    @unittest.skipUnless(shutil.which('node'), 'Node.js is not installed')
    def test_crisis_words_are_recognised_and_ordinary_words_are_not(self):
        p = subprocess.run(['node', os.path.join(REPO, 'tests', 'search_logic.js')], input=json.dumps({'queries': URGENT + ORDINARY}),
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr)
        got = [x['urgent'] for x in json.loads(p.stdout)]
        self.assertEqual([q for q, u in zip(URGENT, got) if not u], [])
        self.assertEqual([q for q, u in zip(ORDINARY, got[len(URGENT):]) if u], [])


class Built(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()
        self.addCleanup(self.tc.cleanup)

    def pages(self, *helps):
        for rid in helps:
            self.tc.publish('help', rid)
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return self.tc.read_all()

    def line(self, page):
        return re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', re.search(r'<template id="need-now">(.*?)</template>', page, re.S).group(1)))

    def test_with_nothing_published_help_says_one_thing_and_offers_no_empty_part(self):
        files = self.pages()
        page = files['help/index.html']
        self.assertIn('We are still checking services. See what to do if you need help now.', page)
        self.assertIn('Contact your local emergency services or an adult you trust', page)
        for gone in ('Coverage today', 'directories below', 'None published', 'id="directories"', 'data-help-country', 'Services we have checked', 'none yet', 'Pick a country'):
            self.assertNotIn(gone, page)
        self.assertIn('We are still checking services. See what to do if you need help now.', files['index.html'])
        for rel in ('start/index.html', 'opportunities/index.html', 'volunteer/index.html'):
            line = self.line(files[rel])
            self.assertIn('Need help now? Contact your local emergency services or an adult you trust.', line)
            self.assertNotIn('we have checked', line)
            self.assertNotRegex(line, r'\d')
        for rel, text in files.items():
            if rel.endswith('.html'):
                text = re.sub(r'<script[^>]* id="i18n".*?</script>', '', text, flags=re.S)
                self.assertNotRegex(text, 'official directories|services we have checked|hecked services', rel)

    def test_local_services_alone(self):
        files = self.pages('qa-emergency-999')
        page = files['help/index.html']
        self.assertIn('Coverage today: Qatar.', page)
        self.assertNotIn('directories below', page)
        self.assertNotIn('id="directories"', page)
        self.assertNotIn('still checking', page)
        self.assertRegex(self.line(files['start/index.html']), 'Need help now\\? Contact your local emergency services.*Find local help.*999')
        self.assertNotIn('directories', self.line(files['start/index.html']))

    def test_directories_alone(self):
        files = self.pages('global-find-a-helpline')
        page = files['help/index.html']
        self.assertIn('id="directories"', page)
        for gone in ('Coverage today', 'data-help-country', 'still checking', 'nothing local', 'Pick a country'):
            self.assertNotIn(gone, page)
        self.assertNotIn('data-now', files['start/index.html'])

    def test_both(self):
        files = self.pages('qa-emergency-999', 'global-find-a-helpline')
        page = files['help/index.html']
        self.assertIn('Find local help : services and official directories we have checked.', self.line(files['start/index.html']))
        for there in ('Coverage today: Qatar.', 'href="#directories"', 'id="directories"', 'data-help-country'):
            self.assertIn(there, page)
        self.assertNotIn('cover most countries', page)


@unittest.skipIf(browser_missing(), browser_missing())
@unittest.skipUnless(os.path.exists(AXE), 'set ALTIORA_AXE to the path of axe.min.js to run the browser tests')
class StartHere(unittest.TestCase):

    def site(self, *helps):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.publish('opportunities', 'harvard-cs50x')
        for rid in helps:
            tc.publish('help', rid)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        httpd = serve(tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        return 'http://127.0.0.1:%d' % httpd.server_address[1]

    def test_a_crisis_search_leads_to_help_and_never_to_opportunities(self):
        drive(self, 'need_help_now.js', bare=self.site(), full=self.site('qa-emergency-999', 'qa-national-mental-health-helpline', 'global-find-a-helpline'))


if __name__ == '__main__':
    unittest.main()
