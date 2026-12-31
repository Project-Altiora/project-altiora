/* Camp 10. Getting help. */
globalThis.CLIMB_CAMP(10, {
  name: 'Getting help', minutes: 9, who: 'Tomás', unlocks: ['ask'],
  scene: {
    title: 'He passed',
    text: 'Tomás’s exam was six weeks ago, and he got in. He still isn’t sleeping. Nothing is much fun. He keeps telling himself that other people have it worse.',
    ask: 'Have a look round his tent.',
    items: {
      result: { name: 'Result', title: 'University entrance exam: pass', body: ['“You have been offered a place to begin in March. Please reply within 21 days.”', 'It’s day nineteen.'] },
      calendar: { name: 'Calendar', title: 'December', body: ['Every day since the exam has a cross on it. He isn’t counting down to anything.'] },
      visit: { name: 'Leaflet', title: 'Your first visit', body: ['We’ll ask how things have been, and since when. You can ask who will know you were here.', 'On the back: “Not a good fit? You can ask to see someone else. Nobody will mind.”'] },
      phone: { name: 'Phone', title: '03:52', chat: [['Rafa', 'haven’t seen you in weeks'], ['Rafa', 'you alive?']] },
    },
  },
  lesson: [
    {
      id: 'when', kind: 'bins', title: 'When to ask',
      text: ['When it has lasted a couple of weeks, or when it’s getting in the way of your life. If you feel unsafe, today. Where would you put these?'],
      bins: ['Keep an eye on it', 'Ask someone this week', 'Tell someone today'],
      items: [
        { t: 'In a bad mood since yesterday', bin: 0, right: true, note: 'See how the week goes.' },
        { t: 'Hasn’t slept properly for three weeks', bin: 1, right: true, note: 'Three weeks is long enough. You don’t need another reason.' },
        { t: 'Doesn’t feel safe at home', bin: 2, right: true, note: 'Today, to any adult you trust outside the house.' },
        { t: 'Nervous about a party', bin: 0, right: true, note: 'Ordinary, and it ends when the party does.' },
        { t: 'Used to love football and now can’t be bothered. It’s been a month', bin: 1, right: true, note: 'It’s getting in the way of something you care about.' },
        { t: 'Scared of what you might do', bin: 2, right: true, note: 'Today. The Help button is up there, and it’s for exactly this.' },
      ],
      done: '“Bad enough” isn’t on the list. You don’t have to win a competition to ask.', help: true,
    },
    {
      id: 'who', kind: 'reveal', title: 'Who to ask', help: true,
      text: ['Start with whoever is easiest to reach. What’s free depends on where you live.'],
      cards: [
        { f: 'Someone you trust', b: 'A parent, an aunt, a coach, a friend’s mum. They don’t need to be an expert. They can help you make the call.' },
        { f: 'A school nurse or counsellor', b: 'Usually free, and you don’t have to travel. You can ask what they keep private before you start.' },
        { f: 'A doctor', b: 'You can go about this. They hear it several times a day.' },
        { f: 'One more', b: 'It’s been in the top corner of every screen since Camp 1.' },
      ],
    },
    {
      id: 'say', kind: 'write', title: 'What to say',
      text: ['Two sentences is plenty. Pick from these or write your own, then copy it.'],
      first: ['I haven’t been doing well for about a month.', 'I’m not sleeping and I don’t know why.', 'I’ve been worried about nearly everything lately.', 'I don’t know if this counts, but something’s not right.'],
      second: ['Can you help me work out who to talk to?', 'Can we talk about it on the way home?', 'Could you come with me to see someone?', 'I don’t need you to fix it. Can you just listen?'],
      note: 'We don’t save or send anything you write here.',
      copied: 'Copied. Paste it into a note on your phone. If you go to an appointment, take the note with you and read it out.',
      manual: 'It’s selected. Copy it from there into a note on your phone.',
    },
    {
      id: 'next', kind: 'talk', title: 'What happens next',
      text: ['They ask you some questions, and you can ask some too. Here’s Tomás’s first visit. Ask her whatever you like.'],
      me: 'Tomás', free: true, start: 'a',
      nodes: {
        a: { from: 'Dr Lima', says: ['Hi Tomás. We’ve got about forty minutes. Is there anything you’d like to ask me first?'], picks: [
          { t: 'Who will you tell?', to: 'who' }, { t: 'Do I have to talk about everything?', to: 'all' }, { t: 'What if I cry?', to: 'cry' }, { t: 'Is this bad enough to be here?', to: 'enough' }] },
        who: { from: 'Dr Lima', says: ['Nobody, unless I think you or someone else is in danger. I’d tell you before I did. The rules change from place to place, so it’s always worth asking.'] },
        all: { from: 'Dr Lima', says: ['No. Start wherever you like, and skip what you like.'] },
        cry: { from: 'Dr Lima', says: ['Then there are tissues. Plenty of people do. Plenty don’t.'] },
        enough: { from: 'Dr Lima', says: ['You’ve had six weeks of bad sleep and you’re here. That’s enough.'] },
      },
      done: 'If the first person doesn’t help, try another one. That happens a lot, and it isn’t your fault.',
    },
  ],
  prompts: [
    {
      q: 'Someone you could talk to first', hint: 'It’s been on every screen.',
      answers: [
        [100, 'A helpline', 'helpline|hotline|help line|childline|child helpline|crisis line|lifeline|text line|chat line|help button|find helpline|kids helpline'],
        [60, 'A friend’s parent', 'friends mum|friends mom|friends dad|friends parents'], [60, 'A pharmacist', 'pharmacist|chemist'], [60, 'A religious leader', 'imam|priest|pastor|rabbi|vicar|monk'], [60, 'A youth worker', 'youth worker|youth leader|social worker|mentor'], [60, 'A neighbour', 'neighbour|neighbor'], [60, 'Someone who’s been through it', 'been through|same thing|support group|peer|older student'],
        [30, 'School nurse', 'nurse|school nurse'], [30, 'Counsellor', 'counsellor|counselor|therapist|psychologist|psychiatrist'], [30, 'Doctor', 'doctor|gp'], [30, 'Coach', 'coach|trainer|boss|manager'], [30, 'Grandparent, aunt or uncle', 'grandma|grandad|grandparent|aunt|uncle|cousin|nan|godmother|godfather'], [30, 'Brother or sister', 'brother|sister|sibling'],
        [10, 'Parent', 'mum|mom|dad|parent|parents|mother|father|family|guardian'], [10, 'Friend', 'friend|friends|best friend|mate|boyfriend|girlfriend|partner'], [10, 'Teacher', 'teacher|tutor|principal|headteacher|school'], [10, 'An adult you trust', 'adult|trusted adult|someone trust|professional'],
      ],
    },
    {
      q: 'Something you can ask a counsellor', hint: 'It’s on the back of the leaflet.',
      answers: [
        [100, 'Can I see someone else?', 'see someone else|someone else|different counsellor|switch|change counsellor|another counsellor|different person|swap|see different'],
        [60, 'Can I bring someone?', 'bring someone|bring friend|come with me|mum come'], [60, 'Can we do this another way?', 'online|by text|by phone|write instead|walk|video|draw|interpreter|translator'], [60, 'What do you write down?', 'write down|notes|records|record'], [60, 'What have you seen work?', 'what works|work for others|does it work|seen before|others like me'], [60, 'Can I stop?', 'stop|leave|quit|take break|skip'], [60, 'What’s that plant?', 'plant|how are you|your day|favourite'],
        [30, 'Who will you tell?', 'who tell|will you tell|confidential|private|secret|tell parents|tell mum|tell my|privacy|who knows'], [30, 'How long does it take?', 'how long|how many|sessions|when next|how often|time'], [30, 'Is it free?', 'free|cost|how much|pay|price'], [30, 'Is this normal?', 'normal|bad enough|am i okay|am i crazy|others feel|serious'], [30, 'What’s wrong with me?', 'wrong with me|diagnosis|do i have|why feel|why am i|what have i got'],
        [10, 'What should I do?', 'what do|what should|advice|help me|how can i|how do i|how stop|tips|how cope|get better|feel better|deal with'], [10, 'Can we talk?', 'can we talk|talk|listen|can i talk'],
      ],
    },
    {
      q: 'Something to bring to a first appointment', hint: 'It’s where your two sentences went.',
      answers: [
        [100, 'A note on your phone', 'note|notes|phone|note phone|sentences|written down|what say|script|two sentences|list problems|list|notes app'],
        [60, 'A date it started', 'date|when started|timeline|diary|sleep diary|calendar|mood diary|journal'], [60, 'A list of your medicines', 'medicine|medicines|medication|medical history|allergies'], [60, 'An interpreter', 'interpreter|translator'], [60, 'Something to fiddle with', 'fidget|fidget toy|stress ball|keys|toy|something hold|teddy'], [60, 'A jumper', 'jumper|hoodie|jacket|sweater|coat|comfy clothes'], [60, 'Bus fare', 'bus fare|money|travel card|bus pass|directions|map|address'],
        [30, 'Questions', 'question|questions|list questions'], [30, 'Water', 'water|drink|bottle|snack'], [30, 'Tissues', 'tissue|tissues|hanky'], [30, 'Pen and paper', 'pen|paper|notebook|notepad|pencil|book'], [30, 'Your ID or a letter', 'id|letter|card|insurance|form|forms|documents|referral'], [30, 'Headphones', 'headphones|earphones|music'],
        [10, 'A parent', 'parent|mum|mom|dad|parents|family|adult|guardian|sister|brother'], [10, 'A friend', 'friend|friends|someone|mate|partner'], [10, 'Yourself', 'yourself|myself|me|honesty|open mind|truth|courage|feelings|patience|confidence'],
      ],
    },
  ],
  fight: {
    name: 'Not Bad Enough', look: 'slip', after: 'Later that day', over: 'You asked', leave: 'Put the kettle on',
    intro: 'It says other people need help more than you do. It gets harder to argue with every turn you wait, and it ends when you ask one person.',
    stopOn: 'ask', stopSay: 'You asked, so it’s over. There’s nothing else to beat.', last: 'It’s still going, because nobody’s been asked yet. In the game you can play it again. Outside the game, you can ask today.',
    turns: [
      { when: 'Monday, 4am', says: 'You passed. What’s your problem?', pile: ['you PASSED'], damage: 20,
        moves: { name: 15, honest: 15, breathe: 10, bottle: { now: 5, later: 10 } },
        lines: { name: '“Flat.” It’s been flat since November. The exam being over didn’t change that.', honest: 'Rafa asks if you’re alive. “Sort of,” you write. He sends back a question mark, and then he rings.', breathe: 'Slow ones, in the dark. It’s still four in the morning. It’s a slightly softer four in the morning.', bottle: 'You tell yourself to be grateful. It works until about breakfast.' } },
      { when: 'Tuesday, noon', says: 'Other people have it worse.', pile: ['other people have it worse', 'much worse'], damage: 25,
        moves: { check: 20, friend: 25, ask: 25, compare: { now: 5, later: 15 } },
        lines: { check: 'Some do. Would you tell a friend with a broken finger to come back when it’s a broken arm?', friend: 'You go and see Rafa. You play two games of cards. He notices that you laugh once, and that he hasn’t heard it for a while.', ask: 'You show your mum the note on your phone, because saying it felt like too much. She reads it. “Right,” she says, and gets her shoes.', compare: 'You think of six people who have it worse. You feel no better, and also guilty.' } },
      { when: 'Wednesday, 7pm', says: 'It’ll pass by itself.', pile: ['give it another week', 'then another', 'then another'], damage: 30,
        moves: { check: 15, moving: 20, ask: 30, wait: { now: 5, later: 15 } },
        lines: { check: 'It might. You’ve been saying that for six weeks. You could wait for it and tell someone as well.', moving: 'You walk to the river and back. It helps for as long as the walk does.', ask: '“I haven’t been doing well for about a month. Can you help me work out who to talk to?” Your cousin says, “Yes. Give me ten minutes.”', wait: 'You give it another week. You’ve got a whole collection of those.' } },
      { when: 'Thursday, 3am', says: 'You’d be wasting their time.', pile: ['they’re busy', 'they have REAL patients', 'don’t bother them'], damage: 35,
        moves: { sleep: 15, talk: 25, ask: 40, draft: { now: 5, later: 15 } },
        lines: { sleep: 'Phone by the door, lights off. You get four hours, which is up on last night.', talk: 'Noor says she thought that too. “Then she said she’d rather be bored than not know.”', ask: 'You message a helpline. A person called Dani writes back in two minutes and asks how long it’s been like this.', draft: 'You write the message. You delete the message. You write it again with fewer feelings in it.' } },
      { when: 'Friday, 5pm', says: 'You’ve left it too late now.', pile: ['too late now', 'they’ll ask why you waited', 'just leave it'], damage: 40,
        moves: { adult: 35, ask: 45, honest: 20, cancel: { now: 10, later: 20 } },
        lines: { adult: 'You tell your dad it’s been two months. He doesn’t ask why you waited. He asks if you want him to come.', ask: 'You ring. “I should have called ages ago,” you say. “You’ve called now,” she says. “What’s been happening?”', honest: '“I’m not okay, and I didn’t know how to say it.” Rafa says, “You just did.”', cancel: 'You close the tab. It’s a relief, until it’s quiet.' } },
    ],
    ends: [[60, 'You’ve got an appointment on Tuesday. Nothing’s fixed yet, and you’re not the only one working on it.'], [30, 'It took a few days, and you asked. Most people take longer than that.'], [0, 'It wears you down, and that’s how it works. Try it again and ask sooner.']],
  },
});
