import json
import os
import shutil
import subprocess
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))


@unittest.skipUnless(shutil.which('node'), 'needs node')
class HowTheFilmAnswers(unittest.TestCase):
    def found(self, script):
        done = subprocess.run(['node', os.path.join(HERE, script)], capture_output=True, text=True, timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr[-3000:])
        found = json.loads(done.stdout)
        self.assertEqual(found['count'], 0, '\n'.join(found['problems']))

    def test_every_kind_of_wheel_and_trackpad_is_heard_as_it_was_meant(self):
        self.found('gestures.js')

    def test_a_move_answers_at_once_and_ends_where_it_was_sent(self):
        self.found('motion.js')


if __name__ == '__main__':
    unittest.main()
