"""Site settings in the admin area: what is switched on, the organisation details, and who decides each wording. Read only."""
import os

from . import site as W
from .util import load_json

NOT_SET = 'Not set'
NO_ADDRESS = 'Off by itself until a contact address is set below.'
OFF_BY_ITSELF = {'contact': NO_ADDRESS, 'corrections': NO_ADDRESS,
                 'search-languages': 'Off by itself until someone who reads the language has checked its words and written their name and the date in content/search-words.json.'}


def _module(m, built):
    on = m['id'] in built
    why = ''
    if not on:
        meant = m.get('enabled') and m.get('status', 'published') == 'published'
        why = (OFF_BY_ITSELF.get(m['id']) if meant else None) or m.get('switched_off_because') or 'Switched off in content/modules.json.'
    elif not m.get('enabled'):
        why = 'On for a trial, through the server\'s ALTIORA_ENABLE setting.'
    return {'id': m['id'], 'title': m['title'], 'on': on, 'route': m.get('route') or '', 'summary': m.get('summary', ''), 'owner': m.get('owner', ''), 'why': why}


def _organisation(site):
    contact = site.get('contact') or {}
    socials = ['%s, checked on %s' % (' '.join(x for x in (s.get('network'), s.get('handle')) if x), s.get('checked_on') or 'no date') for s in site.get('socials') or []]
    return [
        {'what': 'Name', 'value': site.get('name') or NOT_SET},
        {'what': 'Line beside the name on the home page', 'value': site.get('byline') or NOT_SET},
        {'what': 'Motto', 'value': site.get('motto') or NOT_SET},
        {'what': 'Safety line', 'value': site.get('disclaimer') or NOT_SET},
        {'what': 'Contact address', 'value': contact.get('email') or NOT_SET + '. The contact and corrections pages, and every link to them, stay off until it is.'},
        {'what': 'Social accounts', 'value': '; '.join(socials) or 'None listed'},
        {'what': 'Address of the site', 'value': site.get('base_url') or NOT_SET},
        {'what': 'Languages', 'value': ', '.join(x['name'] for x in site.get('languages') or []) or NOT_SET},
        {'what': 'An editor reads profiles and forms before they appear', 'value': 'Yes' if site.get('review_before_publish') else 'No'},
    ]


def answer(app):
    content = app.content
    modules = load_json(os.path.join(content, 'modules.json'))['modules']
    built = load_json(os.path.join(app.site, W.MANIFEST)).get('modules') or []
    owner = {m['id']: m.get('owner', '') for m in modules}
    wording = [{'what': w['what'], 'seen': w['seen'], 'file': w.get('file', ''), 'part': w.get('part', ''), 'place': w.get('place', ''),
                'decides': w.get('decides') or 'the ' + owner[w['module']]} for w in load_json(os.path.join(content, 'wording.json'))['wording']]
    listed = [m for m in modules if m['id'] in built or not m.get('unlisted')]
    return 200, {'modules': [_module(m, built) for m in sorted(listed, key=lambda m: m.get('order', 999))],
                 'organisation': _organisation(load_json(os.path.join(content, 'site.json'))), 'wording': wording}
