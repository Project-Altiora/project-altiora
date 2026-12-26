import datetime
import os
import re
import shutil
import subprocess
import sys
import time

from .util import load_json

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = '.altiora-build.json'
STAGE = '.altiora-next'
TIMEOUT = 300
MAX_LINES = 20
TRIES = 4
SEARCH = 60
RECORD_RE = re.compile(r'^((?:opportunities|help|members)/[^/:]+\.json): ')
NOT_LIVE = 'Saved. The website could not be updated just now, so this is not on it yet. The admin area shows why.'
BUILT = 'Saved and the site was rebuilt.'


def problem_lines(output):
    lines = [x.strip() for x in output.splitlines() if x.strip()]
    named = [x[len('PROBLEM:'):].strip() for x in lines if x.startswith('PROBLEM:')]
    return named or lines[-1:] or ['The build stopped without saying why.']


def named_record(problem):
    m = RECORD_RE.match(problem)
    return m.group(1) if m else None


def run_build(out, content, preview=False, without=()):
    cmd = [sys.executable, os.path.join(HERE, 'build.py'), '--out', out, '--content', content]
    for name in without:
        cmd += ['--without', name]
    if preview:
        cmd.append('--preview')
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=TIMEOUT)
    return [] if p.returncode == 0 else problem_lines(p.stdout + '\n' + p.stderr)


def record_files(content):
    folders = [(sub, os.path.join(content, sub)) for sub in ('opportunities', 'help', 'members')]
    return ['%s/%s' % (sub, n) for sub, path in folders if os.path.isdir(path) for n in sorted(os.listdir(path)) if n.endswith('.json') and not n.startswith('_')]


def read(content, name):
    with open(os.path.join(content, name), 'rb') as f:
        return f.read()


def culprits(passes, group, out=frozenset()):
    if passes(out):
        return frozenset()
    if len(group) == 1:
        return frozenset(group)
    first, second = group[:len(group) // 2], group[len(group) // 2:]
    late = culprits(passes, second, out | frozenset(first))
    return late | culprits(passes, first, out | late)


def manifest_files(folder):
    path = os.path.join(folder, MANIFEST)
    return load_json(path).get('files', []) if os.path.exists(path) else []


def assets_in(folder):
    path = os.path.join(folder, 'assets')
    return sorted(n for n in os.listdir(path) if re.search(r'\.[0-9a-f]{10}\.', n)) if os.path.isdir(path) else []


def move(stage, site, rel):
    target = os.path.join(site, rel)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    os.replace(os.path.join(stage, rel), target)


def remove_page(site, rel):
    path = os.path.join(site, rel)
    if not os.path.exists(path):
        return
    os.remove(path)
    folder = os.path.dirname(path)
    while folder != site and not os.listdir(folder):
        os.rmdir(folder)
        folder = os.path.dirname(folder)


def install(stage, site):
    pages, assets, before = manifest_files(stage), assets_in(stage), manifest_files(site)
    for name in assets:
        move(stage, site, os.path.join('assets', name))
    for rel in ['index.html'] + pages + [MANIFEST]:
        move(stage, site, rel)
    for rel in set(before) - set(pages):
        remove_page(site, rel)
    for name in set(assets_in(site)) - set(assets):
        os.remove(os.path.join(site, 'assets', name))


class Rebuilder:

    def __init__(self, site):
        self.site = site
        self.stage = os.path.join(site, STAGE)
        self.last_good = self.stopped_since = None
        self.problems, self.left_out, self.standing_in = [], [], False
        self.good, self.unshowable = {}, {}

    def build(self, content, preview, without):
        shutil.rmtree(self.stage, ignore_errors=True)
        os.makedirs(self.stage)
        return run_build(self.stage, content, preview, sorted(without))

    def search(self, content, preview, without, said):
        until, seen = time.monotonic() + SEARCH, {}
        group = [n for n in record_files(content) if n not in without]
        fresh = [n for n in group if self.good.get(n) != read(content, n)]

        def passes(out):
            if out not in seen:
                if time.monotonic() > until:
                    raise TimeoutError
                seen[out] = all(map(named_record, self.build(content, preview, without | out)))
            return seen[out]
        try:
            whole = next((g for g in (fresh, group) if g and passes(frozenset(g))), None)
            return whole and {n: (read(content, n), 'the pages cannot be built with it (%s)' % said) for n in culprits(passes, whole)}
        except TimeoutError:
            return None

    def attempt(self, content, preview=False, left_out=()):
        here = {n: read(content, n) for n in record_files(content)}
        self.unshowable = {n: x for n, x in self.unshowable.items() if here.get(n) == x[0]}
        left_out, without = list(left_out), set()

        def leave_out(whys):
            without.update(n for n, _ in whys)
            left_out.extend({'record': n[:-len('.json')], 'why': why} for n, why in whys)
        leave_out([(n, why) for n, (_, why) in self.unshowable.items()])
        try:
            for _ in range(TRIES):
                problems = self.build(content, preview, without)
                if not problems:
                    break
                nameless = [p for p in problems if not named_record(p)]
                if not nameless:
                    leave_out([(named_record(p), p[len(named_record(p)) + 2:]) for p in problems])
                    continue
                found = self.search(content, preview, frozenset(without), nameless[0])
                if found is None:
                    break
                self.unshowable.update(found)
                leave_out([(n, why) for n, (_, why) in found.items()])
            if not problems:
                install(self.stage, self.site)
                self.left_out, self.good = left_out, here
                for x in left_out:
                    sys.stderr.write('site build left out %s: %s\n' % (x['record'], x['why']))
            return problems
        except subprocess.TimeoutExpired:
            return ['The build took longer than %d seconds.' % TIMEOUT]
        finally:
            shutil.rmtree(self.stage, ignore_errors=True)

    def finished(self, problems):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
        if not problems:
            self.last_good, self.stopped_since, self.problems, self.standing_in = now, None, [], False
            return True, BUILT
        self.stopped_since = self.stopped_since or now
        self.problems = problems[:MAX_LINES]
        for line in problems:
            sys.stderr.write('site build failed: %s\n' % line)
        return False, NOT_LIVE

    def stand_in(self):
        rels = ['index.html'] + manifest_files(HERE) + [os.path.join('assets', n) for n in assets_in(HERE)] + [MANIFEST]
        for rel in rels:
            os.makedirs(os.path.dirname(os.path.join(self.site, rel)), exist_ok=True)
            shutil.copyfile(os.path.join(HERE, rel), os.path.join(self.site, rel))
        self.standing_in = True

    def state(self):
        return {'left_out': list(self.left_out), 'updating': not self.problems, 'stopped_since': self.stopped_since, 'last_good': self.last_good,
                'problems': list(self.problems)}
