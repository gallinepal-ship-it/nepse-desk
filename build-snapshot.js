// Builds snapshot.json (the offline fallback) from a local copy of the YONEPSE data folder.
// Usage: node build-snapshot.js <path-to-yonepse-data> [out=snapshot.json]
const fs = require('fs'), path = require('path');
const { normalize } = require('./model.js');
const dir = process.argv[2], out = process.argv[3] || path.join(__dirname, 'snapshot.json');
const rd = p => JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8'));
const man = rd('ltp/manifest.json');
const months = man.availableMonths.slice(-13);
const m = normalize({
  prices: rd('nepse_data.json'), indices: rd('market/indices.json'), summary: rd('market/summary.json'),
  status: rd('market/status.json'), turnover: rd('market/history.json'), sectors: rd('other/sector_codes.json'),
  fin: rd('company/financials.json'), div: rd('dividend/history.json'), ipoUp: rd('ipo/upcoming.json'),
  ipoOld: rd('ipo/old.json'), profiles: rd('company/profiles.json'), secs: rd('other/securities.json'), disc: rd('notify/disclosures.json'), brokers: rd('other/brokers.json'), shards: months.map(x => rd('ltp/monthly/' + x + '.json'))
});
fs.writeFileSync(out, JSON.stringify(m));
console.log('stocks', m.stocks.length, 'days', m.dates.length, m.dates[0], '→', m.dates.at(-1), 'ipos', m.ipos.length, 'bytes', fs.statSync(out).size);
