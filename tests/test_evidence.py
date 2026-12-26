import os
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO, load
from tests.test_bad_records import COUNTRIES
from tests.test_members import _listing, _skip_inherited
from tests.test_rebuild import Failing, approved
from altiora import api
from altiora import records as R

GOOD = {'fact': 'cost', 'quote': 'The course is free.', 'url': 'https://example.org/costs'}
BAD = [
    (dict(GOOD, url='javascript:alert(1)'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='JaVaScRiPt:alert(1)'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='data:text/html,<script>alert(1)</script>'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='http://example.org/costs'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='www.example.org/costs'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='https://example'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url='https://user:pass@example.org/'), 'evidence item 2 needs the full address'),
    (dict(GOOD, url=''), 'evidence item 2 needs the full address'),
    ({'fact': 'cost', 'quote': 'The course is free.'}, 'evidence item 2 needs the full address'),
    (dict(GOOD, quote=''), 'evidence item 2 has no quote'),
    (dict(GOOD, quote='   '), 'evidence item 2 has no quote'),
    ({'fact': 'cost', 'url': GOOD['url']}, 'evidence item 2 has no quote'),
    (dict(GOOD, fact=''), 'evidence item 2 does not say what the quote shows'),
]


class Rules(unittest.TestCase):

    def test_each_item_needs_a_fact_a_quote_and_a_full_https_address(self):
        self.assertEqual(R.validate_opportunity(_listing(evidence=[GOOD, GOOD]), COUNTRIES), [])
        for item, why in BAD:
            with self.subTest(item=item):
                problems = R.validate_opportunity(_listing(evidence=[GOOD, item]), COUNTRIES)
                self.assertEqual(len(problems), 1, problems)
                self.assertTrue(problems[0].startswith(why), problems)

    def test_every_link_field_follows_the_same_rule(self):
        for url in ('javascript:alert(1)', 'http://example.org', 'www.example.org', 'https://example', 'https://a@example.org/', 'https:///x'):
            for rec in (_listing(apply_url=url), _listing(source_url=url), _listing(provider={'name': 'A', 'url': url})):
                self.assertTrue(R.validate_opportunity(rec, COUNTRIES), url)
        for url in ('https://example.org', 'https://a-b.example.co.uk:8443/x?y=z#q', 'https://موقع.قطر/صفحة'):
            self.assertEqual(R.validate_opportunity(_listing(apply_url=url), COUNTRIES), [], url)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the evidence tests')
@_skip_inherited
class SavedAndImported(Failing, TA.RoleLimits.__bases__[0]):

    def test_a_bad_link_or_a_missing_quote_is_refused_on_save(self):
        member = self.make('victoria')
        for item, why in BAD:
            with self.subTest(item=item):
                body = {'record': _listing(evidence=[GOOD, item]), 'verify': True, 'confirm': True}
                st, j, _ = self.call('POST', '/api/listings', body, session=member)
                self.assertEqual((st, len(j.get('problems') or [])), (422, 1), j)
                self.assertTrue(j['problems'][0].startswith(why), j)
        self.assertEqual(self.listings_count(), 0)

    def test_the_same_through_the_input_button_and_the_file_import(self):
        editor = self.make('sophia', 'editor')
        keys = {'fact': 'Evidence 2: what it proves', 'quote': 'Evidence 2: exact words from the page', 'url': 'Evidence 2: page address'}
        first = TA.opp_row()
        self.assertTrue(set(keys.values()) <= set(TA.M.LABEL['opportunities'].values()), TA.M.LABEL['opportunities'])
        rows = [dict(first, **{keys[k]: item.get(k, '') for k in keys}, Title='Synthetic %d' % i, **{
            'Where to apply': 'https://example.org/a%d' % i, 'The page you checked': 'https://example.org/b%d' % i}) for i, (item, _) in enumerate(BAD)]
        st, j, _ = TA.Input.preview(self, editor, TA.csv_bytes(rows, list(rows[0])))
        self.assertEqual(st, 200, j)
        for row, (item, why) in zip(j['preview'], BAD):
            with self.subTest(item=item):
                self.assertFalse(row['ok'])
                self.assertIn(why[len('evidence item 2 '):], ' '.join(row['problems']))
                self.assertIn('Evidence 2', ' '.join(row['problems']))
                got = api.import_ai(self.app, [_listing('from-a-file', evidence=[GOOD, item])])
                self.assertEqual((got['saved'], list(got['refused'])), ([], ['from-a-file']))
        self.assertEqual(self.listings_count(), 0)

    def test_a_live_listing_from_before_the_rule_stays_up_without_the_bad_item(self):
        import json
        for lid, items in (('one-bad', [GOOD, BAD[0][0]]), ('all-bad', [BAD[0][0]]), ('no-address', [dict(GOOD, url='')])):
            self.db('insert into altiora_listings (id, record, status, origin, added_by) values (%s, %s::jsonb, %s, %s, %s)',
                    (lid, json.dumps(approved(lid, evidence=items)), 'published', 'member', 'account:kole'))
        ok, _, log = self.rebuild()
        self.assertTrue(ok, log)
        for lid in ('one-bad', 'all-bad', 'no-address'):
            st, page, _ = self.req('GET', '/opportunities/%s/' % lid)
            self.assertEqual(st, 200, lid)
            self.assertNotIn(b'javascript:', page)
            self.assertNotIn(b'<ul class="evidence"></ul>', page)
        self.assertEqual(self.req('GET', '/opportunities/one-bad/')[1].count(b'The course is free.'), 1)
        left = {x['record']: x['why'] for x in self.app.build_state()['left_out']}
        self.assertEqual(set(left), {'opportunities/one-bad', 'opportunities/all-bad', 'opportunities/no-address'})
        self.assertIn('needs the full address', left['opportunities/one-bad'])


class Files(unittest.TestCase):

    def test_every_evidence_item_in_the_listing_files_already_follows_the_rule(self):
        n = 0
        for rec in R.load_dir(os.path.join(REPO, 'content', 'opportunities')):
            self.assertEqual(R.validate_opportunity(load(os.path.join(REPO, 'content', 'opportunities', rec['_file'])), COUNTRIES), [])
            n += len(rec['evidence'])
        self.assertGreater(n, 50)


if __name__ == '__main__':
    unittest.main()
