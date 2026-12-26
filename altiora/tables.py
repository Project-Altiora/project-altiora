"""Reads the rows of an uploaded table for the Input button, with Python's standard library alone.

Only cell and text values are read. A cell that holds a formula is never evaluated and its saved result is not used:
it is reported, so the person types the value itself. Macros, embedded objects, pictures, comments and links to
other files are never opened or followed: only the one part of the file that holds the cells is read. Nothing here
writes the file anywhere.

The Google import is the one place the server fetches anything from outside (AGENTS.md): only Google's own export
address for a file shared as "anyone with the link", with no redirect off Google, a size limit and a time limit.
"""
import csv
import io
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

MAX_BYTES = 2_000_000
MAX_ROWS = 200
MAX_COLS = 60
MAX_CELL = 4000
MAX_UNZIPPED = 30_000_000
GOOGLE_TIMEOUT = 15
GOOGLE_HOSTS = ('docs.google.com',)
GOOGLE_CONTENT = '.googleusercontent.com'
KINDS = {'csv': 'CSV', 'xlsx': 'Excel (.xlsx)', 'ods': 'OpenDocument (.ods)', 'docx': 'Word (.docx)'}
FORMULA = 'holds a formula, so it was not read. Type the value itself.'
BROKEN = re.compile('[\x00\ud800-\udfff]')


class TableError(Exception):
    pass


def col_name(i):
    s = ''
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def col_index(ref):
    n = 0
    for ch in re.match(r'[A-Z]+', ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n - 1


def local(tag):
    return tag.rsplit('}', 1)[-1]


def safe_xml(data):
    head = data[:4096].lower()
    if b'<!doctype' in head or b'<!entity' in data.lower():
        raise TableError('The file holds settings this page does not read. Save it again from your spreadsheet app and upload it once more.')
    try:
        return ET.fromstring(data)
    except ET.ParseError:
        raise TableError('The file could not be read. Save it again and upload it once more.')


def open_zip(data):
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise TableError('The file could not be read. It may be damaged or not the kind its name says.')
    if sum(i.file_size for i in z.infolist()) > MAX_UNZIPPED:
        raise TableError('The file unpacks to more than this page reads. Remove pictures and other sheets, then try again.')
    return z


def part(z, name):
    try:
        info = z.getinfo(name)
    except KeyError:
        return None
    if info.file_size > MAX_UNZIPPED:
        raise TableError('The file is too large to read.')
    return z.read(info)


def text_of(value):
    return BROKEN.sub('', '' if value is None else str(value))


class Table:
    def __init__(self, kind):
        self.kind = kind
        self.cells = {}
        self.skipped = []

    def put(self, r, c, value):
        if r >= MAX_ROWS + 50 or c >= MAX_COLS:
            return
        value = text_of(value)
        if len(value) > MAX_CELL:
            value = value[:MAX_CELL]
            self.skipped.append((r, c, 'is longer than %d characters, so only the start was read.' % MAX_CELL))
        if value.strip():
            self.cells[(r, c)] = value

    def formula(self, r, c):
        if r < MAX_ROWS + 50 and c < MAX_COLS:
            self.skipped.append((r, c, FORMULA))

    def grid(self):
        used = sorted({r for r, _ in self.cells} | {r for r, _, _ in self.skipped})
        if not used:
            raise TableError('The file has no rows to read.')
        ncols = max([c for _, c in self.cells] + [c for _, c, _ in self.skipped]) + 1
        rows = [[self.cells.get((r, c), '') for c in range(ncols)] for r in used]
        notes = {}
        for r, c, why in self.skipped:
            notes.setdefault(used.index(r), []).append((c, why))
        header = rows[0]
        body = rows[1:]
        if len(body) > MAX_ROWS:
            raise TableError('The file has %d rows. This page reads at most %d at a time: split it into smaller files.' % (len(body), MAX_ROWS))
        return {'kind': self.kind, 'headers': [h.strip() for h in header],
                'rows': body, 'notes': {i - 1: v for i, v in notes.items() if i > 0},
                'header_notes': notes.get(0, [])}


def read_csv(data):
    try:
        text = data.decode('utf-16' if data.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
    except UnicodeDecodeError:
        raise TableError('The CSV file is not in UTF-8. In your spreadsheet app, save it as "CSV UTF-8" and upload it again.')
    sample = text[:5000]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=',;\t')
    except csv.Error:
        dialect = csv.excel
    t = Table('csv')
    try:
        for r, row in enumerate(csv.reader(io.StringIO(text), dialect)):
            if r > MAX_ROWS + 50:
                break
            for c, v in enumerate(row):
                t.put(r, c, v)
    except csv.Error:
        raise TableError('The CSV file could not be read. Save it again and upload it once more.')
    return t


def shared_strings(z):
    data = part(z, 'xl/sharedStrings.xml')
    if not data:
        return []
    out = []
    for si in safe_xml(data):
        if local(si.tag) != 'si':
            continue
        text = []
        for child in si:
            if local(child.tag) == 't':
                text.append(child.text or '')
            elif local(child.tag) == 'r':
                text.extend(x.text or '' for x in child if local(x.tag) == 't')
        out.append(''.join(text))
    return out


def first_sheet(z):
    wb = part(z, 'xl/workbook.xml')
    rels = part(z, 'xl/_rels/workbook.xml.rels')
    if wb and rels:
        rid = None
        for el in safe_xml(wb).iter():
            if local(el.tag) == 'sheet':
                rid = next((v for k, v in el.attrib.items() if local(k) == 'id'), None)
                break
        for el in safe_xml(rels).iter():
            if local(el.tag) == 'Relationship' and el.get('Id') == rid and el.get('TargetMode') != 'External':
                target = el.get('Target', '')
                path = target.lstrip('/') if target.startswith('/') else 'xl/' + target
                path = re.sub(r'[^/]+/\.\./', '', path)
                if path.startswith('xl/worksheets/') and part(z, path) is not None:
                    return path
    names = sorted(n for n in z.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', n))
    if not names:
        raise TableError('The workbook has no sheet to read.')
    return names[0]


def read_xlsx(data):
    z = open_zip(data)
    strings = shared_strings(z)
    t = Table('xlsx')
    sheet = safe_xml(part(z, first_sheet(z)))
    for row in sheet.iter():
        if local(row.tag) != 'row':
            continue
        r = int(row.get('r', '0') or 0) - 1
        for i, cell in enumerate(x for x in row if local(x.tag) == 'c'):
            ref = cell.get('r')
            c = col_index(ref) if ref else i
            rr = int(re.sub(r'[A-Z]+', '', ref)) - 1 if ref else r
            kids = {local(k.tag): k for k in cell}
            if 'f' in kids:
                t.formula(rr, c)
                continue
            kind = cell.get('t', 'n')
            v = kids.get('v')
            if kind == 's' and v is not None:
                try:
                    t.put(rr, c, strings[int(v.text)])
                except (ValueError, IndexError):
                    pass
            elif kind == 'inlineStr' and 'is' in kids:
                t.put(rr, c, ''.join(x.text or '' for x in kids['is'].iter() if local(x.tag) == 't'))
            elif kind == 'b' and v is not None:
                t.put(rr, c, 'TRUE' if v.text == '1' else 'FALSE')
            elif kind in ('n', 'str', 'd') and v is not None:
                t.put(rr, c, v.text)
    return t


ODS_NS = {'table': 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
          'office': 'urn:oasis:names:tc:opendocument:xmlns:office:1.0',
          'text': 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}


def attr(el, ns, name):
    return el.get('{%s}%s' % (ODS_NS[ns], name))


def ods_text(cell):
    paras = []
    for p in cell:
        if local(p.tag) in ('p', 'h'):
            paras.append(''.join(x for x in p.itertext()))
    return '\n'.join(paras)


def read_ods(data):
    z = open_zip(data)
    root = safe_xml(part(z, 'content.xml') or b'')
    table = next((el for el in root.iter() if local(el.tag) == 'table'), None)
    if table is None:
        raise TableError('The file has no sheet to read.')
    t = Table('ods')
    r = 0
    for row in table.iter():
        if local(row.tag) != 'table-row':
            continue
        if r > MAX_ROWS + 50:
            break
        reps = min(int(attr(row, 'table', 'number-rows-repeated') or 1), MAX_ROWS + 50)
        c = 0
        values = []
        for cell in row:
            if local(cell.tag) not in ('table-cell', 'covered-table-cell'):
                continue
            n = min(int(attr(cell, 'table', 'number-columns-repeated') or 1), MAX_COLS)
            if attr(cell, 'table', 'formula'):
                values.append((c, None, n))
            else:
                vt = attr(cell, 'office', 'value-type')
                if vt in ('float', 'percentage', 'currency'):
                    v = attr(cell, 'office', 'value')
                elif vt == 'date':
                    v = (attr(cell, 'office', 'date-value') or '')[:10]
                elif vt == 'boolean':
                    v = 'TRUE' if attr(cell, 'office', 'boolean-value') == 'true' else 'FALSE'
                else:
                    v = ods_text(cell)
                values.append((c, v, n))
            c += n
            if c >= MAX_COLS:
                break
        has = any(v is None or (v or '').strip() for _, v, _ in values)
        for k in range(reps if has else 1):
            for c0, v, n in values:
                for j in range(n):
                    if v is None:
                        t.formula(r, c0 + j)
                    else:
                        t.put(r, c0 + j, v)
            r += 1
        if not has:
            r += reps - 1
    return t


def read_docx(data):
    z = open_zip(data)
    root = safe_xml(part(z, 'word/document.xml') or b'')
    body = next((el for el in root if local(el.tag) == 'body'), None)
    tbl = next((el for el in (body if body is not None else []) if local(el.tag) == 'tbl'), None)
    if tbl is None:
        raise TableError('The document has no table. Put the rows in a table whose first row names the columns.')
    t = Table('docx')
    r = 0
    for tr in tbl:
        if local(tr.tag) != 'tr':
            continue
        c = 0
        for tc in tr:
            if local(tc.tag) != 'tc':
                continue
            paras = []
            for p in tc:
                if local(p.tag) == 'p':
                    paras.append(''.join(x.text or '' for x in p.iter() if local(x.tag) == 't'))
            t.put(r, c, '\n'.join(paras).strip())
            c += 1
        r += 1
    return t


READERS = {'csv': read_csv, 'xlsx': read_xlsx, 'ods': read_ods, 'docx': read_docx}


def kind_of(filename):
    ext = (filename or '').rsplit('.', 1)[-1].lower() if '.' in (filename or '') else ''
    return ext if ext in READERS else None


def read(filename, data):
    kind = kind_of(filename)
    if not kind:
        raise TableError('Upload a .xlsx, .csv, .ods or .docx file.')
    if len(data) > MAX_BYTES:
        raise TableError('The file is larger than %d MB. Split it into smaller files.' % (MAX_BYTES // 1_000_000))
    if not data:
        raise TableError('The file is empty.')
    try:
        return READERS[kind](data).grid()
    except TableError:
        raise
    except Exception as e:
        sys.stderr.write('input file not read: %s\n' % type(e).__name__)
        raise TableError('The file could not be read. It may be damaged or protected with a password. Save it again and upload it once more.')


GOOGLE_RE = re.compile(r'^https://docs\.google\.com/(spreadsheets|document)/d/([A-Za-z0-9_-]{20,100})(?:/[^?#]*)?(?:\?([^#]*))?(?:#(.*))?$')


def google_export(link):
    m = GOOGLE_RE.match((link or '').strip())
    if not m:
        raise TableError('Paste the address of a Google Sheets or Google Docs file. It starts with https://docs.google.com/.')
    what, fid, query, frag = m.groups()
    if what == 'document':
        return 'https://docs.google.com/document/d/%s/export?format=docx' % fid, 'google.docx'
    gid = None
    for part_ in (query or '', frag or ''):
        g = urllib.parse.parse_qs(part_).get('gid')
        if g and g[0].isdigit():
            gid = g[0]
    url = 'https://docs.google.com/spreadsheets/d/%s/export?format=csv' % fid
    return (url + '&gid=' + gid if gid else url), 'google.csv'


def google_host(url):
    u = urllib.parse.urlsplit(url)
    if u.scheme != 'https' or u.port not in (None, 443) or u.username or u.password:
        return False
    host = (u.hostname or '').lower()
    return host in GOOGLE_HOSTS or host.endswith(GOOGLE_CONTENT)


PRIVATE = ('This file is not shared as "anyone with the link", so the server cannot read it. Download it from Google '
           '(File, Download, as .xlsx, .csv or .docx) and upload it here instead.')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def default_open(url, timeout):
    opener = urllib.request.build_opener(NoRedirect)
    req = urllib.request.Request(url, headers={'User-Agent': 'Altiora-Input/1', 'Accept': '*/*'})
    return opener.open(req, timeout=timeout)


open_url = default_open


def fetch_google(link, now=time.monotonic):
    url, name = google_export(link)
    deadline = now() + GOOGLE_TIMEOUT
    for _ in range(4):
        if not google_host(url):
            raise TableError('Google sent the file on to an address that is not Google\'s, so it was not fetched. '
                             'Download the file and upload it instead.')
        left = deadline - now()
        if left <= 0:
            raise TableError('Google took too long to answer. Try again, or download the file and upload it.')
        try:
            resp = open_url(url, left)
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                loc = urllib.parse.urljoin(url, e.headers.get('Location', ''))
                host = (urllib.parse.urlsplit(loc).hostname or '').lower()
                if host == 'accounts.google.com' or '/ServiceLogin' in loc:
                    raise TableError(PRIVATE)
                url = loc
                continue
            if e.code in (401, 403, 404):
                raise TableError(PRIVATE)
            raise TableError('Google answered with an error (%d). Try again later, or download the file and upload it.' % e.code)
        except (urllib.error.URLError, OSError, ValueError):
            raise TableError('Google could not be reached. Try again later, or download the file and upload it.')
        with resp:
            if resp.geturl() != url and not google_host(resp.geturl()):
                raise TableError('Google sent the file on to an address that is not Google\'s, so it was not fetched.')
            ctype = (resp.headers.get('Content-Type') or '').lower()
            if 'text/html' in ctype:
                raise TableError(PRIVATE)
            chunks, size = [], 0
            while True:
                if now() > deadline:
                    raise TableError('Google took too long to send the file. Download it and upload it instead.')
                b = resp.read(65536)
                if not b:
                    break
                size += len(b)
                if size > MAX_BYTES:
                    raise TableError('The file is larger than %d MB. Split it into smaller files.' % (MAX_BYTES // 1_000_000))
                chunks.append(b)
        return name, b''.join(chunks)
    raise TableError('Google sent the file on too many times, so it was not fetched. Download it and upload it instead.')
