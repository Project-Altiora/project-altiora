/* Camp 7. Feeds, group chats and comparison. */
globalThis.CLIMB_CAMP(7, {
  name: 'Feeds, group chats and comparison', minutes: 8, who: 'Aisha', unlocks: ['mute'],
  scene: {
    title: 'The chat has gone quiet',
    text: 'Aisha’s group chat hasn’t moved in nine days. There is a new one, and she is not in it. She found out from a photo booth picture.',
    ask: 'Have a look round her tent.',
    items: {
      crew: { name: 'Old group chat', title: 'Sat crew', chat: [['Zara', 'best night ever'], ['You', 'same time sat?']], after: 'Seen by 3. That was nine days ago.' },
      roll: { name: 'Camera roll', title: 'Today: 43 photos, 1 posted', body: ['Same wall, same top, forty-three times. The one she posted says “bored lol”.'] },
      post: { name: 'Laptop', title: 'calm.with.kay', body: ['“5 signs you DEFINITELY have it. 1. You lose your keys. 2. You get bored.”', '412,000 followers. The link in her bio is for gummies.'] },
      strip: { name: 'Photo strip', title: 'Four faces', body: ['The booth at the mall seats five. She’s checked.'] },
    },
  },
  lesson: [
    {
      id: 'feed', kind: 'feed', title: 'It can help and it can hurt',
      text: ['The research on social media is mixed. It depends on the person, and on what they’re being shown. What you do with a post changes what comes next, so retrain Aisha’s feed.'],
      posts: [
        { by: 'zara.k', t: 'saturday with my FAVOURITES', k: 'compare' }, { by: 'nature.slow', t: 'A river, filmed for nine minutes. Nothing happens.', k: 'calm' },
        { by: 'glow.up.daily', t: 'My 5am morning routine (school edition)', k: 'compare' }, { by: 'noor.a', t: 'does anyone have the chemistry notes', k: 'friend' },
        { by: 'who.said.what', t: 'EXPOSED: what she really wrote in the group chat', k: 'drama' }, { by: 'calm.with.kay', t: 'If you do this one thing you DEFINITELY have it', k: 'selling' },
        { by: 'bilal.draws', t: 'a dog i drew. it is meant to be a horse', k: 'friend' }, { by: 'fix.it.fast', t: 'How to stop a door squeaking', k: 'calm' },
      ],
      kinds: { friend: 'People you know', calm: 'Things you like', compare: 'Other people’s best days', drama: 'Arguments', selling: 'People selling something' },
      done: 'It learned that from eight posts. It’s learning from you now as well.',
    },
    {
      id: 'take', kind: 'reveal', title: 'You’re comparing your whole day with someone’s best take',
      text: ['Tap a post to see what it left out.'],
      cards: [
        { f: '“Sunday reset”', b: 'One tidy corner. The rest of the room is behind the camera, in a pile.' },
        { f: '“So proud of these results!!”', b: 'Four subjects posted. She takes six.' },
        { f: '“Best night ever”', b: 'Forty minutes of it went on looking for Zara’s jacket.' },
        { f: '“No filter”', b: 'There’s a filter.' },
      ],
    },
    {
      id: 'alone', kind: 'guess', title: 'Being left out hurts',
      text: ['It’s a real thing to be upset about. Think of 20 teenagers. How many of them would say they feel lonely?'],
      max: 20, start: 1, right: [4, 4], unit: ['person', 'people'],
      done: ['About four. The World Health Organization puts it at 1 in 5 teenagers.', 'So on any normal day, someone else nearby is looking at a quiet phone too.'],
    },
    {
      id: 'posts', kind: 'quiz', title: 'A video can’t diagnose you',
      text: ['With mental health posts, ask who made it, where the facts came from, and whether they’re selling something.'],
      rounds: [
        { q: '“5 signs you DEFINITELY have it. Link in bio for my focus gummies.”', options: ['Useful', 'Selling something', 'A good place to start'], right: 1, note: 'If the last line is a shop, read the first line again.' },
        { q: '“I’m 17 and this is what my first month with a counsellor was like.”', options: ['One person’s story', 'Proof of what you’ve got', 'Ignore it'], right: 0, note: 'Stories are good for feeling less alone. They can’t tell you what’s going on with you.' },
        { q: '“Teenagers need 8 to 10 hours. Source: sleep medicine academy, linked.”', options: ['Selling something', 'Checkable', 'Just an opinion'], right: 1, note: 'It says where the number came from, so you can go and look.' },
      ],
      done: 'If a post makes you wonder about yourself, take the question to a person. Camp 10 is about how.',
    },
  ],
  prompts: [
    {
      q: 'Something a feed doesn’t show', hint: 'Look at Aisha’s camera roll.',
      answers: [
        [100, 'The other takes', 'other takes|other photos|43|takes|retakes|deleted photos|other pictures|how many photos|unposted|bad photos|outtakes|attempts|drafts|failed photos'],
        [60, 'Who wasn’t invited', 'not invited|left out|who missing|excluded|who isnt there'], [60, 'Who’s being paid', 'paid|sponsored|sponsor|money|ads|advert'], [60, 'What’s behind the camera', 'behind camera|mess|messy|messy room|behind scenes|other side room'], [60, 'Most of the day', 'rest day|most day|whole day|boring bits|boring|between|normal life|ordinary'], [60, 'How long it took', 'how long|time took|effort|editing|setup'], [60, 'That they need help', 'loneliness|lonely|therapy|asking help'],
        [30, 'Filters', 'filters|filter|edits|edited|photoshop|makeup|lighting|angles|poses'], [30, 'Arguments', 'arguments|fights|family problems|conflict|breakups'], [30, 'Failures', 'failure|failures|mistakes|bad grades|losses|struggles|struggle|problems|hard work'], [30, 'Feelings', 'feelings|emotions|crying|tears|sadness|sad|pain|insecurities|anxiety'],
        [10, 'Bad days', 'bad days|bad day|bad|bad side|bad times|lows|downs|negative'], [10, 'The truth', 'truth|reality|real life|real|real person|full story|whole story|everything|context'],
      ],
    },
    {
      q: 'Something to do about a feed that brings you down', hint: 'It was in the “More” menu in the feed game.',
      answers: [
        [100, 'Press “not interested”', 'not interested|dont show|show less|uninterested|dont recommend|hide post|hide|see less'],
        [60, 'Follow things you like', 'follow|follow friends|follow better|like good|follow something'], [60, 'Turn it grey', 'grey|gray|black white|greyscale|grayscale'], [60, 'Move the app', 'move app|another screen|folder|harder find|log out|logout|sign out'], [60, 'Ask someone to hold you to it', 'give phone|friend phone|parent phone|hand phone|swap phones'], [60, 'Reset it', 'reset|new account|clear history|start over|restart|retrain'], [60, 'Message someone instead', 'message|text friend|call friend|talk friend|ring'],
        [30, 'Mute', 'mute|mute people|silence|snooze'], [30, 'Set a time limit', 'time limit|limit|timer|limits|screen time|less time'], [30, 'Turn off notifications', 'notifications|do not disturb|turn off'], [30, 'Block', 'block|report|restrict|block people'], [30, 'Go outside', 'outside|walk|exercise|go out|sport|read|hobby|something else|meet friends'],
        [10, 'Unfollow', 'unfollow|unfriend|remove'], [10, 'Delete the app', 'delete|uninstall|delete app|quit|leave|get rid|deactivate'], [10, 'Put the phone down', 'put down|stop scrolling|close|break|take break|detox|stop looking|stop|scroll past|ignore'],
      ],
    },
    {
      q: 'A reason to ignore a mental health post', hint: 'It was in the last part of the lesson.',
      answers: [
        [100, 'It’s selling something', 'selling|sell|sells|product|discount|discount code|code|gummies|advert|ad|sponsored|link bio|shop|buy|money|promoting|promotion|merch|scam'],
        [60, 'It says “definitely”', 'definitely|always|everyone|exaggerates|too certain|absolute'], [60, 'It describes everybody', 'describes everyone|applies everyone|too general|vague|generic|relatable'], [60, 'It’s a story, and it isn’t yours', 'one person|personal|just story|different people|not you|not about'], [60, 'It’s old', 'old|outdated|out date'], [60, 'It makes you feel worse', 'feel worse|makes worse|scares|scary|upsetting|triggering|stressful'], [60, 'It tells you to stop your medicine', 'medicine|medication|stop taking|stop treatment'],
        [30, 'It’s trying to diagnose you', 'diagnose|diagnosis|self diagnose|quiz|symptoms|test'], [30, 'It has no source', 'source|sources|no source|evidence|no evidence|research|proof|no proof'], [30, 'The person isn’t qualified', 'qualified|not doctor|not professional|unqualified|expert|not expert|influencer|random person|no qualifications|credentials'], [30, 'It’s made by AI', 'ai|robot|bot|generated|fake account'],
        [10, 'It’s clickbait', 'clickbait|views|likes|attention|clicks|followers|fame|viral'], [10, 'It’s wrong', 'wrong|false|fake|misinformation|not true|lies|untrue|lying|inaccurate|misleading|stupid|fake news|bad advice|unreliable'],
      ],
    },
  ],
  fight: {
    name: 'The Group Chat', look: 'ping', after: 'Sunday afternoon', over: 'The phone is face down', leave: 'Go and find the horse drawing',
    intro: 'The notifications pile up, and any of them could be about you. Mute it, or message one person from it directly.',
    relief: { move: 'mute', by: .75, say: 'Quieter. It’s on mute.' },
    turns: [
      { when: 'Friday, 7:40pm', says: 'Zara added 4 people to “sat crew 2”', pile: ['zara added 4 people', 'sat crew 2'], damage: 25,
        moves: { name: 20, mute: 15, minute: 10, online: { now: 5, later: 15 } },
        lines: { name: '“Left out.” It’s an accurate word and it’s a horrible one. At least you know what you’re dealing with.', mute: 'You mute the old chat. It wasn’t saying anything, and now it’s not saying it more quietly.', minute: 'You put the phone in the drawer with the batteries and the takeaway menus for ten minutes.', online: 'Zara, online. Hana, online. Mina, online four minutes ago. You now know when everybody is awake.' } },
      { when: 'Friday, 9:15pm', says: 'zara.k added to her story', pile: ['zara.k added to her story', 'hana tagged 3 people', 'and 6 more'], damage: 25,
        moves: { mute: 25, check: 20, talk: 25, look: { now: 5, later: 15 } },
        lines: { mute: 'Muted for 30 days. She won’t be told. You can undo it whenever you like.', check: 'What do you know? There’s a new chat. What else could it be? You’ve said “can’t, got the boys” for five Saturdays running.', talk: 'Noor rings and you complain about it for eleven minutes. She’s on your side, and also eating something.', look: 'You watch the story. Then you watch it again with the sound on.' } },
      { when: 'Saturday, 2pm', says: '“lol who’s gonna tell her”', pile: ['lol who’s gonna tell her', 'not me', 'NOT me'], damage: 30,
        moves: { check: 20, honest: 30, mute: 15, screenshot: { now: 5, later: 20 } },
        lines: { check: '“Her” could be you. It could also be anyone. You’ve been shown three lines of something longer.', honest: 'You message Hana, just Hana: “Is there a new chat? Feeling a bit left out tbh.” Your stomach drops as you send it.', mute: 'You mute that one too. Whatever it is, it can happen without you watching.', screenshot: 'You send the screenshot to three people for their opinion. Now there are three more opinions.' } },
      { when: 'Saturday, 6pm', says: 'Hana is typing…', from: 'Hana', pile: ['hana is typing…', 'hana is typing…', 'hana is typing…'], damage: 30,
        moves: { moving: 25, breathe: 15, five: 15, stare: { now: 5, later: 15 } },
        lines: { moving: 'You take the boys to the park. Bilal falls in a bush. When you look again, she’s replied.', breathe: 'Out for six. The dots stop, and then they start again. So do you.', five: 'You do the first bit of the washing-up. By the time you’ve dried your hands, there’s an answer.', stare: 'You watch the dots. They stop. You watch the place where they were.' } },
      { when: 'Saturday, 9pm', says: 'Everyone’s out except you.', pile: ['zara.k is live', 'hana is live', 'everyone is live'], damage: 45,
        moves: { talk: 30, mute: 20, sleep: 20, post: { now: 10, later: 20 } },
        lines: { talk: 'Hana says, “we thought you’d stopped wanting to come. come next week, bring the boys till 7.” You read it twice.', mute: 'Everything off until morning. The room goes back to being a room.', sleep: 'Phone by the door, lights off. It’s 9:20pm and nobody ever needs to know that.', post: 'You post a photo that says you’re having a great time too. Then you refresh it for an hour.' } },
    ],
    ends: [[60, 'You’re going next Saturday, with the boys till seven. The new chat turned out to be about a birthday present.'], [30, 'You got an answer by asking one person. It wasn’t anywhere in the notifications.'], [0, 'It’s built to be hard to leave alone. Try it again and mute it earlier.']],
  },
});
