/* Camp 5. When your thoughts spiral. */
globalThis.CLIMB_CAMP(5, {
  name: 'When your thoughts spiral', minutes: 8, who: 'Linh', unlocks: ['check', 'pass'],
  scene: {
    title: 'It is now Saturday',
    text: 'Linh is 16 and hard of hearing. On Tuesday, in a group call, she misheard a question and answered a different one. Nobody said anything. She has gone over it every night since.',
    ask: 'Have a look round her tent.',
    items: {
      fortune: { name: 'Phone', title: '00:36', body: ['“You already know how this ends. Someone is thinking about what you said.”', 'It’s a horoscope app. It says that to everybody.'] },
      notes: { name: 'Notebook', title: 'Tuesday to Saturday', body: ['Tues, she asked what I thought and I said “yes”. Wed, nobody mentioned it. Thurs, nobody mentioned it, which is worse.', 'Fri, she said hi. Normal hi? Sat, why did I say YES.'] },
      sign: { name: 'Trail sign', title: 'Do not think about the drop', body: ['She had been doing fine until she read it.'] },
      aid: { name: 'Hearing aids', title: 'Hearing aids', body: ['The captions were off on Tuesday, so she guessed. She guesses a lot, and she’s usually right.'] },
    },
  },
  lesson: [
    {
      id: 'facts', kind: 'bins', title: 'Thoughts can feel like facts',
      text: ['Especially late at night. A lot of them are guesses. Sort Linh’s.'],
      bins: ['Fact', 'Guess'],
      items: [
        { t: 'I answered the wrong question.', bin: 0, right: true, note: 'It happened. It took about four seconds.' },
        { t: 'Everyone thinks I’m stupid.', bin: 1, right: true, note: 'She’d have to ask everyone.' },
        { t: 'Nobody mentioned it on Wednesday.', bin: 0, right: true, note: 'True. There are lots of possible reasons for that, and most are boring.' },
        { t: 'They’re only being nice about it.', bin: 1, right: true, note: 'That’s a guess about what’s inside someone else’s head.' },
        { t: 'Mai said hi on Friday.', bin: 0, right: true, note: 'Fact.' },
        { t: 'It was a weird hi.', bin: 1, right: true, note: 'Mai had toothpaste on her chin and was thinking about that.' },
      ],
      done: 'Three facts, and none of them are very interesting. The guesses are where the noise comes from.',
    },
    {
      id: 'traps', kind: 'quiz', title: 'Three common traps',
      text: ['Mind reading is deciding what people think without asking. Worst case is jumping to the end of the disaster. All or nothing means one slip ruins everything. Which is which?'],
      rounds: [
        { q: '“They all noticed and they’re talking about it.”', options: ['Mind reading', 'Worst case', 'All or nothing'], right: 0, note: 'She’s written both sides of a conversation she wasn’t in.' },
        { q: '“I’ll never be able to do group work again.”', options: ['Mind reading', 'Worst case', 'All or nothing'], right: 1, note: 'Four seconds on Tuesday, and now there’s a whole career gone.' },
        { q: '“I ruin every single call.”', options: ['Mind reading', 'Worst case', 'All or nothing'], right: 2, note: 'She’s been on about sixty calls this year. One went wrong.' },
        { q: '“She said hi, so she must feel sorry for me.”', options: ['Mind reading', 'Worst case', 'All or nothing'], right: 0, note: 'It was still just a hi.' },
      ],
      done: 'Everyone’s head does these. Spotting which one it is already takes some of the air out of it.',
    },
    {
      id: 'check', kind: 'steps', look: 'rewrite', title: 'Check it',
      text: ['Three questions, in order. Watch what happens to the thought.'],
      steps: [
        { t: '“Everyone thinks I’m stupid.”', s: 'That’s how it sounds at 00:36.' },
        { t: '“I answered the wrong question once.”', s: 'What do I actually know? I misheard. I said yes. The call went on.' },
        { t: '“Some people noticed, and some were probably on mute.”', s: 'What else could it be? They didn’t hear it, they forgot, or they were worrying about their own bit.' },
        { t: '“I misheard one question and it was awkward for four seconds.”', s: 'What would I tell a friend? That. And also, turn the captions on.' },
      ],
      button: 'Next question', again: 'Start again',
      done: 'It didn’t turn into a happy thought. It turned into an accurate one, which is easier to sleep next to.',
    },
    {
      id: 'drift', kind: 'drift', title: 'Some thoughts don’t need an answer',
      text: ['You can notice a thought, let it be there, and get on with your evening. Here are five of Linh’s. Let them go past, or argue with one and see what it does.'],
      items: [
        { t: 'why did i say yes', back: 'WHY did i say YES though' },
        { t: 'they went quiet after', back: 'they definitely went quiet' },
        { t: 'did i lock the door', back: 'go and check the door' },
        { t: 'mai’s hi was weird', back: 'was it pity' },
        { t: 'maybe i should leave the group', back: 'leave before they ask you to' },
      ],
      done: 'This is the part people call mindfulness. It suits some people and annoys others. If it isn’t for you, use one of the other moves.',
    },
  ],
  prompts: [
    {
      q: 'A thinking trap', hint: 'There’s an app for it on Linh’s phone.',
      answers: [
        [100, 'Fortune telling', 'fortune telling|fortune|predicting|predict|predicting future|horoscope|future|see future'],
        [60, 'Labelling yourself', 'labelling|labeling|label|calling yourself|im stupid|im loser|name calling'], [60, 'Taking it personally', 'personal|personally|personalising|personalizing|my fault|blaming myself|self blame|blame'], [60, '“Should” statements', 'should|should statements|must'], [60, 'Only noticing the bad bits', 'filter|filtering|ignoring good|only bad|discounting positive|negativity bias'], [60, 'Thinking a feeling is a fact', 'emotional reasoning|feelings facts|feel true'],
        [30, 'All or nothing', 'all nothing|black white|always never|perfectionism|perfect|ruined'], [30, 'Mind reading', 'mind reading|read minds|think knows|assuming others|assumptions|assuming|assume'], [30, 'Comparing', 'comparing|compare|comparison|others better'], [30, 'Making it general', 'generalising|generalizing|overgeneralising|overgeneralizing|always happens'],
        [10, 'Worst case', 'worst|worst case|catastrophising|catastrophizing|disaster|what if|exaggerating'], [10, 'Overthinking', 'overthinking|over thinking|replaying|ruminating|rumination|spiral|spiralling|spiraling|looping'], [10, 'Thinking negatively', 'negative|negative thinking|pessimistic|pessimism|doubt|self doubt|worrying|everyone hates'],
      ],
    },
    {
      q: 'Something that keeps a thought looping', hint: 'There’s a sign about it.',
      answers: [
        [100, 'Trying not to think about it', 'not think|trying not think|dont think|pushing away|push away|avoiding thought|suppressing|suppress|block out|blocking|ignoring it|trying forget|trying stop|avoid|avoiding'],
        [60, 'Asking everyone if it was bad', 'reassurance|asking everyone|asking people|keep asking'], [60, 'Rereading the messages', 'rereading|reread|messages|checking chat|old texts|screenshots'], [60, 'Looking it up', 'googling|google|searching|looking up'], [60, 'Being tired', 'tired|no sleep|exhausted|lack sleep'], [60, 'Waiting for a reply', 'waiting|no reply|left read|seen'], [60, 'Writing the comeback in your head', 'comeback|imagining conversation|rehearsing|practising'],
        [30, 'Having nothing to do', 'bored|boredom|nothing do|sitting around|empty time'], [30, 'Silence', 'silence|quiet|shower'], [30, 'Scrolling', 'scrolling|social media|phone|tiktok|instagram'], [30, 'Regret', 'regret|embarrassment|embarrassed|guilt|shame|embarrassing'], [30, 'Not knowing', 'uncertainty|not knowing|unsure|no answer|unanswered'], [30, 'Being reminded of it', 'reminder|reminders|seeing them|triggers|trigger'],
        [10, 'Being alone', 'alone|lonely|on own|isolation'], [10, 'Lying awake', 'night|bed|lying awake|cant sleep|dark|sleeping'], [10, 'Stress', 'stress|anxiety|worry|worrying|fear|stressed|anxious'], [10, 'Overthinking it', 'overthinking|thinking|replaying|focusing|dwelling'],
      ],
    },
    {
      q: 'A way to check a thought', hint: 'It’s one of the three questions in the lesson.',
      answers: [
        [100, 'What would I tell a friend?', 'tell friend|friend said|say friend|if friend|friends shoes|advice friend|friend thought'],
        [60, 'Will it matter in a year?', 'year|matter tomorrow|next week|five years|in week|future matter|long run'], [60, 'Write it down and read it back', 'write|write down|writing|journal|read back|diary|paper'], [60, 'Sleep on it first', 'sleep|tomorrow|morning|wait|later'], [60, 'Say it out loud', 'out loud|aloud|say loud|silly voice'], [60, 'Look for the trap', 'trap|which trap|spot trap|name it|label'], [60, 'Has it been wrong before?', 'been wrong|happened before|last time|before'],
        [30, 'What else could it be?', 'what else|other reason|other explanation|another way|alternative|different view|perspective|other side'], [30, 'What do I actually know?', 'actually know|know|sure|do i know|certain'], [30, 'Is it a fact or a guess?', 'fact|facts|guess|opinion|true|is true|real|realistic'],
        [10, 'Look for proof', 'proof|evidence|logic|logical|research'], [10, 'Ask someone', 'ask|ask someone|talk|talk someone|check with|ask them|friend|parent|mum|teacher'], [10, 'Take a breath', 'breathe|breath|calm|calm down|pause|step back|think'],
      ],
    },
  ],
  fight: {
    name: 'The Replay', look: 'slip', after: 'Sunday, 9am', over: 'You slept', leave: 'Get up',
    intro: 'It’s the same four seconds, a bit worse each time. Pushing it away works for a moment and brings it back. Checking it or letting it pass wears it out.',
    relief: { move: 'check', by: .85, say: 'Quieter, because you’ve checked it.' },
    turns: [
      { when: 'Saturday, 11pm', says: 'You said the wrong thing on Tuesday.', pile: ['you said the wrong thing'], damage: 20,
        moves: { check: 20, pass: 15, name: 15, push: { now: 5, later: 15 } },
        lines: { check: 'What do you know? You misheard. You said “yes” to “what do you think”. That’s the whole case file.', pass: 'There it is. Hello, Tuesday. You carry on brushing your teeth.', name: '“Embarrassed.” It’s a smaller word than the feeling was pretending to be.', push: 'Don’t think about it. Don’t think about it. You’re now thinking about it with extra detail.' } },
      { when: '11:50pm', says: 'Everybody noticed.', pile: ['everybody noticed', 'you said YES'], damage: 25,
        moves: { check: 25, pass: 15, talk: 30, reread: { now: 5, later: 15 } },
        lines: { check: 'Everybody? There were six people, and two had their cameras off. One was definitely eating.', pass: 'You let it talk. It hasn’t got any new material.', talk: 'You text Mai, “was tuesday awful”. She writes back, “what happened on tuesday”.', reread: 'You go back through the chat for clues. There’s a thumbs up from 4:12pm. What kind of thumbs up?' } },
      { when: '12:40am', says: 'They’re still laughing about it.', pile: ['they’re still laughing', 'there’s probably a group chat about it'], damage: 25,
        moves: { check: 20, pass: 20, breathe: 15, search: { now: 5, later: 15 } },
        lines: { check: 'What would you tell a friend? That nobody laughs about anything for five days. You’d be quite firm with her.', pass: 'Noted. You turn your pillow over to the cold side.', breathe: 'In for four, out for six. You’re not trying to win. You’re trying to get to sleep.', search: 'You search “how long do people remember embarrassing things”. It’s 1:15am now.' } },
      { when: '1:20am', says: 'It’ll happen again on Monday.', pile: ['it’ll happen again', 'every call', 'forever'], damage: 30,
        moves: { five: 25, check: 20, pass: 15, plan: { now: 5, later: 15 } },
        lines: { five: 'You write one message for the morning: “Can we have captions on in calls? I’m guessing half of it.” It takes two minutes.', check: 'That’s fortune telling. You’re not even good at the lottery.', pass: 'It might. That’s Monday’s job. You leave it there.', plan: 'You prepare eleven possible sentences for Monday. You will remember none of them.' } },
      { when: '1:55am', says: 'Go over it one more time.', pile: ['one more time', 'from the beginning'], damage: 40,
        moves: { pass: 30, name: 15, breathe: 15, onemore: { now: 5, later: 20 } },
        lines: { pass: 'No thanks. It goes past like a bus you didn’t need. A bit later you notice you’d been thinking about something else.', name: '“Tired,” mostly. It’s 1:55 and this is mainly tired.', breathe: 'Three slow ones. The third turns into a yawn.', onemore: 'All right, one more time. She said “what do you think”, and you said “yes”, and…' } },
    ],
    ends: [[60, 'You asked for captions on Monday. Three other people said they’d wanted them too.'], [30, 'It got quieter. It may turn up again tomorrow, and you’ve got two ways to deal with it now.'], [0, 'A long night with a short memory. Try it again and push it away less.']],
  },
});
