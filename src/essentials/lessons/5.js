/* Lesson 5. Sources: Fairphone's own cost breakdown, 9 September 2015; US SBA and Queensland Government for the sums. Coins are used so that the sums work in any country. */
LESSONS['5'] = {
  ask: { q: 'In 2015 a Dutch company sold a phone for about 525 euros, tax included. How much of that did it keep?', options: ['About 9 euros', 'About 60 euros', 'About 120 euros', 'About 200 euros'], best: 0,
    reply: 'About 9 euros, by its own figures. Most of a price is already spoken for before the business keeps anything.' },
  ideas: [
    { h: 'Two kinds of cost', list: [['Fixed', 'you pay it however much you sell: the stall, a table, a licence'], ['Variable', 'you pay it for every item: ingredients, packaging, postage']], after: 'Some costs are a bit of both, such as electricity.' },
    { h: 'What each sale leaves', p: 'Take the price and subtract what that one item cost you. Sell soup for 5 coins when a bowl costs 2 to make, and each sale leaves 3.', more: 'As a share of the price that’s 3 out of 5, or 60%. People call this the margin. It lets you compare a cheap product with an expensive one.' },
    { h: 'The break-even point', p: 'That’s where sales have covered your costs and you’ve neither lost nor made money. Divide your fixed costs by what each sale leaves.', widget: 'even' },
    { h: 'Profit isn’t the same as cash', p: 'You usually pay for ingredients before anyone pays you. A venture can be profitable on paper and still run out of money on Tuesday.', more: 'That’s why founders keep a simple list of when money comes in and goes out, week by week. It’s called a cash flow forecast.' },
  ],
  story: { title: 'Where 525 euros goes', place: 'The Netherlands, 2015', bar: [['Tax and the shop', 118], ['Making and shipping the phone, and social projects', 341], ['Design, tools and running the company', 57], ['Kept', 9]], barnote: 'Euros per phone, from Fairphone’s published forecast. We worked out three of the four figures from the numbers it gave.',
    p: ['Fairphone set out to make phones that are fairer to workers and the planet. When its second model came out, it published where the money from each one goes.'],
    q: 'Sales are slower than planned. What happens to the cost of each phone?', options: [
      ['It stays the same', 'The parts cost about the same, but the design work still has to be paid for by fewer phones.'],
      ['It goes up', 'Yes. Fixed costs get shared between fewer phones.'],
      ['It goes down', 'It’s the other way round. Selling more spreads the fixed costs further.']],
    then: 'The company’s figures assumed 140,000 phones. It said that some of the cost of each one would fall if it sold more.',
    point: 'Know your fixed costs, because they decide how many sales you need.',
    src: [['Fairphone, 9 September 2015', 'https://www.fairphone.com/stories/cost-breakdown-of-the-fairphone-2']] },
  game: { kind: 'nights', title: 'Three nights at the market', how: 'You sell soup. Each night, set a price and decide how much to make. You pay the stall fee and the ingredients before you sell anything.' },
  check: [
    { q: 'You pay 30 coins for a table. Each bracelet costs 1 to make and sells for 4. How many must you sell to break even?', o: ['8', '10', '30', '40'], a: 1, say: 'Each sale leaves 3 coins, and 30 divided by 3 is 10.' },
    { q: 'Which of these is a fixed cost for a cake stall?', o: ['Flour', 'Boxes', 'The stall fee', 'Sprinkles'], a: 2, say: 'You pay the fee whether you sell one cake or a hundred.' },
    { q: 'Your item costs 5 to make and sells for 5. How many do you need to sell to cover a fee of 20?', o: ['4', '20', '100', 'No number is enough'], a: 3, say: 'Each sale leaves nothing, so the fee never gets paid. Selling more can’t fix a price that’s too low.' },
    { q: 'You made a profit last month but can’t pay for this week’s ingredients. What went wrong?', o: ['You have a cash flow problem', 'Your price is too high', 'You have no fixed costs', 'Nothing. That’s impossible.'], a: 0, say: 'The money may be owed to you, or already spent on stock. Timing matters as much as the total.' },
  ],
  make: { title: 'Do the sums for your idea', intro: 'Guess if you have to, then find out the real figure later. Use your own currency.', fields: [
      { id: 'sell', label: 'What’s the one thing you’d sell first?' }],
    sums: true,
    after: { title: 'What does that tell you?', fields: [{ id: 'sumsay', label: 'Could you sell that many? What would you change?', long: true }] },
    real: { title: 'If you can, check one number', p: 'Go to a shop and find the real price of your most expensive ingredient or part. Put it in and see what moves.' } },
};
