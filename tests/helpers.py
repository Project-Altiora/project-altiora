"""Shared helpers for the tests. Every test works on a copy of content/ in a temporary folder."""
import datetime
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURES = os.path.join(REPO, 'tests', 'fixtures')
TODAY = '2026-12-17'
sys.path.insert(0, REPO)


def fixture(name):
    with open(os.path.join(FIXTURES, name), 'rb') as f:
        return f.read()


def png(w, h, row, text=None):
    data = b''.join(b'\x00' + row(y) for y in range(h))

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + (chunk(b'tEXt', text) if text else b'') + chunk(b'IDAT', zlib.compress(data, 9)) + chunk(b'IEND', b''))


def gradient(side, text=None):
    return png(side, side, lambda y: bytes(v for x in range(side) for v in (x * 255 // (side - 1), y * 255 // (side - 1), 128)), text)


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


def sign_as(content, name):
    path = os.path.join(content, 'home.json')
    copy = load(path)
    copy['letter']['name'] = name
    save(path, copy)


class TempContent:
    """A throwaway copy of content/ plus an output folder."""

    def __init__(self):
        self.root = tempfile.mkdtemp(prefix='altiora-test-')
        self.content = os.path.join(self.root, 'content')
        self.out = os.path.join(self.root, 'site')
        shutil.copytree(os.path.join(REPO, 'content'), self.content)
        # never touch the real members folder from a test
        shutil.rmtree(os.path.join(self.content, 'members'), ignore_errors=True)
        os.makedirs(os.path.join(self.content, 'members'))
        self.admin_area(False)

    def admin_area(self, on):
        """The tests start from the admin area, listing drafts and the Input button switched off, whatever the live
        site has, so the review page tests keep testing it; tests of the admin area switch it on (ALTIORA_ENABLE)."""
        path = self.path('modules.json')
        config = load(path)
        for m in config['modules']:
            if m['id'] in ('admin-area', 'listing-drafts', 'input'):
                m.update(enabled=on, status='published' if on else 'review')
        save(path, config)

    def two_step(self, on):
        path = self.path('modules.json')
        config = load(path)
        next(m for m in config['modules'] if m['id'] == 'two-step').update(enabled=on, status='published' if on else 'review')
        save(path, config)

    def path(self, *p):
        return os.path.join(self.content, *p)

    def disable_accounts(self):
        """Exercise the off-to-on switch even when the live site has accounts enabled."""
        path = self.path('modules.json')
        config = load(path)
        next(m for m in config['modules'] if m['id'] == 'accounts')['enabled'] = False
        save(path, config)

    def publish(self, coll, rid, **extra):
        p = self.path(coll, rid + '.json')
        r = load(p)
        r['status'] = 'published'
        if coll in ('opportunities', 'help'):
            r['checks']['human_checked_on'] = TODAY
            r['checks']['human_checked_by'] = 'Test Editor'
        r.update(extra)
        save(p, r)
        return r

    def no_deadline_has_passed(self):
        day = datetime.date.today()
        for name in sorted(os.listdir(self.path('opportunities'))):
            p = self.path('opportunities', name)
            r = load(p) if name.endswith('.json') else {}
            deadline = (r.get('dates') or {}).get('deadline')
            if deadline and deadline['date'] < (day + datetime.timedelta(days=2)).isoformat():
                deadline['date'] = (day + datetime.timedelta(days=60)).isoformat()
                save(p, r)

    def build(self, *args, env=None):
        e = dict(os.environ, ALTIORA_ENABLE='')
        e.update(env or {})
        p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', self.content, '--out', self.out,
                            '--today', TODAY] + list(args), capture_output=True, text=True, env=e, timeout=300)
        return p

    def read_all(self):
        out = {}
        for d, _, files in os.walk(self.out):
            for fn in files:
                if fn.endswith(('.html', '.json', '.xml', '.ics', '.js', '.css', '.txt')):
                    rel = os.path.relpath(os.path.join(d, fn), self.out)
                    with open(os.path.join(d, fn), encoding='utf-8', errors='replace') as f:
                        out[rel] = f.read()
        return out

    def cleanup(self):
        shutil.rmtree(self.root, ignore_errors=True)


TEST_CARDS = ('ney', 'sophia', 'simon', 'michalina', 'agastya', 'kole', 'maven', 'jerry', 'neer', 'amaroo', 'nidhi',
              'victoria', 'vidushi', 'kimberly', 'sam')


def seed_cards(store, ids=TEST_CARDS):
    """Synthetic member cards in the store, for tests that need a card to exist. Not on the public team page."""
    for mid in ids:
        if not store.get_member(mid):
            store.put_member(mid, {'id': mid, 'name': mid.title(), 'status': 'card', 'focus': []}, {})
