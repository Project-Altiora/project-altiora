global.window = {};
require('../static/search.js');
const S = global.window.AltioraSearch;
const ask = JSON.parse(require('fs').readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(ask.queries.map((q) => ({ urgent: S.urgent(q), read: S.understand(q, ask.countries || []) }))));
