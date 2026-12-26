import math

TEXT, WHOLE, NUMBER, FLAG = 'text', 'a whole number', 'a number', 'true or false'
RULE = {'mode': TEXT, 'countries': [TEXT], 'notes': TEXT}
COST = {'status': TEXT, 'notes': TEXT, 'amount': NUMBER, 'currency': TEXT}

OPPORTUNITY = {
    'id': TEXT, 'status': TEXT, 'title': TEXT, 'summary': TEXT, 'type': TEXT, 'format': TEXT, 'apply_url': TEXT, 'source_url': TEXT,
    'interests': [TEXT], 'languages': [TEXT], 'accessibility': TEXT, 'commitment': TEXT, 'editor_notes': TEXT,
    'provider': {'name': TEXT, 'url': TEXT},
    'audience': {'age_min': WHOLE, 'age_max': WHOLE, 'stages': [TEXT], 'notes': TEXT},
    'residence': RULE, 'nationality': RULE,
    'location': {'countries': [TEXT], 'city': TEXT, 'notes': TEXT},
    'dates': {'opens': TEXT, 'starts': TEXT, 'ends': TEXT, 'rolling': FLAG, 'notes': TEXT,
              'deadline': {'date': TEXT, 'time': TEXT, 'tz': TEXT}},
    'costs': {k: COST for k in ('application', 'participation', 'travel', 'lodging', 'materials', 'other', 'visa', 'tests', 'documents', 'device')},
    'payment': TEXT,
    'funding': {'type': TEXT, 'covers': [TEXT], 'paid_as': TEXT, 'notes': TEXT},
    'fee_waiver': {'available': TEXT, 'notes': TEXT},
    'evidence': [{'fact': TEXT, 'quote': TEXT, 'url': TEXT}],
    'checks': {'research_checked_on': TEXT, 'research_method': TEXT, 'human_checked_on': TEXT, 'human_checked_by': TEXT,
               'next_check_by': TEXT},
    'volunteer': {'organizer': TEXT, 'tasks': TEXT, 'supervision': TEXT, 'permission': TEXT, 'schedule': TEXT,
                  'access_needs': TEXT, 'role': TEXT, 'altiora_opening': FLAG},
}

HELP = {
    'id': TEXT, 'status': TEXT, 'need': TEXT, 'country': TEXT, 'name': TEXT, 'provider': TEXT, 'service_area': TEXT,
    'what_it_offers': TEXT, 'eligibility': TEXT, 'audience': TEXT, 'hours': TEXT, 'cost': TEXT, 'languages': [TEXT],
    'source_url': TEXT, 'evidence': TEXT, 'editor_notes': TEXT, 'sensitive': FLAG,
    'contact_routes': [{'type': TEXT, 'value': TEXT, 'note': TEXT}],
    'checks': {'research_checked_on': TEXT, 'research_method': TEXT, 'human_checked_on': TEXT, 'human_checked_by': TEXT,
               'next_check_by': TEXT},
}

MEMBER = {
    'id': TEXT, 'status': TEXT, 'name': TEXT, 'statement': TEXT, 'bio': TEXT, 'photo': TEXT, 'photo_small': TEXT,
    'approved_on': TEXT, 'words_at': TEXT, 'activities': [TEXT], 'links': [{'url': TEXT, 'kind': TEXT, 'show': FLAG}], 'hidden_fields': [TEXT],
    'contact': {'email': {'value': TEXT, 'show': FLAG}, 'links': [{'url': TEXT, 'kind': TEXT, 'show': FLAG}], 'requests': FLAG},
    'team': {'shown': FLAG, 'place': WHOLE}, 'roles': [TEXT],
}


def is_text(v):
    return isinstance(v, str) and '\x00' not in v and not any('\ud800' <= c <= '\udfff' for c in v)


def is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and abs(v) < 1e12


CHECKS = {TEXT: is_text, WHOLE: lambda v: is_number(v) and isinstance(v, int), NUMBER: is_number, FLAG: lambda v: isinstance(v, bool)}


def storable(value):
    if isinstance(value, dict):
        return all(is_text(k) and storable(v) for k, v in value.items())
    if isinstance(value, list):
        return all(storable(v) for v in value)
    if isinstance(value, str):
        return is_text(value)
    return value is None or isinstance(value, bool) or is_number(value)


def typed(value, shape, name=''):
    if value is None:
        return None, []
    if isinstance(shape, dict):
        if not isinstance(value, dict):
            return None, ['%s must be a group of fields' % name]
        out, problems = dict(value), []
        for k, inner in shape.items():
            if k in value:
                out[k], found = typed(value[k], inner, name + '.' + k if name else k)
                problems += found
        return out, problems
    if isinstance(shape, list):
        if not isinstance(value, list):
            return None, ['%s must be a list' % name]
        out, problems = [], []
        for i, v in enumerate(value):
            item, found = typed(v, shape[0], '%s item %d' % (name, i + 1)) if v is not None else (None, ['%s item %d is empty' % (name, i + 1)])
            problems += found
            if item is not None:
                out.append(item)
        return out, problems
    return (value, []) if CHECKS[shape](value) else (None, ['%s must be %s' % (name, shape)])
