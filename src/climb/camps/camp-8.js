/* Camp 8. Body image and body dysmorphia.
   Written to eating disorder prevention advice (NEDC, Butterfly): what bodies do and how pictures are made. No weights, sizes, calories, before-and-after pictures
   or descriptions of disordered eating anywhere in this file, and none should be added. */
globalThis.CLIMB_CAMP(8, {
  name: 'Body image', minutes: 8, who: 'Dev', unlocks: ['go'],
  scene: {
    title: 'Five shirts and a cold',
    text: 'Dev is 15 and used to be the first one in the pool. Everyone’s there this afternoon. He’s tried on five shirts, and he has told them he’s got a cold.',
    ask: 'Have a look round his tent.',
    items: {
      phone: { name: 'Phone', title: 'Mateo', chat: [['Mateo', 'pool at 2. bring the speaker'], ['You', 'can’t, think i’ve got a cold'], ['Mateo', 'thats like your 3rd cold this month lol'], ['Mateo', 'we’ll save you a spot anyway']] },
      post: { name: 'Laptop', title: 'rhys.lifts', body: ['“No days off. What’s YOUR excuse?”', 'Two lights, someone else holding the camera, and a discount code for powder.'] },
      photo: { name: 'Photo', title: 'The pool, two summers ago', body: ['Dev in mid-air, knees up, mouth wide open, about to soak everybody. It’s his nan’s favourite photo of him.', 'She’s written on the back: “You could hear him laughing from the car park.”'] },
      mirror: { name: 'Mirror', title: 'Turned face down', body: ['He turned it over so that he’d stop checking. Now he checks the phone camera.'] },
    },
  },
  lesson: [
    {
      id: 'week', kind: 'days', title: 'Same body, different day',
      text: ['Body image is how you see your body, and how you feel about it. It moves around a lot more than your body does. Here’s Dev’s week.'],
      button: 'Next day',
      days: [
        { d: 'Mon', v: 34, t: 'Changing room at school. White light, big mirror. Got changed facing the wall.' },
        { d: 'Tue', v: 74, t: 'Carried his nan’s shopping up four floors in one go. Didn’t think about how he looked once.' },
        { d: 'Wed', v: 40, t: 'Someone posted the team photo. He zoomed in on himself and nobody else.' },
        { d: 'Thu', v: 68, t: 'Made Mateo laugh so much that he had to sit down.' },
        { d: 'Fri', v: 30, t: 'Four hours’ sleep. Everything looked wrong, including the wall.' },
        { d: 'Sat', v: 20, t: 'The pool. Five shirts, and then the cold he hasn’t got.' },
        { d: 'Sun', v: 60, t: 'His little cousin fell asleep on his shoulder during the film.' },
      ],
      done: 'It was the same body all seven days. The light, the sleep, the company and the photo changed.<br><br>It works in both directions. A low day makes your body look worse to you, and feeling bad about your body for a long time can pull your mood, your sleep and your confidence down with it. That’s why it’s in this course.<br><br>In an Australian survey, about half of the teenagers who answered said that worrying about their body had stopped them putting a hand up in class. So Dev’s got plenty of company.',
    },
    {
      id: 'edit', kind: 'edit', title: 'A photo is a lot of decisions',
      text: ['This is Dev’s tent. Use everything people use before they post, and make it look like somewhere you’d pay to stay.'],
      img: 'art/tent-8.webp', alt: 'Dev’s tent, with shirts on the floor.', name: 'dev.stays',
      tools: [
        { id: 'crop', name: 'Crop it', note: 'The shirts are still there. You’ve just stopped showing them.' },
        { id: 'light', name: 'Wait for good light', note: 'Same tent, better hour. People wait all day for this one.' },
        { id: 'tilt', name: 'Change the angle', note: 'Take it from forty places and keep the best one.' },
        { id: 'smooth', name: 'Smooth it', note: 'Every crease has gone. Real things have creases.' },
        { id: 'caption', name: 'Add a caption', note: '“Just woke up here.” Nobody woke up here.' },
      ],
      real: 'See the real one', back: 'Back to the post', left: 'Keep going. There’s more you can do to it.',
      done: ['Nobody tidied the tent. Plenty of pictures of bodies have been through all five, and some of those bodies were made by a computer and never existed.', 'So when you compare yourself with a picture, you’re putting your whole tent next to somebody else’s crop.'],
    },
    {
      id: 'more', kind: 'bins', title: 'When it’s more than a bad day', help: true,
      text: ['Not liking something about how you look is common. Body dysmorphia is a health condition where that worry takes over, often about something other people can hardly see.', 'It isn’t vanity, and nobody chooses it. It can make people very anxious or low, and it can shrink a life down to the places with no mirrors.'],
      bins: ['Common', 'Tell someone'],
      items: [
        { t: 'Hating one photo of yourself', bin: 0, right: true, note: 'Nearly everybody has one. It’s usually the one your family has framed.' },
        { t: 'Thinking about the same part of you for hours, most days', bin: 1, right: true, note: 'Time is a good clue. If a worry is using up that much of your day, someone can help you get it back.' },
        { t: 'Changing your shirt twice, then going out', bin: 0, right: true, note: 'You went out. That’s the bit to notice.' },
        { t: 'Missing school, or your friends, because of how you look', bin: 1, right: true, note: 'It’s started choosing where you’re allowed to go. That’s worth telling someone about, even if you feel silly.' },
        { t: 'Sure that you’ll never look strong enough, whatever anyone says', bin: 1, right: true, note: 'This is a kind of body dysmorphia. Plenty of boys get it, and people miss it because it can look like being keen on sport.' },
      ],
      done: ['Body dysmorphia often starts in the teenage years. Any gender can have it, and it can get better with treatment.', 'If food or exercise has started to feel like a rule you’re not allowed to break, tell someone about that too. A doctor, a school nurse or an adult you trust are all good places to start.'],
    },
    {
      id: 'helps', kind: 'quiz', title: 'What helps, and what to say',
      text: ['Four quick ones. Two are for you and two are for a friend.'],
      rounds: [
        { q: 'You don’t want to go, because of how you look today.', options: ['Wait for a day when you like how you look', 'Go for ten minutes in something comfortable', 'Keep trying outfits until one is right'], right: 1, note: 'Staying in feels better today and makes the next time harder. Ten minutes counts, and you’re allowed to leave.' },
        { q: 'Your friend says, “I look disgusting in this.”', options: ['“No you don’t, you look amazing!”', '“Same, I look worse”', '“Rough day? Come anyway, I’ll sit with you”'], right: 2, note: 'Saying “you look amazing” is kind, and it’s still about looks. You can skip that part and look after the person.' },
        { q: 'Your uncle says something about your body in front of everybody.', options: ['“Can we talk about something else?”', 'Laugh, then think about it all week', 'Say something about his'], right: 0, note: 'You’re allowed to say that to an adult. If you can’t, a friend or a parent can say it for you.' },
        { q: 'Your feed is full of perfect bodies.', options: ['Follow more of them, for motivation', 'Spend less time on it, and mute a few', 'Look at it only when you feel good'], right: 1, note: 'In one study, students who’d been feeling anxious or low cut down for three weeks, and felt a bit better about how they looked.' },
      ],
      done: 'It also helps to notice what your body does, and not only how it looks. That’s coming up at the cache.',
    },
  ],
  prompts: [
    {
      q: 'Something your body did for you today', hint: 'Read the back of Dev’s photo.',
      answers: [
        [100, 'Laughed', 'laughed|laugh|laughing|giggled|giggle|cracked up'],
        [60, 'Healed something', 'healed|healing|heal|healed cut|fixed cut|scab|repaired|mended'], [60, 'Fought off a germ', 'fought germs|fought cold|fight germs|fought off|immune|immune system|killed germs|white blood cells'], [60, 'Kept you the right temperature', 'warm|kept warm|cooled|cooled down|shivered|temperature'], [60, 'Kept your balance', 'balance|balanced|didnt fall|stopped falling|caught myself'], [60, 'Grew a bit', 'grew|growing|grow|taller|stretched'], [60, 'Hugged someone', 'hug|hugged|hugging|cuddled|cuddle|high five|waved|held hands'], [60, 'Smiled or cried', 'smiled|smile|smiling|cried|cry|crying|tears'], [60, 'Blinked, or sneezed', 'blinked|blink|blinking|sneezed|sneeze|yawned|yawn|hiccups'],
        [30, 'Carried something', 'carried|carry|carrying|lifted|lift|bag|shopping|held|holding'], [30, 'Played or danced', 'played|play|sport|football|basketball|danced|dance|dancing|swam|swim|swimming|ran|run|running|scored|kicked|training|exercise|cycled|bike|threw|caught|catch'], [30, 'Talked or sang', 'sang|sing|singing|talked|talk|talking|spoke|speak|shouted|voice'], [30, 'Tasted something', 'tasted|taste|ate|eat|eating|breakfast|lunch|dinner|food|digested|digest|digestion|drank|drink'], [30, 'Let you see, hear or smell', 'saw|see|seeing|eyes|heard|hear|hearing|ears|listened|smelled|smell|read|reading|watched|looked'], [30, 'Slept', 'slept|sleep|sleeping|rested|rest|recovered|nap'], [30, 'Made something', 'typed|typing|wrote|write|writing|drew|draw|drawing|guitar|piano|cooked|cook|built|hands'],
        [10, 'Breathed', 'breathed|breathe|breathing|breath|air|lungs|oxygen'], [10, 'Walked', 'walked|walk|walking|legs|stairs|climbed|moved|move|moving|stood|stand|standing'], [10, 'Got you out of bed', 'woke|woke up|wake|waking up|got up|get up|out bed'], [10, 'Kept your heart beating', 'heart|heartbeat|beating|beat|pumped blood|blood|alive|living|lived|survived'], [10, 'Thought about things', 'thought|think|thinking|brain|learned|learnt|remembered'],
      ],
    },
    {
      q: 'Something that changes a photo without changing the person', hint: 'You did it to the tent first.',
      answers: [
        [100, 'What got cropped out', 'crop|cropped|cropping|cropping out|cut out|left out photo|out frame|framing|frame'],
        [60, 'The lens', 'lens|wide angle|camera lens|focal length|which camera|camera'], [60, 'How many they took', 'how many|many takes|takes|retakes|number photos|best one|picking best|choosing best|forty|43'], [60, 'The time of day', 'time day|golden hour|sunset|weather|waiting'], [60, 'Who took it', 'who took|photographer|professional|someone else took|timer|tripod'], [60, 'The caption', 'caption|title|words|hashtag|what it says'], [60, 'AI', 'ai|artificial intelligence|generated|computer|made up'],
        [30, 'The pose', 'pose|posing|posture|standing differently|smile|smiling|expression|face pulling'], [30, 'Editing', 'photoshop|photoshopped|airbrush|airbrushed|smooth|smoothing|retouch|retouched|facetune|blur'], [30, 'The background', 'background|place|location|where|setting'], [30, 'Zoom or distance', 'zoom|distance|closer|further away|close up|step closer|height'], [30, 'Clothes and make-up', 'clothes|outfit|makeup|make up|hair|styling'],
        [10, 'The light', 'light|lighting|lights|brightness|sun|flash|shadow|shadows|exposure'], [10, 'A filter', 'filter|filters'], [10, 'The angle', 'angle|angles|tilt|side'], [10, 'Edits', 'edit|edits|editing|edited|colour|color|saturation|contrast'],
      ],
    },
    {
      q: 'A compliment that isn’t about looks', hint: 'Mateo sent one without meaning to.',
      answers: [
        [100, 'We saved you a spot', 'saved you spot|save you spot|saved spot|save spot|saved you seat|save you seat|saved seat|want you here|wanted you here|glad you came|glad youre here|glad you are here|missed you|not same without you|better when youre here|better with you'],
        [60, 'You remembered', 'you remembered|remembered|you noticed|thoughtful|good memory'], [60, 'You explain things well', 'explain well|you explain|explaining|good teacher|helped me understand'], [60, 'You make people feel welcome', 'welcoming|feel welcome|feel included|include everyone|include people|easy talk|easy to talk|feel comfortable'], [60, 'That was brave', 'brave|courage|courageous|stood up'], [60, 'You changed my mind', 'changed my mind|good point|good question|made me think|interesting|great ideas|good ideas'], [60, 'You kept going', 'never give up|didnt give up|determined|resilient|persistent|kept going|kept trying'], [60, 'You’ve got good taste', 'good taste|music taste|playlist|taste music'],
        [30, 'You’re good at that', 'good at|talented|talent|skilled|skill|good player|great player|artistic|creative|good singer|good artist'], [30, 'You’re a good listener', 'listener|good listener|listen|listening'], [30, 'I trust you', 'trust|trustworthy|reliable|loyal|honest|dependable|safe with you|feel safe'], [30, 'You’re a good friend', 'good friend|great friend|best friend|there for me'], [30, 'You’re fun to be with', 'fun|good company|great company|good vibes|energy|spending time'], [30, 'You work hard', 'hard worker|work hard|hardworking|hard working|dedicated'], [30, 'You’re generous', 'generous|helpful|help me|helped me|caring|considerate|patient|polite|respectful'],
        [10, 'You’re funny', 'funny|hilarious|your laugh|make me laugh|sense humour|sense humor|humour|humor'], [10, 'You’re kind', 'kind|nice|lovely|sweet|good person|great person|good heart'], [10, 'You’re clever', 'smart|clever|intelligent|genius|bright|brainy'], [10, 'You’re great', 'cool|awesome|amazing|great|the best|legend|good job|well done|proud'],
      ],
    },
  ],
  fight: {
    name: 'The Changing Room', look: 'glass', after: 'Monday lunch', over: 'You’re out of the changing room', leave: 'Go and sit with everyone',
    intro: 'Every surface in here is a mirror, and they’ve all got something to say. You don’t have to win the argument. You have to get dressed and leave.',
    relief: { move: 'go', by: .8, say: 'Quieter. You’ve left the mirrors behind.' },
    turns: [
      { when: 'Saturday, 1:20pm', says: 'Not that shirt.', pile: ['not that one', 'not that one either'], damage: 25,
        moves: { name: 20, five: 15, minute: 10, swap: { now: 5, later: 15 } },
        lines: { name: '“Nervous.” So it isn’t about the shirt. You haven’t seen some of these people since June.', five: 'Socks, shoes, keys. You’re ready from the ankles down, and it turns out that’s a start.', minute: 'You sit on the edge of the bath. It’s the only seat in here that doesn’t face a mirror.', swap: 'You try a sixth shirt. It’s the first one again.' } },
      { when: 'Saturday, 1:45pm', says: 'Everyone’s going to notice.', pile: ['everyone’s going to notice', 'they’ll all look', 'they always look'], damage: 25,
        moves: { check: 20, go: 25, breathe: 15, zoom: { now: 5, later: 15 } },
        lines: { check: 'What did you notice about anybody else last time? Mateo’s speaker. That’s your whole list.', go: 'You put on the comfortable one and leave while the mirror’s still talking. Ten minutes, and then you can come home.', breathe: 'Out for six, facing the door and not the glass.', zoom: 'You take a photo to check, and you zoom in. Nobody at the pool can zoom in.' } },
      { when: 'Saturday, 2:30pm', says: 'rhys.lifts: “What’s YOUR excuse?”', pile: ['no days off', 'what’s YOUR excuse?'], damage: 30,
        moves: { mute: 25, pass: 20, moving: 20, versus: { now: 5, later: 20 } },
        lines: { mute: 'Muted. He had two lights, a cameraman and something to sell you.', pass: 'You let it go by. It’s an advert. You don’t owe an advert an answer.', moving: 'You cycle there because it’s quicker. Your legs get on with it and don’t bring anything up.', versus: 'You put his picture next to yours. It took six people to make one of them.' } },
      { when: 'Saturday, 3pm', says: 'Why have you still got your T-shirt on?', from: 'Someone', pile: ['why’s he still got a T-shirt on', 'aren’t you coming in?'], damage: 30,
        moves: { honest: 30, go: 25, minute: 10, towel: { now: 5, later: 15 } },
        lines: { honest: '“Feeling a bit weird about it today.” Mateo says, “Fair,” and throws you the ball.', go: 'You get in with the T-shirt on. Two other people are in T-shirts. You hadn’t seen that from the side.', minute: 'You go and get a drink. By the time you’re back they’re talking about somebody’s dog.', towel: 'You sit under a towel and tell people you’re cold. It’s thirty-one degrees.' } },
      { when: 'Monday, 8:50am', says: 'School photos. No retakes.', pile: ['chin up', 'next!', 'no retakes'], damage: 45,
        moves: { talk: 30, check: 20, breathe: 15, hide: { now: 10, later: 20 } },
        lines: { talk: 'You tell Kofi you’ve been dreading this all week. He shows you his from last year. He’s in the middle of a sneeze.', check: 'What would you tell a friend? That it’s a school photo, and nobody has ever looked normal in one.', breathe: 'Slow breath out. The flash goes off. It took about as long as a sneeze.', hide: 'You wait in the toilets until it’s over. You spend the rest of the day explaining where you were.' } },
    ],
    ends: [[60, 'You stayed until six. Nobody can remember what you wore, and three people are still talking about the splash.'], [30, 'You went. The worst part was the ten minutes before you got there.'], [0, 'Mirrors are good at this. Try it again and leave the room a bit sooner.']],
  },
});
