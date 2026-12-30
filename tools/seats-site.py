import os, sys, time, shutil
sys.path.insert(0, '/home/user/project-altiora')
import unittest
import tests.test_team_page as T
from tests.helpers import TempContent, save
kind = sys.argv[1]
class Hold(T.TeamPage):
    def runTest(self):
        def held(test, script, **cfg):
            import json
            cfg = dict({'shots': '/tmp/claude-0/s/060437587266/scratchpad/runs/seats', 'axe': '/tmp/claude-0/s/060437587266/scratchpad/npm/node_modules/axe-core/axe.min.js'}, **cfg)
            json.dump(cfg, open('/tmp/claude-0/s/060437587266/scratchpad/runs/' + kind + '.json', 'w'), ensure_ascii=False)
            print(cfg['base'], flush=True)
            time.sleep(float(sys.argv[2]))
        T.drive = held
        getattr(self, {'seats': 'test_teams_of_one_to_forty_find_their_seats_at_every_size', 'moves': 'test_a_profile_opens_turns_and_closes_and_can_be_turned_round', 'cards': 'test_every_card_opens_its_person_and_nobody_is_two_people'}[kind])()
Hold().run()
