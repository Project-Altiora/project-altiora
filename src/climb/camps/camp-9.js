/* Camp 9. Being there for a friend. Suicide is named here and nowhere else. Wording follows Orygen's #chatsafe advice: plain, no methods, no details. */
globalThis.CLIMB_CAMP(9, {
  name: 'Being there for a friend', minutes: 9, who: 'Jake', unlocks: ['friend', 'adult'],
  scene: {
    title: '“Don’t tell anyone, yeah”',
    text: 'Jake is 15 and lives two hours from the nearest counsellor. His best mate Sam has missed four trainings. Last night Sam told him not to tell anyone, and then wouldn’t say what.',
    ask: 'Have a look round his tent.',
    items: {
      sheet: { name: 'Training sheet', title: 'Training, under 16s', body: ['Eight sessions. Sam has four ticks and then four gaps.', 'Written underneath: “Sam? Anyone heard?”'] },
      phone: { name: 'Phone', title: 'Sam', chat: [['You', 'you coming friday'], ['Sam', 'nah'], ['You', 'you ok? it’s been 2 weeks'], ['Sam', 'don’t tell anyone yeah'], ['You', 'tell anyone what'], ['Sam', 'nothing. just don’t']] },
      nurse: { name: 'Door sign', title: 'School nurse', body: ['“Knock or just come in. Not only for grazed knees.”', 'Jake walks past it every day on the way to maths.'] },
      keys: { name: 'Keys', title: 'His uncle’s ute', body: ['Forty minutes to school, each way. Most of what Jake knows about his uncle came out on that road.'] },
    },
  },
  lesson: [
    {
      id: 'changed', kind: 'bins', title: 'Notice what has changed',
      text: ['One odd day doesn’t mean much. You’re looking for things that are new for him.'],
      bins: ['That’s just Sam', 'That’s new'],
      items: [
        { t: 'Always ten minutes late', bin: 0, right: true, note: 'He was late to his own birthday.' },
        { t: 'Stopped replying in the group', bin: 1, right: true, note: 'Two weeks of nothing, from someone who sends voice notes.' },
        { t: 'Hates Mondays', bin: 0, right: true, note: 'Known since year three.' },
        { t: 'Says he’s tired whenever you ask', bin: 1, right: true, note: '“Tired” is often the easiest word to reach for.' },
        { t: 'Gave you his good boots and said he won’t need them', bin: 1, right: true, note: 'This one is serious. Giving away things you care about can be a sign someone is in danger. Tell an adult the same day.' },
      ],
      done: 'You don’t have to know what it means. “I’ve noticed you’ve stopped coming” is enough to start with.',
    },
    {
      id: 'ask', kind: 'quiz', title: 'Ask plainly, somewhere easy',
      text: ['Then listen more than you talk.'],
      rounds: [
        { q: 'Where?', options: ['In front of the team', 'In the car on the way home', 'In the group chat'], right: 1, note: 'Cars and walks are good for this. You’re side by side, nobody has to look at anybody, and it ends when you get there.' },
        { q: 'How do you start?', options: ['“Cheer up, mate”', '“What’s wrong with you lately?”', '“You haven’t been at training for two weeks. What’s going on?”'], right: 2, note: 'Say what you’ve seen, then ask. It’s harder to answer that with “nothing”.' },
        { q: 'He goes quiet. What now?', options: ['Wait', 'Tell him about your own bad week', 'Change the subject'], right: 0, note: 'Count to ten in your head. People often start talking at about seven.' },
      ],
      done: 'If he says he’s fine, try again in a few days. Second time is often when people answer.',
    },
    {
      id: 'text', kind: 'talk', title: 'You’re his friend. Fixing it is someone else’s job',
      text: ['Your part is to listen and to help him reach an adult. There are three places to choose here, and no perfect line.'],
      me: 'Jake', start: 'a',
      nodes: {
        a: { from: 'Sam', says: ['you still up'], picks: [
          { t: 'yeah. what’s been going on with you', to: 'b', note: 'A real question, and it’s easy to answer.' }, { t: 'yeah. training was mad, you missed out', to: 'b2', note: 'Friendly, and it steps round the thing.' }, { t: 'why have you been ignoring everyone', to: 'b3', note: 'Fair, but he has to defend himself first.' }] },
        b: { from: 'Sam', says: ['idk. can’t be bothered with anything', 'don’t tell anyone'], next: 'c' },
        b2: { from: 'Sam', says: ['ha', 'can’t really be bothered with it anymore', 'don’t tell anyone'], next: 'c' },
        b3: { from: 'Sam', says: ['i’m not', 'just can’t be bothered with anything', 'don’t tell anyone'], next: 'c' },
        c: { picks: [
          { t: 'that sounds rough. how long’s it been like that', to: 'd', note: 'You’ve heard him, and you’ve asked something useful.' }, { t: 'you’ll be right mate', to: 'd2', note: 'Kindly meant. It also closes the door a bit.' }, { t: 'i swear i won’t tell anyone', to: 'd3', note: 'Try not to promise this. “I won’t spread it around” is one you can keep.' }] },
        d: { from: 'Sam', says: ['since about august', 'dunno what to do about it'], next: 'e' },
        d2: { from: 'Sam', says: ['yeah', 'it’s been since august though', 'dunno'], next: 'e' },
        d3: { from: 'Sam', says: ['ok', 'it’s been since august', 'dunno what to do about it'], next: 'e' },
        e: { picks: [
          { t: 'me neither. want to talk to ms hale? i’ll come in with you', to: 'f', note: 'You didn’t try to solve it, and he doesn’t have to walk in alone.' }, { t: 'have you tried going for a run', to: 'f2', note: 'Running is fine. On its own it can sound like “go and fix yourself”.' }, { t: 'i’m around whenever', to: 'f3', note: 'Good to hear. It leaves the next step up to him.' }] },
        f: { from: 'Sam', says: ['maybe', 'you’d actually come in?'], end: 'You would. You go on Wednesday, before first lesson.' },
        f2: { from: 'Sam', says: ['yeah maybe'], end: 'He doesn’t go for a run. You ask him about Ms Hale the next day instead, and he says maybe.' },
        f3: { from: 'Sam', says: ['cheers'], end: 'He means it. You ring him on Sunday so that he doesn’t have to be the one to ask.' },
      },
    },
    {
      id: 'danger', kind: 'reveal', title: 'If he might be in danger, tell an adult straight away', help: true,
      text: ['Even if you promised not to. Asking someone directly about suicide does not put the idea in their head. It can be a relief to be asked. Here is what you could say.'],
      cards: [
        { f: 'To him', b: '“I’m worried about you, so I’m telling someone. I’d rather you were angry with me.”' },
        { f: 'To ask him directly', b: '“Are you thinking about suicide?” Plain words, a calm voice. Then listen, and don’t argue with the answer.' },
        { f: 'To the adult', b: '“I’m worried Sam isn’t safe. I can’t carry this by myself.” If the first adult doesn’t act, tell another one.' },
        { f: 'If it’s happening now', b: 'Call your local emergency number. Stay with him if it’s safe for you to, and get someone else there.' },
      ],
    },
  ],
  prompts: [
    {
      q: 'Something a struggling friend might stop doing', hint: 'Look at Jake’s training sheet.',
      answers: [
        [100, 'Turning up to training', 'training|practice|going training|turning up|football|sport|sports|team|showing up|coming training|playing'],
        [60, 'Sending you rubbish videos', 'memes|sending memes|sending videos|jokes chat|voice notes'], [60, 'Arguing with you', 'arguing|teasing|annoying'], [60, 'Making plans', 'plans|planning|making plans|future'], [60, 'Singing, or humming', 'singing|humming|dancing|music|whistling'], [60, 'Looking after their stuff', 'tidying|cleaning|caring stuff|washing|showering|dressing nice|hygiene|brushing hair'], [60, 'Asking about you', 'asking you|asking questions|how are you'],
        [30, 'Hobbies', 'hobby|hobbies|gaming|drawing|reading|interests'], [30, 'Homework', 'homework|schoolwork|studying|work|trying|trying school'], [30, 'Laughing', 'laughing|smiling|joking|jokes|having fun|fun|enjoying'], [30, 'Coming to school', 'school|coming school|attending|lessons'], [30, 'Looking at you', 'eye contact|looking'], [30, 'Sleeping', 'sleep|sleeping'],
        [10, 'Texting', 'texting|replying|text|messaging|answering|calling|responding|chatting'], [10, 'Going out', 'going out|hanging out|socialising|socializing|seeing friends|leaving house|parties|meeting'], [10, 'Talking', 'talking|talk|speaking|opening up|sharing|communicating'],
      ],
    },
    {
      q: 'Someone to bring in when it’s too big for you', hint: 'It’s written on a sign.',
      answers: [
        [100, 'The school nurse', 'nurse|school nurse'],
        [60, 'A youth worker', 'youth worker|youth leader|youth club|social worker|mentor'], [60, 'A friend’s parent', 'friends mum|friends mom|friends parents|friends dad|their mum|their mom|their parents|their dad|their family'], [60, 'A religious leader', 'imam|priest|pastor|rabbi|vicar|monk|church|mosque|temple'], [60, 'The school office', 'office|receptionist|librarian|caretaker|bus driver'], [60, 'A neighbour', 'neighbour|neighbor'],
        [30, 'A coach', 'coach|trainer|pe teacher|captain'], [30, 'A counsellor', 'counsellor|counselor|therapist|psychologist|psychiatrist'], [30, 'A doctor', 'doctor|gp|hospital|paramedic'], [30, 'Emergency services', 'ambulance|emergency|999|911|000|112|police|emergency services'], [30, 'A helpline', 'helpline|hotline|childline|crisis line|lifeline'], [30, 'An aunt, uncle or grandparent', 'aunt|uncle|aunty|grandma|grandad|grandparent|cousin|nan|older brother|older sister|sibling|brother|sister'],
        [10, 'A parent', 'mum|mom|dad|parent|parents|mother|father|family|guardian'], [10, 'A teacher', 'teacher|tutor|head|principal|headteacher|school|deputy'], [10, 'An adult you trust', 'adult|trusted adult|grown up|someone older|professional|someone trust'], [10, 'Another friend', 'friend|friends|mate|best friend'],
      ],
    },
    {
      q: 'A good place for a hard conversation', hint: 'It was in the second part of the lesson.',
      answers: [
        [100, 'In the car', 'car|driving|drive|ute|van|taxi|truck|road trip|passenger seat'],
        [60, 'While you’re doing something', 'cooking|washing up|fishing|playing game|gaming|fixing|building|drawing|kicking ball|while doing'], [60, 'On the bus', 'bus|train|bus stop|on way home|way home|tram|boat'], [60, 'On the roof', 'roof|rooftop|stairs|steps|balcony|porch|garage|shed|tent'], [60, 'Round a fire', 'fire|campfire|camping|camp'], [60, 'By the water', 'beach|river|lake|sea|by water'], [60, 'Walking the dog', 'dog|walking dog'],
        [30, 'On a walk', 'walk|walking|on walk|hike|hill|mountain|forest|woods'], [30, 'In a park', 'park|bench|garden|outside|field|pitch|playground|outdoors'], [30, 'On the phone', 'phone|call|text|on call|video call|online'], [30, 'Somewhere quiet', 'quiet|private|somewhere quiet|empty classroom|library|alone|quiet place'],
        [10, 'Their house', 'house|home|bedroom|room|sofa|kitchen|living room|bed'], [10, 'A café', 'cafe|coffee shop|restaurant|coffee|starbucks|mcdonalds|shop'], [10, 'At school', 'school|classroom|lunch|playground school|canteen'],
      ],
    },
  ],
  fight: {
    name: 'Carrying It Alone', look: 'slip', after: 'Saturday', over: 'There are more people on it now', leave: 'Go and see him',
    intro: 'This is the weight on Jake. It grows every turn he holds it by himself. Telling one adult halves it. How Sam is doing is never something you win or lose here.',
    relief: { move: 'adult', by: .5, say: 'Half of what it was. Someone else has got the other end.' },
    turns: [
      { when: 'Tuesday, 6pm', says: 'He asked you not to tell.', pile: ['don’t tell anyone yeah'], damage: 20,
        moves: { honest: 15, friend: 25, minute: 10, solo: { now: 5, later: 10 } },
        lines: { honest: '“I won’t spread it around. I might need to talk to someone, though.” He says, “Whatever.” He doesn’t say no.', friend: 'You go round. You watch half a film and don’t talk about any of it. He says, “See you tomorrow?” at the door.', minute: 'You don’t have to know what to do by dinner.', solo: 'You decide you’ll handle it. You feel very grown up, and a bit sick.' } },
      { when: 'Wednesday, 9pm', says: 'What if you say the wrong thing?', pile: ['what if you make it worse', 'say something GOOD'], damage: 30,
        moves: { check: 20, friend: 25, adult: 30, research: { now: 5, later: 15 } },
        lines: { check: 'What would you tell a friend in your spot? That asking was the right thing, and that nobody’s got the perfect line.', friend: 'You ask if he wants to kick a ball about. He says twenty minutes. It’s an hour.', adult: 'You tell your uncle on the drive home, looking at the road. He says, “You were right to tell me.” Then, “What does he need?”', research: 'You read about it until 1am. You now know a lot of words.' } },
      { when: 'Thursday, 8am', says: 'You’re the only one who knows.', pile: ['you’re the only one who knows', 'it’s on you', 'don’t mess up'], damage: 40,
        moves: { adult: 35, talk: 20, name: 15, act: { now: 5, later: 15 } },
        lines: { adult: 'You knock on Ms Hale’s door. “It’s about a mate.” She puts her pen down. It takes four minutes, and then you’re not the only one who knows.', talk: 'You tell Kofi you’re worried about a mate, no names. He says he’d want someone to do the same for him.', name: '“Scared,” for him. And “heavy”, which isn’t a feeling, but it’s close enough.', act: 'You act normal. You’re so normal at lunch that two people ask what’s wrong.' } },
      { when: 'Thursday, 11pm', says: 'He hasn’t replied since four.', pile: ['delivered', 'delivered', 'why isn’t he replying'], damage: 50,
        moves: { adult: 35, breathe: 15, friend: 15, watch: { now: 5, later: 20 } },
        lines: { adult: 'You wake your uncle. He rings Sam’s dad, who says he’s there, he’s asleep, and thank you. You’re allowed to wake people up for this.', breathe: 'Slow ones. They don’t answer the question. They do help you decide who to ring.', friend: 'You message, “no need to reply, just saying night”. In the morning there’s a thumbs up.', watch: 'You watch the screen until 2am. It’s a very small thing to be holding all of this.' } },
      { when: 'Friday, training', says: 'You should be able to fix this.', pile: ['a real mate would fix it', 'you should’ve noticed earlier'], damage: 60,
        moves: { moving: 20, adult: 25, honest: 25, promise: { now: 5, later: 15 } },
        lines: { moving: 'You run until your legs hurt more than your head does. Nobody needs anything from you for ninety minutes.', adult: 'Ms Hale finds you after. She’s spoken to his family, and she asks how you’ve been. You hadn’t expected that question.', honest: '“I can’t fix it, and I’m not going anywhere,” you tell him. He nods at his shoes.', promise: 'You promise yourself you’ll be available every minute of every day. You’re also 15.' } },
    ],
    ends: [[60, 'You did the friend part, and other people are doing theirs. You’re allowed to sleep.'], [30, 'You carried it for longer than you needed to, and then you didn’t.'], [0, 'Too heavy for one person. That was always going to be true. Try it again and tell an adult earlier.']],
  },
});
