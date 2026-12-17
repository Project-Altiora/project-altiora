"""Form definitions and answers: the rules that keep forms safe."""
import copy
import os
import unittest

from tests.helpers import REPO, load
from altiora import forms as F


def form(name):
    return load(os.path.join(REPO, 'content', 'forms', name + '.json'))


class Config(unittest.TestCase):
    def test_the_forms_in_the_repository_are_valid(self):
        for name in ('member-profile', 'feedback', 'suggest-listing'):
            self.assertEqual(F.validate_config(form(name)), [], name)

    def test_member_forms_never_ask_for_contact_details(self):
        f = form('member-profile')
        f['fields'].append({'name': 'email', 'type': 'email', 'label': 'Email'})
        self.assertTrue(F.validate_config(f))

    def test_member_forms_only_write_profile_fields(self):
        f = form('member-profile')
        f['fields'].append({'name': 'school', 'type': 'text', 'label': 'School'})
        self.assertTrue(F.validate_config(f))

    def test_member_forms_need_a_private_link_and_consent(self):
        f = form('member-profile')
        f['mode'] = 'public'
        self.assertTrue(F.validate_config(f))
        f = form('member-profile')
        f.pop('consent', None)
        self.assertTrue(F.validate_config(f))

    def test_the_profile_form_is_open_with_one_shared_link_and_asks_what_it_asked_before(self):
        f = form('member-profile')
        self.assertEqual((f['mode'], f['status'], f['enabled'], f['review_before_publish']), ('link', 'published', True, True))
        self.assertEqual([(x['name'], x['type'], x.get('required'), x.get('min'), x.get('max')) for x in f['fields']],
                         [('name', 'text', True, None, 60), ('statement', 'textarea', True, 20, 280),
                          ('bio', 'textarea', False, None, 600), ('photo', 'image', False, None, None)])
        self.assertEqual(f['limits'], {'per_hour': 20, 'min_seconds': 3})
        self.assertEqual(F.limits(f), {'per_hour': 20, 'min_seconds': 3, 'link_per_hour': 200})
        for text in (f['_about'], f['success_message']):
            self.assertIn('shared link', text)
            self.assertNotIn('private', text)

    def test_a_shared_profile_link_cannot_skip_review(self):
        f = form('member-profile')
        f['review_before_publish'] = False
        self.assertTrue([p for p in F.validate_config(f) if 'review_before_publish' in p])

    def test_public_forms_take_no_pictures_and_keep_answers_for_a_limited_time(self):
        f = form('suggest-listing')
        g = copy.deepcopy(f)
        g['fields'].append({'name': 'photo', 'type': 'image', 'label': 'Picture'})
        self.assertTrue(F.validate_config(g))
        g = copy.deepcopy(f)
        g.pop('retention_days')
        self.assertTrue(F.validate_config(g))
        g = copy.deepcopy(f)
        g['limits'] = {'per_hour': 500}
        self.assertTrue(F.validate_config(g))

    def test_limits_get_the_mode_defaults(self):
        self.assertEqual(F.limits(form('feedback'))['per_hour'], 10)
        self.assertEqual(F.limits(form('suggest-listing'))['per_hour'], 5)

    def test_the_browser_gets_only_what_it_needs(self):
        f = form('member-profile')
        f['editor_notes'] = 'private'
        self.assertNotIn('editor_notes', F.public_config(f))
        self.assertNotIn('retention_days', F.public_config(f))


class Answers(unittest.TestCase):
    def setUp(self):
        self.f = form('member-profile')

    def answers(self, **kw):
        v = {'name': 'Test Person', 'statement': 'A synthetic statement long enough to pass.', 'bio': '', 'consent': True}
        v.update(kw)
        return F.clean(self.f, v)

    def test_good_answers_pass(self):
        out, err = self.answers()
        self.assertEqual(err, {})
        self.assertEqual(out['name'], 'Test Person')

    def test_arabic_text_and_joiners_are_kept(self):
        out, err = self.answers(name='\u0645\u062d\u0645\u062f \u0639\u0644\u064a', statement='\u200f\u0623\u0631\u064a\u062f \u0623\u0646 \u064a\u062c\u062f \u0643\u0644 \u0634\u0627\u0628 \u0645\u0639\u0644\u0648\u0645\u0627\u062a \u0635\u062d\u064a\u0629 \u0645\u0648\u062b\u0648\u0642\u0629 \U0001f469\u200d\U0001f52c')
        self.assertEqual(err, {})
        self.assertEqual(out['name'], '\u0645\u062d\u0645\u062f \u0639\u0644\u064a')
        self.assertIn('\u200d', out['statement'])
        self.assertTrue(out['statement'].startswith('\u200f'))

    def test_required_and_length(self):
        self.assertIn('name', self.answers(name='   ')[1])
        self.assertIn('statement', self.answers(statement='too short')[1])
        self.assertIn('statement', self.answers(statement='x' * 281)[1])

    def test_consent_is_required(self):
        self.assertIn('consent', self.answers(consent=False)[1])

    def test_hidden_characters_are_removed(self):
        out, err = self.answers(name='Te\u202est\u200b Pe\x00rson')
        self.assertEqual(out['name'], 'Test Person')

    def test_arabic_text_and_joiners_are_kept(self):
        out, err = self.answers(name='\u0645\u062d\u0645\u062f \u0639\u0644\u064a', statement='\u200f\u0623\u0631\u064a\u062f \u0623\u0646 \u064a\u062c\u062f \u0643\u0644 \u0634\u0627\u0628 \u0645\u0639\u0644\u0648\u0645\u0627\u062a \u0635\u062d\u064a\u0629 \u0645\u0648\u062b\u0648\u0642\u0629 \U0001f469\u200d\U0001f52c')
        self.assertEqual(err, {})
        self.assertEqual(out['name'], '\u0645\u062d\u0645\u062f \u0639\u0644\u064a')
        self.assertIn('\u200d', out['statement'])
        self.assertTrue(out['statement'].startswith('\u200f'))

    def test_links_are_refused_in_text(self):
        self.assertIn('statement', self.answers(statement='Read more at https://example.org please, thanks')[1])
        self.assertIn('bio', self.answers(bio='see www.example.org')[1])

    def test_wrong_types_are_not_trusted(self):
        out, err = self.answers(name={'$gt': ''}, bio=['x'])
        self.assertIn('name', err)

    def test_options_and_formats(self):
        f = form('feedback')
        self.assertIn('useful', F.clean(f, {'useful': 'Amazing'})[1])
        self.assertEqual(F.clean(f, {'useful': 'Very useful'})[1], {})


if __name__ == '__main__':
    unittest.main()
