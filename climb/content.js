/* The words every camp shares: moves, quick fixes, climbers and the summit. Each camp's own words are in camps/. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.ClimbContent = make();
})(this, function () {
  const camps = [];
  /* In a camp file an answer is [points, label, 'one phrase|another phrase'], which keeps the long lists readable. */
  globalThis.CLIMB_CAMP = (n, c) => {
    c.n = n;
    c.prompts.forEach(p => { p.answers = p.answers.map(([points, label, any]) => ({ points, label, any: any.split('|') })); });
    camps[n] = c;
  };

  return {
    camps,

    /* Fourteen moves from the camps, and one that everybody starts with. `how` is the real-life version. `weak` is said when a move doesn't fit the pressure at the summit. */
    moves: {
      minute: { name: 'Take a minute', camp: 0, how: 'Say you need a second, then take it.', weak: 'You take a minute. It’s a minute, and it helps about that much.' },
      honest: { name: 'Give a real answer', camp: 1, how: 'One true sentence. “Rough week, actually.”', weak: 'You say how it really is. It’s good to have said it.' },
      talk: { name: 'Talk to someone who gets it', camp: 2, how: 'Someone who’s been through it, or who won’t make it weird.', weak: 'You talk to someone who’s been there. They listen properly.' },
      name: { name: 'Name it', camp: 3, how: 'Swap “bad” for a more exact word. The word usually tells you what to do next.', weak: 'You find the word for it. It fits, more or less.' },
      five: { name: 'First five minutes', camp: 4, how: 'Make the task so small that you could do it right now, then do only that.', weak: 'You do five minutes of something. Something’s been done, at least.' },
      breathe: { name: 'Slow breathing', camp: 4, how: 'In for four, out for six, three times. About 30 seconds.', weak: 'Three slow breaths. Everything’s still there, slightly further away.' },
      check: { name: 'Check the thought', camp: 5, how: 'What do I know? What else could it be? What would I tell a friend?', weak: 'You check it. Some of it’s true and some of it’s a guess.' },
      pass: { name: 'Let it pass', camp: 5, how: 'Notice the thought, leave it unanswered, and carry on with your evening.', weak: 'You let it go by. It takes its time.' },
      sleep: { name: 'Sleep', camp: 6, how: 'Phone across the room, lights off. Get up at about the same time each day if you can.', weak: 'You get some sleep. Most things are a bit smaller afterwards.' },
      moving: { name: 'Get moving', camp: 6, how: 'Ten minutes of anything. Walking to the shop counts.', weak: 'You go round the block. Your legs feel better than the rest of you.' },
      mute: { name: 'Mute it', camp: 7, how: 'Mute it, unfollow it or press “not interested”. You can always undo it.', weak: 'You mute something. It’s one less thing making a noise.' },
      go: { name: 'Go anyway', camp: 8, how: 'Put on something comfortable and turn up for ten minutes. You’re allowed to leave after that.', weak: 'You turn up anyway, for ten minutes. It’s easier being there than it was getting there.' },
      friend: { name: 'See a friend', camp: 9, how: 'In person if you can. You don’t have to talk about the problem.', weak: 'You go and see a friend. It doesn’t fix it, and it’s still the best hour of the day.' },
      adult: { name: 'Tell an adult', camp: 9, how: 'Pick one you trust and tell them the part that worries you most.', weak: 'You tell an adult you trust. They take a corner of it.' },
      ask: { name: 'Ask for help', camp: 10, how: 'Two sentences to one person. “I haven’t been doing well for about a month. Can you help me work out who to talk to?”', weak: 'You ask someone for help. They say yes, which people mostly do.' },
    },

    quick: {
      allgood: 'Say “all good”', joke: 'Make a joke of it', blame: 'Blame the referee', headphones: 'Headphones on', comeback: 'Think of a comeback', change: 'Change the subject',
      walkpast: 'Walk past the door', laugh: 'Joke about it first', search: 'Look it up', cancel: 'Decide not to go', phone: 'Pretend to be on a call',
      snap: 'Snap back', lastweek: 'Bring up last week', slam: 'Slam the door', paragraph: 'Send four paragraphs', bottle: 'Say nothing',
      scroll: 'Scroll to see if that’s true', rewrite: 'Rewrite the timetable', notes: 'Compare notes with everyone', clock: 'Watch the clock',
      push: 'Push it away', reread: 'Reread the whole chat', plan: 'Plan every possible sentence', onemore: 'One more', reply: 'Reply to everybody now', snooze: 'Snooze',
      online: 'Check who’s online', look: 'Watch the story', screenshot: 'Send screenshots to people', stare: 'Watch the dots', post: 'Post so they’ll see it',
      swap: 'Try a sixth shirt', zoom: 'Take a photo and zoom in', versus: 'Compare yourself with him', towel: 'Stay under a towel', hide: 'Hide in the toilets',
      solo: 'Handle it yourself', research: 'Read about it until 1am', act: 'Act normal', watch: 'Watch for a reply all night', promise: 'Promise to always be there',
      compare: 'Think of people who have it worse', wait: 'Give it another week', draft: 'Write it, then delete it',
    },

    rest: 'You’re at zero, so the climb stops for a bit. Someone puts their bag down next to yours and sits. Nobody says much. After a while you’re back to 50.',

    ranks: 'Finishing camps moves you up. There’s no leaderboard and nobody else can see this.',

    climbers: { Kofi: [1, 6], Noor: [2], Aisha: [3, 7], Tomás: [4, 10], Linh: [5], Dev: [8], Jake: [9] },

    summit: {
      name: 'The final fight', minutes: 8,
      title: 'One rough week',
      text: ['Monday to Thursday brings one pressure a day. Friday, Saturday and Sunday bring two each. That’s all ten of them.', 'Your whole kit is available. Some moves fit a pressure better than others, and the same move twice in a row still counts for half.'],
      fallback: 8,
      turns: [
        { when: 'Monday', name: 'Exam Week', says: 'Two tests and an essay, all due Friday.', pile: ['test', 'test', 'essay'], damage: 20,
          fits: { five: [25, 'One question. Then the next one. By nine you’ve done a page you were scared of.'], ask: [30, 'You ask for two more days on the essay. The answer is yes, and it took one email.'], breathe: [15, 'Out for six, on the stairs, before you go in.'], friend: [25, 'You study with someone who talks too much. You both get more done than you would have alone.'] },
          quick: ['rewrite', 5, 10, 'A beautiful new timetable. It starts tomorrow.'] },
        { when: 'Tuesday', name: 'The 3am Scroll', says: 'Part 1 of 9.', pile: ['Part 1 of 9', 'Part 2', 'Part 3'], damage: 25,
          fits: { sleep: [30, 'Phone by the door, lights off. Still boring, still works.'], pass: [20, 'You’d like to see what happens. You let that be true and close it.'], moving: [15, 'You went for a walk after school, so tonight you’re properly tired.'], mute: [20, 'You mute it until morning. The room goes quiet.'] },
          quick: ['onemore', 5, 15, 'One more. Then one more after that.'] },
        { when: 'Wednesday', name: 'The Argument', says: 'You never listen.', pile: ['you never listen', 'NEVER'], damage: 25,
          fits: { name: [25, '“I’m worn out, and I’m embarrassed about shouting.” The temperature drops about ten degrees.'], minute: [15, 'Two minutes by the back door. You come back as somebody else.'], honest: [25, '“You’re right, I wasn’t listening. Say it again?”'], talk: [20, 'Someone who’s got brothers tells you they’ve had this exact argument.'] },
          quick: ['snap', 5, 15, 'It’s a great line. You’ll be thinking about it on Friday.'] },
        { when: 'Thursday', name: 'What Will People Say', says: 'Everyone will find out.', pile: ['everyone will find out', 'they’ll talk'], damage: 25,
          fits: { talk: [30, 'You tell one person who gets it. “Oh, me too,” they say. So that’s one less person who’ll talk.'], honest: [20, 'You say it first, in your own words. It sounds much smaller like that.'], check: [20, 'Everyone? You can name two people, and one of them is on your side.'], friend: [25, 'You sit with a friend at lunch. If anyone’s looking, they’re looking at two of you.'] },
          quick: ['laugh', 5, 15, 'You make the joke before anybody else can. Nobody else was going to.'] },
        { when: 'Friday morning', name: 'The Changing Room', says: 'Not that shirt. Not that one either.', pile: ['not that one', 'everyone’s going to notice'], damage: 25,
          fits: { go: [30, 'The comfortable one, and out of the door. By second lesson you’ve forgotten which one it was.'], mute: [20, 'You mute the account that makes you feel like this. It was selling something anyway.'], honest: [20, '“Hated getting dressed today.” “Same,” says the person next to you.'], friend: [25, 'You get ready at a friend’s house. There’s one mirror, and they won’t get out of the way.'] },
          quick: ['swap', 5, 15, 'A sixth shirt. It’s the first one again.'] },
        { when: 'Friday night', name: 'The Group Chat', says: '47 unread. One of them says your name.', pile: ['47 unread', 'one has your name in it', 'lol'], damage: 30,
          fits: { mute: [30, 'Muted for the weekend. If it matters, someone will ring.'], check: [20, 'It was “ask her, she’ll know”. That’s all it was.'], friend: [30, 'You go to somebody’s house instead of reading about it.'], honest: [20, 'You message one person directly. They answer in a minute, like a person.'] },
          quick: ['reread', 5, 15, 'You read all 47, twice.'] },
        { when: 'Saturday morning', name: 'The Replay', says: 'Remember what you said on Tuesday?', pile: ['remember tuesday?', 'from the beginning'], damage: 25,
          fits: { check: [25, 'What do you know? You said a slightly odd thing to a person who was thinking about lunch.'], pass: [25, 'There it goes. It’ll be back, and you can let it go by then as well.'], moving: [20, 'You take it out for a run. Only one of you comes back.'], sleep: [20, 'Most of it was tiredness wearing a hat.'] },
          quick: ['push', 5, 15, 'You don’t think about it, very hard, for an hour.'] },
        { when: 'Saturday night', name: 'Carrying It Alone', says: 'Your mate’s not okay, and only you know.', pile: ['only you know', 'don’t tell anyone'], damage: 35,
          fits: { adult: [40, 'You tell an adult you trust. They pick up the other end of it straight away.'], friend: [25, 'You go and see him. You do your part, which is being his mate.'], ask: [35, '“I’m worried about someone and I don’t know what to do.” They know what to do next.'], talk: [20, 'Jake’s been here. He says, “Tell someone tonight.”'] },
          quick: ['solo', 5, 20, 'You’ve got it handled. You haven’t slept, but it’s handled.'] },
        { when: 'Sunday morning', name: 'All Good', says: 'How are you?', pile: ['how are you?', 'you look tired'], damage: 25,
          fits: { honest: [30, '“It’s been a horrible week.” They pull out a chair for you.'], talk: [25, 'You say it to somebody who won’t make a face. They don’t make a face.'], name: [20, '“Drained.” Good word. It explains most of Saturday.'], friend: [30, 'You don’t answer the question. You go and see them, and it comes out on the walk.'] },
          quick: ['allgood', 5, 15, '“All good.” You’re very good at that.'] },
        { when: 'Sunday night', name: 'Not Bad Enough', says: 'You got through it, so you don’t need anyone.', pile: ['you got through it', 'you’re fine', 'don’t bother them'], damage: 35,
          fits: { ask: [40, 'You ask anyway. It’s easier now than it would have been on a worse day.'], adult: [35, 'You tell your dad what the week was like. He says he’d wondered.'], check: [20, 'Would you say that to a friend after a week like this?'], sleep: [20, 'You’ll ask tomorrow. Tonight you’re going to sleep.'] },
          quick: ['wait', 5, 20, 'You’ll see how next week goes.'] },
      ],
      done: 'The week is over',
      rope: {
        title: 'The last bit needs two of you',
        text: 'It’s steep ice from here to the top, and nobody can climb it alone.',
        why: {
          friend: ['Jake', 'You kept going to see people this week. Jake has the other end of the rope.'],
          talk: ['Noor', 'You talked to someone who gets it. Noor has the other end of the rope.'],
          ask: ['Tomás', 'You asked for help, and Tomás knows what that costs. He has the other end of the rope.'],
          adult: ['Aisha', 'You let somebody else carry part of it. Aisha has the other end of the rope.'],
          none: ['Kofi', 'You did most of the week by yourself. Kofi clips on anyway and doesn’t make a thing of it.'],
        },
        steps: [
          { t: 'You climb. Five metres, then your foot slips and holds.', b: 'Keep climbing' },
          { t: 'You’re stuck. You can’t reach the next hold from here.', b: 'Ask {who} for some rope' },
          { t: '{who} leans back and the rope goes tight. Up you go.', b: 'Climb past' },
          { t: 'Now {who} is stuck below you, looking up.', b: 'Take the weight' },
          { t: 'You hold on. {who} comes up over the edge, breathing hard.', b: 'Last few metres, together' },
        ],
      },
      top: {
        title: '8,849 metres',
        text: ['You’re at the top. Turn round. All ten of them are still down there, and they look a lot smaller from here.', 'They’ll come back, because weeks like that do. You know what to do with each of them now.'],
        card: 'Your card has the moves you used most. Hold the picture to save it, or use the button.',
      },
    },
  };
});
