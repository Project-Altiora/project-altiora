/* Camp 3. Naming what you feel. */
globalThis.CLIMB_CAMP(3, {
  name: 'Naming what you feel', minutes: 7, who: 'Aisha', unlocks: ['name'],
  scene: {
    title: 'It was only a spoon',
    text: 'Aisha is 15. Her mum is ill, so Aisha gets her two brothers up, dressed and out of the door. This morning she shouted at Bilal about a spoon.',
    ask: 'Have a look round her tent.',
    items: {
      clock: { name: 'Clock', title: '5:10am', body: ['She set it for 5:30. She was awake anyway.'] },
      dentist: { name: 'Dentist card', title: 'Shalimar Dental', body: ['Appointment on 14 March, 4pm.', 'Then, in pen: “Still grinding your teeth? Third time I’ve asked! Dr S.”'] },
      list: { name: 'List', title: 'Today', body: ['Bilal’s PE kit, done. Hamza’s form, done. Mum’s prescription, done. Packed lunch, twice, done.', 'Rice and washing powder. Chemistry homework. Ring Mum’s work. At the bottom: “sleep??”'] },
      phone: { name: 'Phone', title: 'Zara', chat: [['Zara', 'you coming saturday?'], ['You', 'can’t. got the boys'], ['Zara', 'you ALWAYS have the boys'], ['Zara', 'nvm it’s fine'], ['You', 'sorry']] },
    },
  },
  lesson: [
    {
      id: 'signal', kind: 'bins', title: 'Feelings carry information',
      text: ['Something matters to you, or something is missing. Which one is each of these telling you?'],
      bins: ['Something matters', 'Something is missing'],
      items: [
        { t: 'Nervous before singing on your own', bin: 0, note: 'You want it to go well. That’s all nerves are saying.' },
        { t: 'Lonely at a party', bin: 1, note: 'Plenty of people there. What’s missing is one you can talk to.' },
        { t: 'Furious when a mate gets picked on', bin: 0, note: 'You care about him, and about things being fair.' },
        { t: 'Bored in every lesson for a month', bin: 1, note: 'Could be sleep, could be a challenge, could be a friend in the room.' },
        { t: 'Jealous of your friend’s sister', bin: 1, note: 'Jealousy is quite good at pointing. What has she got that you’d like?' },
      ],
      done: 'A few could go either way. The useful bit is asking the question.',
    },
    {
      id: 'where', kind: 'reveal', title: 'They often show up in your body first',
      text: ['Before you’ve got a word for it, something has usually gone tight, hot or heavy. Tap the places you know about.'],
      cards: [
        { f: 'Chest', b: 'Tight, or like you’ve run up the stairs. Worry often turns up here.' },
        { f: 'Stomach', b: 'Butterflies, knots, feeling sick before school.' },
        { f: 'Hands', b: 'Cold, shaky, or in fists without you noticing.' },
        { f: 'Face', b: 'Hot when you’re embarrassed. Hot when you’re angry as well, which is confusing.' },
        { f: 'Shoulders', b: 'Up by your ears. Have a look at where yours are right now.' },
        { f: 'One more', b: 'Aisha’s dentist has spotted it. Three times.' },
      ],
    },
    {
      id: 'under', kind: 'steps', look: 'layers', title: 'Anger can sit on top of something else',
      text: ['Bilal took the wrong spoon. The shouting had started a long way before that. Lift the anger and look underneath.'],
      steps: [
        { t: 'Angry', s: 'About a spoon. The spoon was the last thing to happen.' },
        { t: 'Embarrassed', s: 'Hamza’s form was late, and his teacher rang about it in front of people.' },
        { t: 'Overlooked', s: 'Everyone asks how Mum is. Nobody has asked how Aisha is since Tuesday.' },
        { t: 'Worried', s: 'Mum’s next appointment is on Thursday.' },
      ],
      button: 'Look underneath', again: 'Put it back',
      done: 'She still owes Bilal a sorry. Now she also knows what she needs, and it isn’t a spoon.',
    },
    {
      id: 'zoom', kind: 'zoom', title: 'A more exact word points to a next step',
      text: ['“Bad” doesn’t tell you what to do. Start there and keep choosing until something fits. Use today, or use Aisha’s morning.'],
      root: 'Bad',
      tree: {
        'Low': { 'Left out': 'Message one of them directly. One person is easier than a group.', 'Let down': 'Tell them what you were hoping for. They may not know.', 'Lonely': 'One person, one plan, this week. It can be a boring plan.', 'Homesick': 'Ring someone who knows the place you miss.' },
        'Angry': { 'Overlooked': 'Say what you’ve been doing and what you need. People often haven’t noticed.', 'Embarrassed': 'Say it out loud to someone kind. It shrinks fast once it’s been said.', 'Treated unfairly': 'Write down what happened, then tell someone who can do something about it.', 'Fed up': 'Something has to come off your list. Pick what.' },
        'Worried': { 'Nervous': 'It matters to you. Do one small part of it now.', 'Overwhelmed': 'Write it all down, then pick one. The rest can wait on the paper.', 'Unsure': 'Ask the question you’ve been putting off.', 'Unsafe': 'Tell an adult you trust today. If it’s happening now, get to other people and call your local emergency number.' },
        'Worn out': { 'Drained': 'Cancel something small, and don’t explain it too much.', 'Numb': 'Common after a long stretch of stress. If it lasts a couple of weeks, tell someone.', 'Bored': 'Change the room you’re in, or who’s in it.' },
        'Not sure yet': 'Fine. “Not sure yet” is a real answer. Come back to it after some sleep or a walk.',
      },
      done: 'It doesn’t have to be the perfect word. It has to be better than “bad”.',
    },
  ],
  prompts: [
    {
      q: 'Something that can hide behind anger', hint: 'Look at Aisha’s clock.',
      answers: [
        [100, 'Being tired', 'tired|tiredness|exhausted|exhaustion|no sleep|lack sleep|sleep|sleepy|sleep deprived|knackered'],
        [60, 'Feeling overlooked', 'overlooked|ignored|unheard|invisible|unappreciated|not listened'], [60, 'Being in pain', 'pain|headache|ill|sick|period|hormones'], [60, 'Being hungry', 'hungry|hunger|hangry'], [60, 'Guilt', 'guilt|guilty|regret'], [60, 'Grief', 'grief|loss|missing someone'], [60, 'Feeling powerless', 'powerless|helpless|no control|trapped|stuck'],
        [30, 'Embarrassment', 'embarrassed|embarrassment|humiliated|humiliation'], [30, 'Jealousy', 'jealous|jealousy|envy'], [30, 'Stress', 'stress|stressed|pressure|overwhelmed'], [30, 'Shame', 'shame|ashamed|insecure|insecurity'], [30, 'Loneliness', 'lonely|loneliness|left out'],
        [10, 'Sadness', 'sad|sadness|upset|crying|depression'], [10, 'Fear', 'fear|scared|afraid|worry|worried|anxiety|anxious'], [10, 'Being hurt', 'hurt|hurt feelings|betrayed|betrayal|disappointed|disappointment|frustration|frustrated'],
      ],
    },
    {
      q: 'Where feelings show up in the body', hint: 'Someone wrote it on a card for Aisha.',
      answers: [
        [100, 'Jaw', 'jaw|teeth|clenched jaw|grinding teeth|grind teeth'],
        [60, 'Legs', 'legs|knees|feet|foot|toes|leg'], [60, 'Back', 'back|spine'], [60, 'Skin', 'skin|goosebumps|hair|spots'], [60, 'Eyes', 'eyes|eyebrows|forehead|eye'], [60, 'Breathing', 'breath|breathing|lungs'], [60, 'Voice', 'voice|mouth|lips|tongue'],
        [30, 'Throat', 'throat|neck|lump throat'], [30, 'Shoulders', 'shoulders|shoulder|muscles'], [30, 'Hands', 'hands|fists|fingers|palms|hand|arms'], [30, 'Face', 'face|cheeks|ears'], [30, 'Head', 'head|headache|brain|temples|mind'],
        [10, 'Chest', 'chest'], [10, 'Heart', 'heart|heartbeat'], [10, 'Stomach', 'stomach|tummy|belly|gut|butterflies'],
      ],
    },
    {
      q: 'A more exact word for “bad”', hint: 'It was on the last lesson screen, under “Low”.',
      answers: [
        [100, 'Left out', 'left out|excluded|not included|leftout'],
        [60, 'Overlooked', 'overlooked|ignored|invisible|unheard|unappreciated'], [60, 'Homesick', 'homesick'], [60, 'Let down', 'let down|betrayed|disappointed'], [60, 'Overwhelmed', 'overwhelmed|swamped|buried'], [60, 'Numb', 'numb|empty|flat|hollow'], [60, 'Embarrassed', 'embarrassed|ashamed|humiliated|awkward'], [60, 'Drained', 'drained|burnt out|burned out|fed up|worn out'], [60, 'Restless', 'restless|on edge|tense|uneasy|irritable'],
        [30, 'Lonely', 'lonely|alone|isolated'], [30, 'Frustrated', 'frustrated|annoyed|irritated'], [30, 'Jealous', 'jealous|envious'], [30, 'Guilty', 'guilty|regretful|sorry'], [30, 'Nervous', 'nervous|worried|anxious|unsure|insecure'], [30, 'Exhausted', 'exhausted|tired|sleepy'], [30, 'Hopeless', 'hopeless|miserable|heartbroken|devastated|gloomy'],
        [10, 'Sad', 'sad|unhappy|down|upset|low|depressed|blue'], [10, 'Angry', 'angry|mad|furious|cross|rage'], [10, 'Scared', 'scared|afraid|frightened|terrified'], [10, 'Stressed', 'stressed|pressured'], [10, 'Awful', 'awful|terrible|horrible|rubbish|rotten|poor|unwell|sick'],
      ],
    },
  ],
  fight: {
    name: 'The Argument', look: 'slip', after: 'Bedtime', over: 'The boys are asleep', leave: 'Lights out',
    intro: 'It gets hotter every turn. Snapping back feels good for about a second and costs you on the next turn. Naming what’s going on cools it down.',
    relief: { move: 'name', by: .8, say: 'Cooler, because you’ve said what it’s about.' },
    turns: [
      { when: '4:15pm', says: 'You’re not Mum!', pile: ['you’re not mum!'], damage: 20,
        moves: { name: 15, minute: 15, honest: 10, snap: { now: 5, later: 10 } },
        lines: { name: '“Tired.” You say it to the fridge. It’s about the 5am start more than it’s about Bilal.', minute: '“Two minutes.” You stand by the back door. The street’s still there. A man is losing an argument with a tarpaulin.', honest: '“I know I’m not. I don’t want to be either.” That surprises both of you.', snap: '“Then do it YOURSELF.” He does. There is now rice in places rice doesn’t go.' } },
      { when: '5:30pm', says: 'You always shout.', pile: ['you always shout', 'ALWAYS'], damage: 25,
        moves: { name: 20, honest: 25, minute: 15, lastweek: { now: 5, later: 15 } },
        lines: { name: '“I’m embarrassed about shouting,” you tell him. He thinks about it. “Okay,” he says.', honest: '“I did shout. Sorry. It wasn’t about the spoon.” He asks what it was about. You give him the short version.', minute: 'You go and hang up the washing. It’s quite hard to stay furious with a pillowcase.', lastweek: 'You bring up last week. He brings up the week before. This could go on for years.' } },
      { when: '6:40pm', says: 'It’s your fault we’re late.', pile: ['your fault', 'we’re ALWAYS late', 'ask mum then'], damage: 30,
        moves: { talk: 30, name: 20, minute: 10, slam: { now: 10, later: 20 } },
        lines: { talk: 'You ring Noor from the hall. She doesn’t fix anything. She says, “That’s a lot for one afternoon.” It is.', name: '“Overlooked,” you say out loud. Hamza asks what that means. You tell him, and he goes quiet and finds his shoes.', minute: 'Everyone sits on the stairs for one minute without talking. You’re still late. It’s a quieter kind of late.', slam: 'The door makes an excellent noise. Mum wakes up.' } },
      { when: '8:10pm', says: 'Zara says it’s fine. It isn’t.', from: 'Zara', pile: ['no it’s fine', 'you’re just never around', 'k'], damage: 35,
        moves: { honest: 30, name: 20, talk: 20, paragraph: { now: 5, later: 20 } },
        lines: { honest: '“I miss you too. Mum’s ill and I’ve got the boys most days.” She didn’t know that. She types for a long time.', name: '“Left out.” It fits you, and it probably fits her as well.', talk: 'Noor reads you Zara’s message in a normal voice. It sounds different in a normal voice.', paragraph: 'You send four paragraphs at 8:14pm. She replies “ok”.' } },
      { when: '9:30pm', says: 'Nobody even noticed.', pile: ['nobody noticed', 'do it all again tomorrow'], damage: 45,
        moves: { honest: 30, name: 25, talk: 30, bottle: { now: 5, later: 15 } },
        lines: { honest: 'You tell Mum you’re worn out. She’s known for a while. You work out one evening a week when your aunt can come.', name: '“Worried about Thursday.” There it is. It’s been under everything since about five this morning.', talk: 'Your aunt picks up on the second ring. She says she’ll come on Wednesdays. She’d been waiting for you to ask.', bottle: 'You say nothing and wash up very loudly.' } },
    ],
    ends: [[60, 'Bilal has put a clean spoon by your bed. It’s either an apology or a joke, and both are fine.'], [30, 'A loud evening with some useful words in it. Tomorrow starts a bit later than 5:10.'], [0, 'It got very hot in there. Try it again and name something early on.']],
  },
});
