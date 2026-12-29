"""The admin area under Your account, listing drafts with the "needs you" list, and the Input button: the JSON API.

Every address needs a signed-in account, and editors' and admins' addresses also need two-step sign-in while that module
is on. Each one names the lowest role that may use it in ROUTES, so the role limits can be listed and tested one by one.
Each part answers only while its module is on (content/modules.json): admin-area, listing-drafts, input and two-step.

  Editors and admins                     Admins only
    GET  /api/manage/answers               POST /api/manage/members                     (one-step add)
    POST /api/manage/answers/<id>/...      POST /api/manage/accounts                    POST /api/manage/accounts/<id>/...
    GET  /api/manage/roster                GET  /api/manage/pending                     POST /api/manage/pending/<id>/approve | reject | edit
                                           POST /api/manage/pending/approve             (several, all or nothing)
                                           POST /api/manage/accounts/everyone           (every card without an account)
                                           POST /api/manage/members/username            (a suggestion)
                                           POST /api/manage/log | site/rebuild | sign-out-everyone
    POST /api/manage/cards/<id>/programmes POST /api/manage/listings/import-files
    GET  /api/manage/settings (read only)
    GET  /api/manage/stats | stats/csv     POST /api/manage/input/preview with a Google link
    POST /api/manage/input/preview | check | import      GET|POST /api/manage/team             (who appears, in which order, as what)
  Anyone signed in (listing drafts)
    GET  /api/drafts                       POST /api/drafts      GET|POST /api/drafts/<id>   POST /api/drafts/<id>/submit | delete
"""
import base64
import binascii
import datetime
import os
import re

from . import account_desk as AD
from . import accounts as A
from . import api
from . import audit
from . import importer as M
from . import listing_desk as desk
from . import profile_desk as P
from . import records as R
from . import safety as S
from . import site_settings
from . import stats as T
from . import tables as X
from .forms import NAME_MAX, typed_line
from .shapes import OPPORTUNITY, storable, typed
from .store import Conflict, Taken
from .team import founder, roles_of, works_in
from .util import load_json, same_name, western

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREFIXES = ('/api/manage/', '/api/drafts')
SECTIONS = ('what', 'who', 'dates', 'costs', 'evidence')
SECTION_OF = [('title', 'what'), ('summary', 'what'), ('type', 'what'), ('provider', 'what'), ('apply_url', 'what'),
              ('source_url', 'what'), ('format', 'what'), ('location', 'what'), ('id', 'what'), ('audience', 'who'),
              ('residence', 'who'), ('nationality', 'who'), ('dates', 'dates'), ('costs', 'costs'), ('funding', 'costs'),
              ('fee_waiver', 'costs'), ('payment', 'costs'), ('evidence', 'evidence')]
SOON_DAYS = R.SOON_DAYS
MAX_FOCUS = 12
RANK = {'member': 0, 'editor': 1, 'admin': 2}


def handles(path):
    return path.startswith(PREFIXES)


def flag(app, key):
    return bool(app.store and getattr(app.store, 'kind', '') == 'database' and T.manifest_get(app.site, key))


def admin_area_on(app):
    return flag(app, 'admin_area')


def drafts_on(app):
    return flag(app, 'listing_drafts')


def input_on(app):
    return admin_area_on(app) and flag(app, 'input')


def two_step_on(app):
    return admin_area_on(app) and AD.two_step_on(app)


def by(acc):
    return 'account:%s' % acc['id']


def need(app, h, role):
    acc = api.signed_in(app, h, editor=role != 'member')
    if RANK[acc['role']] < RANK[role]:
        raise api.Stop(403, {'error': 'Only admins can do this.' if role == 'admin' else 'Only editors can do this.'})
    return acc


def areas():
    out = {}
    for a in load_json(os.path.join(HERE, 'src', 'data', 'programmes.json'))['programmes']:
        out[a['sector'] + '/' + a['slug']] = a
    return out


def today():
    return datetime.date.today()


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def answers(app, acc, body, sid=None, act=None, name=None):
    if sid is None:
        return 200, app.review_list()
    if name:
        try:
            ext, data = app.store.file(sid, name)
        except (KeyError, OSError):
            return 404, {'error': 'No such picture.'}
        raise api.Picture(ext, data)
    return app.decide(sid, act, body, by(acc))


def programme_list():
    return [{'key': k, 'title': a.get('title') or a.get('name') or k, 'sector': a['sector']} for k, a in areas().items()]


def clean_focus(items):
    ar = areas()
    if not isinstance(items, list) or len(items) > MAX_FOCUS:
        return None, 'Send at most %d programmes.' % MAX_FOCUS
    out = []
    for it in items:
        it = it if isinstance(it, dict) else {'programme': it}
        key = it.get('programme')
        if key not in ar:
            return None, 'Choose programmes from the list.'
        sector = it.get('foundation') or ar[key]['sector']
        if sector not in ('health', 'knowledge', 'opportunity'):
            return None, 'Choose Health, Knowledge or Opportunity.'
        interest = ' '.join(str(it.get('interest') or '').split())
        if len(interest) > 120:
            return None, 'Keep each interest under 120 characters.'
        why = S.contact_in_text(interest)
        if why:
            return None, 'An interest contains %s.' % why
        out.append({'foundation': sector, 'interest': interest, 'programme': key})
    return out, None


def focus_flags(focus):
    flags = []
    for f in focus:
        text = f['interest']
        flags += ['the interest "%s" %s' % (text, why) for why in (['may contain a street address'] if S.address_in_text(text) else []) + S.screen(text)]
    return flags


def stopped(flags, body):
    if set(flags) <= set(api.accepted_flags(body)):
        return None
    return 422, {'error': P.FLAGGED, 'flags': flags}


def programmes(app, acc, mid, body):
    if not any(c['id'] == mid for c in app.cards()):
        return 404, {'error': 'No such card.'}
    focus, problem = clean_focus(body.get('focus'))
    if problem:
        return 422, {'error': problem}
    flags = focus_flags(focus)
    if stopped(flags, body):
        return stopped(flags, body)
    app.store.change_member(mid, lambda now: dict(dict({'id': mid}, **now), focus=focus), by(acc), 'programmes')
    app.store.log('programmes-saved', member=mid, by=by(acc), count=len(focus), **({'flags_accepted': S.for_log(flags)} if flags else {}))
    return 200, {'ok': True, 'focus': focus, 'message': P.saved(app, mid, [], app.rebuild(), done='Programmes saved.')[1]}


def team(app):
    seen, held = app.store.team_seen(), app.store.team_roles()
    shown, doubles = app.team()
    on = {c['id'] for c in shown}
    rest = sorted((c for c in app.live_cards() if c['id'] not in on), key=lambda c: (c['team'] or {}).get('place', 0))
    chosen = next((mid for mid, roles in held.items() if 'founder' in roles), '')
    signed = founder(app.content)
    found = next((mid for mid, roles in roles_of(shown, {}, signed).items() if roles), '')
    keys = [p['key'] for p in programme_list()]
    return 200, {'people': [{'id': c['id'], 'name': c['name'], 'shown': c['id'] in on, 'double': doubles.get(c['id']),
                             'roles': [r for r in ('executive', 'head') if r in held.get(c['id'], ())],
                             'no_programme': not works_in(c, keys)} for c in shown + rest],
                 'founder': {'set': chosen, 'name': (app.store.get_member(chosen) or {}).get('name') if chosen else '', 'found': found, 'signed': signed}, 'seen': seen}


def roles_given(app, body, shown, left_out):
    roles = body.get('roles')
    if roles is None:
        return None, None
    held = next((mid for mid, r in app.store.team_roles().items() if 'founder' in r), None)
    lists = [roles.get(r) for r in ('executive', 'head')] if isinstance(roles, dict) and set(roles) == {'founder', 'executive', 'head'} else [None]
    if not all(isinstance(ids, list) and all(isinstance(mid, str) for mid in ids) and len(set(ids)) == len(ids) and set(ids) <= set(shown + left_out) for ids in lists):
        return None, 'Send the founder, and each Executive and Head once, from the people on this list.'
    if not isinstance(roles['founder'], str) or roles['founder'] and roles['founder'] not in shown + [held]:
        return None, 'The founder must be one of the people shown.'
    return dict(roles, founder=[roles['founder']] if roles['founder'] else []), None


def save_team(app, acc, body):
    shown, left_out = body.get('shown'), body.get('left_out')
    listed = shown + left_out if isinstance(shown, list) and isinstance(left_out, list) else [None]
    if not all(isinstance(mid, str) for mid in listed) or len(set(listed)) != len(listed):
        return 422, {'error': 'Send each person once, shown or left out.'}
    if set(listed) - {p['id'] for p in team(app)[1]['people']}:
        return 409, {'error': 'Someone on this list no longer has a published profile. Reload the page and try again.'}
    roles, wrong = roles_given(app, body, shown, left_out)
    if wrong:
        return 422, {'error': wrong}
    try:
        app.store.save_team(shown, left_out, by(acc), roles, body.get('seen'))
    except Conflict:
        return 409, {'error': 'Someone else changed the Team page after you opened this list, so nothing was saved. Reload the page and make your change again.'}
    ok, msg = app.rebuild()
    return 200, {'ok': True, 'message': 'Team page saved. The site was updated.' if ok else msg}


def name_given(body):
    name = typed_line(body, 'name', NAME_MAX + 1)
    if not name or len(name) > NAME_MAX:
        return None, (422, {'error': 'Give the name to show, at most %d characters.' % NAME_MAX, 'fields': {'name': 'Give a name.'}})
    return name, None


def username_for(app, body):
    name = typed_line(body, 'name', NAME_MAX)
    return 200, {'username': AD.suggest(name, AD.taken_names(app))}


def new_member(app, acc, body):
    name, wrong = name_given(body)
    if wrong:
        return wrong
    focus, problem = clean_focus(body.get('programmes') or [])
    if problem:
        return 422, {'error': problem, 'fields': {'programmes': problem}}
    if stopped(focus_flags(focus), body):
        return stopped(focus_flags(focus), body)
    role = body.get('role') or 'member'
    if role not in A.ROLES:
        return 422, {'error': 'Role must be member, editor or admin.'}
    username = body['username'] if 'username' in body else AD.suggest(name, AD.taken_names(app))
    return made(AD.make_cards(app, [{'username': username, 'name': name, 'focus': focus, 'role': role}], by(acc)))


def made(answer):
    code, out = answer
    if code == 200 and len(out['links']) == 1:
        link = out['links'][0]
        out.update(link, member_id=link['account'], message='Card and account made for %s. Copy the setup link now: it is shown once.' % link['name'])
    elif code == 200:
        out['message'] = '%d members added, each with a card, an account and a setup link. Copy the links now: they are shown once.' % len(out['links'])
    return code, out


def approve_pending(app, acc, rows):
    waiting = {r['id']: r for r in app.store.pending_members('waiting')}
    if not isinstance(rows, list) or not rows or not all(isinstance(r, dict) and isinstance(r.get('id'), int) for r in rows) \
            or len({r['id'] for r in rows}) != len(rows):
        return 422, {'error': 'Choose who to approve.'}
    if any(r['id'] not in waiting or r.get('name', waiting[r['id']]['name']) != waiting[r['id']]['name'] for r in rows):
        return 409, {'error': 'Someone on this list was already decided, or their name was changed. Nobody was added. Reload the page.'}
    taken = AD.taken_names(app)
    plan = []
    for r in sorted(rows, key=lambda r: r['id']):
        row = waiting[r['id']]
        plan.append({'pending': row['id'], 'name': row['name'], 'focus': row['focus'] or [], 'role': 'member',
                     'username': r['username'] if 'username' in r else AD.suggest(row['name'], taken)})
        taken.add(plan[-1]['username'])
    return made(AD.make_cards(app, plan, by(acc)))


def pending_edit(app, acc, row, body):
    name, wrong = name_given(body)
    if wrong:
        return wrong
    focus, problem = clean_focus(body.get('focus') or [])
    if problem:
        return 422, {'error': problem}
    flags = focus_flags(focus)
    if stopped(flags, body):
        return stopped(flags, body)
    if not app.store.edit_pending_member(row['id'], name, focus, by(acc)):
        return 409, {'error': 'This member was already decided. Reload the page.'}
    return 200, {'ok': True, 'name': name, 'message': 'Saved. %s still waits for your approval.' % name}


def pending(app, acc, pid=None, act=None, body=None):
    st = app.store
    if pid is None:
        cards = app.cards()
        rows = st.pending_members('waiting')
        taken = AD.taken_names(app)
        for r in rows:
            key = who(r['name'])
            r['same_name'] = [c['id'] for c in cards if key and key == who(c['name'])]
            r['username'] = AD.suggest(r['name'], taken)
            taken.add(r['username'])
        return 200, {'pending': rows}
    row = st.get_pending_member(pid)
    if not row or row['status'] != 'waiting':
        return 409, {'error': 'This member was already decided. Reload the page.'}
    if act == 'edit':
        return pending_edit(app, acc, row, body or {})
    if act == 'reject':
        st.reject_pending_member(pid, by(acc))
        return 200, {'ok': True, 'message': 'Not added. Nothing was made.'}
    return approve_pending(app, acc, [dict({k: body[k] for k in ('name', 'username') if k in (body or {})}, id=row['id'])])


def can_google(acc):
    return acc['role'] == 'admin'


def table_from(body):
    headers = body.get('headers')
    rows = body.get('rows')
    if not isinstance(headers, list) or not isinstance(rows, list) or not all(isinstance(r, list) for r in rows):
        raise api.Stop(422, {'error': 'Upload the file again.'})
    if len(rows) > X.MAX_ROWS or len(headers) > X.MAX_COLS or any(len(r) > X.MAX_COLS for r in rows):
        raise api.Stop(422, {'error': 'At most %d rows and %d columns.' % (X.MAX_ROWS, X.MAX_COLS)})
    cell = lambda v: X.text_of(v)[:X.MAX_CELL]
    notes = {}
    for k, v in (body.get('notes') or {}).items() if isinstance(body.get('notes'), dict) else []:
        if str(k).isdigit() and isinstance(v, list):
            notes[int(k)] = [(x[0], str(x[1])[:200]) for x in v if isinstance(x, list) and len(x) == 2 and type(x[0]) is int]
    return {'kind': str(body.get('file_kind') or ''), 'headers': [cell(x) for x in headers],
            'rows': [[cell(x) for x in r] for r in rows], 'notes': notes, 'header_notes': []}


def check_rows(app, acc, kind, table, mapping, source):
    ncols = max([len(table['headers'])] + [len(r) for r in table['rows']])
    rows = []
    out_ids, existing = {}, None
    if kind == 'opportunities':
        existing = {x['id']: x for x in app.store.listings()}
        taken, files = api.taken_ids(app), api.file_ids(app)
        same = {twin(x['record']): x['id'] for x in existing.values()}
        pages = api.known_pages(app)
        cmap = api.countries(app)
    else:
        cards = app.cards()
        waiting = [who(p['name']) for p in app.store.pending_members('waiting')]
        names = {}
    for i, row in enumerate(table['rows']):
        values = {f: row[c] if c < len(row) else '' for c, f in mapping.items()}
        problems, warnings = [], []
        for c, why in table['notes'].get(i, []):
            problems.append('Cell %s%d %s' % (X.col_name(c), i + 2, why))
        for c, v in enumerate(row):
            if c in mapping and str(v).lstrip().startswith('='):
                problems.append('Cell %s%d looks like a formula, so it was not read. Type the value itself.' % (X.col_name(c), i + 2))
                values[mapping[c]] = ''
        item = {'row': i + 2, 'values': values}
        if kind == 'opportunities':
            asked = western(values.get('id') or '').strip()
            if asked in existing:
                rows.append(update_row(app, acc, existing[asked], item, table['kind'], cmap, problems, warnings, out_ids))
                continue
            rec, own = M.opportunity(values, table['kind'], today())
            if not asked:
                rec['id'] = api.free_id(app, rec, taken)
                if twin(rec) in same:
                    problems.append('This listing is already here, with the id %s, the same title and the same addresses. To correct it, open it '
                                    'under All listings, or an admin can write that id in the Id column.' % same[twin(rec)])
            elif asked in files:
                problems.append('Id: %s belongs to a listing file that is not in the database yet. Bring the listing files in first, or leave '
                                'the id empty.' % asked)
            if not rec['checks']['research_method']:
                rec['checks']['research_method'] = 'Imported with the Input button from %s by %s.' % (source, by(acc))
            problems += own
            skip = M.covered(own)
            problems += [M.plain(p) for p in R.validate_opportunity(rec, cmap) if not p.startswith(skip)]
            when = R.status_at(rec, now()) if R.deadline_instant((rec.get('dates') or {}).get('deadline')) else None
            if when == 'closed':
                problems.append('Deadline: %s has already passed, so this row cannot be imported. If there is a new round, '
                                'put its deadline in the file.' % R.deadline_words(rec))
            elif when and R.closing_soon(rec, now()):
                warnings.append('Closing soon: the deadline is %s, within %d days. Once imported, a member must verify it '
                                'before then or it never appears on the site.' % (R.deadline_words(rec), SOON_DAYS))
                item['closing_soon'] = True
            if rec['id'] and rec['id'] in out_ids:
                problems.append('Id: row %d already uses %s. Give this row another id.' % (out_ids[rec['id']], rec['id']))
            out_ids.setdefault(rec['id'], i + 2)
            taken.add(rec['id'])
            same.setdefault(twin(rec), rec['id'])
            urls = [str(rec.get(k) or '').rstrip('/').lower() for k in ('apply_url', 'source_url')]
            dup = next((pages[u] for u in urls if u in pages), None)
            if dup:
                warnings.append('Possible copy of %s: it has the same apply or source address. It is marked for the member who verifies it.' % dup)
            for u in urls:
                if u:
                    pages.setdefault(u, rec['id'])
            item.update(id=rec['id'], title=rec['title'], record=rec)
        else:
            rec, own = M.member(values, areas())
            problems += own
            key = who(rec['name'])
            same = [c['name'] for c in cards if key and key == who(c['name'])]
            if same:
                warnings.append('A card with the same name exists (%s). Check it is not the same person before you approve.' % ', '.join(same))
            if key and key in waiting:
                warnings.append('A member with the same name is already waiting.')
            if key and key in names:
                warnings.append('Row %d has the same name.' % names[key])
            names.setdefault(key, i + 2)
            item.update(name=rec['name'], focus=rec['focus'], record=rec, again=bool(same or key and key in waiting))
        item.update(problems=problems, warnings=warnings, ok=not problems)
        rows.append(item)
    return rows, ncols


def who(name):
    return M.norm(name) or same_name(name)


def twin(rec):
    return (M.norm(rec.get('title')),) + tuple(str(rec.get(k) or '').rstrip('/').lower() for k in ('apply_url', 'source_url'))


def update_row(app, acc, row, item, file_kind, cmap, problems, warnings, out_ids):
    lid = row['id']
    current = typed(row['record'], OPPORTUNITY, 'the listing')[0] or {}
    rec, own, changes = M.corrected(current, item['values'], file_kind, today())
    problems += own
    skip = M.covered(own)
    problems += [M.plain(p) for p in R.validate_opportunity(rec, cmap) if not p.startswith(skip)]
    if acc['role'] != 'admin':
        problems.append('Id: %s is already used by a listing. Only an admin can correct a listing from a file. Open it under All listings, '
                        'or leave the id empty for a new listing.' % lid)
    if row['status'] == 'archived':
        problems.append('Id: %s belongs to an archived listing. Bring it back in the Editors\u2019 queue first.' % lid)
    if lid in out_ids:
        problems.append('Id: row %d already corrects %s.' % (out_ids[lid], lid))
    out_ids.setdefault(lid, item['row'])
    if row['status'] == 'published':
        warnings.append('This listing is on the site. Once corrected it comes off the site until a member verifies it.')
    elif row['held_by']:
        warnings.append('An editor took this listing off the site. It stays off until an editor releases it.')
    if R.derive(rec, today())['status'] == 'closed':
        warnings.append('The deadline has passed, so the listing stays closed.')
    return dict(item, id=lid, title=rec.get('title') or lid, record=rec, update=row['version'], changes=changes, problems=problems,
                warnings=warnings, ok=not problems and bool(changes))


def preview_reply(app, acc, kind, table, mapping, source):
    rows, ncols = check_rows(app, acc, kind, table, mapping, source)
    for r in rows:
        r.pop('record', None)
    return {'kind': kind, 'source': source, 'file_kind': table['kind'], 'headers': table['headers'], 'rows': table['rows'],
            'notes': {str(k): v for k, v in table['notes'].items()},
            'header_notes': ['Cell %s1 %s' % (X.col_name(c), w) for c, w in table.get('header_notes', [])],
            'mapping': {str(k): v for k, v in mapping.items()},
            'fields': [{'key': k, 'label': l, 'hint': hint} for k, l, hint in M.FIELDS[kind]],
            'preview': rows, 'limits': limits()}


def limits():
    return {'bytes': X.MAX_BYTES, 'rows': X.MAX_ROWS, 'columns': X.MAX_COLS}


def input_kind(body):
    kind = str(body.get('kind'))
    if kind not in M.FIELDS:
        raise api.Stop(422, {'error': 'Choose what the file holds: opportunities or members.'})
    return kind


def input_preview(app, acc, body):
    kind = input_kind(body)
    try:
        if body.get('google'):
            if not can_google(acc):
                return 403, {'error': 'Only admins can import from a Google link. Download the file and upload it instead.'}
            name, data = X.fetch_google(str(body['google']))
            source = 'a Google Docs file' if name.endswith('.docx') else 'a Google Sheets file'
        else:
            name = typed_line(body, 'filename', 120)
            if not X.kind_of(name):
                return 422, {'error': 'Upload a .xlsx, .csv, .ods or .docx file.'}
            try:
                data = base64.b64decode(str(body.get('data') or ''), validate=True)
            except (binascii.Error, ValueError):
                return 422, {'error': 'The file arrived damaged. Try again.'}
            source = os.path.basename(name)
        table = X.read(name, data)
        del data
    except X.TableError as e:
        return 422, {'error': str(e)}
    mapping = M.auto_map(kind, table['headers'])
    return 200, preview_reply(app, acc, kind, table, mapping, source)


def input_check(app, acc, body):
    kind = input_kind(body)
    table = table_from(body)
    mapping = M.clean_mapping(kind, body.get('mapping'), max([len(table['headers'])] + [len(r) for r in table['rows']]))
    return 200, preview_reply(app, acc, kind, table, mapping, typed_line(body, 'source', 120) or 'a file')


def input_import(app, acc, body):
    kind = input_kind(body)
    table = table_from(body)
    source = typed_line(body, 'source', 120) or 'a file'
    mapping = M.clean_mapping(kind, body.get('mapping'), max([len(table['headers'])] + [len(r) for r in table['rows']]))
    include = body.get('include')
    if not isinstance(include, list) or not include or not all(isinstance(i, int) for i in include):
        return 422, {'error': 'Choose at least one row to import.'}
    rows, _ = check_rows(app, acc, kind, table, mapping, source)
    chosen = [r for r in rows if r['row'] in set(include)]
    if len(chosen) != len(set(include)):
        return 422, {'error': 'Some chosen rows are not in the file. Nothing was imported.'}
    bad = [r['row'] for r in chosen if not r['ok']]
    if bad:
        return 422, {'error': 'Rows %s still have problems. Nothing was imported.' % ', '.join(map(str, bad))}
    if kind == 'members':
        ids, again = app.store.add_pending_members([(r['record']['name'], r['record']['focus']) for r in chosen], source, by(acc))
        message = '%d member%s for an admin to approve them. No account or link was made.' % (len(ids), ' waits' if len(ids) == 1 else 's wait')
        if again:
            message += ' Already in from this file, so not added again: %s.' % ', '.join(again)
        return 200, {'ok': True, 'count': len(ids), 'again': again, 'message': message}
    seen = body.get('seen') if isinstance(body.get('seen'), dict) else {}
    changed = [r for r in chosen if 'update' in r]
    for r in changed:
        if seen.get(str(r['row'])) != r['update']:
            return 409, {'error': 'Someone changed the listing in row %d after you read the file. Nothing was imported. Read the file again '
                                  'to see its changes.' % r['row']}
    fixes = []
    for r in changed:
        rec = api.prepare(r['record'], acc, False)
        fixes.append((r['id'], rec, 'Corrected with the Input button from %s. A member must open the source page and verify it.' % source,
                      r['update'], [c['label'] for c in r['changes']]))
    plan, refused = api.plan_import(app, [r['record'] for r in chosen if 'update' not in r],
                                    'Imported with the Input button from %s. A member must open the source page and verify it.' % source,
                                    method_needed='say how the row was checked')
    if refused:
        return 422, {'error': 'Some rows have problems. Nothing was imported.', 'refused': refused}
    try:
        app.store.import_listings(plan, fixes, by(acc))
    except Taken as e:
        return 409, {'error': 'The listing %s was added or changed meanwhile. Nothing was imported. Read the file again.' % e}
    said = []
    if plan:
        said.append('%d new listing%s saved.' % (len(plan), '' if len(plan) == 1 else 's'))
    if fixes:
        said.append('%d listing%s corrected.' % (len(fixes), '' if len(fixes) == 1 else 's'))
    said.append('Each waits for a member to verify it, and none of them is on the site until then.')
    if fixes:
        ok, msg = app.rebuild()
        if not ok:
            said.append(msg)
    return 200, {'ok': True, 'count': len(plan) + len(fixes), 'ids': [p[0] for p in plan], 'corrected': [f[0] for f in fixes], 'message': ' '.join(said)}


def section_of(problem):
    for key, sec in SECTION_OF:
        if problem.startswith(key):
            return sec
    return 'what'


def draft_view(app, d):
    kept, wrong = typed(d['record'], OPPORTUNITY, 'the listing')
    kept = kept or {}
    named = tuple(w.split(' must be ')[0].split(' item ')[0] for w in wrong)
    problems = wrong + [p for p in R.validate_opportunity(draft_record(kept, d['account_id']), api.countries(app))
                        if not named or not p.startswith(named)]
    by_section = {s: [] for s in SECTIONS}
    for p in problems:
        by_section[section_of(p)].append(M.plain(p))
    return dict(d, record=kept, problems=by_section, complete=not problems)


def draft_record(record, account_id):
    rec = {k: v for k, v in (record or {}).items() if not str(k).startswith('_')}
    return api.prepare(dict(rec, id='new-listing'), {'id': account_id}, False)


def soon(app):
    t = today()
    at = now()
    edge = t + datetime.timedelta(days=SOON_DAYS)
    checks, deadlines = [], []
    for row in app.store.listings(status='published'):
        nxt = R.parse_date(row.get('next_check_by'))
        brief = {'id': row['id'], 'title': row['record'].get('title'), 'version': row['version'],
                 'source_url': row['record'].get('source_url')}
        if nxt and nxt <= edge:
            checks.append(dict(brief, due=nxt.isoformat()))
        if R.closing_soon(row['record'], at):
            utc = R.derive(row['record'], t, at)['deadline_utc']
            deadlines.append(dict(brief, deadline=utc[:10], deadline_utc=utc, deadline_text=R.deadline_words(row['record'])))
    deadlines.sort(key=lambda x: (x['deadline_utc'], x['title'] or ''))
    return checks, deadlines


def waiting_by_urgency(app):
    at = now()
    rows = [r for r in app.store.listings(status='review') if not r['held_by']]
    for row in rows:
        rec = row['record']
        st = R.status_at(rec, at)
        row['deadline_text'] = R.deadline_words(rec) if R.deadline_instant((rec.get('dates') or {}).get('deadline')) else ''
        row['deadline_state'] = 'closed' if st == 'closed' else 'soon' if R.closing_soon(rec, at) else st
    return sorted(rows, key=lambda r: R.urgency(r['record'], at))


def drafts(app, h, method, path, body):
    acc = need(app, h, 'member')
    st = app.store
    if path == '/api/drafts':
        if method == 'GET':
            checks, deadlines = soon(app)
            down = set(st.listings_taken_down(by(acc)))
            return 200, {'drafts': [draft_view(app, d) for d in st.drafts(acc['id'])],
                         'waiting': [desk.for_reader(r, acc) for r in waiting_by_urgency(app)],
                         'taken_down': [x for x in desk.own(app, acc) if x['id'] in down], 'left_out': desk.left_out(app, acc), 'checks_due': checks, 'deadlines_soon': deadlines,
                         'soon_days': SOON_DAYS}
        address = str(body.get('address') or '').strip()
        if not R.is_url(address) or len(address) > 500:
            return 422, {'error': 'Paste the full address of the provider\'s page. It starts with https://.',
                         'fields': {'address': 'Paste an address that starts with https://.'}}
        d = st.create_draft(acc['id'], {'source_url': address, 'apply_url': address})
        return 200, {'ok': True, 'draft': draft_view(app, d)}
    m = re.match(r'^/api/drafts/([0-9]{1,12})(/submit|/delete)?$', path)
    if not m:
        return 404, {'error': 'Not found.'}
    did, act = int(m.group(1)), m.group(2)
    d = st.get_draft(did, acc['id'])
    if not d:
        return 404, {'error': 'No such draft.'}
    if method == 'GET' and not act:
        return 200, {'draft': draft_view(app, d)}
    if method != 'POST':
        return 404, {'error': 'Not found.'}
    if act == '/delete':
        st.delete_draft(did, acc['id'])
        return 200, {'ok': True, 'message': 'Draft deleted.'}
    if act == '/submit':
        view = draft_view(app, d)
        if not view['complete']:
            left = [p for sec in SECTIONS for p in view['problems'][sec]]
            return 422, {'error': 'The listing needs a change before it can be sent.', 'problems': left,
                         'sections': view['problems']}
        rec = {k: v for k, v in draft_record(d['record'], acc['id']).items() if k != 'id'}
        try:
            code, data = api.listings(app, h, 'POST', '/api/listings',
                                      {'record': rec, 'verify': body.get('verify') is True, 'confirm': body.get('confirm') is True,
                                       'accept_flags': body.get('accept_flags')})
        except api.Stop as e:
            code, data = e.code, e.data
        if code == 200:
            st.delete_draft(did, acc['id'])
        elif data.get('problems'):
            data['problems'] = [M.plain(p) for p in data['problems']]
        return code, data
    record = body.get('record')
    if not isinstance(record, dict):
        return 422, {'error': 'Send the draft as a record.'}
    sections = [s for s in (body.get('sections') or []) if s in SECTIONS] if isinstance(body.get('sections'), list) else []
    record = {k: v for k, v in record.items() if not str(k).startswith('_') and k not in ('status', 'checks')}
    wrong = typed(record, OPPORTUNITY)[1]
    if wrong or not storable(record):
        return 422, {'error': 'The draft holds something that cannot be saved.',
                     'problems': [M.plain(p) for p in wrong] or ['Take out any unusual characters.']}
    if len(str(record)) > 50000:
        return 422, {'error': 'The draft is too long to save.'}
    saved = st.save_draft(did, acc['id'], record, sorted(set(sections) | set(d['sections'] or [])))
    return 200, {'ok': True, 'draft': draft_view(app, saved), 'message': 'Saved.'}


ROUTES = [
    ('GET', r'^/api/manage/answers$', 'editor', 'admin_area', lambda app, acc, h, m, b: answers(app, acc, b)),
    ('GET', r'^/api/manage/answers/([0-9a-f-]+)/file/(photo_full|photo_small)$', 'editor', 'admin_area',
     lambda app, acc, h, m, b: answers(app, acc, b, m.group(1), name=m.group(2))),
    ('POST', r'^/api/manage/answers/([0-9a-f-]+)/(approve|reject|delete)$', 'editor', 'admin_area',
     lambda app, acc, h, m, b: answers(app, acc, b, m.group(1), m.group(2))),
    ('GET', r'^/api/manage/roster$', 'editor', 'admin_area', lambda app, acc, h, m, b: (200, AD.roster(app, acc, programme_list()))),
    ('POST', r'^/api/manage/cards/([a-z0-9][a-z0-9-]{0,60})/programmes$', 'editor', 'admin_area',
     lambda app, acc, h, m, b: programmes(app, acc, m.group(1), b)),
    ('GET', r'^/api/manage/listings$', 'editor', 'admin_area', lambda app, acc, h, m, b: desk.everything(app)),
    ('GET', r'^/api/manage/site$', 'editor', 'admin_area', lambda app, acc, h, m, b: (200, app.build_state())),
    ('GET', r'^/api/manage/settings$', 'editor', 'admin_area', lambda app, acc, h, m, b: site_settings.answer(app)),
    ('GET', r'^/api/manage/stats$', 'editor', 'admin_area',
     lambda app, acc, h, m, b: (200, dict(T.dashboard(app.store), on=True) if T.is_on(app) else {'on': False})),
    ('GET', r'^/api/manage/stats/csv$', 'editor', 'admin_area', lambda app, acc, h, m, b: stats_csv(app)),
    ('POST', r'^/api/manage/members$', 'admin', 'admin_area', lambda app, acc, h, m, b: new_member(app, acc, b)),
    ('POST', r'^/api/manage/members/username$', 'admin', 'admin_area', lambda app, acc, h, m, b: username_for(app, b)),
    ('POST', r'^/api/manage/accounts$', 'admin', 'admin_area', lambda app, acc, h, m, b: AD.account_create(app, b, by(acc))),
    ('POST', r'^/api/manage/accounts/everyone$', 'admin', 'admin_area', lambda app, acc, h, m, b: AD.everyone_without(app, b, by(acc))),
    ('POST', r'^/api/manage/accounts/([a-z0-9-]+)/(setup-link|suspend|restore|role|unlock)$', 'admin', 'admin_area',
     lambda app, acc, h, m, b: change_account(app, acc, m, b)),
    ('POST', r'^/api/manage/accounts/([a-z0-9-]+)/(two-step-off)$', 'admin', 'two_step', lambda app, acc, h, m, b: change_account(app, acc, m, b)),
    ('POST', r'^/api/manage/sign-out-everyone$', 'admin', 'admin_area', lambda app, acc, h, m, b: sign_out_everyone(app, acc, h)),
    ('POST', r'^/api/manage/site/rebuild$', 'admin', 'admin_area', lambda app, acc, h, m, b: rebuild_now(app, acc)),
    ('POST', r'^/api/manage/log$', 'admin', 'admin_area', lambda app, acc, h, m, b: audit.answer(app, b)),
    ('GET', r'^/api/manage/team$', 'admin', 'admin_area', lambda app, acc, h, m, b: team(app)),
    ('POST', r'^/api/manage/team$', 'admin', 'admin_area', lambda app, acc, h, m, b: save_team(app, acc, b)),
    ('GET', r'^/api/manage/pending$', 'admin', 'admin_area', lambda app, acc, h, m, b: pending(app, acc)),
    ('POST', r'^/api/manage/pending/approve$', 'admin', 'admin_area', lambda app, acc, h, m, b: approve_pending(app, acc, b.get('rows'))),
    ('POST', r'^/api/manage/pending/([0-9]{1,12})/(approve|reject|edit)$', 'admin', 'admin_area',
     lambda app, acc, h, m, b: pending(app, acc, int(m.group(1)), m.group(2), b)),
    ('POST', r'^/api/manage/listings/import-files$', 'admin', 'admin_area', lambda app, acc, h, m, b: api.answer_import(app, by(acc))),
    ('POST', r'^/api/manage/input/preview$', 'editor', 'input', lambda app, acc, h, m, b: input_preview(app, acc, b)),
    ('POST', r'^/api/manage/input/check$', 'editor', 'input', lambda app, acc, h, m, b: input_check(app, acc, b)),
    ('POST', r'^/api/manage/input/import$', 'editor', 'input', lambda app, acc, h, m, b: input_import(app, acc, b)),
]


def sign_out_everyone(app, acc, h):
    n = app.store.end_every_session(api.session_token(h), by(acc))
    return 200, {'ok': True, 'message': 'Everyone is signed out on every device (%s ended). Only this browser stays signed in.' % (
        '1 session' if n == 1 else '%d sessions' % n)}


def rebuild_now(app, acc):
    ok, msg = app.rebuild(anew=True)
    app.store.log('site-rebuilt', by=by(acc), ok=bool(ok))
    if not ok:
        return 200, {'ok': False, 'message': msg}
    left = len(app.build_state()['left_out'])
    return 200, {'ok': True, 'message': 'The site was rebuilt from the newest records.' + (
        ' %s left out or shown without a part: see the note at the top.' % ('1 record was' if left == 1 else '%d records were' % left) if left else '')}


def change_account(app, acc, m, body):
    aid, act = m.groups()
    if aid == acc['id'] and act in ('suspend', 'role', 'two-step-off'):
        return 409, {'error': 'Ask another admin to change your own account.'}
    return AD.account_action(app, aid, act, body, by(acc))


def stats_csv(app):
    if not T.is_on(app):
        return 404, {'error': 'Statistics are switched off.'}
    data = T.csv_export(app.store, T.now_utc().date() - datetime.timedelta(days=365)).encode('utf-8')
    raise api.Raw('text/csv; charset=utf-8', data, 'altiora-statistics.csv')


ON = {'admin_area': admin_area_on, 'input': input_on, 'two_step': two_step_on}


def route(app, h, method, path, body):
    if path.startswith('/api/drafts'):
        if not drafts_on(app):
            return 404, {'error': 'Not found.'}
        return drafts(app, h, method, path, body)
    for meth, pattern, role, module, fn in ROUTES:
        m = re.match(pattern, path)
        if m and meth == method:
            if not ON[module](app):
                return 404, {'error': 'Not found.'}
            acc = need(app, h, role)
            return fn(app, acc, h, m, body)
    return 404, {'error': 'Not found.'}
