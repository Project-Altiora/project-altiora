"""Forty people open the site at the same moment while the server is busy. Each connection waits its turn; none is
dropped by the system and tried again a second or more later. The server is started the way Railway starts it, by
altiora.server itself, and is held still so that the result does not depend on how fast this machine is."""
import os
import select
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest

from tests.helpers import REPO

PEOPLE = 40


class ManyAtOnce(unittest.TestCase):

    def start(self, data):
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            port = s.getsockname()[1]
        env = {k: v for k, v in os.environ.items() if k not in ('DATABASE_URL', 'ADMIN_TOKEN')}
        p = subprocess.Popen([sys.executable, '-m', 'altiora.server', '--site', REPO, '--data', data, '--port', str(port), '--no-build'],
                             cwd=REPO, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(p.wait)
        self.addCleanup(p.kill)
        for _ in range(300):
            try:
                socket.create_connection(('127.0.0.1', port), timeout=1).close()
                return p, port
            except OSError:
                self.assertIsNone(p.poll(), 'the server stopped')
                time.sleep(.1)
        self.fail('the server did not start')

    def test_everybody_gets_in_when_forty_come_at_the_same_moment(self):
        with tempfile.TemporaryDirectory(prefix='altiora-data-') as data:
            p, port = self.start(data)
            time.sleep(.3)
            os.kill(p.pid, signal.SIGSTOP)
            people = []
            try:
                for _ in range(PEOPLE):
                    s = socket.socket()
                    self.addCleanup(s.close)
                    s.setblocking(False)
                    s.connect_ex(('127.0.0.1', port))
                    people.append(s)
                waiting, inside, end = set(people), [], time.time() + 3
                while waiting and time.time() < end:
                    ready = select.select([], list(waiting), [], .2)[1]
                    inside += [s for s in ready if s.getsockopt(socket.SOL_SOCKET, socket.SO_ERROR) == 0]
                    waiting -= set(ready)
            finally:
                os.kill(p.pid, signal.SIGCONT)
            self.assertEqual(len(inside), PEOPLE, 'the others were dropped and have to try again')
            for s in inside:
                s.setblocking(True)
                s.settimeout(30)
                s.sendall(b'GET /healthz HTTP/1.0\r\n\r\n')
            for s in inside:
                self.assertIn(b' 200 ', s.recv(64))


if __name__ == '__main__':
    unittest.main()
