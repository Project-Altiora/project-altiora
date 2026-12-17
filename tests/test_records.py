"""Opportunity records: checks and the facts worked out from them (status, costs)."""
import copy
import datetime
import os
import unittest

from tests.helpers import REPO, load
from altiora import records as R

D = datetime.date.fromisoformat
COUNTRIES = {c['code']: c for c in load(os.path.join(REPO, 'content', 'countries.json'))['countries']}


def rec(rid):
    return load(os.path.join(REPO, 'content', 'opportunities', rid + '.json'))


class Validate(unittest.TestCase):
    def test_every_record_in_the_repository_is_valid(self):
        for coll, fn in (('opportunities', R.validate_opportunity), ('help', R.validate_help)):
            for r in R.load_dir(os.path.join(REPO, 'content', coll)):
                self.assertEqual(fn(r, COUNTRIES), [], '%s/%s' % (coll, r['_file']))

    def test_published_needs_a_person_to_have_checked_it(self):
        r = rec('harvard-cs50x')
        r['status'] = 'published'
        self.assertIn('a published listing needs checks.human_checked_on (use tools/approve.py)', R.validate_opportunity(r, COUNTRIES))

    def test_links_must_be_https(self):
        r = rec('harvard-cs50x')
        r['apply_url'] = 'http://cs50.harvard.edu/x/'
        self.assertTrue(any('apply_url' in p for p in R.validate_opportunity(r, COUNTRIES)))
        r['apply_url'] = 'javascript:alert(1)'
        self.assertTrue(any('apply_url' in p for p in R.validate_opportunity(r, COUNTRIES)))

    def test_deadline_needs_a_known_time_zone(self):
        r = rec('gates-cambridge-scholarship')
        r['dates']['deadline']['tz'] = 'Mars/Olympus'
        self.assertTrue(any('time zone' in p for p in R.validate_opportunity(r, COUNTRIES)))
        r['dates']['deadline']['tz'] = ''
        self.assertTrue(any('tz' in p for p in R.validate_opportunity(r, COUNTRIES)))

    def test_unknown_country_codes_are_refused(self):
        r = rec('harvard-cs50x')
        r['residence'] = {'mode': 'list', 'countries': ['XX'], 'notes': ''}
        self.assertTrue(any('XX' in p for p in R.validate_opportunity(r, COUNTRIES)))

    def test_editor_notes_never_reach_the_public_copy(self):
        r = rec('harvard-cs50x')
        r['editor_notes'] = 'private'
        pub = R.public(copy.deepcopy(r))
        self.assertNotIn('editor_notes', pub)
        self.assertNotIn('human_checked_by', pub.get('checks', {}))


class Derive(unittest.TestCase):
    def test_status_follows_the_deadline_in_the_providers_time_zone(self):
        r = rec('gates-cambridge-scholarship')  # 6 January 2027, Europe/London
        self.assertEqual(R.derive(r, D('2026-12-17'))['status'], 'open')
        self.assertEqual(R.derive(r, D('2027-01-07'))['status'], 'closed')

    def test_upcoming_before_it_opens(self):
        r = rec('gates-cambridge-scholarship')
        r['dates']['opens'] = '2027-03-01'
        r['dates']['deadline'] = {'date': '2027-06-01', 'tz': 'Europe/London', 'time': None}
        self.assertEqual(R.derive(r, D('2027-01-15'))['status'], 'upcoming')

    def test_rolling_and_unconfirmed(self):
        self.assertEqual(R.derive(rec('harvard-cs50x'), D('2026-12-17'))['status'], 'rolling')
        self.assertEqual(R.derive(rec('fulbright-egypt-masters'), D('2026-12-17'))['status'], 'unconfirmed')

    def test_free_means_every_cost_is_none(self):
        r = rec('harvard-cs50x')
        d = R.derive(r, D('2026-12-17'))
        self.assertTrue(d['no_application_fee'])
        self.assertFalse(d['no_required_spending'], 'materials are unknown, so it must not be called free')
        self.assertIn('Equipment or materials', d['unknown_costs'])
        r['costs']['materials']['status'] = 'none'
        self.assertTrue(R.derive(r, D('2026-12-17'))['no_required_spending'])

    def test_covered_costs_count_as_free_only_when_paid_upfront(self):
        r = rec('harvard-cs50x')
        r['costs']['materials']['status'] = 'covered'
        r['funding']['paid_as'] = 'reimbursed'
        self.assertFalse(R.derive(r, D('2026-12-17'))['no_required_spending'])
        r['funding']['paid_as'] = 'upfront'
        self.assertTrue(R.derive(r, D('2026-12-17'))['no_required_spending'])


if __name__ == '__main__':
    unittest.main()
