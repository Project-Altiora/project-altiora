/* Lesson 2. Sources: Muhammad Yunus's Nobel lecture; Banerjee, Karlan and Zinman 2015 for the later evidence. */
LESSONS['2'] = {
  ask: { q: 'Which of these is the better place to start?', options: ['“I want to build an app for students.”', '“My grandmother takes the wrong pills because all the boxes look the same.”'], best: 1,
    reply: 'The second one. It names a person, a problem and a reason it matters. The first already has an answer but no question.' },
  ideas: [
    { h: 'Look for problems before products', p: 'If you start with a product, you have to go looking for someone who needs it. If you start with a problem, you already know who that is.' },
    { h: 'Where problems hide', list: [['Complaints', 'anything you hear more than twice'], ['Workarounds', 'tape, spreadsheets, a cousin who “knows how to do it”'], ['Waiting', 'queues, late buses, forms'], ['Waste', 'food, clothes, time or skills nobody uses']], after: 'People stop seeing the problems they live with, so ask about an ordinary day.' },
    { h: 'Three questions before you fall in love with one', list: [['How many people have it?', ''], ['How often does it happen?', ''], ['What do they do about it now?', 'if they already spend time or money on it, it’s real']], more: 'Be careful with “nothing like this exists”. Sometimes that’s a gap. Often it means people don’t mind the problem enough to pay for a fix.' },
    { h: 'Say it in one sentence', p: 'Who needs a way to do what, and why? “Night-shift nurses need a way to buy a hot meal at 3 am, because everything near the hospital is closed.” If you can’t fill in the “who”, keep looking.' },
  ],
  story: { title: 'A list of 42 people', place: 'Jobra, Bangladesh, 1970s',
    p: ['Muhammad Yunus taught economics at a university. In the village next door he met a woman who borrowed less than a dollar from a moneylender. In return, the lender bought everything she made, at a price he chose.', 'Yunus wanted to know how common this was, so he made a list. It had 42 people on it. Together they owed 27 US dollars.'],
    q: 'What would you do with that list?', options: [
      ['Write a report for the government', 'Useful, but slow. The 42 people still owe the money tomorrow.'],
      ['Pay the 27 dollars and see what happens', 'That’s what he did first.'],
      ['Start a bank', 'He got there, but years later. He tried something much smaller first.']],
    then: 'He offered the 27 dollars from his own pocket. Then he asked the campus bank to lend to the villagers. It refused, so he guaranteed the loans himself, and people paid them back on time. In 1983 the project became Grameen Bank.',
    point: 'He went to look, he counted, and he tried the smallest thing that could help.',
    fair: 'Small loans didn’t end poverty. When researchers compared six programmes in six countries, they found modest gains and no big change in most people’s lives.',
    src: [['Nobel Prize lecture, 2006', 'https://www.nobelprize.org/prizes/peace/2006/yunus/lecture/'], ['Review of six studies, 2015', 'https://www.aeaweb.org/articles?id=10.1257/app.20140287']] },
  game: { kind: 'spot', title: 'Spot the problems', how: 'This market looks fine at first. Tap around the picture and find at least five problems.', need: 5, spots: [
      { x: 45, y: 82, w: 30, t: 'The stools', d: 'There are three stools for the whole stall. A family of five looks at them and keeps walking.', many: 2, often: 3, now: 'They eat standing up, or take it home.' },
      { x: 81, y: 81, w: 12, t: 'The price board', d: 'Three people read the board and walk off. It doesn’t say what’s in anything, and one of them has an allergy.', many: 2, often: 3, now: 'They ask, if they’re brave. Most don’t.' },
      { x: 36, y: 61, w: 10, t: 'The fruit basket', d: 'At closing time, half a basket of fruit goes in the bin.', many: 2, often: 3, now: 'The stallholder buys less and runs out on busy nights.' },
      { x: 10, y: 42, w: 18, t: 'The quiet end', d: 'The stalls by the houses get half as many visitors as the one in the middle.', many: 2, often: 3, now: 'They pay for a better place when one comes up.' },
      { x: 10, y: 92, w: 18, t: 'The puddles', d: 'A woman with a pram takes the long way round. So does a man who uses a wheelchair.', many: 2, often: 1, now: 'They miss half the market.' },
      { x: 20, y: 58, w: 12, t: 'The crowd', d: 'Two friends got separated and can’t find each other. One has no battery left.', many: 2, often: 2, now: 'They pay to charge a phone at the corner shop.' },
      { x: 50, y: 46, w: 9, t: 'The lamp', d: 'Six stalls share one socket. When somebody boils a kettle, all the lights dip.', many: 2, often: 3, now: 'They take turns and argue about it.' },
      { x: 61, y: 34, w: 26, t: 'The awning', d: 'When it rains, the awning drips on whoever is paying.', many: 1, often: 1, now: 'People pay quickly and don’t look at anything else.' },
    ], pick: 'Which one is most worth a closer look?' },
  check: [
    { q: 'Which is a problem, not a product?', o: ['A tutoring app', 'A cheaper school bag', 'Students miss the bus because the timetable changed and nobody told them', 'A vending machine for pens'], a: 2, say: 'It says who, what goes wrong and why. The others are answers waiting for a question.' },
    { q: 'What’s the strongest sign that a problem is real?', o: ['You find it annoying', 'People already spend time or money getting round it', 'Nobody has solved it', 'It would make a good poster'], a: 1, say: 'A workaround shows that people care enough to act.' },
    { q: 'Yunus counted the people and the debt before doing anything else. Why did that help?', o: ['It made the problem small enough to test', 'It proved he was right', 'The bank asked him to', 'It raised money'], a: 0, say: 'Forty-two people and 27 dollars is something one person can try. “Poverty” isn’t.' },
    { q: 'Which problem statement is most useful?', o: ['People need better food', 'Everyone wants to save time', 'New students need a way to find a lunch table, because they don’t know anyone yet', 'Schools should use more technology'], a: 2, say: 'It names a group you could go and talk to tomorrow.' },
  ],
  make: { title: 'Find a problem worth your time', intro: 'Write down five problems you’ve noticed this week. Small ones count.', fields: [
      { id: 'p1', label: 'Problem 1' }, { id: 'p2', label: 'Problem 2' }, { id: 'p3', label: 'Problem 3' }, { id: 'p4', label: 'Problem 4' }, { id: 'p5', label: 'Problem 5' }],
    sentence: { title: 'Choose one and say it in a sentence', parts: [['who', 'Who', 'night-shift nurses'], ['need', 'need a way to', 'buy a hot meal at 3 am'], ['because', 'because', 'everything nearby is closed']] },
    after: { title: 'Three possible answers', p: 'Don’t judge them yet. Make the third one strange.', fields: [{ id: 's1', label: 'Answer 1' }, { id: 's2', label: 'Answer 2' }, { id: 's3', label: 'Answer 3' }] },
    real: { title: 'If you can, go and look', p: 'Stand near the problem for ten minutes, somewhere public, and watch what people do. Change your sentence if you see something you didn’t expect.' } },
};
