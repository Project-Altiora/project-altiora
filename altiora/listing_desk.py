"""What editors and members see of a listing before it is on the site: the page as visitors will see it, with every value marked so
it can be edited where it stands, what is missing, what blocks it, and the list of every listing for the admin area."""
import datetime

from . import api
from . import importer as M
from . import listing_fields as F
from . import pages as P
from . import records as R
from . import safety as S
from .profile_desk import Names
from .shapes import OPPORTUNITY, storable, typed
from .site import listing_context, on
from .util import h

EMPTY = {'id': 'new', 'title': '', 'summary': '', 'type': 'programme', 'apply_url': '', 'source_url': ''}


def context(app):
    return listing_context(app.content, app.preview)


def more_costs(ctx):
    return on(ctx, 'student-costs')


def drawable(record, ctx):
    rec = typed(record, OPPORTUNITY)[0] or {}
    rec = dict(EMPTY, **{k: v for k, v in rec.items() if v is not None or k not in EMPTY})
    pick = lambda block, key, allowed, other: dict(block or {}, **{key: (block or {}).get(key) if (block or {}).get(key) in allowed else other})
    rec['provider'] = dict({'name': '', 'url': None}, **(rec.get('provider') or {}))
    if rec['type'] not in R.TYPE_LABEL:
        rec['type'] = EMPTY['type']
    costs = rec.get('costs') or {}
    rec['costs'] = {k: pick(costs.get(k), 'status', R.COST_STATUSES, 'unknown') for k in R.COST_KEYS + [k for k in R.MORE_COSTS if costs.get(k)]}
    rec['funding'] = pick(rec.get('funding'), 'type', ('none', 'partial', 'full', 'unknown'), 'unknown')
    rec['fee_waiver'] = pick(rec.get('fee_waiver'), 'available', ('yes', 'conditional', 'no', 'unknown', 'not-applicable'), 'unknown')
    dates = dict(rec.get('dates') or {})
    dl = dates.get('deadline')
    if dl and R.deadline_instant(dl) is None:
        dates['deadline'] = None
    for k in ('opens', 'starts', 'ends'):
        if dates.get(k) and not R.parse_date(dates[k]):
            dates[k] = None
    rec['dates'] = dates
    if rec['type'] == 'volunteering' and not rec.get('volunteer'):
        rec['volunteer'] = {'role': None}
    rec['derived'] = R.derive(rec, ctx['today'], ctx['now'], more_costs(ctx))
    rec.pop('in_review', None)
    return rec


def draw(ctx, record, marks=False):
    """(html, missing): the page's own html, and the keys of the values it shows as not stated."""
    missing = []

    def show(key, value, gone=False):
        if gone:
            missing.append(key)
        if not marks or key not in F.PARTS and key != 'next_check_by':
            return value
        return '<span class="lp" data-part="%s"%s>%s%s</span>' % (
            h(key), ' data-missing' if gone else '', value, ' <b class="lp-gap">Missing</b>' if gone else '')
    rec = drawable(record, ctx)
    html = P.listing_head(ctx, rec, show=show) + P.listing_body(ctx, rec, show)
    for there, here in (('<h1 ', '<h1 aria-level="2" '), ('<h2', '<h2 aria-level="3"'), ('href="../../', 'href="/'), (' href="deadline.ics" download', '')):
        html = html.replace(there, here)
    return html, missing


def problems_of(record, ctx):
    found = R.validate_opportunity(record, ctx['cmap'])
    return [{'part': F.part_of(p, more_costs(ctx)), 'text': M.plain(p)} for p in found]


def closed(record):
    return R.derive(record, api.today())['status'] == 'closed'


def view(app, record, ctx=None, marks=False):
    ctx = ctx or context(app)
    html, missing = draw(ctx, record, marks)
    return {'html': html, 'missing': missing, 'problems': problems_of(record, ctx), 'flags': S.listing_flags(typed(record, OPPORTUNITY)[0] or {}),
            'closed': closed(record)}


def may_edit(row, acc):
    return row['status'] != 'archived' and (row['added_by'] == api.by(acc) or api.is_editor(acc))


def page(app, acc, lid, marks=True):
    row = app.store.get_listing(lid)
    if not row or (row['status'] == 'archived' and row['added_by'] != api.by(acc) and not api.is_editor(acc)):
        return 404, {'error': 'No such listing.'}
    names, ctx = Names(app), context(app)
    edit = may_edit(row, acc)
    out = dict(view(app, row['record'], ctx, edit and marks), listing=state(app, row, names), editable=edit, editor=api.is_editor(acc))
    if edit and marks:
        out['fields'] = F.for_page(more_costs(ctx))
    out['listing'] = for_reader(out['listing'], acc)
    return 200, out


def for_reader(row, acc):
    return row if api.is_editor(acc) or row['added_by'] == api.by(acc) else dict(row, record=R.public(row['record']))


def preview(app, acc, body):
    record = body.get('record')
    if not isinstance(record, dict) or not storable(record) or len(str(record)) > 60000:
        return 422, {'error': 'This listing holds something that cannot be shown. Undo your last change.'}
    record = {k: v for k, v in record.items() if not str(k).startswith('_')}
    return 200, dict(view(app, record, marks=body.get('marks') is not False), editor=api.is_editor(acc))


def state(app, row, names, when=None):
    when = when or datetime.datetime.now(datetime.timezone.utc)
    rec = row['record']
    st = R.status_at(rec, when)
    dated = R.deadline_instant((rec.get('dates') or {}).get('deadline'))
    where = ('archived' if row['status'] == 'archived' else 'held' if row['held_by'] else 'closed' if st == 'closed'
             else 'live' if row['status'] == 'published' else 'waiting')
    return dict(row, state=where, added_by_name=names.of(row['added_by']), held_by_name=names.of(row['held_by']) if row['held_by'] else None,
                deadline_text=R.deadline_words(rec) if dated else '',
                deadline_state='closed' if st == 'closed' else 'soon' if R.closing_soon(rec, when) else st)


def own(app, acc):
    names = Names(app)
    return [state(app, x, names) for x in app.store.listings(added_by=api.by(acc))]


def skipped(app):
    out = {}
    for x in app.build_state()['left_out']:
        kind, _, rid = x['record'].partition('/')
        if kind == 'opportunities':
            out.setdefault(rid, []).append(M.plain(x['why']))
    return out


def left_out(app, acc):
    why, rows = skipped(app), []
    for row in app.store.listings(status='published') if why else []:
        if row['id'] in why and (api.is_editor(acc) or row['added_by'] == api.by(acc)):
            rows.append({'id': row['id'], 'title': row['record'].get('title') or row['id'], 'why': why[row['id']]})
    return rows


def everything(app):
    ctx, names = context(app), Names(app)
    gone = skipped(app)
    rows = []
    for row in app.store.listings():
        if row['status'] == 'archived':
            continue
        s = state(app, row, names, ctx['now'])
        _, missing = draw(ctx, row['record'])
        rows.append({k: s[k] for k in ('id', 'version', 'state', 'note', 'next_check_by', 'updated', 'added_by_name', 'held_by_name', 'held_reason',
                                       'deadline_text', 'deadline_state')} | {
            'title': row['record'].get('title') or row['id'], 'missing': len(missing), 'left_out': gone.get(row['id'], []) if row['status'] == 'published' else [],
            'problems': len(R.validate_opportunity(row['record'], ctx['cmap']))})
    known = app.store.taken_listing_ids()
    return 200, {'listings': sorted(rows, key=lambda r: r['title'].casefold()), 'only_in_files': len(api.file_ids(app) - known)}
