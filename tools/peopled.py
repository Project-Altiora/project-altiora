import argparse, glob, importlib, json, os, shutil, sys
a = argparse.ArgumentParser()
a.add_argument('root'); a.add_argument('out'); a.add_argument('--people', type=int, default=13); a.add_argument('--faces', type=int, default=3)
a.add_argument('--listings', type=int, default=2); a.add_argument('--spread', default='today'); a.add_argument('--enable', default='')
o = a.parse_args()
F = '/tmp/claude-0/s/060437587266/scratchpad/faces'
sys.path.insert(0, o.root)
os.chdir(o.root)
H = importlib.import_module('tests.helpers')
GLOBAL, MIND, MONEY, YOUTH = ('health/global-health-literacy', 'health/mental-health-wellbeing', 'knowledge/financial-digital-literacy', 'opportunity/youth-innovation-entrepreneurship')
FIRST = 'Amina Bo Carla Daniel Elif Farid Grace Hana Ivan Jade Kofi Lucia Milan Noor Olga Pavel Quinn Rosa Sami Tara Umar Vera Wen Xenia Yusuf Zoe'.split()
LAST = 'Testing Sample Mockup Placeholder Example Specimen Trial Dummy Fixture Prototype'.split()
WORDS = ['I care about giving people clear facts early.', 'Small steps, taken together, change a town.', 'I want everyone to have a teacher who listens.', 'Curiosity is the best thing we can hand on.', 'I started because nobody told me where to look, and I would like the next person to find it on the first try.']
tc = H.TempContent()
site = H.load(tc.path('site.json'))
site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
H.save(tc.path('site.json'), site)
H.sign_as(tc.content, 'Synthetic Founder')
for i in range(o.people):
    mid = 'synthetic-founder' if not i else 'synthetic-%02d' % i
    name = 'Synthetic Founder' if not i else '%s %s' % (FIRST[(i * 5) % 26], LAST[(i * 3) % 10])
    if i == 4: name = 'Maximiliana Person-With-A-Rather-Long Double-Barrelled Name'
    if i == 7: name = 'شخص تجريبي للاختبار'
    if o.spread == 'now' and i: name = ('Amina Bo Carla Daniel Elif Farid Grace Hana Ivan Maximiliano Kofi-Test Lucia'.split() + FIRST * 3)[i - 1]
    roles, works = [], []
    if not i: roles = ['founder']
    elif o.spread == 'now': pass
    elif o.spread == 'today':
        roles = ['executive'] if i in (1, 2) else ['head'] if i == 3 else []
        works = [GLOBAL] if i == 5 else [YOUTH] if i == 6 else []
    else:
        roles = ['executive'] if i in (1, 2, 3) else ['head'] if i in (4, 5, 6, 7) else []
        works = [] if i % 9 == 8 else [[GLOBAL], [MIND], [MONEY], [YOUTH], [GLOBAL, MONEY]][i % 5]
        if i == 2: roles = ['executive', 'head']
    p = {'id': mid, 'name': name, 'status': 'published', 'roles': roles, 'team': {'place': i + 1, 'shown': True}, 'statement': WORDS[i % 5] if i % 6 != 5 or o.spread == 'now' else '',
         'bio': 'A synthetic introduction written for tests. ' * (1 + i % 4), 'activities': ['Synthetic activity', 'Another one'][:1 + i % 2], 'links': [{'url': 'https://example.org/' + mid, 'kind': 'website'}] if i % 3 == 0 else [],
         'focus': [{'foundation': k.split('/')[0], 'interest': '', 'programme': k} for k in works]}
    face = (i * 5) % 13 < o.faces if o.people <= 13 else i < o.faces
    if face:
        for side in ('big', 'small'):
            shutil.copy('%s/%d-%s.png' % (F, i % 40, side), tc.path('members', '%s-%s.png' % (mid, side)))
        p.update(photo=tc.path('members', mid + '-big.png'), photo_small=tc.path('members', mid + '-small.png'))
    H.save(tc.path('members', mid + '.json'), p)
files = sorted(glob.glob(tc.path('opportunities', '*.json')))
kinds = {}
for f in files:
    d = H.load(f); kinds.setdefault(d['type'], []).append(os.path.basename(f)[:-5])
order = []
while any(kinds.values()):
    for k in list(kinds):
        if kinds[k]: order.append(kinds[k].pop(0))
for i in range(o.listings):
    if i < len(order): tc.publish('opportunities', order[i])
    else:
        d = H.load(tc.path('opportunities', order[i % len(order)] + '.json'))
        d.update(id='synthetic-%d' % i, title='Synthetic listing number %d' % i, status='published')
        d['checks'].update(human_checked_on=H.TODAY, human_checked_by='Test Editor')
        H.save(tc.path('opportunities', d['id'] + '.json'), d)
if hasattr(tc, 'no_deadline_has_passed'): tc.no_deadline_has_passed()
r = tc.build(env={'ALTIORA_ENABLE': o.enable})
print((r.stdout + r.stderr).strip()[-600:])
if r.returncode: sys.exit(1)
shutil.rmtree(o.out, ignore_errors=True)
shutil.copytree(tc.out, o.out)
shutil.rmtree(o.out + '-content', ignore_errors=True)
shutil.copytree(tc.content, o.out + '-content')
tc.cleanup()
