#!/usr/bin/env python3
"""Compares the committed website with a fresh build of its source, without changing any file.

  python3 tools/same_as_build.py                 build as of the last commit's date and compare
  python3 tools/same_as_build.py --today 2027-01-05

Lists every file that differs and ends with an error if there is one. The way to fix it is always the same: put the
change in the source, run python3 build.py and commit what it writes."""
import argparse
import datetime
import filecmp
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = '.altiora-build.json'
SOURCES = {'altiora', 'content', 'docs', 'node_modules', 'src', 'static', 'tests', 'tools'}


def files_in(folder):
    return {os.path.relpath(os.path.join(d, f), folder) for d, _, names in os.walk(folder) for f in names}


def committed(root):
    out = {MANIFEST, 'index.html'} | {os.path.join('assets', f) for f in files_in(os.path.join(root, 'assets'))}
    for d in os.listdir(root):
        if os.path.isdir(os.path.join(root, d)) and d not in SOURCES and not d.startswith('.'):
            out |= {os.path.join(d, f) for f in files_in(os.path.join(root, d)) if f.endswith('.html')}
    try:
        with open(os.path.join(root, MANIFEST), encoding='utf-8') as f:
            out |= set(json.load(f)['files'])
    except (OSError, ValueError, KeyError):
        pass
    return {f for f in out if os.path.exists(os.path.join(root, f))}


def commit_day(root):
    p = subprocess.run(['git', 'log', '-1', '--format=%cs'], cwd=root, capture_output=True, text=True)
    return p.stdout.strip() or datetime.date.today().isoformat()


def differences(root, day):
    with tempfile.TemporaryDirectory(prefix='altiora-same-') as fresh:
        p = subprocess.run([sys.executable, os.path.join(root, 'build.py'), '--out', fresh, '--today', day], cwd=root,
                           env=dict(os.environ, ALTIORA_ENABLE=''), capture_output=True, text=True)
        if p.returncode:
            return ['the source does not build: ' + line for line in (p.stdout + p.stderr).strip().splitlines()[-20:]]
        built, here = files_in(fresh), committed(root)
        out = ['%s is not what the source builds' % f for f in built & here
               if not filecmp.cmp(os.path.join(fresh, f), os.path.join(root, f), shallow=False)]
        out += ['%s is missing: the source builds it' % f for f in built - here]
        out += ['%s is left over: the source no longer builds it' % f for f in here - built]
        return sorted(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--root', default=ROOT, help=argparse.SUPPRESS)
    ap.add_argument('--today', default=None, help='build as if it were this date (YYYY-MM-DD)')
    args = ap.parse_args()
    found = differences(args.root, args.today or commit_day(args.root))
    for line in found:
        print('DIFFERENT: ' + line)
    print('%d %s. Put the change in the source, run python3 build.py and commit what it writes.' % (len(found), 'file differs' if len(found) == 1 else 'files differ')
          if found else 'The committed website is exactly what the source builds.')
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main())
