"""What the Input button does with the rows of a table: match columns to fields, turn each row into an opportunity
listing or a member waiting for an admin, and say each row's problems in plain words.

Opportunities use the same fields and the same rules as the listing form (records.validate_opportunity), and are
saved through the existing import (api.plan_import): waiting, never published, any human check removed, possible
copies marked. Members become waiting cards: no card, account or link exists until an admin approves one."""
import datetime
import re
import unicodedata

from . import records as R

COST_STATUS = [('unknown', 'Not stated on the page'), ('none', 'Free'), ('required', 'Must pay'),
               ('covered', 'Paid for by the provider'), ('not-applicable', 'Does not apply')]
WHO = [('any', 'Anyone'), ('list', 'Only some countries'), ('unknown', 'Not stated on the page')]
CHOICES = {
    'type': [(t, R.TYPE_LABEL[t]) for t in R.OPP_TYPES],
    'format': [('online', 'Online'), ('in-person', 'In person'), ('hybrid', 'Both')],
    'residence.mode': WHO, 'nationality.mode': WHO,
    'deadline_kind': [('date', 'A date'), ('rolling', 'Open all year'), ('none', 'Not announced yet')],
    'funding.type': [('unknown', 'Not stated'), ('none', 'None'), ('partial', 'Some'), ('full', 'Full')],
    'fee_waiver.available': [('unknown', 'Not stated'), ('not-applicable', 'No fee to waive'), ('yes', 'Yes'),
                             ('conditional', 'Sometimes'), ('no', 'No')],
}
for _k in R.COST_KEYS:
    CHOICES['costs.' + _k] = COST_STATUS

OPPORTUNITY_FIELDS = [
    ('id', 'Id', 'Optional. Lower-case words joined by hyphens. Made from the title when empty.'),
    ('title', 'Title', ''), ('summary', 'Summary', ''), ('type', 'Kind', ', '.join(R.TYPE_LABEL[t] for t in R.OPP_TYPES)),
    ('provider.name', 'Provider', ''), ('provider.url', "Provider's website", 'Optional, https://'),
    ('apply_url', 'Where to apply', 'https://'), ('source_url', 'The page you checked', 'https://'),
    ('format', 'Format', 'Online, In person or Both'),
    ('location.countries', 'Where it takes place', 'Country codes, for example US, EG'),
    ('audience.age_min', 'Youngest age', 'A whole number, or empty'), ('audience.age_max', 'Oldest age', 'A whole number, or empty'),
    ('residence.mode', 'Where applicants may live', 'Anyone, Only some countries, or Not stated on the page'),
    ('residence.countries', 'Those countries', 'Country codes'),
    ('nationality.mode', 'Nationality', 'Anyone, Only some countries, or Not stated on the page'),
    ('nationality.countries', 'Those nationalities', 'Country codes'),
    ('deadline_kind', 'Deadline', 'A date, Open all year, or Not announced yet'),
    ('deadline.date', 'Deadline date', 'YYYY-MM-DD'), ('deadline.time', 'Time', 'HH:MM, 23:59 when empty'),
    ('deadline.tz', 'Time zone the provider states', 'For example Europe/London'),
] + [('costs.' + k, R.COST_LABEL[k], 'Free, Must pay, Paid for by the provider, Does not apply, or Not stated on the page')
     for k in R.COST_KEYS] + [
    ('funding.type', 'Funding', 'None, Some, Full or Not stated'),
    ('fee_waiver.available', 'Application fee waiver', 'Yes, Sometimes, No, No fee to waive, or Not stated'),
] + [f for i in range(3) for f in (
    ('ev%d.fact' % i, 'Evidence %d: what it proves' % (i + 1), ''),
    ('ev%d.quote' % i, 'Evidence %d: exact words from the page' % (i + 1), ''),
    ('ev%d.url' % i, 'Evidence %d: page address' % (i + 1), 'https://'))] + [
    ('research_method', 'How it was checked', 'Optional. Who read the page and how.'),
]
MEMBER_FIELDS = [('name', 'Name', 'The name to show, at most 60 characters'),
                 ('programmes', 'Programmes', 'Programme names, separated by commas or semicolons')]
FIELDS = {'opportunities': OPPORTUNITY_FIELDS, 'members': MEMBER_FIELDS}
LABEL = {k: dict((f[0], f[1]) for f in v) for k, v in FIELDS.items()}
MAX_NAME = 60


def norm(s):
    s = unicodedata.normalize('NFKC', str(s or '')).casefold()
    return re.sub(r'[^a-z0-9\u0600-\u06ff]+', ' ', s).strip()


def auto_map(kind, headers):
    keys = {}
    for key, label, _ in FIELDS[kind]:
        for name in (key, label, key.replace('.', ' '), key.replace('_', ' ')):
            keys.setdefault(norm(name), key)
    out, used = {}, set()
    for i, hd in enumerate(headers):
        key = keys.get(norm(hd))
        if key and key not in used:
            out[i] = key
            used.add(key)
    return out


def clean_mapping(kind, mapping, ncols):
    valid = {f[0] for f in FIELDS[kind]}
    out, used = {}, set()
    for k, v in (mapping or {}).items():
        try:
            i = int(k)
        except (TypeError, ValueError):
            continue
        if 0 <= i < ncols and v in valid and v not in used:
            out[i] = v
            used.add(v)
    return out


def slug(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:70].strip('-')


def choice(field, value, problems, label):
    v = norm(value)
    if not v:
        return None
    for key, text in CHOICES[field]:
        if v in (norm(key), norm(text)):
            return key
    problems.append('%s: "%s" is not one of: %s.' % (label, str(value)[:40], ', '.join(t for _, t in CHOICES[field])))
    return None


def codes(s):
    return [c for c in re.split(r'[\s,;]+', str(s or '').upper()) if c]


def excel_date(v):
    try:
        n = float(v)
    except ValueError:
        return None
    if 20000 <= n <= 80000 and n == int(n):
        return (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(n))).isoformat()
    return None


def date_value(v, kind, problems, label):
    v = str(v or '').strip()
    if not v:
        return ''
    if re.match(r'^\d{4}-\d{2}-\d{2}', v) and R.parse_date(v[:10]):
        return v[:10]
    if kind == 'xlsx' and excel_date(v):
        return excel_date(v)
    problems.append('%s: write the date as YYYY-MM-DD, for example 2027-01-31.' % label)
    return ''


def time_value(v, problems, label):
    v = str(v or '').strip()
    if not v:
        return ''
    m = re.match(r'^(\d{1,2}):(\d{2})(?::\d{2})?$', v)
    if m and int(m.group(1)) < 24 and int(m.group(2)) < 60:
        return '%02d:%s' % (int(m.group(1)), m.group(2))
    try:
        f = float(v)
        if 0 <= f < 1:
            mins = int(round(f * 1440))
            return '%02d:%02d' % (mins // 60, mins % 60)
    except ValueError:
        pass
    problems.append('%s: write the time as HH:MM, for example 23:59.' % label)
    return ''


def whole(v, problems, label):
    v = str(v or '').strip()
    if not v:
        return None
    try:
        f = float(v)
    except ValueError:
        f = None
    if f is None or f != int(f):
        problems.append('%s: write a whole number, or leave it empty.' % label)
        return None
    return int(f)


def opportunity(values, kind, today):
    lab = LABEL['opportunities']
    p = []
    g = lambda k: str(values.get(k) or '').strip()
    r = {'interests': [], 'languages': [], 'accessibility': None, 'commitment': '', 'editor_notes': ''}
    for k in ('title', 'summary', 'apply_url', 'source_url'):
        r[k] = g(k)
    r['type'] = choice('type', g('type'), p, lab['type'])
    r['format'] = choice('format', g('format'), p, lab['format'])
    r['id'] = g('id') or slug(r['title'])
    r['provider'] = {'name': g('provider.name'), 'url': g('provider.url') or None}
    r['location'] = {'countries': codes(g('location.countries')), 'city': '', 'notes': ''}
    r['audience'] = {'age_min': whole(g('audience.age_min'), p, lab['audience.age_min']),
                     'age_max': whole(g('audience.age_max'), p, lab['audience.age_max']), 'stages': [], 'notes': ''}
    for k in ('residence', 'nationality'):
        r[k] = {'mode': choice(k + '.mode', g(k + '.mode'), p, lab[k + '.mode']) or 'unknown',
                'countries': codes(g(k + '.countries')), 'notes': ''}
    dk = choice('deadline_kind', g('deadline_kind'), p, lab['deadline_kind']) or ('date' if g('deadline.date') else 'none')
    dates = {'opens': None, 'starts': None, 'ends': None, 'notes': '', 'rolling': dk == 'rolling', 'deadline': None}
    if dk == 'date':
        dates['deadline'] = {'date': date_value(g('deadline.date'), kind, p, lab['deadline.date']),
                             'time': time_value(g('deadline.time'), p, lab['deadline.time']) or '23:59',
                             'tz': g('deadline.tz')}
    r['dates'] = dates
    r['costs'] = {k: {'status': choice('costs.' + k, g('costs.' + k), p, lab['costs.' + k]) or 'unknown', 'notes': ''}
                  for k in R.COST_KEYS}
    r['funding'] = {'type': choice('funding.type', g('funding.type'), p, lab['funding.type']) or 'unknown',
                    'covers': [], 'paid_as': 'unknown', 'notes': ''}
    r['fee_waiver'] = {'available': choice('fee_waiver.available', g('fee_waiver.available'), p, lab['fee_waiver.available']) or 'unknown',
                       'notes': ''}
    r['evidence'] = [{'fact': g('ev%d.fact' % i), 'quote': g('ev%d.quote' % i), 'url': g('ev%d.url' % i)}
                     for i in range(3) if any(g('ev%d.%s' % (i, k)) for k in ('fact', 'quote', 'url'))]
    for i in range(3):
        item = {k: g('ev%d.%s' % (i, k)) for k in ('fact', 'quote', 'url')}
        if any(item.values()):
            p += ['%s: it %s.' % (lab['ev%d.%s' % (i, k)], why) for k, why in R.evidence_problems(item)]
    r['checks'] = {'research_checked_on': today.isoformat(), 'research_method': g('research_method'),
                   'human_checked_on': None, 'human_checked_by': None, 'next_check_by': None}
    r['status'] = 'review'
    return r, p


PLAIN = [
    ('id is a name', 'Id: that name is used by the site itself. Choose another.'),
    ('id must be lower', 'Id: use lower-case words joined by hyphens, or leave it empty to make one from the title.'),
    ('title is missing', 'Title is empty.'), ('summary is missing', 'Summary is empty.'),
    ('type must be one', 'Kind is empty or not one of the kinds.'), ('provider.name is missing', 'Provider is empty.'),
    ('provider.url must start', "Provider's website must start with https://."),
    ('apply_url must be a full', 'Where to apply must be a full address starting with https://.'),
    ('source_url must be a full', 'The page you checked must be a full address starting with https://.'),
    ('format must be online', 'Format is empty: write Online, In person or Both.'),
    ('evidence needs', 'Evidence: copy at least one exact quote from the provider\'s page.'),
    ('dates.deadline.time must', 'Deadline time: write it as HH:MM, for example 23:59.'),
    ('dates.deadline.date must be YYYY', 'Deadline date: write it as YYYY-MM-DD.'),
    ('dates.deadline needs the time zone', 'Time zone: write the time zone the provider states, for example Europe/London.'),
    ('dates.deadline.tz is not', 'Time zone: not a known time zone name. Write one like America/New_York.'),
    ('audience.age_min is above', 'Youngest age is above the oldest age.'),
    ('residence.mode is list', 'Where applicants may live: list the countries, or choose Anyone.'),
    ('nationality.mode is list', 'Nationality: list the countries, or choose Anyone.'),
    ('residence.countries has an unknown', 'Those countries: %s is not a country code.'),
    ('nationality.countries has an unknown', 'Those nationalities: %s is not a country code.'),
    ('location.countries has an unknown', 'Where it takes place: %s is not a country code.'),
]


def plain(problem):
    for start, text in PLAIN:
        if problem.startswith(start):
            return text % problem.rsplit(': ', 1)[-1] if '%s' in text else text
    if problem.startswith('evidence item '):
        return 'Evidence ' + problem[len('evidence item '):] + '.'
    return problem[:1].upper() + problem[1:].rstrip('.') + '.'


def programme_keys(areas):
    out = {}
    for key, a in areas.items():
        for name in (key, a.get('slug'), a.get('title'), a.get('name'), a.get('short')):
            if name:
                out[norm(name)] = key
    return out


def member(values, areas):
    p = []
    name = ' '.join(str(values.get('name') or '').split())
    if not name:
        p.append('Name is empty.')
    elif len(name) > MAX_NAME:
        p.append('Name is longer than %d characters.' % MAX_NAME)
    lookup = programme_keys(areas)
    focus = []
    for part in re.split(r'[;,\n]+', str(values.get('programmes') or '')):
        if not part.strip():
            continue
        key = lookup.get(norm(part))
        if not key:
            p.append('Programmes: "%s" is not one of the programmes.' % part.strip()[:60])
        elif key not in [f['programme'] for f in focus]:
            focus.append(focus_entry(key, areas))
    return {'name': name, 'focus': focus}, p


def focus_entry(key, areas, interest=''):
    return {'foundation': areas[key]['sector'], 'interest': interest, 'programme': key}


def validator_prefix(key):
    if key.startswith('deadline'):
        return 'dates.deadline'
    if re.match(r'ev\d\.', key):
        return 'evidence item'
    if key.startswith(('costs.', 'audience.')):
        return key
    return key.split('.')[0]


def covered(own):
    keys = {k for k, label in LABEL['opportunities'].items() if any(q.startswith(label + ':') for q in own)}
    return tuple(validator_prefix(k) for k in keys) or ('\0',)
