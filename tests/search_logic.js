const ask = JSON.parse(require('fs').readFileSync(0, 'utf8'));
global.window = ask.words ? { AltioraWords: ask.words } : {};
require('../static/search.js');
const S = global.window.AltioraSearch;
process.stdout.write(JSON.stringify(ask.queries.map((q) => ({ urgent: S.urgent(q), read: S.understand(q, ask.countries || []) }))));
