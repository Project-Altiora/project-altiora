import os, sys, time
sys.path.insert(0, '/home/user/project-altiora')
import tests.test_light_pages as L
stop = sys.argv[1]
if len(sys.argv) > 2:
    L.Served.MODULES = ','.join([L.Served.MODULES] + L.OFF)
L.Served.setUpClass()
print('http://127.0.0.1:%d' % L.Served.httpd.server_port, flush=True)
while not os.path.exists(stop):
    time.sleep(1)
L.Served.doClassCleanups()
