"""Configurable forms: one engine, many forms.

A form is a JSON file in content/forms/. The member profile is one such file; a feedback form or a
public sign-up would be another. Everything that changes between forms lives in the file, so a new
form needs no code. See EDITING.md, "Forms".

Modes, from most to least closed:
  invite  each person gets a link of their own (a token). The link opens their own record only.
  link    one shared link for a group (for example a class, or the members filling in their profiles).
          Anyone holding it can send answers.
  public  anyone on the site can send answers. Needs stronger abuse controls, enforced below.

Every form is off until both "enabled": true and "status": "published" (or a --preview build).
"""
import re
import unicodedata

from .util import western

MODES = ('invite', 'link', 'public')
TARGETS = ('member', 'submissions')
FIELD_TYPES = ('text', 'textarea', 'select', 'radio', 'checkbox', 'email', 'url', 'image')
CONTACT_TYPES = ('email', 'url')
ID_RE = re.compile(r'^[a-z0-9][a-z0-9-]{1,60}$')
NAME_RE = re.compile(r'^[a-z][a-z0-9_]{0,40}$')
NAME_MAX = 200
EMAIL_RE = re.compile(r'^[^@\s<>]{1,64}@[^@\s<>]{1,190}\.[a-z]{2,24}$', re.I)
URL_RE = re.compile(r'^https://[^\s<>"]{3,300}$')
# member profiles may only write these fields onto the public team page
MEMBER_FIELDS = ('name', 'statement', 'bio', 'photo')

DEFAULT_LIMITS = {
    'invite': {'per_hour': 20, 'min_seconds': 3},
    'link': {'per_hour': 10, 'min_seconds': 8, 'link_per_hour': 200},
    'public': {'per_hour': 5, 'min_seconds': 10},
}
MAX_TEXT = 4000


def validate_config(f):
    p = []
    if not ID_RE.match(str(f.get('id', ''))):
        p.append('id must be lowercase letters, digits and hyphens')
    if f.get('mode') not in MODES:
        p.append('mode must be one of %s' % ', '.join(MODES))
    if f.get('target') not in TARGETS:
        p.append('target must be one of %s' % ', '.join(TARGETS))
    if f.get('status') not in ('draft', 'review', 'published', 'retired'):
        p.append('status must be draft, review, published or retired')
    if not isinstance(f.get('enabled'), bool):
        p.append('enabled must be true or false')
    if not f.get('title'):
        p.append('title is missing')
    if not isinstance(f.get('review_before_publish', True), bool):
        p.append('review_before_publish must be true or false')
    fields = f.get('fields') or []
    if not fields:
        p.append('fields is empty')
    names = set()
    for i, fl in enumerate(fields):
        where = 'fields[%d]' % i
        n = fl.get('name', '')
        if not NAME_RE.match(n):
            p.append('%s.name must be lowercase letters, digits and underscores' % where)
        if n in names:
            p.append('%s.name %s is used twice' % (where, n))
        names.add(n)
        t = fl.get('type')
        if t not in FIELD_TYPES:
            p.append('%s.type must be one of %s' % (where, ', '.join(FIELD_TYPES)))
        if not fl.get('label'):
            p.append('%s.label is missing' % where)
        if t in ('select', 'radio') and not fl.get('options'):
            p.append('%s needs options' % where)
        mx = fl.get('max')
        if mx is not None and (not isinstance(mx, int) or mx < 1 or mx > MAX_TEXT):
            p.append('%s.max must be a whole number from 1 to %d' % (where, MAX_TEXT))
        if f.get('target') == 'member' and n not in MEMBER_FIELDS:
            p.append('%s: a member profile can only have the fields %s' % (where, ', '.join(MEMBER_FIELDS)))
        if f.get('target') == 'member' and t in CONTACT_TYPES:
            p.append('%s: member profiles must not collect contact details (they would be shown on the team page)' % where)
        if t == 'image' and f.get('mode') == 'public':
            p.append('%s: public forms cannot take pictures; use a form that opens from a link' % where)
    if f.get('target') == 'member' and f.get('mode') not in ('invite', 'link'):
        p.append('a member profile form must use mode link or invite, so only people given the link can open it')
    if f.get('target') == 'member' and f.get('mode') == 'link' and f.get('review_before_publish', True) is not True:
        p.append('a member profile form with a shared link must keep review_before_publish true: '
                 'a team member chooses which card each answer updates')
    consent = f.get('consent')
    if f.get('target') == 'member' and not (consent and consent.get('text') and consent.get('required') is True):
        p.append('a member profile form needs a required consent statement')
    if f.get('mode') == 'public':
        lim = f.get('limits') or {}
        if lim.get('per_hour', DEFAULT_LIMITS['public']['per_hour']) > 20:
            p.append('a public form may take at most 20 answers an hour from one address')
        if not f.get('retention_days'):
            p.append('a public form must say how long answers are kept (retention_days)')
    return p


def limits(form):
    lim = dict(DEFAULT_LIMITS[form['mode']])
    lim.update(form.get('limits') or {})
    if form['mode'] == 'public':
        lim['per_hour'] = min(lim['per_hour'], 20)
        lim['min_seconds'] = max(lim['min_seconds'], 5)
    return lim


def public_config(form):
    """What the browser needs to draw the form. Nothing about other people, no editor notes."""
    keep = ('id', 'title', 'intro', 'mode', 'target', 'fields', 'consent', 'success_message', 'review_before_publish')
    return {k: form.get(k) for k in keep if k in form}


_KEEP_FORMAT = '\u200c\u200d\u200e\u200f'


def _clean_text(s, multiline):
    s = unicodedata.normalize('NFC', str(s))
    # drop control and format characters (keeps new lines in long answers), including direction overrides,
    # but keep the joiners and direction marks that Arabic, Persian and emoji text need
    s = ''.join(ch for ch in s if (ch == '\n' and multiline) or ch in _KEEP_FORMAT or unicodedata.category(ch)[0] != 'C')
    s = re.sub(r'[ \t\u00a0]+', ' ', s)
    if multiline:
        s = re.sub(r'\n{3,}', '\n\n', s)
        return '\n'.join(line.strip() for line in s.split('\n')).strip()
    return s.strip()


def typed_line(body, key, most):
    return _clean_text(' '.join(str(body.get(key) or '').split()), False)[:most]


def option_values(fl):
    return [o if isinstance(o, str) else o.get('value') for o in fl.get('options') or []]


def clean(form, values):
    """Check answers against the form. Returns (clean values, {field name: problem})."""
    out, errors = {}, {}
    values = values if isinstance(values, dict) else {}
    for fl in form['fields']:
        n, t = fl['name'], fl['type']
        if t == 'image':
            continue  # pictures are checked by images.py
        raw = values.get(n)
        if t == 'checkbox':
            v = raw is True or raw in ('on', 'true')
            if fl.get('required') and not v:
                errors[n] = 'Please tick this box to continue.'
            out[n] = v
            continue
        if raw is not None and not isinstance(raw, (str, int, float)):
            raw = ''
        v = _clean_text(raw if raw is not None else '', t == 'textarea')
        v = western(v) if t == 'email' else v
        mx = fl.get('max') or (2000 if t == 'textarea' else 120)
        mn = fl.get('min') or 0
        if not v:
            if fl.get('required'):
                errors[n] = 'Please fill this in.'
            out[n] = ''
            continue
        if len(v) > mx:
            errors[n] = 'Please keep this to %d characters or fewer (it is %d now).' % (mx, len(v))
        elif len(v) < mn:
            errors[n] = 'Please write at least %d characters.' % mn
        elif t in ('select', 'radio') and v not in option_values(fl):
            errors[n] = 'Please choose one of the options.'
        elif t == 'email' and not EMAIL_RE.match(v):
            errors[n] = 'That does not look like an email address.'
        elif t == 'url' and not URL_RE.match(v):
            errors[n] = 'Please give a full address starting with https://'
        elif t in ('text', 'textarea') and re.search(r'https?://|www\.', v, re.I) and not fl.get('allow_links'):
            errors[n] = 'Please leave out web links here.'
        out[n] = v
    consent = form.get('consent')
    if consent and consent.get('required'):
        given = values.get('consent') is True or values.get('consent') in ('on', 'true')
        if not given:
            errors['consent'] = 'Please confirm this to send your answers.'
        out['consent'] = given
    return out, errors
