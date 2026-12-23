import os
import re

from .util import load_json, same_name


def founder(content_dir):
    return load_json(os.path.join(content_dir, 'home.json'))['letter']['name']


def short_for(name, full):
    short, whole = (same_name(x).replace('.', ' ').split() for x in (name, full))
    return bool(short) and len(short) <= len(whole) and short[0] == whole[0] and all(w.startswith(s) for s, w in zip(short, whole))


def founder_rank(card, lead):
    if lead and same_name(card['name']) == same_name(lead):
        return 4
    if short_for(card['id'].replace('-', ' '), lead):
        return 3
    if short_for(re.sub(r'-\d+$', '', card['id']).replace('-', ' '), lead):
        return 2
    return 1 if short_for(card['name'], lead) else 0


def arrange(cards, lead=''):
    cards = sorted(cards, key=lambda c: c['id'])
    rank = {c['id']: founder_rank(c, lead) for c in cards}
    top = max(rank.values(), default=0)
    key = {c['id']: '' if rank[c['id']] and rank[c['id']] == top else same_name(c['name']) for c in cards}
    placed = sorted((c for c in cards if c.get('team') and c['team']['shown']), key=lambda c: c['team']['place'])
    holder = {}
    for c in placed:
        holder.setdefault(key[c['id']], c['id'])
    newest = lambda group: max(group, key=lambda c: (c.get('approved_on') or '', bool(c.get('photo')), len(c['id']), c['id']))
    same = {}
    for c in cards:
        if not c.get('team'):
            same.setdefault(key[c['id']], []).append(c)
    leads = holder.get('') or (newest(same['']) if '' in same else {}).get('id')
    joined, doubles = [], {}
    for k, group in same.items():
        if k and leads and all(rank[c['id']] for c in group):
            doubles.update({c['id']: leads for c in group})
            continue
        first = newest(group)
        if k not in holder:
            joined.append(first)
        shown = holder.get(k, first['id'])
        doubles.update({c['id']: shown for c in group if c['id'] != shown})
    joined.sort(key=lambda c: c['id'])
    return [c for c in joined if not key[c['id']]] + placed + [c for c in joined if key[c['id']]], doubles
