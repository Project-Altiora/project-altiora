import importlib.util
import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest

from altiora.util import load_json
from tests.helpers import REPO


def tool():
    spec = importlib.util.spec_from_file_location('same_as_build', os.path.join(REPO, 'tools', 'same_as_build.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Drift(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.root = tempfile.mkdtemp(prefix='altiora-drift-')
        cls.site = os.path.join(cls.root, 'site')
        shutil.copytree(REPO, cls.site, ignore=shutil.ignore_patterns('.git', '__pycache__', 'node_modules', 'altiora-data'))
        cls.tool = tool()
        cls.day = cls.tool.commit_day(REPO)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.root, ignore_errors=True)

    def found(self):
        return self.tool.differences(self.site, self.day)

    def test_the_committed_site_is_what_the_source_builds(self):
        self.assertEqual(self.found(), [])

    def test_a_page_changed_by_hand_a_missing_page_and_a_left_over_file_are_found(self):
        path = lambda *p: os.path.join(self.site, *p)
        before = {}
        for p in (path('index.html'), path('help', 'index.html')):
            with open(p, 'rb') as f:
                before[p] = f.read()
        with open(path('index.html'), 'ab') as f:
            f.write(b'\n')
        os.remove(path('help', 'index.html'))
        with open(path('assets', 'old.0000000000.css'), 'w') as f:
            f.write('a{}')
        os.mkdir(path('gone'))
        with open(path('gone', 'index.html'), 'w') as f:
            f.write('<p>A page nothing builds any more.</p>')
        try:
            self.assertEqual(self.found(), ['assets/old.0000000000.css is left over: the source no longer builds it',
                                            'gone/index.html is left over: the source no longer builds it', 'help/index.html is missing: the source builds it', 'index.html is not what the source builds'])
        finally:
            os.remove(path('assets', 'old.0000000000.css'))
            shutil.rmtree(path('gone'))
            for p, data in before.items():
                with open(p, 'wb') as f:
                    f.write(data)

    def test_a_source_change_without_a_build_is_found(self):
        p = os.path.join(self.site, 'content', 'team.json')
        with open(p, encoding='utf-8') as f:
            text = f.read()
        try:
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text.replace('Across borders', 'Across all borders', 1))
            codes = [x['code'] + '/' for x in load_json(os.path.join(REPO, 'content', 'site.json'))['languages'] if x['code'] != 'en']
            self.assertEqual(self.found(), ['%s is not what the source builds' % x for x in sorted(c + 'team/index.html' for c in [''] + codes)])
        finally:
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text)


class Workflow(unittest.TestCase):

    def setUp(self):
        with open(os.path.join(REPO, '.github', 'workflows', 'content-check.yml'), encoding='utf-8') as f:
            self.text = f.read()

    def test_it_runs_on_every_push_to_main_and_every_pull_request(self):
        on = re.search(r'\non:\n(.*?)\n\S', self.text, re.S).group(1)
        self.assertRegex(on, r'push:\n    branches: \[main\]\n')
        self.assertRegex(on, r'\n  pull_request:\n')
        self.assertNotIn('paths', on)

    def test_it_builds_compares_checks_and_runs_every_test_without_a_skip(self):
        for part in ('python3 build.py --out', 'python3 tools/same_as_build.py\n', 'python3 tools/check.py --soon', 'image: postgres:',
                     'ALTIORA_TEST_DATABASE_URL: postgresql://', 'install --with-deps chromium', 'ALTIORA_AXE=', 'grep -nE "skipped=[0-9]+"'):
            self.assertIn(part, self.text)
        self.assertEqual(self.text.count('continue-on-error'), 1)

    def test_its_parts_together_run_every_test_file_once(self):
        parts = json.loads(re.search(r'\n        part: (\[.*?\])\n', self.text).group(1))
        command = re.search(r'\n          files=\$\((.*)\)\n          python3 -W ignore -m unittest -v \$files 2>&1 ', self.text).group(1)
        ran = [subprocess.run(['bash', '-c', command.replace('${{ matrix.part }}', str(n))], cwd=REPO, capture_output=True, text=True, check=True).stdout.split() for n in parts]
        self.assertEqual(sorted(sum(ran, [])), sorted('tests/' + n for n in os.listdir(os.path.join(REPO, 'tests')) if re.fullmatch(r'test_.*\.py', n)))
        self.assertLessEqual(max(map(len, ran)) - min(map(len, ran)), 1)
        last = self.text.index('\n  every-test:\n')
        for part in ('needs: tests\n', 'if: always()\n', 'run: test "${{ needs.tests.result }}" = success\n'):
            self.assertIn(part, self.text[last:])

    def test_it_uses_the_python_the_site_runs_on(self):
        with open(os.path.join(REPO, 'Dockerfile'), encoding='utf-8') as f:
            version = re.search(r'FROM python:(\d+\.\d+)', f.read()).group(1)
        self.assertEqual(set(re.findall(r'python-version: "([^"]+)"', self.text)), {version})

    def test_nothing_in_it_can_change_the_repository(self):
        self.assertRegex(self.text, r'\npermissions:\n  contents: read\n\n')
        self.assertNotRegex(self.text, r'secrets\.|git push|railway')


if __name__ == '__main__':
    unittest.main()
