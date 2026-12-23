import datetime
import os
import re
import shutil
import subprocess
import sys

from .util import load_json

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = '.altiora-build.json'
STAGE = '.altiora-next'
TIMEOUT = 300
MAX_LINES = 20
NOT_LIVE = 'Saved. The website could not be updated just now, so this is not on it yet. The admin area shows why.'
BUILT = 'Saved and the site was rebuilt.'


def problem_lines(output):
    lines = [x.strip() for x in output.splitlines() if x.strip()]
    named = [x[len('PROBLEM:'):].strip() for x in lines if x.startswith('PROBLEM:')]
    return named or lines[-1:] or ['The build stopped without saying why.']


def run_build(out, content, preview=False):
    cmd = [sys.executable, os.path.join(HERE, 'build.py'), '--out', out, '--content', content]
    if preview:
        cmd.append('--preview')
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=TIMEOUT)
    return [] if p.returncode == 0 else problem_lines(p.stdout + '\n' + p.stderr)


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
        self.problems = []

    def attempt(self, content, preview=False):
        shutil.rmtree(self.stage, ignore_errors=True)
        try:
            os.makedirs(self.stage)
            problems = run_build(self.stage, content, preview)
            if not problems:
                install(self.stage, self.site)
            return problems
        except subprocess.TimeoutExpired:
            return ['The build took longer than %d seconds.' % TIMEOUT]
        finally:
            shutil.rmtree(self.stage, ignore_errors=True)

    def finished(self, problems):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
        if not problems:
            self.last_good, self.stopped_since, self.problems = now, None, []
            return True, BUILT
        self.stopped_since = self.stopped_since or now
        self.problems = problems[:MAX_LINES]
        for line in problems:
            sys.stderr.write('site build failed: %s\n' % line)
        return False, NOT_LIVE

    def state(self):
        return {'updating': not self.problems, 'stopped_since': self.stopped_since, 'last_good': self.last_good,
                'problems': list(self.problems)}
