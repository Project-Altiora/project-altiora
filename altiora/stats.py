import csv
import datetime
import io
import json
import os
import queue
import re
import sys
import threading
import time
import urllib.parse

from . import records as R

RAW_DAYS = 14
MAX_BODY = 16_000
PER_CONNECTION_HOUR = 600
BOT_RE = re.compile(r'bot\b|bot/|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|'
                    r'headless|phantom|lighthouse|pagespeed|curl|wget|python|httpclient|java/|go-http|okhttp|axios|'
                    r'node-fetch|scrapy|monitor|uptime|pingdom|validator|feed|archiver', re.I)
SLUG = re.compile(r'^[a-z0-9][a-z0-9-]{0,80}$')
HOST = re.compile(r'^(?=.{3,80}$)[a-z0-9-]+(\.[a-z0-9-]+)+$')
IPV4 = re.compile(r'^\d+\.\d+\.\d+\.\d+$')
VIEWS = ('health', 'knowledge', 'opportunity', 'explore', 'team', 'start')
FILTERS = ('q', 'live', 'age', 'where', 'type', 'cost', 'open', 'sort')
COSTS = ('free', 'noappfee', 'waiver', 'funded')
WHERE = ('', 'online', 'near')
LINK_KINDS = ('linkedin', 'github', 'instagram', 'website')
METRICS = ('ttfb', 'fcp', 'lcp', 'load', 'inp', 'cls')
FORMS = ('member-profile', 'feedback', 'suggest-listing', 'setup', 'sign-in', 'profile-edit', 'picture', 'listing',
         'report', 'contact')
STEPS = ('opened', 'started', 'sent', 'accepted', 'rejected', 'approved', 'not-approved', 'live', 'waiting', 'published',
         'verified', 'signed-in')
REASONS = ('', 'fields', 'consent', 'rate', 'link-missing', 'link-unknown', 'link-revoked', 'link-expired', 'link-used',
           'spam', 'stale', 'too-fast', 'wrong', 'locked', 'needs-code', 'wrong-code', 'password', 'image', 'problems',
           'duplicate', 'conflict', 'flagged', 'closed', 'not-found', 'busy', 'error', 'off', 'screening')
BUCKETS = (25, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000,
           15000, 20000, 30000, 60000)
CLS_BUCKETS = (0, 10, 25, 50, 100, 150, 250, 500, 1000, 2000, 5000)
API_WORDS = {'api', 'forms', 'profile', 'email', 'report', 'account', 'setup', 'sign-in', 'sign-out', 'me', 'password',
             'two-step', 'start', 'confirm', 'off', 'photo', 'listings', 'mine', 'queue', 'verify', 'editor', 'profiles',
             'hide', 'show', 'restore', 'history', 'archive', 'submissions', 'approve', 'reject', 'delete', 'file',
             'reports', 'close', 'admin', 'accounts', 'setup-link', 'suspend', 'role', 'two-step-off', 'import-files',
             'import-ai', 'invites', 'revoke', 'stats', 'csv', 'inbox', 'read', 'contact', 'contacts', 'release', 'drop',
             'photo_full', 'photo_small', 'reply-email', 'settings', 'contact-settings', ''}
ACCOUNT_PAGES = ('/account/', '/account/setup/', '/account/listings/', '/account/editor/', '/account/inbox/')


def one_of(options):
    def check(v):
        if v not in options:
            raise ValueError
        return v
    return check


def some_of(options):
    def check(v):
        if not isinstance(v, list) or len(v) > len(options) or any(x not in options for x in v):
            raise ValueError
        return sorted(set(v))
    return check


def slug(v):
    if not isinstance(v, str) or not SLUG.match(v):
        raise ValueError
    return v


def boolean(v):
    if not isinstance(v, bool):
        raise ValueError
    return v


def country(v):
    if v == '' or v == 'other' or (isinstance(v, str) and re.match(r'^[A-Z]{2}$', v)):
        return v
    raise ValueError


def site_name(v):
    if not isinstance(v, str):
        raise ValueError
    v = v.lower().strip()
    if v.startswith('www.'):
        v = v[4:]
    if v == '':
        return ''
    if IPV4.match(v) or ':' in v:
        return 'ip-address'
    if not HOST.match(v):
        raise ValueError
    return v


def clean_message(v):
    if not isinstance(v, str):
        raise ValueError
    v = re.sub(r'https?://\S+', '<url>', v)
    v = re.sub(r'\S+@\S+', '<email>', v)
    v = re.sub(r'\d{4,}', '#', v)
    v = re.sub(r'["\'`][^"\'`]{0,80}["\'`]', '"…"', v)
    return ' '.join(v.split())[:160]


def clean_where(v):
    if not isinstance(v, str):
        raise ValueError
    m = re.match(r'^(/[a-z0-9./_-]{0,100})?:(\d{1,7}):(\d{1,7})$', v)
    if v == '':
        return ''
    if not m:
        return 'elsewhere'
    return v


CLIENT = {
    'view': {'ref': site_name},
    'home_view': {'view': one_of(VIEWS)},
    'search': {'zero': boolean, 'filters': some_of(FILTERS), 'types': some_of(tuple(R.OPP_TYPES)), 'costs': some_of(COSTS),
               'live': country, 'where': one_of(WHERE)},
    'help_country': {'country': country},
    'help_need': {'need': one_of(tuple(R.NEEDS))},
    'help_out': {'country': country, 'need': one_of(tuple(R.NEEDS) + ('',)), 'how': one_of(('web', 'phone'))},
    'form': {'form': one_of(FORMS), 'step': one_of(('started',))},
    'profile_view': {'member': slug},
    'member_link': {'member': slug, 'kind': one_of(LINK_KINDS)},
    'apply': {'listing': slug},
    'open_listing': {'listing': slug},
    'outbound': {'site': site_name},
    'start_path': {'to': str},
    'error': {'msg': clean_message, 'where': clean_where},
    'perf': {'metric': one_of(METRICS)},
}
SERVER = {
    'form': {'form': one_of(FORMS), 'step': one_of(STEPS), 'reason': one_of(REASONS)},
    'email_shown': {'member': slug},
    'http': {'status': int},
    'view': {},
}
VALUE_KINDS = {'search', 'perf'}
MEMBER_KINDS = {'profile_view', 'member_link', 'email_shown'}
LISTING_KINDS = {'apply', 'open_listing'}


def bucket(v, metric=None):
    edges = CLS_BUCKETS if metric == 'cls' else BUCKETS
    v = max(0, int(v))
    for e in edges:
        if v <= e:
            return e
    return edges[-1] + 1


def now_utc():
    return datetime.datetime.now(datetime.timezone.utc)


class Recorder:
    def __init__(self, app):
        self.app = app
        self.q = queue.Queue(maxsize=5000)
        self.dropped = 0
        self.failed = 0
        self.last_error = 0.0
        self.viewers = {}
        self.thread = threading.Thread(target=self.run, daemon=True)
        self.thread.start()

    def put(self, row, token=None):
        try:
            self.q.put_nowait((row, token))
        except queue.Full:
            self.dropped += 1

    def flush(self, timeout=10):
        end = time.time() + timeout
        while self.q.unfinished_tasks and time.time() < end:
            time.sleep(0.02)

    def viewer(self, token):
        if not token:
            return None
        hit = self.viewers.get(token)
        if hit and hit[0] > time.time():
            return hit[1]
        v = self.app.store.stats_viewer(token)
        if len(self.viewers) > 2000:
            self.viewers.clear()
        self.viewers[token] = (time.time() + 60, v)
        return v

    def keep(self, row, token):
        v = self.viewer(token)
        if not v:
            return True
        if v['role'] in ('editor', 'admin'):
            return False
        d = row['dims']
        if row['kind'] in MEMBER_KINDS and d.get('member') == v['member']:
            return False
        listing = d.get('listing') or listing_of_page(row['page'])
        if listing and listing in v['listings']:
            return False
        return True

    def run(self):
        while True:
            batch = [self.q.get()]
            while len(batch) < 200:
                try:
                    batch.append(self.q.get_nowait())
                except queue.Empty:
                    break
            try:
                rows = [r for r, t in batch if self.keep(r, t)]
                self.app.store.stats_insert(rows)
            except Exception as e:
                self.failed += len(batch)
                if time.time() - self.last_error > 60:
                    self.last_error = time.time()
                    sys.stderr.write('statistics not saved: %s\n' % type(e).__name__)
            finally:
                for _ in batch:
                    self.q.task_done()


def listing_of_page(page):
    m = re.match(r'^/opportunities/([a-z0-9-]+)/$', page or '')
    return m.group(1) if m else None


def manifest_get(site, key):
    p = os.path.join(site, '.altiora-build.json')
    try:
        with open(p, encoding='utf-8') as f:
            return bool(json.load(f).get(key))
    except (OSError, ValueError):
        return False


def manifest_flag(site):
    return manifest_get(site, 'analytics')


def is_on(app):
    return bool(app.store and getattr(app.store, 'kind', '') == 'database' and manifest_flag(app.site))


def recorder(app):
    with app.stats_lock:
        if app.stats is None:
            app.stats = Recorder(app)
        return app.stats


def page_of(app, path):
    path = urllib.parse.urlsplit(str(path or '')).path
    if not path.startswith('/') or '..' in path or len(path) > 120:
        return None
    if path in ACCOUNT_PAGES or path == '/admin/':
        return path
    if path == '/':
        return '/'
    rel = path.lstrip('/')
    if rel.endswith('/') and rel + 'index.html' in app.allowed_files():
        return path
    return None


def route_of(app, path):
    path = urllib.parse.urlsplit(str(path or '')).path
    if path.startswith('/api/'):
        return '/'.join(p if p in API_WORDS else ':id' for p in path.split('/'))[:120]
    return page_of(app, path) or page_of(app, path + '/') or 'unknown'


def visitor_ok(h):
    if h.headers.get('Sec-GPC', '').strip() == '1':
        return False
    ua = h.headers.get('User-Agent', '')
    return bool(ua) and not BOT_RE.search(ua)


def session(h):
    from .api import session_token
    return session_token(h)


def stamp():
    t = now_utc()
    return t.date(), t.hour


def make_row(kind, page, dims, device='', ref='', value=None):
    day, hour = stamp()
    return {'day': day, 'hour': hour, 'kind': kind, 'page': page or '', 'device': device, 'ref': ref, 'dims': dims, 'value': value}


def clean_dims(spec, dims):
    out = {}
    for k, v in (dims or {}).items():
        if k not in spec:
            raise ValueError(k)
        out[k] = spec[k](v)
    return out


def client_event(app, e):
    if not isinstance(e, dict):
        return None
    kind = e.get('kind')
    spec = CLIENT.get(kind)
    page = page_of(app, e.get('page'))
    if spec is None or page is None:
        return None
    dims = e.get('dims') or {}
    if not isinstance(dims, dict):
        return None
    counted_only = page.startswith('/account/') or page == '/admin/'
    if counted_only:
        return make_row('view', page, {}) if kind == 'view' else None
    try:
        dims = clean_dims(spec, dims)
    except (ValueError, TypeError):
        return None
    if kind == 'start_path':
        to = page_of(app, dims.get('to'))
        if not to or to.startswith('/account/'):
            return None
        dims['to'] = to
    ref = dims.pop('ref', '') if kind == 'view' else ''
    device = e.get('device') if e.get('device') in ('phone', 'tablet', 'desktop') else ''
    value = None
    if kind in VALUE_KINDS:
        v = e.get('value')
        if not isinstance(v, (int, float)) or v != v or v < 0 or v > 10_000_000:
            return None
        value = bucket(v, dims.get('metric')) if kind == 'perf' else min(int(v), 1000)
    return make_row(kind, page, dims, device=device, ref=ref, value=value)


def collect(app, h):
    try:
        n = int(h.headers.get('Content-Length') or 0)
    except ValueError:
        n = 0
    if n > MAX_BODY:
        h.close_connection = True
        return
    raw = h.rfile.read(n) if n else b''
    if not is_on(app) or not visitor_ok(h):
        return
    origin = h.headers.get('Origin')
    if origin:
        host = (h.headers.get('X-Forwarded-Host') if app.trust_proxy else None) or h.headers.get('Host', '')
        if urllib.parse.urlsplit(origin).netloc != host:
            return
    if not app.limits.allow('stats:' + app.ip_key(h), PER_CONNECTION_HOUR):
        return
    try:
        body = json.loads(raw or b'null')
    except ValueError:
        return
    events = body.get('events') if isinstance(body, dict) else None
    if not isinstance(events, list):
        return
    rec = recorder(app)
    token = session(h)
    for e in events[:30]:
        row = client_event(app, e)
        if row:
            rec.put(row, token)


def server_event(app, h, kind, page='', visitor=True, **dims):
    try:
        if not is_on(app):
            return
        if visitor and h is not None and not visitor_ok(h):
            return
        row = make_row(kind, page, clean_dims(SERVER[kind], dims))
        recorder(app).put(row, session(h) if (visitor and h is not None) else None)
    except Exception as e:
        sys.stderr.write('statistics skipped: %s\n' % type(e).__name__)


def form_step(app, h, form, step, reason='', visitor=True):
    server_event(app, h, 'form', visitor=visitor, form=form, step=step, reason=reason)


def http_error(app, h, code):
    if code < 400 or h.command == 'HEAD':
        return
    path = urllib.parse.urlsplit(h.path).path
    if path == '/api/stats':
        return
    server_event(app, h, 'http', page=route_of(app, path), status=int(code))


def daily(app):
    if not is_on(app):
        return 0, 0
    today = now_utc().date()
    rolled = app.store.stats_rollup(today)
    purged = app.store.stats_purge(today, RAW_DAYS)
    return rolled, purged


def week_of(d):
    return (d - datetime.timedelta(days=d.weekday())).isoformat()


def percentile(hist, p):
    total = sum(hist.values())
    if not total:
        return None
    need, seen = total * p, 0
    for v in sorted(hist):
        seen += hist[v]
        if seen >= need:
            return v
    return max(hist)


def top(counter, n=20):
    return [list(k) + [c] if isinstance(k, tuple) else [k, c] for k, c in sorted(counter.items(), key=lambda x: (-x[1], str(x[0])))[:n]]


def dashboard(store, today=None):
    today = today or now_utc().date()
    since = today - datetime.timedelta(days=365)
    rows = store.stats_rows(since)
    d30 = today - datetime.timedelta(days=29)
    d7 = today - datetime.timedelta(days=6)
    by_day, by_week, by_month = {}, {}, {}
    pages, refs, devices, home, funnels, errors, http, opened, applied = ({} for _ in range(9))
    help_c, help_out, start, outbound, filters = {}, {}, {}, {}, {}
    searches = {}
    perf = {}
    totals = {'today': 0, 'last_7_days': 0, 'last_30_days': 0}
    for r in rows:
        day, kind, n, dims = r['day'], r['kind'], r['count'], r['dims'] or {}
        recent = day >= d30
        if kind == 'view':
            by_day[day.isoformat()] = by_day.get(day.isoformat(), 0) + n
            by_week[week_of(day)] = by_week.get(week_of(day), 0) + n
            by_month[day.isoformat()[:7]] = by_month.get(day.isoformat()[:7], 0) + n
            totals['today'] += n if day == today else 0
            totals['last_7_days'] += n if day >= d7 else 0
            totals['last_30_days'] += n if recent else 0
            if recent:
                pages[r['page']] = pages.get(r['page'], 0) + n
                if r['ref']:
                    refs[r['ref']] = refs.get(r['ref'], 0) + n
                if r['device']:
                    devices[r['device']] = devices.get(r['device'], 0) + n
        if not recent:
            continue
        if kind == 'home_view':
            home[dims.get('view')] = home.get(dims.get('view'), 0) + n
        elif kind == 'form':
            k = (dims.get('form'), dims.get('step'), dims.get('reason', ''))
            funnels[k] = funnels.get(k, 0) + n
        elif kind == 'search':
            s = searches.setdefault(r['page'], {'searches': 0, 'zero': 0})
            s['searches'] += n
            s['zero'] += n if dims.get('zero') else 0
            for f in dims.get('filters') or []:
                filters[f] = filters.get(f, 0) + n
        elif kind == 'open_listing':
            opened[dims.get('listing')] = opened.get(dims.get('listing'), 0) + n
        elif kind == 'apply':
            applied[dims.get('listing')] = applied.get(dims.get('listing'), 0) + n
        elif kind == 'help_country':
            help_c[dims.get('country')] = help_c.get(dims.get('country'), 0) + n
        elif kind == 'help_out':
            k = (dims.get('country'), dims.get('how'))
            help_out[k] = help_out.get(k, 0) + n
        elif kind == 'start_path':
            k = (r['page'], dims.get('to'))
            start[k] = start.get(k, 0) + n
        elif kind == 'outbound':
            outbound[dims.get('site')] = outbound.get(dims.get('site'), 0) + n
        elif kind == 'error':
            k = (r['page'], dims.get('msg'), dims.get('where'))
            errors[k] = errors.get(k, 0) + n
        elif kind == 'http':
            k = (r['page'], dims.get('status'))
            http[k] = http.get(k, 0) + n
        elif kind == 'perf':
            k = (r['page'], r['device'], dims.get('metric'))
            hist = perf.setdefault(k, {})
            hist[r['value']] = hist.get(r['value'], 0) + n
    days = [(today - datetime.timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    weeks = sorted({week_of(today - datetime.timedelta(weeks=i)) for i in range(12)})
    months = []
    y, m = today.year, today.month
    for _ in range(12):
        months.append('%04d-%02d' % (y, m))
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return {
        'today': today.isoformat(), 'totals': totals,
        'by_day': [[d, by_day.get(d, 0)] for d in days],
        'by_week': [[w, by_week.get(w, 0)] for w in weeks],
        'by_month': [[mo, by_month.get(mo, 0)] for mo in reversed(months)],
        'pages': top(pages, 30), 'referrers': top(refs), 'devices': top(devices), 'home_views': top(home),
        'funnels': sorted([list(k) + [c] for k, c in funnels.items()], key=lambda x: (x[0], STEPS.index(x[1]) if x[1] in STEPS else 99, x[2])),
        'searches': [[p, s['searches'], s['zero']] for p, s in sorted(searches.items())],
        'filters': top(filters), 'opened': top(opened), 'applied': top(applied), 'help_countries': top(help_c),
        'help_out': top(help_out), 'start_paths': top(start), 'outbound': top(outbound), 'errors': top(errors),
        'http': top(http, 30),
        'performance': sorted([[p, dv, mt, percentile(hst, .5), percentile(hst, .75), sum(hst.values())]
                               for (p, dv, mt), hst in perf.items()]),
    }


def csv_export(store, since):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(['day', 'kind', 'page', 'device', 'referrer', 'details', 'value', 'count'])
    for r in sorted(store.stats_rows(since), key=lambda r: (r['day'], r['kind'], r['page'])):
        w.writerow([r['day'].isoformat(), r['kind'], r['page'], r['device'], r['ref'],
                    json.dumps(r['dims'] or {}, sort_keys=True, ensure_ascii=False), '' if r['value'] is None else r['value'], r['count']])
    return out.getvalue()


def member_numbers(store, member_id, account_id, today=None, weeks=12):
    today = today or now_utc().date()
    since = today - datetime.timedelta(weeks=weeks)
    owners = store.stats_listing_owners()
    mine = sorted(l for l, by in owners.items() if by == 'account:%s' % account_id)
    rows = store.stats_rows(since, kinds=['profile_view', 'member_link', 'email_shown', 'view', 'apply', 'open_listing'])
    week_list = [week_of(today - datetime.timedelta(weeks=i)) for i in range(weeks - 1, -1, -1)]
    views = dict.fromkeys(week_list, 0)
    shown = dict.fromkeys(week_list, 0)
    links = {}
    listings = {l: {'id': l, 'views': 0, 'opened': 0, 'apply': 0} for l in mine}
    for r in rows:
        dims, n, wk = r['dims'] or {}, r['count'], week_of(r['day'])
        if r['kind'] in MEMBER_KINDS and dims.get('member') != member_id:
            continue
        if r['kind'] == 'profile_view' and wk in views:
            views[wk] += n
        elif r['kind'] == 'email_shown' and wk in shown:
            shown[wk] += n
        elif r['kind'] == 'member_link':
            links[dims.get('kind')] = links.get(dims.get('kind'), 0) + n
        elif r['kind'] == 'view' and listing_of_page(r['page']) in listings:
            listings[listing_of_page(r['page'])]['views'] += n
        elif r['kind'] == 'apply' and dims.get('listing') in listings:
            listings[dims['listing']]['apply'] += n
        elif r['kind'] == 'open_listing' and dims.get('listing') in listings:
            listings[dims['listing']]['opened'] += n
    return {'weeks': [[w, views[w], shown[w]] for w in week_list], 'links': sorted(links.items()),
            'listings': list(listings.values())}
