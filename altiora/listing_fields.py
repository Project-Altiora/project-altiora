"""Every field of a listing the editor can change, grouped by the part of the public page that shows it.

Each part's key is the one pages.listing_body gives that value. The parts in HIDDEN are on no page."""
from . import records as R
from .pages import INTERESTS

STATED = [('any', 'Anyone'), ('list', 'Only some countries'), ('unknown', 'Not stated on the page')]
COST = [('unknown', 'Not stated on the page'), ('none', 'Free'), ('required', 'Must pay'), ('covered', 'Paid for by the provider'),
        ('not-applicable', 'Does not apply')]
NEED = [COST[0], ('none', 'None needed'), ('required', 'Needed'), COST[3], COST[4]]
CODES = 'Country codes, for example EG, QA, MA.'


def f(path, label, kind='text', hint='', options=None, most=None, none=False):
    return {k: v for k, v in {'path': path, 'label': label, 'kind': kind, 'hint': hint, 'options': options, 'max': most, 'none': none}.items() if v}


def notes(path):
    return f(path, 'Notes shown under it', 'area', most=600)


def who(path, options):
    return [f(path + '.mode', 'Who', 'choice', options=options), f(path + '.countries', 'Those countries', 'codes', CODES), notes(path + '.notes')]


PARTS = {
    'title': ('Title', [f('title', 'Title', most=160)]),
    'summary': ('Summary', [f('summary', 'Summary', 'area', 'One or two sentences: what it is, who it is for, what it costs.', most=400)]),
    'type': ('Kind', [f('type', 'Kind', 'choice', options=[(t, R.TYPE_LABEL[t]) for t in R.OPP_TYPES])]),
    'apply_url': ('Where to apply', [f('apply_url', 'Where to apply', 'url', 'The full address, starting with https://.')]),
    'residence': ('Where applicants live', who('residence', STATED)),
    'nationality': ('Citizenship', who('nationality', STATED[:2] + [('same-as-residence', 'Same as where they live')] + STATED[2:])),
    'audience': ('Age', [f('audience.age_min', 'Youngest age', 'whole'), f('audience.age_max', 'Oldest age', 'whole'), notes('audience.notes')]),
    'location': ('Where it happens', [
        f('format', 'Format', 'choice', options=[('online', 'Online'), ('in-person', 'In person'), ('hybrid', 'Both')]),
        f('location.countries', 'Countries', 'codes', CODES + ' Leave empty for online.'), f('location.city', 'City')]),
    'commitment': ('Time it takes', [f('commitment', 'Time it takes', most=300)]),
    'languages': ('Languages', [f('languages', 'Languages', 'list', 'The languages it runs in, one on each line, for example Arabic. Leave it empty if the page does not say.')]),
    'accessibility': ('Accessibility', [f('accessibility', 'Accessibility', 'area', most=600, none=True)]),
    'funding': ('Funding', [
        f('funding.type', 'Funding', 'choice', options=[('unknown', 'Not stated'), ('none', 'None'), ('partial', 'Some'), ('full', 'Full')]),
        f('funding.covers', 'What it covers', 'list', 'One on each line.'),
        f('funding.paid_as', 'How it is paid', 'choice', options=[('unknown', 'Not stated'), ('direct', 'Directly by the programme'),
                                                                 ('upfront', 'Before you need it'), ('reimbursement', 'Back after you spend it')]),
        notes('funding.notes')]),
    'fee_waiver': ('Fee waiver', [
        f('fee_waiver.available', 'Application fee waiver', 'choice', options=[
            ('unknown', 'Not stated'), ('not-applicable', 'No fee to waive'), ('yes', 'Yes'), ('conditional', 'If you qualify'), ('no', 'No')]),
        notes('fee_waiver.notes')]),
    'deadline': ('Deadline', [f('dates.deadline', 'Deadline', 'deadline', 'The date, time and time zone the provider states, for example Africa/Cairo.')]),
    'opens': ('Opens', [f('dates.opens', 'Opens', 'date')]),
    'starts': ('Starts', [f('dates.starts', 'Starts', 'date')]),
    'dates.notes': ('Notes about the dates', [f('dates.notes', 'Notes about the dates', 'area', most=600)]),
    'provider': ('Run by', [f('provider.name', 'Provider', most=160), f('provider.url', "Provider's website", 'url', none=True)]),
    'evidence': ('Evidence', [f('evidence', 'Evidence', 'evidence', "The exact words from the provider's page for the deadline, the costs and who can apply. At least one is needed.")]),
}
for _k in R.COST_KEYS + R.MORE_COSTS:
    PARTS['costs.' + _k] = (R.COST_LABEL[_k], [
        f('costs.%s.status' % _k, R.COST_LABEL[_k], 'choice', options=NEED if _k in R.NEEDED else COST), f('costs.%s.amount' % _k, 'Amount', 'number'),
        f('costs.%s.currency' % _k, 'Currency', hint='Three letters, for example USD.', most=12), notes('costs.%s.notes' % _k)])
PARTS['payment'] = (R.PAYMENT_LABEL, [f('payment', R.PAYMENT_LABEL, hint='In the words of the provider\u2019s page, for example card or bank transfer. '
                                                                               'Leave it empty if the page does not say.', most=160)])
MORE_PARTS = ['costs.' + k for k in R.MORE_COSTS] + ['payment']
for _k, _label in (('organizer', 'Organised by'), ('tasks', 'What you do'), ('supervision', 'Supervision'), ('permission', 'Permission needed'),
                   ('schedule', 'Time'), ('access_needs', 'Access needs')):
    PARTS['volunteer.' + _k] = ('The role: ' + _label, [f('volunteer.' + _k, _label, 'area', most=600)])

HIDDEN = [
    f('source_url', 'The page you checked', 'url', 'The full address, starting with https://.'),
    f('interests', 'Interests', 'list', 'One on each line. The site uses: %s.' % ', '.join(INTERESTS)),
    f('dates.ends', 'End date', 'date'), f('location.notes', 'Notes about the place', 'area', most=600),
    f('audience.stages', 'School stages', 'list', 'One on each line.'),
    f('volunteer.role', 'Volunteer role', most=160), f('volunteer.altiora_opening', 'This is a role with Altiora itself', 'tick'),
    f('checks.research_checked_on', 'Page first read on', 'date'), f('checks.research_method', 'How the page was first read', 'area', most=1000),
    f('editor_notes', 'Editor notes', 'area', 'Only editors and the member who added the listing see these. They are never on the site.', most=4000),
]
NOT_SHOWN = 'Not shown on the site'
SET_BY_CHECKS = 'The site sets this when someone ticks the box below and publishes.'


def paths():
    return [x['path'] for _, fields in PARTS.values() for x in fields] + [x['path'] for x in HIDDEN]


PROBLEM_PART = [('title', 'title'), ('summary', 'summary'), ('type', 'type'), ('apply_url', 'apply_url'), ('residence', 'residence'),
                ('nationality', 'nationality'), ('audience.stages', ''), ('audience', 'audience'), ('format', 'location'), ('location.notes', ''),
                ('location', 'location'), ('commitment', 'commitment'), ('languages', 'languages'), ('accessibility', 'accessibility'),
                ('funding', 'funding'), ('fee_waiver', 'fee_waiver'), ('dates.deadline', 'deadline'), ('dates.opens', 'opens'),
                ('dates.starts', 'starts'), ('dates.notes', 'dates.notes'), ('provider', 'provider'), ('evidence', 'evidence')]


def part_of(problem, more=True):
    for k in PARTS:
        if k.startswith(('costs.', 'volunteer.', 'payment')) and problem.startswith(k):
            return k if more or k not in MORE_PARTS else ''
    return next((part for start, part in PROBLEM_PART if problem.startswith(start)), '')


def for_page(more=True):
    parts = {k: {'label': label, 'fields': fields} for k, (label, fields) in PARTS.items()}
    later = [] if more else [{'kind': 'group', 'label': 'More costs', 'hint': 'Visitors see these once the project lead switches them on. '
                              'Fill them in from the provider\u2019s page.', 'groups': [parts.pop(k) for k in MORE_PARTS]}]
    return {'parts': parts, 'hidden': HIDDEN + later, 'not_shown': NOT_SHOWN, 'set_by_checks': SET_BY_CHECKS}
