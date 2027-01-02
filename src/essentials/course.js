/* The words around the lessons: groups, the eight lessons, resources, worksheets, the full course and the plans.
   Each lesson's own words are in lessons/. Nothing here may promise funding, admission or success. */
(function (root) {
  'use strict';
  const COURSE = {
    title: 'Essentials of Entrepreneurship',
    groups: [
      { id: 'junior', name: 'Grades 6–9', ready: false, say: 'Shorter missions, familiar examples and a mini-market to run as a team. This version isn’t written yet.' },
      { id: 'senior', name: 'Grades 9–12', ready: true, say: 'Start with a problem, test it on real people, work out the money and pitch it. Four lessons are ready.' },
      { id: 'adult', name: 'Young adults', ready: false, say: 'For people launching something now, with forecasts, contracts, hiring and funding. This version isn’t written yet.' },
    ],
    // what each lesson brings to the stall: the first is lesson 1's, and so on
    pieces: [
      { say: 'The lamp is on.', next: 'a lamp' },
      { say: 'Your sign is up.', next: 'your sign' },
      { say: 'There are stools for customers.', next: 'stools' },
      { say: 'The awning is up.', next: 'an awning' },
      { say: 'The price board is out.', next: 'a price board' },
      { say: 'Your own lanterns are lit.', next: 'lanterns' },
      { say: 'The counter is stocked.', next: 'something to sell' },
      { say: 'The whole street is here.', next: 'a full street' },
    ],
    lessons: [
      { id: '1', title: 'What is entrepreneurship?', pic: 'lamp', time: 10, line: 'Who counts as an entrepreneur, and what they risk.' },
      { id: '2', title: 'Finding a business idea', pic: 'sign', time: 15, line: 'Good ideas start as problems. Learn to notice them.' },
      { id: '3', title: 'Understanding your customers', pic: 'stools', time: 15, line: 'How to ask questions that people can’t answer politely.' },
      { id: '4', title: 'Building a business model', pic: 'awning', time: 15, line: 'Who pays, for what, and how the money reaches you.',
        plan: { covers: ['Selling to people and selling to other businesses', 'What you promise, and who you need to keep that promise', 'Paying once, paying in parts, subscribing and sharing'], game: 'Swap how customers pay for the same solar lamp and watch who can afford it.', make: 'A one-page Business Model Canvas for your venture.' } },
      { id: '5', title: 'Price, cost and profit', pic: 'board', time: 20, line: 'Find out how many you need to sell before you earn anything.' },
      { id: '6', title: 'Marketing on a budget', pic: 'lanterns', time: 15, line: 'Get noticed by the right people without paying for ads.',
        plan: { covers: ['Why one clear group beats everyone', 'Saying what makes you different in one line', 'Winning a first customer, and getting them back'], game: 'Fill a stall with a budget of ten coins and five ways to spend them.', make: 'A brand idea and a seven-day plan.' } },
      { id: '7', title: 'Building and testing a first version', pic: 'goods', time: 15, line: 'Make the smallest thing that tells you if you’re right.',
        plan: { covers: ['What a minimum viable product is', 'Cheap tests: a poster, a sign-up list, a demo', 'Feedback you can use, plus safety and fairness before you launch'], game: 'Match each doubt to the cheapest test that would settle it.', make: 'A prototype or demo, and notes from three people who tried it.' } },
      { id: '8', title: 'Growing and pitching', pic: 'street', time: 20, line: 'Explain your venture in three minutes and decide what comes next.',
        plan: { covers: ['When growing helps and when it breaks things', 'Sharing work in a team', 'What listeners need to hear, and in what order'], game: 'Rebuild a muddled pitch until the listeners understand it.', make: 'A pitch of three to five minutes, with slides if you want them.' } },
    ],
    // the capstone, in the proposal's order. Each step collects notes from the lessons.
    capstone: [
      { id: 'problem', name: 'Problem and opportunity', from: '1 and 2', fields: ['near', 'nearp', 'risked', 'asked', 'p1', 'p2', 'p3', 'p4', 'p5', 'who', 'need', 'because', 's1', 's2', 's3'] },
      { id: 'research', name: 'Research and validation', from: '3', fields: ['assume', 'people', 'q1', 'q2', 'q3', 'heard', 'changed'] },
      { id: 'model', name: 'Business model', from: '4', fields: [] },
      { id: 'money', name: 'Financial plan', from: '5', fields: ['sell', 'fixed', 'price', 'cost', 'sumsay'] },
      { id: 'marketing', name: 'Marketing plan', from: '6', fields: [] },
      { id: 'prototype', name: 'Prototype and testing', from: '7', fields: [] },
      { id: 'pitch', name: 'Final pitch', from: '8', fields: [] },
    ],
    badges: {
      light: ['Lights on', 'Finish any lesson'],
      spotter: ['Problem spotter', 'Write down five problems you’ve noticed'],
      asked: ['Asked a founder', 'Ask someone who runs something why they started'],
      listener: ['Good listener', 'Write down what a real person told you'],
      changed: ['Changed your mind', 'Write down something you got wrong'],
      sums: ['Did the sums', 'Work out the break-even point for your own idea'],
    },
    grading: [['Module quizzes', 20], ['Practical assignments', 30], ['Final venture project', 40], ['Taking part and reflecting', 10]],
    plans: [
      ['Mentors', 'Founders and older students who answer questions and check in on projects.'],
      ['Certificates', 'For finishing the full course. They’ll be from Project Altiora and won’t count as school credit.'],
      ['Calls and guest speakers', 'Once about 50 learners have joined.'],
      ['More guides', 'College applications, getting into research, choosing a field and building skills.'],
    ],
    resources: [
      { kind: 'Worksheet', title: 'Problem diary', who: 'Everyone', sheet: 'diary', line: 'A week of noticing what annoys people.' },
      { kind: 'Worksheet', title: 'Customer interview card', who: 'Everyone', sheet: 'interview', line: 'What to say, what to ask and how to stay safe.' },
      { kind: 'Worksheet', title: 'Break-even sheet', who: 'Everyone', sheet: 'even', line: 'The sums on one page, with an example.' },
      { kind: 'Opportunities', title: 'Altiora opportunity search', who: 'Everyone', url: 'https://projectaltiora.org/opportunities/', line: 'Competitions, scholarships, programmes and volunteering, with the costs spelled out.' },
      { kind: 'Textbook', title: 'Entrepreneurship, by OpenStax', who: 'Grades 11–12 and young adults', url: 'https://openstax.org/details/books/entrepreneurship', line: 'A full university textbook, free to read online.' },
      { kind: 'Guide', title: 'SBA Business Guide', who: 'Grades 9–12 and young adults', url: 'https://www.sba.gov/business-guide', line: 'Planning, launching and running a business. The legal parts are for the United States.' },
      { kind: 'Guide', title: 'Break-even and profit, Queensland Government', who: 'Grades 9–12 and young adults', url: 'https://www.business.qld.gov.au/running-business/finances-cash-flow/managing-money/break-even-point', line: 'The sums explained, with a calculator.' },
      { kind: 'Essays and videos', title: 'Y Combinator Startup Library', who: 'Young adults', url: 'https://www.ycombinator.com/library', line: 'Startup advice from an American investor in new companies.' },
      { kind: 'Courses', title: 'MIT OpenCourseWare', who: 'Young adults', url: 'https://ocw.mit.edu/', line: 'University course materials, free to use.' },
      { kind: 'For teachers', title: 'UNICEF UPSHIFT guides', who: 'People running a group aged about 12 to 18', url: 'https://www.unicef.org/innovation/UPSHIFTcurriculum', line: 'Workshop plans for solving local problems, free to download.' },
    ],
    sheets: {
      diary: { title: 'Problem diary', intro: 'Carry this for a week. One line a day is enough.', parts: [
        ['Each day, write down', ['What went wrong, or took too long?', 'Who did it happen to?', 'What did they do about it?', 'Has it happened before?']],
        ['Good places to look', ['Queues', 'Things people complain about more than once', 'Anything held together with tape', 'Food, clothes or time that gets thrown away', 'Jobs that only one person knows how to do']],
        ['At the end of the week', ['Circle the problem that came up most often.', 'Underline the one that upset someone most.', 'If one problem is both, start there.']]] },
      interview: { title: 'Customer interview card', intro: 'Ten minutes with one person teaches you more than a day of guessing.', parts: [
        ['Before you ask', ['Choose people you know, or go through a school or club. Don’t message strangers or meet them alone.', 'Tell a parent, carer or teacher who you’re talking to, where and when.', 'If they’re under 16, get a yes from their parent or carer first.']],
        ['Say this first', ['“I’m trying to understand a problem. I’m not selling anything.”', '“You can skip any question or stop whenever you like.”', '“I’ll write notes, but not your name.”']],
        ['Then ask', ['When did this last happen to you?', 'What did you do about it?', 'What was the worst part?', 'What have you already tried?', 'Who else should I talk to?']],
        ['Leave out', ['Questions about health, family money or anything private.', 'Your idea. Once they’ve heard it, they’ll try to be nice about it.']],
        ['If someone tells you something worrying', ['Stop the interview and tell an adult you trust.']]] },
      even: { title: 'Break-even sheet', intro: 'Use any currency. Keep to one week or one event.', parts: [
        ['Write down', ['A. Costs you pay however much you sell (a stall, a table, a poster)', 'B. What one item costs you to make', 'C. The price of one item']],
        ['Work out', ['D. Money left from each sale: C minus B', 'E. Sales you need to break even: A divided by D, rounded up']],
        ['Example', ['A is 60, B is 2 and C is 5.', 'D is 5 minus 2, so 3.', 'E is 60 divided by 3, so 20. The 21st sale is the first one that earns you anything.']],
        ['Check it', ['Could you really sell that many? If not, change the price, the cost or the plan.', 'Did you count items that won’t sell? You paid for those too.']]] },
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = COURSE; else { root.COURSE = COURSE; root.LESSONS = {}; }
})(this);
