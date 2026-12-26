"""Opportunity and help records: checks, derived facts and what is safe to publish.

Every record is a JSON file in content/opportunities/ or content/help/. validate_* returns a list of
plain-language problems; an empty list means the record can be built."""
import datetime, os, re

from .shapes import HELP, OPPORTUNITY, storable, typed
from .util import deadline_instant, human_date, is_slug, load_json, parse_date, web_host, western

OPP_TYPES = ['programme', 'scholarship', 'competition', 'internship', 'fellowship', 'volunteering', 'course']
TYPE_LABEL = {'programme': 'Programme', 'scholarship': 'Scholarship', 'competition': 'Competition',
              'internship': 'Internship', 'fellowship': 'Fellowship', 'volunteering': 'Volunteering', 'course': 'Course'}
TYPE_PLURAL = {'programme': 'Programmes', 'scholarship': 'Scholarships', 'competition': 'Competitions',
               'internship': 'Internships', 'fellowship': 'Fellowships', 'volunteering': 'Volunteering', 'course': 'Courses'}
STATUSES = ['draft', 'review', 'published', 'archived']
COST_KEYS = ['application', 'participation', 'travel', 'lodging', 'materials', 'other']
MORE_COSTS = ['visa', 'tests', 'documents', 'device']
NEEDED = ('tests', 'documents', 'device')
COST_LABEL = {'application': 'Application fee', 'participation': 'Taking part (tuition or fees)', 'travel': 'Travel',
              'lodging': 'Housing', 'materials': 'Equipment or materials', 'other': 'Other costs',
              'visa': 'Visa or passport costs', 'tests': 'Required tests', 'documents': 'Documents', 'device': 'Device and data needs'}
PAYMENT_LABEL = 'How payment is taken'
COST_STATUSES = ('none', 'required', 'unknown', 'covered', 'not-applicable')
NEEDS = ['emergency', 'wellbeing', 'legal', 'accessibility', 'education', 'food', 'directory']
NEED_LABEL = {'emergency': 'Emergency numbers', 'wellbeing': 'Wellbeing and mental health', 'legal': 'Legal information and rights',
              'accessibility': 'Disability and accessible services', 'education': 'Free learning and school support',
              'food': 'Food support', 'directory': 'Official directories'}
ROUTES = {'phone': 'Call', 'text': 'Text', 'chat': 'Chat', 'video': 'Video call', 'sign_language': 'Sign language', 'email': 'Email',
          'web': 'Website', 'in_person': 'In person'}
NOT_SPOKEN = ('text', 'chat', 'video', 'sign_language')
NUMBER = re.compile(r'\+?[0-9][0-9 ().-]{1,24}')
# Fields that never leave the content folder: they are for editors only.
PRIVATE_FIELDS = ['editor_notes']
RESERVED_IDS = ('mine', 'queue', 'preview')
PAID_AS = ('upfront', 'direct', 'reimbursement', 'unknown')
TIME_RE = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
DAY_RE = re.compile(r'^20\d\d-\d\d-\d\d$')
URL_RE = re.compile(r'^https://(?:[^\s/?#@:.\\]+\.)+[^\s/?#@:.\\]{2,}(?::\d{1,5})?(?:[/?#]\S*)?$')


def is_url(v):
    return isinstance(v, str) and bool(URL_RE.fullmatch(v)) and bool(web_host(v))


def _day(v):
    return bool(DAY_RE.fullmatch(v or '')) and parse_date(v)


def evidence_problems(item):
    out = []
    if not (item.get('fact') or '').strip():
        out.append(('fact', 'does not say what the quote shows'))
    if not (item.get('quote') or '').strip():
        out.append(('quote', 'has no quote: copy the exact words from the page'))
    if not is_url(item.get('url')):
        out.append(('url', 'needs the full address of its page, starting with https://'))
    return out


def keep_live(r, countries):
    problems = validate_opportunity(r, countries)
    weak = [p for p in problems if p.startswith('evidence item ')]
    if not weak or weak != problems or r.get('status') != 'published':
        return r, problems, []
    kept = [e for e in typed(r, OPPORTUNITY)[0]['evidence'] if not evidence_problems(e)]
    return dict(r, evidence=kept, _evidence_left_out=True), [], weak


def _checked(r, shape, what, rules, *args):
    r, wrong = typed(r, shape, '') if isinstance(r, dict) else (None, None)
    if r is None:
        return ['the %s must be a group of fields' % what]
    if not wrong and not storable({k: v for k, v in r.items() if k not in shape}):
        wrong = ['the %s holds a character or number that cannot be saved' % what]
    named = tuple(w.split(' must be ')[0].split(' item ')[0] for w in wrong)
    return wrong + [p for p in rules(r, *args) if not p.startswith(named)]


def validate_opportunity(r, countries):
    return _checked(r, OPPORTUNITY, 'listing', _opportunity_rules, countries)


def validate_help(r, countries):
    return _checked(r, HELP, 'service', _help_rules, countries)


def _opportunity_rules(r, countries):
    p = []
    if not is_slug(r.get('id')):
        p.append('id must be lower-case words joined by hyphens')
    elif r['id'] in RESERVED_IDS:
        p.append('id is a name the site uses itself; choose another')
    if r.get('status') not in STATUSES:
        p.append('status must be one of ' + ', '.join(STATUSES))
    for k in ('title', 'summary'):
        if not (isinstance(r.get(k), str) and r[k].strip()):
            p.append('%s is missing' % k)
    if r.get('type') not in OPP_TYPES:
        p.append('type must be one of ' + ', '.join(OPP_TYPES))
    prov = r.get('provider') or {}
    if not prov.get('name'):
        p.append('provider.name is missing')
    if prov.get('url') and not is_url(prov['url']):
        p.append('provider.url must start with https://')
    for k in ('apply_url', 'source_url'):
        if not is_url(r.get(k)):
            p.append('%s must be a full https:// address' % k)
    aud = r.get('audience') or {}
    for k in ('age_min', 'age_max'):
        v = aud.get(k)
        if v is not None and not (isinstance(v, int) and 5 <= v <= 120):
            p.append('audience.%s must be a whole number or null' % k)
    if aud.get('age_min') and aud.get('age_max') and aud['age_min'] > aud['age_max']:
        p.append('audience.age_min is above age_max')
    for block in ('residence', 'nationality'):
        b = r.get(block) or {}
        if b.get('mode') not in ('any', 'list', 'unknown', 'same-as-residence'):
            p.append('%s.mode must be any, list or unknown' % block)
        for c in b.get('countries') or []:
            if c not in countries:
                p.append('%s.countries has an unknown country code: %s' % (block, c))
        if b.get('mode') == 'list' and not b.get('countries'):
            p.append('%s.mode is list but no countries are given' % block)
    for c in (r.get('location') or {}).get('countries') or []:
        if c not in countries:
            p.append('location.countries has an unknown country code: %s' % c)
    if r.get('format') not in ('online', 'in-person', 'hybrid'):
        p.append('format must be online, in-person or hybrid')
    dates = r.get('dates') or {}
    dl = dates.get('deadline')
    if dl:
        if not _day(dl.get('date')):
            p.append('dates.deadline.date must be YYYY-MM-DD')
        if dl.get('time') and not TIME_RE.fullmatch(dl['time']):
            p.append('dates.deadline.time must be HH:MM, for example 23:59')
        if not dl.get('tz'):
            p.append('dates.deadline needs the time zone the provider states (tz), or set deadline to null and explain in dates.notes')
        elif deadline_instant(dict(dl, date='2027-01-01', time='')) is None:
            p.append('dates.deadline.tz is not a known time zone name, e.g. America/New_York')
    for k in ('opens', 'starts', 'ends'):
        if dates.get(k) and not _day(dates[k]):
            p.append('dates.%s must be YYYY-MM-DD or null' % k)
    costs = r.get('costs') or {}
    for k in COST_KEYS + [k for k in MORE_COSTS if costs.get(k)]:
        st = (costs.get(k) or {}).get('status')
        if st not in COST_STATUSES:
            p.append('costs.%s.status must be none, required, unknown, covered or not-applicable' % k)
    if (r.get('funding') or {}).get('type') not in ('none', 'partial', 'full', 'unknown'):
        p.append('funding.type must be none, partial, full or unknown')
    if (r.get('funding') or {}).get('paid_as') not in PAID_AS + (None, ''):
        p.append('funding.paid_as must be upfront, direct, reimbursement or unknown')
    if (r.get('fee_waiver') or {}).get('available') not in ('yes', 'conditional', 'no', 'unknown', 'not-applicable'):
        p.append('fee_waiver.available must be yes, conditional, no, unknown or not-applicable')
    ev = r.get('evidence')
    if not isinstance(ev, list) or not ev:
        if not r.get('_evidence_left_out'):
            p.append('evidence needs at least one quote from the official page')
    else:
        p += ['evidence item %d %s' % (i + 1, why) for i, e in enumerate(ev) for _, why in evidence_problems(e)]
    checks = r.get('checks') or {}
    if not parse_date(checks.get('research_checked_on')) and not parse_date(checks.get('human_checked_on')):
        p.append('checks needs research_checked_on or human_checked_on')
    if r.get('status') == 'published' and not parse_date(checks.get('human_checked_on')):
        p.append('a published listing needs checks.human_checked_on (use tools/approve.py)')
    return p


SOON_DAYS = 14


def noon(day):
    """The instant a build for a given day (--today, in tests) treats as now: midday UTC."""
    return datetime.datetime.combine(day, datetime.time(12, 0), tzinfo=datetime.timezone.utc)


def opens_instant(dates):
    """When applications open: the start of the opening day in the provider's time zone (the deadline's), or in
    UTC when no time zone is given."""
    d = parse_date((dates or {}).get('opens'))
    if not d:
        return None
    tz = ((dates or {}).get('deadline') or {}).get('tz')
    start = None
    if tz:
        start = deadline_instant({'date': d.isoformat(), 'time': '00:00', 'tz': tz})
    return start or datetime.datetime(d.year, d.month, d.day, tzinfo=datetime.timezone.utc)


def status_at(r, now):
    """The listing's status at an instant. static/finder.js, static/detail.js and static/deadlines.js work it out
    the same way in the browser from deadline_utc and opens_utc (tests/test_deadlines.py compares them)."""
    dates = r.get('dates') or {}
    inst = deadline_instant(dates.get('deadline'))
    opens = opens_instant(dates)
    if inst and now >= inst:
        return 'closed'
    if opens and now < opens:
        return 'upcoming'
    if dates.get('rolling'):
        return 'rolling'
    if inst:
        return 'open'
    return 'unconfirmed'


def closing_soon(r, now):
    """Open, with a confirmed deadline at most SOON_DAYS days away (to the exact instant)."""
    inst = deadline_instant((r.get('dates') or {}).get('deadline'))
    return bool(inst and status_at(r, now) == 'open' and inst - now <= datetime.timedelta(days=SOON_DAYS))


def derive(r, today, now=None, more=False):
    """Facts worked out from the record, the same way at build time and in the browser. now is the build's instant;
    without it, midday UTC on today."""
    costs = r.get('costs') or {}
    funding = r.get('funding') or {}
    st = {k: (costs.get(k) or {}).get('status') or 'unknown' for k in COST_KEYS + MORE_COSTS}
    shown = COST_KEYS + (MORE_COSTS if more else [])
    upfront = funding.get('paid_as') in ('upfront', 'direct')
    def free_part(k):
        return st[k] in ('none', 'not-applicable') or (st[k] == 'covered' and upfront)
    no_spend = all(free_part(k) for k in st if k in shown or st[k] != 'unknown')
    unknown = [COST_LABEL[k] for k in shown if st[k] == 'unknown']
    required = [COST_LABEL[k] for k in shown if st[k] == 'required']
    dates = r.get('dates') or {}
    inst = deadline_instant(dates.get('deadline'))
    opens = opens_instant(dates)
    now = now or noon(today)
    return {
        'no_application_fee': st['application'] in ('none', 'not-applicable'),
        'no_required_spending': no_spend,
        'unknown_costs': unknown,
        'required_costs': required,
        'fee_waiver': (r.get('fee_waiver') or {}).get('available', 'unknown'),
        'fully_funded': funding.get('type') == 'full',
        'deadline_utc': inst.strftime('%Y-%m-%dT%H:%M:%SZ') if inst else None,
        'opens_utc': opens.strftime('%Y-%m-%dT%H:%M:%SZ') if opens else None,
        'status': status_at(r, now),
    }


def deadline_words(r):
    dates = r.get('dates') or {}
    dl = dates.get('deadline')
    if dl:
        return '%s, %s (%s time)' % (human_date(dl['date']), dl.get('time') or '23:59', dl['tz'].split('/')[-1].replace('_', ' '))
    if dates.get('rolling'):
        return 'No deadline: open all year'
    return 'Not announced yet'


def urgency(r, now):
    st = status_at(r, now)
    dates = r.get('dates') or {}
    when = {'open': deadline_instant(dates.get('deadline')), 'upcoming': opens_instant(dates)}.get(st)
    return ({'open': 0, 'rolling': 1, 'upcoming': 2, 'unconfirmed': 3, 'closed': 4}[st], when.timestamp() if when else 0,
            (r.get('title') or '').lower())


STATUS_LABEL = {'open': 'Open now', 'rolling': 'Open all year', 'upcoming': 'Opens soon', 'closed': 'Closed',
                'unconfirmed': 'Dates not announced'}
STATUS_TONE = {'open': 'ok', 'rolling': 'ok', 'upcoming': 'warn', 'closed': 'bad', 'unconfirmed': 'warn'}


def public(r):
    """A copy without the fields that stay with editors."""
    out = {k: v for k, v in r.items() if k not in PRIVATE_FIELDS}
    checks = dict(out.get('checks') or {})
    checks.pop('human_checked_by', None)
    out['checks'] = checks
    return out


def _help_rules(r, countries):
    p = []
    if not is_slug(r.get('id')):
        p.append('id must be lower-case words joined by hyphens')
    if r.get('status') not in STATUSES:
        p.append('status must be one of ' + ', '.join(STATUSES))
    if r.get('need') not in NEEDS:
        p.append('need must be one of ' + ', '.join(NEEDS))
    if r.get('country') != 'GLOBAL' and r.get('country') not in countries:
        p.append('country must be a country code from countries.json or GLOBAL')
    if not r.get('name'):
        p.append('name is missing')
    if not is_url(r.get('source_url')):
        p.append('source_url must be a full https:// address')
    routes = r.get('contact_routes') or []
    if not routes:
        p.append('contact_routes needs at least one way to reach the service')
    for c in routes:
        kind, value = c.get('type'), c.get('value') or ''
        if kind not in ROUTES:
            p.append('contact_routes type must be one of ' + ', '.join(ROUTES))
        if kind == 'web' and not is_url(value):
            p.append('a web contact route must be a full https:// address')
        if kind in NOT_SPOKEN and not (is_url(value) and kind != 'text' or NUMBER.fullmatch(western(value))):
            p.append('a %s contact route must be a number%s' % (kind, '' if kind == 'text' else ' or a full https:// address'))
        if kind in ('phone', 'email') + NOT_SPOKEN and value and western(value) not in western(r.get('evidence')):
            p.append('%s %s is not quoted in evidence; quote the official page' % (kind, value))
    if r.get('sensitive') and r.get('status') == 'published' and not parse_date((r.get('checks') or {}).get('human_checked_on')):
        p.append('a sensitive service needs a human check before it is published (tools/approve.py)')
    return p


def load_dir(path, problems=None, without=()):
    """Every *.json file in a folder except those starting with _ (templates and notes). A file that cannot be read
    is added to problems (or raised when there is no list for them). without: files to leave out, as folder/name."""
    out = []
    if not os.path.isdir(path):
        return out
    folder = os.path.basename(os.path.normpath(path))
    for n in sorted(os.listdir(path)):
        if not n.endswith('.json') or n.startswith('_') or '%s/%s' % (folder, n) in without:
            continue
        try:
            rec = load_json(os.path.join(path, n))
            why = None if isinstance(rec, dict) else 'is not a record'
        except ValueError as e:
            why = 'cannot be read (%s)' % e
        if why and problems is None:
            raise ValueError('%s/%s %s' % (folder, n, why))
        if why:
            problems.append('%s/%s: %s' % (folder, n, why))
            continue
        rec['_file'] = n
        out.append(rec)
    return out


def phone_href(value, scheme='tel:'):
    digits = re.sub(r'[^0-9+]', '', western(value))
    return scheme + digits if digits else ''


def without_call(r):
    return any(c.get('type') != 'phone' for c in r.get('contact_routes') or [])
