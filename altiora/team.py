import os
import re

from .util import load_json, same_name


def founder(content_dir):
    return load_json(os.path.join(content_dir, 'home.json'))['letter']['name']


def short_for(name, full):
    short, whole = (same_name(x).replace('.', ' ').split() for x in (name, full))
    return bool(short) and len(short) <= len(whole) and short[0] == whole[0] and all(w.startswith(s) for s, w in zip(short, whole))


def is_founder(card, lead):
    return short_for(card['name'], lead) or short_for(re.sub(r'-\d+$', '', card['id']).replace('-', ' '), lead)


def arrange(cards, lead=''):
    cards = sorted(cards, key=lambda c: c['id'])
    key = {c['id']: '' if is_founder(c, lead) else same_name(c['name']) for c in cards}
    placed = sorted((c for c in cards if c.get('team') and c['team']['shown']), key=lambda c: c['team']['place'])
    holder = {}
    for c in placed:
        holder.setdefault(key[c['id']], c['id'])
    same = {}
    for c in cards:
        if not c.get('team'):
            same.setdefault(key[c['id']], []).append(c)
    joined, doubles = [], {}
    for k, group in same.items():
        newest = max(group, key=lambda c: (c.get('approved_on') or '', bool(c.get('photo')), len(c['id']), c['id']))
        if k not in holder:
            joined.append(newest)
        shown = holder.get(k, newest['id'])
        doubles.update({c['id']: shown for c in group if c['id'] != shown})
    joined.sort(key=lambda c: c['id'])
    first = [c for c in joined if not key[c['id']]]
    return first + placed + [c for c in joined if key[c['id']]], doubles
