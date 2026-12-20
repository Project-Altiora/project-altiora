"""Checks that run before a member's own words, links and listings go live.

Three outcomes: refused (the member sees why and changes it), flagged (saved, but waits for an editor before it
goes live), or clean (live at once). No automatic check can judge a picture, so pictures always wait for an
editor; that rule lives in the server, not here.
"""
import ipaddress
import re
import unicodedata
import urllib.parse

from .forms import _clean_text

MAX_ACTIVITIES = 8
MAX_ACTIVITY = 80
MAX_LINKS = 4
LINK_SITES = {'linkedin.com': 'LinkedIn', 'github.com': 'GitHub', 'instagram.com': 'Instagram'}
SHORTENERS = {'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rb.gy', 'shorturl.at',
              'tiny.cc', 'rebrand.ly', 'linktr.ee'}

EMAIL_RE = re.compile(r'^[^@\s<>"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$', re.I)
EMAIL_IN_TEXT = re.compile(r'[^@\s<>"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}', re.I)
PHONE_IN_TEXT = re.compile(r'(?:\+|\b)\d[\d\s().\-]{6,}\d\b')
YEARS = re.compile(r'^(19|20)\d\d\s*[-/]\s*(19|20)\d\d$')
ADDRESS_IN_TEXT = re.compile(
    r'\b\d{1,5}\s+(?:[^\W\d_]+\s+){0,3}(?:street|st|road|rd|avenue|ave|lane|ln|boulevard|blvd|drive|dr|apartment|apt|'
    r'flat|floor|building|bldg)\b\.?|\b(?:street|road|building|zone|apartment|apt|flat)\s*(?:no\.?\s*)?\d+\b|شارع|عمارة|شقة',
    re.I)
# Words that send an edit to an editor before it goes live. A match is never refused outright, because the
# same word can be harmless in context; an editor decides.
FLAG_WORDS = {
    'fuck', 'fucking', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'pussy', 'cunt', 'slut', 'whore', 'porn',
    'porno', 'nude', 'nudes', 'sex', 'sexy', 'onlyfans', 'nazi', 'kill', 'suicide', 'drugs', 'cocaine', 'weed',
    'casino', 'betting', 'crypto', 'forex', 'giveaway', 'dm me', 'telegram', 'whatsapp', 'snapchat', 'cashapp',
}


def _norm(text):
    t = unicodedata.normalize('NFKC', str(text or '')).casefold()
    return re.sub(r'[^\w\s]', ' ', t)


def flag_words(text):
    t = ' %s ' % ' '.join(_norm(text).split())
    return sorted(w for w in FLAG_WORDS if (' %s ' % w) in t)


def contact_in_text(text):
    """What kind of contact detail the text contains: a reason, or None."""
    text = str(text or '')
    if EMAIL_IN_TEXT.search(text):
        return 'an email address (put it in the email field instead, where you choose whether to show it)'
    for m in PHONE_IN_TEXT.finditer(text):
        digits = re.sub(r'\D', '', m.group())
        if len(digits) >= 8 and not YEARS.match(m.group().strip()):
            return 'a phone number (phone numbers are never shown on the site)'
    return None


def address_in_text(text):
    return bool(ADDRESS_IN_TEXT.search(str(text or '')))


def link_kind(url):
    """('LinkedIn' | 'GitHub' | 'Instagram' | 'website', None) for an allowed link, or (None, reason)."""
    if not isinstance(url, str) or len(url) > 300 or not url.startswith('https://'):
        return None, 'Links must be full addresses starting with https://.'
    u = urllib.parse.urlsplit(url)
    host = (u.hostname or '').lower()
    if not host or u.username or u.password or u.port or '.' not in host:
        return None, 'That link cannot be used.'
    try:
        ipaddress.ip_address(host)
        return None, 'Use the site\'s name, not a number address.'
    except ValueError:
        pass
    bare = host[4:] if host.startswith('www.') else host
    if bare in SHORTENERS:
        return None, 'Short links hide where they go. Use the full address.'
    for site, label in LINK_SITES.items():
        if bare == site or bare.endswith('.' + site):
            return label, None
    return 'website', None


def clean_profile(values):
    """Check a member's own profile edit. Returns (clean, errors, flags): errors are refused with a message for
    the field; flags are reasons the edit waits for an editor."""
    values = values if isinstance(values, dict) else {}
    out, errors, flags = {}, {}, []

    def text(name, required, lo, hi):
        raw = values.get(name)
        v = _clean_text(raw if isinstance(raw, str) else '', name == 'bio')
        if required and not v:
            errors[name] = 'Please fill this in.'
        elif v and len(v) < lo:
            errors[name] = 'Please write at least %d characters.' % lo
        elif len(v) > hi:
            errors[name] = 'Please keep this to %d characters.' % hi
        out[name] = v

    text('name', True, 1, 60)
    text('statement', True, 20, 280)
    text('bio', False, 0, 600)
    acts = values.get('activities') or []
    if not isinstance(acts, list) or len(acts) > MAX_ACTIVITIES:
        errors['activities'] = 'List up to %d activities.' % MAX_ACTIVITIES
        acts = []
    out['activities'] = []
    for a in acts:
        a = _clean_text(a if isinstance(a, str) else '', False)
        if len(a) > MAX_ACTIVITY:
            errors['activities'] = 'Keep each activity to %d characters.' % MAX_ACTIVITY
        elif a:
            out['activities'].append(a)
    for name in ('name', 'statement', 'bio', 'activities'):
        joined = ' '.join(out[name]) if name == 'activities' else out[name]
        why = contact_in_text(joined)
        if why and name not in errors:
            errors[name] = 'This contains %s.' % why
        elif address_in_text(joined):
            flags.append('%s may contain a street address' % name)
        words = flag_words(joined)
        if words:
            flags.append('%s contains: %s' % (name, ', '.join(words)))

    contact = values.get('contact') if isinstance(values.get('contact'), dict) else {}
    em = contact.get('email') if isinstance(contact.get('email'), dict) else {}
    email = str(em.get('value') or '').strip()
    out_contact = {'email': None, 'links': []}
    if email:
        if not EMAIL_RE.match(email):
            errors['email'] = 'That email address does not look right.'
        elif em.get('mine') is not True:
            errors['email'] = 'Tick the box to confirm this is your own email address.'
        else:
            out_contact['email'] = {'value': email, 'show': em.get('show') is True}
    links = contact.get('links') or []
    if not isinstance(links, list) or len(links) > MAX_LINKS:
        errors['links'] = 'Add up to %d links.' % MAX_LINKS
        links = []
    for ln in links:
        ln = ln if isinstance(ln, dict) else {}
        url = str(ln.get('url') or '').strip()
        if not url:
            continue
        kind, why = link_kind(url)
        if why:
            errors['links'] = why
            continue
        if kind == 'website':
            flags.append('a personal website link waits for a check: %s' % urllib.parse.urlsplit(url).hostname)
        out_contact['links'].append({'url': url, 'kind': kind, 'show': ln.get('show') is True})
    out['contact'] = out_contact
    return out, errors, flags


def listing_flags(record):
    """Reasons a member's listing waits for an editor instead of going live when they verify it."""
    flags = []
    words = flag_words(' '.join(str(record.get(k) or '') for k in ('title', 'summary')))
    if words:
        flags.append('title or summary contains: %s' % ', '.join(words))
    for k in ('apply_url', 'source_url'):
        kind, why = link_kind(record.get(k))
        if why:
            flags.append('%s: %s' % (k, why))
    return flags
