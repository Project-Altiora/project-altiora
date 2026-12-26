import json
import os
import time
import unittest

from altiora import safety as S
from altiora import wordscreen as W
from tests.helpers import REPO, load

HANDLE, EMAIL, AGE, WORD = W.HANDLE, W.EMAIL, W.AGE, W.WORD

FLAGGED = [
    ('My insta is victoria.k', HANDLE), ('IG: victoriak', HANDLE), ('ig - @victoriak', HANDLE), ('insta: vic_k', HANDLE),
    ('Follow me on Instagram', HANDLE), ('Find us on instagram at altiora club', HANDLE), ('my instagram: vic', HANDLE),
    ('Add me on Snapchat', HANDLE), ('snap: vic123', HANDLE), ('sc: vic123', HANDLE), ('Add my snap', HANDLE),
    ('discord vic#1234', HANDLE), ('My discord is vic', HANDLE), ('dc: vic.k', HANDLE), ('Join our Discord server', HANDLE),
    ('join us at discord.gg/abc123', HANDLE), ('WhatsApp me any time', HANDLE), ('message me on whats app', HANDLE),
    ('wa.me/97455551234', HANDLE), ('Join the WhatsApp group for updates', HANDLE), ('Telegram: vick', HANDLE), ('t.me/altioraclub', HANDLE),
    ('tg: vick', HANDLE), ('Follow my TikTok', HANDLE), ('tiktok.com/@vic', HANDLE), ('tt: vic.k', HANDLE), ('DM me for details', HANDLE),
    ('My DMs are open', HANDLE), ('hmu if you like chess', HANDLE), ('Reach me on Signal', HANDLE), ('kik: vick99', HANDLE),
    ('Contact us through Messenger', HANDLE), ('find me @vick_k', HANDLE), ('@vick', HANDLE), ('Ask @altiora.club about it', HANDLE),
    ('ｉｎｓｔａ： vick', HANDLE), ('my in\u200bsta is vick', HANDLE), ('انستا: vick', HANDLE), ('تابعوني على انستغرام', HANDLE),
    ('حسابي على سناب شات', HANDLE), ('سناب: vick', HANDLE), ('كلموني واتساب', HANDLE), ('ضيفوني على تيك توك', HANDLE),
    ('انضم إلى مجموعة تليجرام', HANDLE),
    ('victoria at gmail dot com', EMAIL), ('victoria [at] example [dot] org', EMAIL), ('victoria (at) example.org', EMAIL),
    ('victoria AT example DOT org', EMAIL), ('write to vic.k at outlook', EMAIL), ('victoria @ gmail . com', EMAIL), ('my gmail is vic.k', EMAIL),
    ('vic at school dot edu dot qa', EMAIL), ('vic آت جيميل دوت كوم', EMAIL),
    ("I'm 15 and I go to Doha College", AGE), ('I am 16 years old, a student at Cairo American College', AGE),
    ('A 14 year old at Al Khor International School', AGE), ('14yo, Newton British Academy', AGE), ('Aged 17, studying at a school in Maadi', AGE),
    ('i am fifteen and study at the American School of Doha', AGE), ("I'm ١٥ and go to Doha College", AGE),
    ('At Doha College, age 15', AGE), ('عمري ١٥ سنة وأدرس في مدرسة الدوحة', AGE), ('طالبة في مدرسة قطر، ١٦ عامًا', AGE),
    ('this is fucking great', WORD), ('f*ck this', WORD), ('what the f**k', WORD), ('f*** off', WORD), ('sh*t happens', WORD), ('bullsh1t', WORD),
    ('b!tch', WORD), ('a$$hole', WORD), ('fuuuuck', WORD), ('f.u.c.k', WORD), ('F U C K', WORD), ('stfu', WORD), ('retard', WORD),
    ('كس امك', WORD), ('كسمك', WORD), ('شرموطة', WORD), ('يا شـرمـوطة', WORD), ('ش*موطة', WORD), ('طِيز', WORD), ('ابن المتناكة', WORD),
    ('يا عرص', WORD), ('والقحبة', WORD), ('kosomak', WORD), ('a7a', WORD), ('خرااااا', WORD),
    ('insta vic_k', HANDLE), ('ig vic.k', HANDLE), ('IG👉vick', HANDLE), ('Insta – vick', HANDLE), ('سنابي vick', HANDLE),
    ('متابعة على الانستا vick', HANDLE), ('رقمي على الواتس', HANDLE), ('vick_at_gmail.com', EMAIL), ('im 15 at doha college', AGE),
    ('fck', WORD), ('phuck', WORD), ('Fück', WORD), ('ابن الكلب', WORD), ('a' * 200 + ' fuck', WORD),
    ('Buy crypto with me', WORD), ('forex giveaway', WORD), ('onlyfans', WORD),
    ('I sell drugs', WORD), ('he deals drugs', WORD), ('I sell new drugs, cheap', WORD), ('selling prescription drugs', WORD), ('buy and sell affordable drugs', WORD), ('Ask me for drugs', WORD), ('drugs for sale', WORD), ('We do drugs at parties', WORD), ('He got addicted to drugs, now he sells drugs', WORD),
    ('I will kill him', WORD), ('kill yourself', WORD), ('kill all people like that', WORD), ('kill time, kill him', WORD),
    ('He is a nazi', WORD), ('the nazis were right', WORD), ('thinking about suicide', WORD), ('suicide is the way out', WORD),
]

BIOS = [
    'I love chess, robotics and reading about history.',
    'I am a high school student in Doha who runs a small tutoring club.',
    'Grade 11 student interested in biomedical engineering and public health.',
    'Class of 2027. Top 10 in the national maths olympiad, SAT 1450, IGCSE A*A*A.',
    'I want to help 500 students by 2028.',
    'I study how TikTok and Instagram change the way teenagers read the news.',
    'I built a Discord bot that reminds classmates about homework.',
    'I speak Arabic, English and some French; I live in Scunthorpe and play the bass.',
    'My skills: public speaking, assessment design, class organisation, analysis.',
    'I volunteer at a hospital and at the Red Crescent every weekend.',
    'I look at problems from different angles, and at school I lead the debate team.',
    'We meet @ noon in the library. I write at night.',
    'My favourite book is Moby Dick and my favourite dish is shiitake soup.',
    'Working on suicide prevention and mental health for young people.',
    'I have played the oboe for 10 years and I teach at a music school.',
    'I joined the school orchestra 5 years ago.',
    'I signal-process audio in Python and draw line art.',
    'Dr. Dre, Sussex, Essex, cockatoo, Titanic, therapist, grape, analogue, cumulative, document.',
    'I snap photos of birds and post my essays on my own blog.',
    'Washington DC: my first Model UN trip. SC, NC and WA were next.',
    'أحب القراءة والرياضيات وأعمل على مشروع لمساعدة الطلاب في مدرستي.',
    'طالبة مهتمة بالصحة العامة والطب، وأتطوع في الهلال الأحمر كل أسبوع.',
    'أكتب عن تأثير وسائل التواصل مثل انستغرام على القراءة.',
    'حصلت على المركز الأول في مسابقة العلوم عام 2025.',
    'أنيق، نيكل، كسوف الشمس، زبدة، زبون، خولة، عرصة البيت، كسر، نيكاراغوا.',
    'I am 1 of 12 students at my school who won the prize, and 17th in the national ranking.',
    'I manage our Instagram for the robotics team, and I ran the school Instagram account for a charity drive.',
    'My college is 15 years old. I started coding at 11.', 'My email is on my card.', 'I looked at gmail security for a project.',
    'Passionate about sex equality and gender studies.', 'I read Snap Judgments. We work 2*3*4 = 24 and C*-algebra.',
    'نحن مجموعة من الطلاب نكتب عن تيك توك.', 'أنا عضو في مجموعة تكتب عن انستغرام.', 'Je suis souvent en retard.',
    'J’aime la biologie, l’école et le football; je parle arabe et anglais.',
    'I volunteer with families dealing with addiction to drugs.', 'I speak to younger students about the dangers of alcohol and drugs.',
    'Our club runs a drugs awareness week and a campaign against drugs.', 'I want to develop new drugs for rare diseases.',
    'We help young people affected by drugs, and I want life-saving drugs to reach everyone.',
    'My project looks at how antiviral drugs work and why essential drugs cost so much.',
    'Antibiotics kill bacteria, not viruses.', 'Heart disease and cancer kill millions of people; malaria and TB kill over 1.8 million people every year.',
    'I read to kill time on the bus.', 'I wrote my history essay on life in Nazi Germany.', 'I study suicide rates and answer messages for a suicide helpline.',
]

LISTINGS = [
    'For high school students aged 15 to 18 who want to try college-level science.',
    'Applicants must be at least 16 years old and enrolled in secondary school.',
    'Open to students aged 13–17 in any school. Under 13? Ask a teacher.',
    'You must be 18 or over by the start date and hold a school leaving certificate.',
    'Selection is made regardless of race, sex, religion or disability.',
    'A two-week course on drug discovery, sex education and safe medicines.',
    'Learn how Instagram, TikTok and WhatsApp keep messages private.',
    'مسابقة لطلاب المدارس من سن 14 إلى 18 سنة.',
    'Learn how drugs are discovered, tested and approved, and how drugs act on the brain.',
    'An essay prize on resistance to the Nazi regime.', 'Design a filter that can kill germs in drinking water.',
]


class Screen(unittest.TestCase):

    def test_what_is_flagged_and_why(self):
        for text, why in FLAGGED:
            with self.subTest(text=text):
                self.assertIn(why, W.reasons(text))

    def test_ordinary_bios_are_not_flagged(self):
        for text in BIOS:
            with self.subTest(text=text):
                self.assertEqual(W.reasons(text), [])

    def test_ordinary_listing_text_is_not_flagged(self):
        for text in LISTINGS:
            with self.subTest(text=text):
                self.assertEqual(W.reasons(text, listing=True), [])

    def test_the_words_the_project_has_already_published_are_not_flagged(self):
        folder = os.path.join(REPO, 'content', 'opportunities')
        for name in sorted(os.listdir(folder)):
            if name.endswith('.json') and not name.startswith('_'):
                self.assertEqual(S.listing_flags(load(os.path.join(folder, name))), [], name)
        n = 0
        for path in ('content/home.json', 'content/team.json', 'src/data/programmes.json'):
            for text in self.strings(load(os.path.join(REPO, path))):
                self.assertEqual(W.reasons(text), [], text[:120])
                n += 1
        self.assertGreater(n, 100)

    def strings(self, value):
        if isinstance(value, dict):
            return [s for v in value.values() for s in self.strings(v)]
        if isinstance(value, list):
            return [s for v in value for s in self.strings(v)]
        return [value] if isinstance(value, str) else []

    def test_long_text_is_screened_quickly(self):
        for text in ('a' * 10000, 'a_' * 5000, 'a.' * 5000, '@a' * 5000, 'f*' * 5000, 'x at ' * 2000):
            began = time.monotonic()
            W.reasons(text)
            self.assertLess(time.monotonic() - began, 1, text[:4])

    def test_a_profile_waits_whichever_field_holds_it(self):
        base = {'name': 'Synthetic', 'statement': 'A synthetic statement long enough to pass.', 'bio': '', 'activities': []}
        for field, value in (('name', 'Vic @vick'), ('statement', 'Follow me on Instagram, everyone out there.'), ('bio', 'what the f**k'),
                             ('activities', ['Chess', 'tg: vick'])):
            clean, errors, flags = S.clean_profile(dict(base, **{field: value}))
            self.assertEqual(errors, {}, field)
            self.assertTrue(any(f.startswith(field) for f in flags), (field, flags))
        self.assertEqual(S.clean_profile(base)[1:], ({}, []))

    def test_every_word_a_listing_shows_is_screened(self):
        rec = load(os.path.join(REPO, 'content', 'opportunities', 'un-volunteers-online-volunteering.json'))
        self.assertEqual(S.listing_flags(rec), [])
        for path in (('title',), ('summary',), ('provider', 'name'), ('audience', 'notes'), ('residence', 'notes'), ('dates', 'notes'),
                     ('costs', 'travel', 'notes'), ('funding', 'notes'), ('fee_waiver', 'notes'), ('commitment',), ('accessibility',),
                     ('volunteer', 'tasks'), ('evidence', 0, 'quote')):
            copy = json.loads(json.dumps(rec))
            at = copy
            for step in path[:-1]:
                at = at[step]
            at[path[-1]] = 'Add me on Snapchat'
            self.assertEqual(len(S.listing_flags(copy)), 1, path)


if __name__ == '__main__':
    unittest.main()
