const DL = require('../static/deadlines.js');
const cases = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = cases.map(c => {
  const now = Date.parse(c.now);
  const cd = DL.countdown(c.facts, now);
  return { status: DL.status(c.facts, now), countdown: cd ? cd.text : null, soon: cd ? cd.soon : false,
           calendar: c.calendar ? DL.calendar(c.calendar, now) : null };
});
process.stdout.write(JSON.stringify(out));
