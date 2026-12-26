import os
import re
import shutil
import subprocess
import tempfile
import unittest
import urllib.parse

from altiora import pgstore
from tests.helpers import REPO
from tests.test_server import TEST_DB


def guide():
    with open(os.path.join(REPO, 'EDITING.md'), encoding='utf-8') as f:
        return re.search(r'### Copying the database by hand\n(.*?)\n(?:##|To stop the forms)', f.read(), re.S).group(1)


def commands():
    return [re.sub(r'\s+', ' ', c) for c in re.findall(r'`(pg_(?:dump|restore) [^`]*\.dump[^`]*)`', guide())]


class Guide(unittest.TestCase):

    def test_the_guide_has_a_line_for_the_last_tested_restore(self):
        self.assertRegex(guide(), r'\*\*Last tested restore:\*\* \S')


@unittest.skipUnless(TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the backup test')
@unittest.skipUnless(shutil.which('pg_dump') and shutil.which('pg_restore'), 'pg_dump and pg_restore are not installed')
class CopyByHand(unittest.TestCase):

    def database(self, admin, kind):
        name = 'altiora_%s_%d' % (kind, os.getpid())
        self.addCleanup(admin.execute, 'drop database if exists %s with (force)' % name)
        admin.execute('drop database if exists %s' % name)
        admin.execute('create database %s template template0' % name)
        return urllib.parse.urlunsplit(urllib.parse.urlsplit(TEST_DB)._replace(path='/' + name))

    def test_the_written_steps_bring_the_whole_database_back(self):
        import psycopg
        admin = psycopg.connect(TEST_DB, autocommit=True)
        self.addCleanup(admin.close)
        old, new = self.database(admin, 'copied'), self.database(admin, 'restored')
        store = pgstore.PgStore(old)
        store.put_member('synthetic-copy', {'id': 'synthetic-copy', 'name': 'نور Synthetic', 'status': 'card', 'focus': []},
                         {'photo': ('a.webp', 'webp', bytes(range(256))), 'photo_small': ('b.webp', 'webp', b'\x00\xff')})
        store.create_account('synthetic-copy', 'admin')
        store.log('synthetic-event', by='test')
        dump, listing, restore = commands()
        folder = tempfile.mkdtemp(prefix='altiora-copy-')
        self.addCleanup(shutil.rmtree, folder, ignore_errors=True)
        day = subprocess.run(['date', '+%F'], capture_output=True, text=True).stdout.strip()

        def run(command):
            text = (command.replace('<the public address>', old).replace("<the new database's public address>", new)
                    .replace('altiora-YYYY-MM-DD.dump', 'altiora-%s.dump' % day))
            self.assertNotRegex(text, '[<>]|YYYY')
            p = subprocess.run(['bash', '-c', text], capture_output=True, text=True, cwd=folder, timeout=120)
            self.assertEqual((p.returncode, p.stderr), (0, ''), command)
            return p.stdout
        run(dump)
        listed = run(listing)
        with psycopg.connect(old) as was:
            tables = [r[0] for r in was.execute("select tablename from pg_tables where schemaname = 'public' order by 1")]
            self.assertGreater(len(tables), 8)
            self.assertEqual([t for t in tables if ' TABLE DATA public %s ' % t not in listed], [])
            run(restore)
            with psycopg.connect(new) as copy:
                for t in tables:
                    count = "select count(*), md5(coalesce(string_agg(x::text, chr(10) order by x::text), '')) from %s x" % t
                    self.assertEqual(copy.execute(count).fetchone(), was.execute(count).fetchone(), t)
        again = pgstore.PgStore(new)
        self.assertEqual(again.get_member('synthetic-copy'), store.get_member('synthetic-copy'))
        self.assertEqual(again.get_account('synthetic-copy')['role'], 'admin')
        again.log('synthetic-after', by='test')
        again.put_member('synthetic-copy', {'id': 'synthetic-copy', 'name': 'After', 'status': 'card', 'focus': []}, {}, by='test')


if __name__ == '__main__':
    unittest.main()
