/* Camp 6. Sleep, movement and switching off. */
globalThis.CLIMB_CAMP(6, {
  name: 'Sleep, movement and switching off', minutes: 7, who: 'Kofi', unlocks: ['sleep', 'moving'],
  scene: {
    title: '3:07am',
    text: 'Kofi shares a room with two brothers and gets up at 5:40 for the bus. Right now he is watching a man restore a rusty tractor.',
    ask: 'Have a look round his tent.',
    items: {
      alarms: { name: 'Phone', title: 'Alarms', body: ['Monday to Friday: 5:40, 5:45 and 5:50. The last one is called GET UP.', 'Saturday is off. Sunday is 13:00.'] },
      pad: { name: 'Notepad', title: 'Things in my head', body: ['Bus fare. Ring coach back. Maths, question 4. Did I lock the gate.', 'Then, lower down: “did. checked twice.” He slept better that night.'] },
      bus: { name: 'Bus times', title: 'Bus 12', body: ['There are five buses before nine. One of them gets him to school on time, and it leaves at 6:12.'] },
      plugs: { name: 'Earplugs', title: 'From Jake', body: ['One brother snores. The other one talks. These cost less than a bus ticket.'] },
    },
  },
  lesson: [
    {
      id: 'hours', kind: 'guess', title: 'How much is enough?',
      text: ['How many hours of sleep does someone aged 13 to 18 need?'],
      max: 14, start: 3, right: [8, 10], unit: ['hour', 'hours'], look: 'bar',
      done: ['Between 8 and 10. Regularly getting less is linked to trouble with attention, learning and mood.', 'Kofi is on course for two and a half.'],
    },
    {
      id: 'clock', kind: 'quiz', title: 'Your body clock likes a routine',
      text: ['It runs on two main things, and neither of them is willpower.'],
      rounds: [
        { q: 'Which one does more to set your clock?', options: ['A strict bedtime', 'Getting up at about the same time', 'A warm drink'], right: 1, note: 'You can’t make yourself fall asleep. You can get up at roughly the same time, and the sleepy feeling tends to follow.' },
        { q: 'Which light helps most in the morning?', options: ['Daylight, even when it’s grey', 'Your phone, turned up', 'The kitchen light'], right: 0, note: 'Outside is far brighter than any room, even on a dull day. Standing at the bus stop counts.' },
        { q: 'You’re wide awake at midnight. What’s worth trying?', options: ['Lying there and trying harder', 'Something dull, in low light, then back to bed', 'One short video'], right: 1, note: 'Trying to sleep keeps you awake. Being a bit bored works better.' },
      ],
      done: 'If you only change one thing, make it the time you get up.',
    },
    {
      id: 'hour', kind: 'meter', title: 'Aim for about an hour of moving a day',
      text: ['In pieces if you like. None of it has to be sport. Build an hour out of Kofi’s Thursday.'],
      of: 60, label: 'minutes', base: 0,
      groups: [{ name: 'Things already in his day', side: 'helps', items: [
        { id: 'walk', by: 14, name: 'Walking to the bus and back' }, { id: 'shop', by: 15, name: 'Carrying shopping home for his mum' }, { id: 'break', by: 20, name: 'Football at break' },
        { id: 'stairs', by: 6, name: 'Four flights of stairs. The lift is broken' }, { id: 'dance', by: 10, name: 'Dancing, badly, to annoy his brothers' }, { id: 'train', by: 60, name: 'Training' }] }],
      zones: [[0, 'Sitting still', 'School makes this very easy.'], [15, 'A start', 'Ten minutes at a time is fine. It all adds up.'], [40, 'Nearly', 'You got here without any special clothes.'], [60, 'An hour', 'Done. On most days he was already close and hadn’t noticed.']],
    },
    {
      id: 'night', kind: 'meter', title: 'Pick the one thing you can change',
      text: ['Shared rooms, noise, early shifts and looking after family are real. Build Kofi a night inside the limits he’s actually got.'],
      of: 9, label: 'hours asleep', base: 2.5,
      groups: [
        { name: 'Can’t move these', side: 'adds', items: [{ id: 'bus', by: 0, name: 'Up at 5:40 for the bus', fixed: true }, { id: 'room', by: 0, name: 'Two brothers in the room', fixed: true }, { id: 'dishes', by: 0, name: 'His turn to wash up until nine', fixed: true }] },
        { name: 'Could change these', side: 'helps', items: [{ id: 'phone', by: 2.5, name: 'Phone charging by the door' }, { id: 'plugs', by: .5, name: 'Earplugs' }, { id: 'lights', by: 1, name: 'Lights off at 10:30' }, { id: 'ask', by: .5, name: 'Asking his brothers for quiet after ten' }, { id: 'hw', by: .5, name: 'Homework on the bus' }] },
      ],
      zones: [[0, 'Running on fumes', 'Two and a half hours. Everything tomorrow will be slightly annoying.'], [4, 'Better', 'Still short, and already a different day.'], [6, 'A real night', 'He’ll notice this by about second lesson.'], [7.5, 'As good as it gets here', 'It’s under the recommended 8 to 10, and it’s three times what he was going to get.']],
    },
  ],
  prompts: [
    {
      q: 'Something that makes sleep harder', hint: 'Look at Kofi’s alarms.',
      answers: [
        [100, 'A weekend lie-in', 'lie in|weekend|sleeping in|sleep in|oversleeping|sunday|sleeping late|waking late|lying in|getting up late'],
        [60, 'Trying too hard to sleep', 'trying sleep|trying hard|watching clock|checking time|clock'], [60, 'Long naps', 'nap|naps|napping'], [60, 'A hot room', 'hot|heat|cold|temperature|uncomfortable|mattress|mosquito|mosquitoes|pillow'], [60, 'Working in bed', 'homework bed|bed work|studying bed'], [60, 'No daylight', 'no daylight|staying inside|no sunlight|indoors'],
        [30, 'Noise', 'noise|noisy|loud|snoring|brothers|siblings|traffic|sharing room|neighbours'], [30, 'Light', 'light|lights|bright'], [30, 'Night shifts or early starts', 'shift|work|job|early start|early bus'], [30, 'Late training', 'exercise|training|late training|gym'], [30, 'Late homework', 'homework|studying|exams|revision|school'], [30, 'Pain or illness', 'pain|sick|ill|cold flu|cough'], [30, 'Gaming', 'gaming|games|video games|tv|netflix|shows'],
        [10, 'Your phone', 'phone|screen|screens|social media|tiktok|scrolling|blue light|videos|youtube'], [10, 'Coffee', 'coffee|caffeine|energy drink|energy drinks|sugar|cola|tea'], [10, 'Worrying', 'stress|worry|worrying|anxiety|overthinking|thoughts|thinking|stressed|anxious'],
      ],
    },
    {
      q: 'Something to do at 3am besides scrolling', hint: 'It’s on the notepad by Kofi’s bed.',
      answers: [
        [100, 'Write it down', 'write|write down|writing|journal|list|note|notepad|to do list|diary|notebook'],
        [60, 'Fold something', 'fold|laundry|tidy|clean|chore|chores|boring task'], [60, 'Plan something nice in detail', 'imagine|daydream|picture|plan holiday|story head|make up story'], [60, 'Look out of the window', 'window|stars|moon|outside|look sky'], [60, 'Turn the pillow over', 'pillow|cold side|change position'], [60, 'Relax one muscle at a time', 'muscle|muscles|relax muscles|body scan|tense'],
        [30, 'Slow breathing', 'breathe|breathing|breath|meditate|meditation|breaths'], [30, 'Listen to something quiet', 'music|podcast|audiobook|listen|radio|white noise|rain sounds|songs'], [30, 'Stretch', 'stretch|stretching|yoga|walk|walk around'], [30, 'Draw', 'draw|drawing|colour|sketch|knit|puzzle|crossword|sudoku'], [30, 'Have some water', 'water|drink|toilet|bathroom|pee|tea|shower'], [30, 'Pray', 'pray|prayer|praying'], [30, 'Talk to someone', 'talk|call friend|helpline|wake someone|wake mum'],
        [10, 'Read', 'read|reading|book|comic'], [10, 'Count sheep', 'count|counting|sheep|count sheep'], [10, 'Sleep', 'sleep|close eyes|go back sleep|lie down|rest|sleeping|try sleep'],
      ],
    },
    {
      q: 'Movement that counts', hint: 'It was in the third part of the lesson.',
      answers: [
        [100, 'Carrying shopping', 'shopping|carrying|carry shopping|groceries|carrying bags|bags|carry'],
        [60, 'Housework', 'housework|cleaning|sweeping|mopping|chores|hoovering|vacuuming|washing up|laundry|gardening|garden'], [60, 'Playing with little brothers', 'brothers|siblings|playing kids|playing tag|babysitting|chasing|dog|walking dog'], [60, 'Skipping', 'skipping|jump rope|trampoline|hula|frisbee'], [60, 'Wheeling yourself', 'wheelchair|wheeling|pushing chair'], [60, 'Skateboarding', 'skateboarding|skating|scooter|roller skating|parkour|surfing|climbing|hiking'],
        [30, 'Stairs', 'stairs|steps|climbing stairs'], [30, 'Dancing', 'dance|dancing'], [30, 'Walking', 'walk|walking|walking school|bus stop|stroll'], [30, 'Stretching', 'stretch|stretching|yoga|pilates'], [30, 'Cycling', 'cycling|bike|biking|bicycle'], [30, 'Swimming', 'swim|swimming'], [30, 'Boxing', 'boxing|martial arts|karate|judo|taekwondo|wrestling'],
        [10, 'Running', 'run|running|jogging|jog|sprint'], [10, 'Football', 'football|soccer|basketball|netball|cricket|tennis|rugby|volleyball|badminton|hockey|baseball|futsal|sport|sports'], [10, 'The gym', 'gym|weights|push ups|pushups|workout|squats|exercise|star jumps|jumping jacks|pe'],
      ],
    },
  ],
  fight: {
    name: 'The 3am Scroll', look: 'ping', after: '6:05am', over: 'The bus is on time', leave: 'Get on',
    intro: 'One more video gives you 5 now and takes 15 on the next turn. The winning move is very boring.',
    relief: { move: 'sleep', by: .7, say: 'Fainter. The phone’s on the other side of the room.' },
    turns: [
      { when: '11:10pm', says: 'You’ve earned a break.', pile: ['Restoring a 1961 tractor, part 1'], damage: 20,
        moves: { sleep: 25, talk: 15, breathe: 10, onemore: { now: 5, later: 15 } },
        lines: { sleep: 'Phone by the door, lights off. It’s so boring that you feel slightly offended.', talk: 'You tell Yaw goodnight. He says goodnight. It’s a small thing and it does end the day.', breathe: 'In for four, out for six. Your thumb is still doing the scrolling movement by itself.', onemore: 'Part one ends just as he finds the engine number. There’s a part two.' } },
      { when: '12:30am', says: 'Part 2 is starting in 5, 4, 3…', pile: ['Part 2', 'Part 3', 'he finds the KEY'], damage: 25,
        moves: { sleep: 25, pass: 15, five: 10, onemore: { now: 5, later: 15 } },
        lines: { sleep: 'You put it across the room, face down. You will never know about the key. You’ll live.', pass: 'You notice that you want to see it. You let that be true, and close it anyway.', five: 'Teeth, water, alarm. Five minutes. It’s the first half of going to bed.', onemore: 'He finds the key. It doesn’t fit. He seems fine about it. You are not.' } },
      { when: '1:40am', says: 'Everything you haven’t done.', pile: ['bus fare', 'ring coach', 'maths q4'], damage: 30,
        moves: { check: 20, name: 15, sleep: 25, reply: { now: 5, later: 15 } },
        lines: { check: 'Can any of it be done at 1:40am? No. You write it on the pad and leave it there.', name: '“Worried about tomorrow.” All right. Tomorrow you can have a go at it.', sleep: 'Lights off, on your side, facing the wall. Your brother says “goalkeeper” very clearly in his sleep.', reply: 'You reply to nine messages at 1:52am. Two people reply back, so now you’re having a chat.' } },
      { when: '3:07am', says: 'You’re awake anyway.', pile: ['Tractor: the full film (4 hrs)', 'you may also like: boats'], damage: 30,
        moves: { moving: 10, breathe: 15, sleep: 30, onemore: { now: 5, later: 15 } },
        lines: { moving: 'You walk to the kitchen and back and have some water. It helps a bit. Better saved for the daytime.', breathe: 'Slow ones. The last one takes a while to finish, and that’s a good sign.', sleep: 'Two and a half hours is still two and a half hours. You put it by the door.', onemore: 'You are now watching a boat.' } },
      { when: '5:40am', says: 'Never sleeping again.', from: 'GET UP', pile: ['GET UP', 'GET UP', 'GET UP'], damage: 40,
        moves: { moving: 25, honest: 15, talk: 15, snooze: { now: 5, later: 15 } },
        lines: { moving: 'You walk to the bus the long way round, in the light. By the second corner you’re nearly a person.', honest: '“I slept badly,” you tell your mum. She moves your turn for the washing-up to the weekend.', talk: 'Yaw’s at the stop with his eyes closed. You stand there being tired together.', snooze: 'Nine more minutes. Then nine more. The 6:12 doesn’t wait for anybody.' } },
    ],
    ends: [[60, 'You’ll never find out about the key. You did have a decent morning.'], [30, 'Tired, and upright. Tonight the phone can start off by the door.'], [0, 'The tractor won. Try it again and put the phone down sooner.']],
  },
});
