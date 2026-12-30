import os, sys, time, unittest
sys.path.insert(0, '/home/user/project-altiora')
from tests.test_every_page import preview, serve
class Keep(unittest.TestCase):
    def runTest(self):
        tc = preview(self)
        print(serve(self, tc.out, tc.content), flush=True)
        while not os.path.exists(sys.argv[1]): time.sleep(1)
unittest.TextTestRunner(stream=open(os.devnull, 'w')).run(Keep())
