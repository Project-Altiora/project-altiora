/* Lesson 1. Sources: WIPO (Lijjat), Nobel Prize (Grameen), How we made it in Africa (M-PESA, M-KOPA). */
LESSONS['1'] = {
  ask: { q: 'Tap everyone you’d call an entrepreneur.', many: true, options: [
      'Seven neighbours who make and sell crackers together',
      'An engineer who starts a new service inside a phone company',
      'A student who runs a free bike repair club',
      'Someone who reopens their grandparents’ bakery'],
    reply: 'All four can be. None of them had to invent anything or run a big company. Each one saw something people needed and got it going without knowing if it would work.' },
  ideas: [
    { h: 'It starts with noticing', p: 'An entrepreneur sees something people need and brings together the people, money and time to provide it. They start before they know if it will work.', more: 'That’s different from inventing. Plenty of ventures sell something that already exists, but cheaper, closer, fairer or easier to pay for.' },
    { h: 'There’s more than one kind', list: [['Small business', 'serves a local area and may stay small on purpose'], ['Social', 'exists mainly to fix a problem for people or the planet'], ['Technology', 'uses something new to do a job in a better way'], ['Traditional', 'builds on a craft, recipe or trade people already know']], after: 'Many ventures are two of these at once.' },
    { h: 'You can’t remove risk, but you can shrink it', p: 'Starting something can cost money, time and pride. Good founders ask what the cheapest way to find out they’re wrong would be, then do that first.', more: 'Spending one afternoon asking people questions is a small risk. Ordering 500 T-shirts first is a large one. Both can be wrong, but only one leaves you with 500 T-shirts.' },
    { h: 'You don’t have to start a company', p: 'Noticing problems, testing ideas and bringing people together also help in a job, a club or a family. This course is useful even if you never sell a thing.' },
  ],
  story: { title: 'Seven neighbours and 80 rupees', place: 'Mumbai, India, 1959',
    p: ['Seven women who lived near each other all knew how to make papad, a thin, crisp cracker. They borrowed 80 rupees, less than one US dollar then, to buy ingredients. Their first batch came to four packets.', 'They sold, so they made more. Soon other women wanted to join.'],
    q: 'What would you have done?', options: [
      ['Hire the new women as staff', 'That’s the usual answer, and it can work well. The seven chose something else.'],
      ['Keep it to seven', 'Safe, but seven people can only roll so many papads. They chose to grow.'],
      ['Make every woman who joins a co-owner', 'That’s what they did.']],
    then: 'Every woman who joins the cooperative, called Lijjat, becomes an equal co-owner who shares the profits and the losses. Membership reached 25 within three months and later passed 40,000.',
    point: 'An old recipe and a new way of sharing ownership were enough. That’s entrepreneurship too.',
    src: [['World Intellectual Property Organization', 'https://www.wipo.int/web/ip-advantage/w/stories/pappadums-and-the-path-to-empowerment']] },
  game: { kind: 'sort', title: 'Which stall do they belong to?', how: 'Pick every kind that fits. Most have more than one.', kinds: ['Small business', 'Social', 'Technology', 'Traditional'], cards: [
      { t: 'M-PESA, Kenya', d: 'Lets people send money to family with a basic mobile phone. It began inside a large phone company.', a: [2], maybe: [1], say: 'Technology. Entrepreneurs can work inside big companies. Some would say social too, since many users had no bank.' },
      { t: 'Lijjat, India', d: 'Women make papads from a familiar recipe and own the business together.', a: [1, 3], maybe: [0], say: 'Traditional for the recipe, social for the shared ownership. It started as a small business as well.' },
      { t: 'A corner bakery', d: 'Two brothers reopen their grandmother’s shop and sell to the same four streets.', a: [0, 3], maybe: [], say: 'Small and traditional. Plenty of owners stay small on purpose. This one is made up.' },
      { t: 'Grameen Bank, Bangladesh', d: 'Makes very small loans to people that ordinary banks turned away.', a: [1], maybe: [], say: 'Social. It shared the Nobel Peace Prize in 2006. You’ll meet its founder in lesson 2.' },
      { t: 'M-KOPA, Kenya', d: 'Sells home solar lights that families pay for bit by bit through their phones.', a: [1, 2], maybe: [], say: 'Technology and social. It’s built on top of M-PESA, so one venture made the next one possible.' },
    ] },
  check: [
    { q: 'Which is the best description of an entrepreneur?', o: ['Someone who invents a product', 'Someone who organises an answer to a need before they know it’ll work', 'Someone who owns a large company', 'Someone with money to invest'], a: 1, say: 'Inventing, owning and investing can all be part of it, but none of them is required.' },
    { q: 'A group sells reusable bottles and spends its profits on clean water. Which kinds fit best?', o: ['Traditional only', 'Technology only', 'Small business and social', 'None, because it gives money away'], a: 2, say: 'A social venture can make a profit. What matters is what the profit is for.' },
    { q: 'You want to sell phone cases at school. Which first step risks least?', o: ['Order 200 cases while they’re on offer', 'Build a website', 'Show three samples to classmates and take orders', 'Register a company'], a: 2, say: 'Three samples cost little and tell you whether anyone will pay.' },
    { q: 'What did the seven women in Mumbai do that was new?', o: ['They invented papad', 'They made everyone who joined a co-owner', 'They built a factory first', 'They raised a large investment'], a: 1, say: 'The recipe was old. Sharing the business with everyone in it was the new part.' },
  ],
  make: { title: 'Find an entrepreneur near you', intro: 'Think of someone within a short walk of your home or school who runs something: a shop, a stall, a club, a service.', fields: [
      { id: 'near', label: 'Who are they, and what do they run?', hint: 'For example: the woman who repairs shoes by the station' },
      { id: 'nearp', label: 'What problem does it solve for people?', long: true },
      { id: 'risked', label: 'What did they risk by starting it?', long: true }],
    real: { title: 'If you can, ask them', p: 'Go with someone you know if you’ve never met them. Ask one thing: “What were you trying to fix when you started?”', field: { id: 'asked', label: 'What did they say?', long: true } } },
};
