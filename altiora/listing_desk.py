"""What editors and members see of a listing before it is on the site: the page as visitors will see it, with every value marked so
it can be edited where it stands, what is missing, what blocks it, and the list of every listing for the admin area."""
import datetime

from . import api
from . import importer as M
from . import listing_fields as F
from . import pages as P
from . import records as R
from . import safety as S
from .shapes import OPPORTUNITY, storable, typed
from .site import listing_context
from .util import h

EMPTY = {'id': 'new', 'title': '', 'summary': '', 'type': 'programme', 'apply_url': '', 'source_url': ''}


def context(app):
    return listing_context(app.content, app.preview)


def drawable(record, ctx):
    rec = typed(record, OPPORTUNITY)[0] or {}
    rec = dict(EMPTY, **{k: v for k, v in rec.items() if v is not None or k not in EMPTY})
    pick = lambda block, key, allowed, other: dict(block or {}, **{key: (block or {}).get(key) if (block or {}).get(key) in allowed else other})
    rec['provider'] = dict({'name': '', 'url': None}, **(rec.get('provider') or {}))
    if rec['type'] not in R.TYPE_LABEL:
        rec['type'] = EMPTY['type']
    rec['costs'] = {k: pick((rec.get('costs') or {}).get(k), 'status', ('none', 'required', 'unknown', 'covered', 'not-applicable'), 'unknown') for k in R.COST_KEYS}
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
    rec['derived'] = R.derive(rec, ctx['today'], ctx['now'])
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
    return P.listing_head(ctx, rec, show=show) + P.listing_body(ctx, rec, show), missing


def problems_of(app, record, cmap):
    found = R.validate_opportunity(record, cmap)
    return [{'part': F.part_of(p), 'text': M.plain(p)} for p in found]


def closed(record):
    return R.derive(record, api.today())['status'] == 'closed'


def view(app, record, ctx=None, marks=False):
    ctx = ctx or context(app)
    html, missing = draw(ctx, record, marks)
    return {'html': html, 'missing': missing, 'problems': problems_of(app, record, ctx['cmap']), 'flags': S.listing_flags(typed(record, OPPORTUNITY)[0] or {}),
            'closed': closed(record)}


def may_edit(row, acc):
    return row['status'] != 'archived' and (row['added_by'] == api.by(acc) or api.is_editor(acc))


def page(app, acc, lid):
    row = app.store.get_listing(lid)
    if not row or (row['status'] == 'archived' and row['added_by'] != api.by(acc) and not api.is_editor(acc)):
        return 404, {'error': 'No such listing.'}
    names = Names(app)
    edit = may_edit(row, acc)
    out = dict(view(app, row['record'], marks=edit), listing=state(app, row, names), editable=edit, editor=api.is_editor(acc))
    if not edit and not api.is_editor(acc):
        out['listing']['record'] = R.public(row['record'])
    return 200, out


def preview(app, acc, body):
    record = body.get('record')
    if not isinstance(record, dict) or not storable(record) or len(str(record)) > 60000:
        return 422, {'error': 'This listing holds something that cannot be shown. Undo your last change.'}
    record = {k: v for k, v in record.items() if not str(k).startswith('_')}
    return 200, view(app, record, marks=True)


class Names:
    def __init__(self, app):
        self.cards = {c['id']: c['name'] for c in app.cards()}

    def of(self, by):
        if (by or '').startswith('account:'):
            mid = by.split(':', 1)[1]
            return self.cards.get(mid, mid)
        return {'import from content/opportunities': 'the listing files', 'daily check': 'the daily check', '': 'someone'}.get(by or '', by)


def state(app, row, names, when=None):
    when = when or datetime.datetime.now(datetime.timezone.utc)
    rec = row['record']
    st = R.status_at(rec, when)
    dated = R.deadline_instant((rec.get('dates') or {}).get('deadline'))
    return dict(row, added_by_name=names.of(row['added_by']), held_by_name=names.of(row['held_by']) if row['held_by'] else None,
                deadline_text=R.deadline_words(rec) if dated else '',
                deadline_state='closed' if st == 'closed' else 'soon' if R.closing_soon(rec, when) else st)


def everything(app):
    ctx, names = context(app), Names(app)
    left_out = {x['record'].split('/', 1)[1] for x in app.build_state()['left_out'] if x['record'].startswith('opportunities/')}
    rows = []
    for row in app.store.listings():
        if row['status'] == 'archived':
            continue
        s = state(app, row, names, ctx['now'])
        _, missing = draw(ctx, row['record'])
        where = ('held' if row['held_by'] else 'closed' if s['deadline_state'] == 'closed' else 'missing' if row['status'] == 'published' and row['id'] in left_out
                 else 'live' if row['status'] == 'published' else 'waiting')
        rows.append({k: s[k] for k in ('id', 'version', 'note', 'next_check_by', 'updated', 'added_by_name', 'held_by_name', 'held_reason',
                                       'deadline_text', 'deadline_state')} | {
            'title': row['record'].get('title') or row['id'], 'state': where, 'missing': len(missing),
            'problems': len(R.validate_opportunity(row['record'], ctx['cmap']))})
    known = app.store.taken_listing_ids()
    return 200, {'listings': sorted(rows, key=lambda r: r['title'].casefold()), 'only_in_files': len(api.file_ids(app) - known)}
