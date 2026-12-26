"""Small helpers shared by the generator, the forms server and the editor tools."""
import datetime, html, json, os, re, unicodedata, urllib.parse

try:
    from zoneinfo import ZoneInfo
except ImportError:  # Python < 3.9
    ZoneInfo = None


def h(value):
    """Escape text for HTML (attributes and content)."""
    return html.escape('' if value is None else str(value), quote=True)


def load_json(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def dump_json(path, data):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(tmp, path)


def js_json(data):
    """JSON that is safe to place inside a <script> element."""
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


DIGITS = {ord(c): str(i % 10) for i, c in enumerate('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹')}


def western(text):
    return ('' if text is None else str(text)).translate(DIGITS)


def same_name(name):
    return ' '.join(unicodedata.normalize('NFKC', str(name or '')).casefold().split())


SLUG_RE = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')


def slug(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:70].strip('-')


def is_slug(s):
    return isinstance(s, str) and bool(SLUG_RE.fullmatch(s)) and len(s) <= 80


NOT_IN_A_HOST = re.compile(r'[\x00-\x20#%/:<>?@\[\\\]^|\x7f]')


def web_host(url):
    try:
        u = urllib.parse.urlsplit(url)
        host = unicodedata.normalize('NFKC', u.hostname or '').lower()
        return '' if u.port == 0 or NOT_IN_A_HOST.search(host) else host
    except ValueError:
        return ''


def today(value=None):
    if value:
        return datetime.date.fromisoformat(value)
    return datetime.date.today()


def parse_date(s):
    if not s:
        return None
    try:
        return datetime.date.fromisoformat(s)
    except (TypeError, ValueError):
        return None


def deadline_instant(deadline):
    """The deadline as an aware UTC datetime, or None when the date or time zone is not known."""
    if not deadline or not deadline.get('date') or not deadline.get('tz') or ZoneInfo is None:
        return None
    d = parse_date(deadline['date'])
    if not d:
        return None
    hh, mm = 23, 59
    if deadline.get('time'):
        try:
            hh, mm = [int(x) for x in deadline['time'].split(':')[:2]]
        except ValueError:
            pass
    try:
        tz = ZoneInfo(deadline['tz'])
    except Exception:
        return None
    try:
        return datetime.datetime(d.year, d.month, d.day, hh, mm, tzinfo=tz).astimezone(datetime.timezone.utc)
    except (ValueError, OverflowError):
        return None


def human_date(d):
    if isinstance(d, str):
        d = parse_date(d)
    if not d:
        return ''
    return '%d %s %d' % (d.day, d.strftime('%B'), d.year)
