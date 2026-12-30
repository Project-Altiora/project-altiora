/* Camp 2. Stigma, and who gets left out. */
globalThis.CLIMB_CAMP(2, {
  name: 'Stigma, and who gets left out', minutes: 8, who: 'Noor', unlocks: ['talk'],
  scene: {
    title: 'A word with no translation',
    text: 'Noor is 14. New country, new school, new language. The school has a counsellor and she would like to see her. Her cousin Rami has opinions about that.',
    ask: 'Have a look round her tent.',
    items: {
      dictionary: { name: 'Dictionary app', title: 'counsellor', body: ['No direct translation. Nearest matches: adviser, lawyer, doctor for mad people.', 'She has pressed “Suggest a word” twice. She can’t think of one either.'] },
      sticky: { name: 'Sticky note', title: 'From Aisha', body: ['“Can’t come Thursday, got the boys. Sorry, again.”', 'Aisha is 15. The boys are her brothers, and she’s the one who looks after them.'] },
      leaflet: { name: 'Leaflet', title: 'School counsellor, room 14', body: ['You don’t need a reason. You don’t need an appointment. It’s free.', 'What you say stays between you, unless you or someone else is in danger.'] },
      cousin: { name: 'Laptop', title: 'Rami', chat: [['You', 'the school has someone you can talk to'], ['Rami', 'don’t go there'], ['Rami', 'that’s for crazy people'], ['Rami', 'what will your mum say'], ['You', 'ok forget it']] },
    },
  },
  lesson: [
    {
      id: 'voices', kind: 'bins', title: 'Stigma is being judged for struggling',
      text: ['Some of it comes from other people. Some of it you end up saying to yourself. Which is which?'],
      bins: ['Other people', 'Yourself'],
      items: [
        { t: '“That’s for crazy people.”', bin: 0, note: 'Rami, eleven minutes ago.' },
        { t: '“I should be able to handle this.”', bin: 1, note: 'Nobody else said that one out loud.' },
        { t: '“Don’t tell the neighbours.”', bin: 0, note: 'Usually said kindly. It still teaches you to hide it.' },
        { t: '“Other people have real problems.”', bin: 1, note: 'You wouldn’t say it to a friend.' },
        { t: '“Man up.”', bin: 0, note: 'Boys hear this one early.' },
      ],
      done: 'Most of the ones you say to yourself started as something you heard.',
    },
    {
      id: 'myths', kind: 'reveal', title: 'Four myths, checked',
      text: ['Tap one to check it.'],
      cards: [
        { f: '“Asking for help is weak”', b: 'You’d get help for a broken wrist. This takes more nerve, because people can’t see the cast.' },
        { f: '“Talking makes it worse”', b: 'Being listened to tends to help, and you never have to tell the whole story at once.' },
        { f: '“People with a condition are dangerous”', b: 'Most are never violent. They’re more likely to be hurt by someone than to hurt anyone.' },
        { f: '“Only rich countries have this problem”', b: 'Every country has it. How easy it is to find help is what changes.' },
      ],
    },
    {
      id: 'missed', kind: 'reveal', title: 'Some people get missed more than others',
      text: ['Tap to see what gets in the way.'],
      cards: [
        { f: 'Boys told to handle it alone', b: 'People stop asking them. A plain question works: “How’ve you actually been?”' },
        { f: 'People who had to leave home', b: 'New language, new rules, and nobody around who knew them before. Asking for an interpreter is normal.' },
        { f: 'Disabled and neurodivergent people', b: 'Often the noise, the room or the form is what gets in the way. “What would make this easier?” is a good first question.' },
        { f: 'LGBTQ+ people', b: 'Some worry about who’ll be told. It’s fair to ask that before saying anything else.' },
        { f: 'Anyone far from a clinic', b: 'The nearest counsellor can be hours away. Phone and text lines exist for this.' },
        { f: 'One more', b: 'There’s a yellow note about it in Noor’s tent.' },
      ],
    },
    {
      id: 'cousin', kind: 'talk', title: 'One reply can change what happens next',
      text: ['Facts help. So does hearing from someone who has been through it. So does whatever you say in the first ten seconds. You’re Rami. Pick a reply, then play it again and pick another.'],
      me: 'Rami', start: 'a',
      nodes: {
        a: { from: 'Noor', says: ['the school has someone you can talk to', 'i think i might go'], picks: [
          { t: 'that’s for crazy people', to: 'shut' }, { t: 'what’s going on?', to: 'open' }, { t: 'huh. is it free?', to: 'easy' }] },
        shut: { from: 'Noor', says: ['ok forget it'], end: 'Noor puts the leaflet away. She doesn’t bring it up again until May.' },
        open: { from: 'Noor', says: ['idk. i don’t sleep much since we moved'], picks: [
          { t: 'want me to walk there with you?', to: 'walk' }, { t: 'you’ll be fine', to: 'fine' }] },
        walk: { from: 'Noor', says: ['ok', 'don’t come in though'], end: 'She goes on Thursday. Rami waits outside and gets through a whole bag of crisps.' },
        fine: { from: 'Noor', says: ['yeah'], end: 'He meant it kindly. She heard that the conversation was over.' },
        easy: { from: 'Noor', says: ['yeah', 'you don’t even need a reason'], picks: [
          { t: 'then go, see what it’s like', to: 'go' }, { t: 'don’t tell anyone you went', to: 'hush' }] },
        go: { from: 'Noor', says: ['ok maybe tuesday'], end: 'It wasn’t a deep conversation. She goes on Tuesday.' },
        hush: { from: 'Noor', says: ['why'], end: 'She goes, and takes the long way round so nobody sees her.' },
      },
    },
  ],
  prompts: [
    {
      q: 'A reason someone might keep quiet', hint: 'Noor looked it up on her phone.',
      answers: [
        [100, 'There’s no word for it in their language', 'no word|have word|language|translate|translation|cant explain|no words|dont know word|language barrier|vocabulary'],
        [60, 'Thinking others have it worse', 'others worse|have worse|not bad enough|not serious enough'], [60, 'Not wanting to be a burden', 'burden|bother|bothering|worry family|worry parents|worry mum'], [60, 'It didn’t work last time', 'last time|ignored before|told before|tried before|not believed|believe|believed'],
        [60, 'Worried about being outed', 'outed|outing|coming out|gay'], [60, 'Nobody has asked', 'nobody asked|nobody asks|no one asks|no one asked'], [60, 'Being told to man up', 'man up|be man|be strong|masculinity|boys dont cry'],
        [30, 'Afraid it will get around', 'gossip|rumours|rumors|secret|privacy|confidential|spread|find out'], [30, 'Getting in trouble', 'trouble|punished|police'], [30, 'What the family will think', 'family|parents|culture|religion|shame'], [30, 'Doesn’t trust anyone', 'trust'],
        [10, 'Scared', 'scared|fear|afraid|frightened|nervous|anxious'], [10, 'Embarrassed', 'embarrassed|embarrassment|shy|awkward|ashamed'], [10, 'Being judged', 'judged|judgement|judgment|stigma|bullied|laughed|think weird|think crazy'], [10, 'Doesn’t want attention', 'attention|attention seeking'],
      ],
    },
    {
      q: 'A group that gets left out', hint: 'There’s a yellow note about one of them.',
      answers: [
        [100, 'Young carers', 'carer|carers|young carers|look after family|looks after|caring for|caregivers|caregiver|care for siblings|babysit|looking after'],
        [60, 'People in care', 'foster|foster kids|orphans|orphan|care system|adopted'], [60, 'People without internet', 'no internet|no wifi|no phone|offline'], [60, 'Teenagers who work', 'workers|working teens|child labour|have jobs|apprentices'], [60, 'People who are homeless', 'homeless'], [60, 'Teenage parents', 'teen parents|teen mums|teenage parents|pregnant'], [60, 'Quiet people', 'quiet|introverts|shy|quiet kids'], [60, 'People in prison', 'prison|jail|prisoners'],
        [30, 'Refugees and migrants', 'refugee|refugees|migrant|migrants|immigrant|immigrants|new students|asylum'], [30, 'Disabled people', 'disabled|disability|deaf|blind|wheelchair|hard hearing'], [30, 'Neurodivergent people', 'autistic|autism|adhd|neurodivergent|dyslexic'], [30, 'LGBTQ+ people', 'lgbt|lgbtq|gay|trans|queer|lesbian|bisexual'], [30, 'People far from a town', 'rural|countryside|remote|villages|farmers|farm'], [30, 'Indigenous people', 'indigenous|aboriginal|first nations'],
        [10, 'Boys and men', 'boys|men|males|male|guys|man'], [10, 'Older people', 'old|older|elderly|grandparents|seniors'], [10, 'People with little money', 'poor|poverty|low income|working class'], [10, 'Minorities', 'minorities|minority|people colour|people color|black people|ethnic'], [10, 'Girls and women', 'girls|women|females'],
      ],
    },
    {
      q: 'A myth about mental health', hint: 'It’s one of the four in the lesson.',
      answers: [
        [100, 'Only rich countries have it', 'rich|rich countries|rich people|western|first world|poor countries|only west'],
        [60, 'People with it are dangerous', 'dangerous|violent|crazy|psycho|killers|insane'], [60, 'Talking makes it worse', 'talking worse|dont talk|talking makes'], [60, 'You can always tell by looking', 'can tell|looks sad|look happy|visible|see it'], [60, 'It lasts forever', 'forever|never recover|permanent|incurable|cant get better'], [60, 'Bad parents cause it', 'bad parenting|parents fault|parents cause'],
        [30, 'Only adults get it', 'adults|adults only|kids dont|children dont|too young'], [30, 'Boys don’t get it', 'men dont|boys dont|only girls|only women'], [30, 'You can snap out of it', 'snap out|get over|cheer up|choice|choose|think positive|just happy'], [30, 'It isn’t real', 'not real|isnt real|fake|made up|doesnt exist|all head|in head'], [30, 'It’s a phase', 'phase|grow out'],
        [10, 'It’s weakness', 'weak|weakness|soft'], [10, 'It’s attention seeking', 'attention|attention seeking|dramatic|drama|overreacting'], [10, 'It’s laziness', 'lazy|laziness'],
      ],
    },
  ],
  fight: {
    name: 'What Will People Say', look: 'slip', after: 'Tuesday, 1:40pm', over: 'You came out of room 14', leave: 'Back to class',
    intro: 'It attacks with things you imagine other people saying. Once you talk to one person who gets it, everything after that hits a bit less hard.',
    relief: { move: 'talk', by: .8, say: 'Smaller, because one person already knows.' },
    turns: [
      { when: 'Monday, 8am', says: 'Someone will see you go in.', pile: ['someone will see'], damage: 25,
        moves: { talk: 20, honest: 15, minute: 10, walkpast: { now: 5, later: 10 } },
        lines: { talk: 'You ask Aisha if she’s ever been. “Twice,” she says. “The chair is really low.” That’s all she says about it.', honest: '“I want to go and I’m nervous about it.” You say it in the bathroom mirror, in your own language. It counts.', minute: 'You stand by the noticeboard and read about chess club. The door isn’t going anywhere.', walkpast: 'You walk past the door like you had somewhere to be. You now know the corridor very well.' } },
      { when: 'Monday, break', says: 'They’ll think you’re crazy.', pile: ['they’ll think you’re crazy', 'she’s new AND weird'], damage: 25,
        moves: { talk: 25, honest: 20, minute: 10, laugh: { now: 5, later: 15 } },
        lines: { talk: 'Aisha shrugs. “Half my class has been.” You hadn’t thought about it as somewhere people go.', honest: 'Someone asks what’s on the leaflet, so you tell them. They say, “Oh, is that the free one?”', minute: 'You sit on the back steps for a minute. The word is just a word, and it isn’t even a good translation.', laugh: 'You make a joke about the crazy room. People laugh. You wish you hadn’t said it.' } },
      { when: 'Monday, 7pm', says: 'What will your mum say?', pile: ['what will your mum say', 'don’t bring this home'], damage: 30,
        moves: { honest: 25, talk: 25, minute: 10, search: { now: 5, later: 15 } },
        lines: { honest: '“I’m not sleeping and I’m sad a lot.” You don’t use any big words. Your mum turns the radio off.', talk: 'You ring your aunt, who says your mum saw someone too, after the move. Nobody had mentioned it.', minute: 'You decide to tell her tomorrow, while you’re both cooking. That’s a plan.', search: 'You search “is counsellor for crazy people”. There are 40 million results and most of them are selling something.' } },
      { when: 'Tuesday, 9am', says: 'Your problems aren’t big enough.', pile: ['other people have real problems', 'she’ll be bored'], damage: 25,
        moves: { talk: 25, honest: 20, minute: 10, cancel: { now: 10, later: 20 } },
        lines: { talk: 'Aisha says the first time she went, it was about homework. They sorted out the homework.', honest: '“I don’t know if this counts.” You practise that as your opening line. It’s a good one.', minute: 'You read the leaflet again. “You don’t need a reason.” It’s printed right there.', cancel: 'You decide not to go. It’s a huge relief, right up until about lunch.' } },
      { when: 'Tuesday, 1pm', says: 'Everyone is looking.', pile: ['everyone is looking', 'turn around'], damage: 40,
        moves: { talk: 25, honest: 20, minute: 15, phone: { now: 5, later: 10 } },
        lines: { talk: 'Rami’s there. He looks at the floor and says, “I’ll wait here, take your time.” Nobody else is looking at all.', honest: 'You knock. “Hi. I don’t really know how this works.” She says most people start like that.', minute: 'You count four people in the corridor. Three are on their phones, and one is trying to open a yoghurt.', phone: 'You pretend to take a call. You have a good chat with nobody.' } },
    ],
    ends: [[60, 'Room 14 has a low chair and a plant that needs water. Nobody has said anything about it since.'], [30, 'Most of what hit you this week was never said out loud by anyone.'], [0, 'It’s loud in there. Try it again and tell one person early on.']],
  },
});
