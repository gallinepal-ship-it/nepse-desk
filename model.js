/* NEPSE desk data model: turns the raw YONEPSE feed (an open, MIT-licensed mirror of the
   official NEPSE API) into one compact object. Runs in the browser (live) and in Node (snapshot). */
(function (root) {
  const FEED = 'https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/';
  const SKIP = new Set(['Mutual Fund', 'Corporate Debenture', 'Government Bond', 'Promotor Share']);
  const SHORT = { 'Commercial Banks': 'Commercial banks', 'Development Bank Limited': 'Development banks', 'Finance': 'Finance', 'Hotels And Tourism': 'Hotels & tourism', 'Hydro Power': 'Hydropower', 'Investment': 'Investment', 'Life Insurance': 'Life insurance', 'Manufacturing And Processing': 'Manufacturing', 'Microfinance': 'Microfinance', 'Non-Life Insurance': 'Non-life insurance', 'Others': 'Others', 'Tradings': 'Trading' };
  /* Bikram Sambat month starts (AD), 2081–2085, from the nepali-datetime calendar */
  const BS = {
    2081: ['2024-04-13','2024-05-14','2024-06-15','2024-07-16','2024-08-17','2024-09-17','2024-10-17','2024-11-16','2024-12-16','2025-01-14','2025-02-13','2025-03-14'],
    2082: ['2025-04-14','2025-05-15','2025-06-15','2025-07-17','2025-08-17','2025-09-17','2025-10-18','2025-11-17','2025-12-16','2026-01-15','2026-02-13','2026-03-15'],
    2083: ['2026-04-14','2026-05-15','2026-06-15','2026-07-17','2026-08-17','2026-09-17','2026-10-18','2026-11-17','2026-12-16','2027-01-15','2027-02-13','2027-03-15'],
    2084: ['2027-04-14','2027-05-15','2027-06-15','2027-07-17','2027-08-17','2027-09-17','2027-10-17','2027-11-16','2027-12-16','2028-01-14','2028-02-13','2028-03-14'],
    2085: ['2028-04-13','2028-05-14','2028-06-15','2028-07-16','2028-08-17','2028-09-16','2028-10-17','2028-11-16','2028-12-16','2029-01-14','2029-02-13','2029-03-15']
  };
  const MON = [['bai'], ['jes', 'jet'], ['asar', 'ashad', 'asad', 'ashar'], ['shr', 'sra', 'sau'], ['bha'], ['ashoj', 'asoj', 'ashw', 'asw', 'ashwin'], ['kar', 'kat'], ['man', 'mang'], ['pou', 'pus', 'push'], ['mag'], ['fal', 'pha'], ['cha', 'chai']];
  const monIdx = w => { w = w.toLowerCase(); for (let i = 0; i < 12; i++) if (MON[i].some(p => w.startsWith(p))) return i; return -1; };
  function bsToAd(y, m, d) {
    const row = BS[y]; if (!row || m < 0) return null;
    const [Y, M, D] = row[m].split('-').map(Number); const t = new Date(Date.UTC(Y, M - 1, D + d - 1));
    return t.toISOString().slice(0, 10);
  }
  /* "18th - 23rd Mangsir, 2083", "27th Falgun - 1st Chaitra, 2082", "3rd to 8th Baishakh, 2083" */
  function parseRange(s) {
    const ym = /(20\d\d)/.exec(s || ''); if (!ym) return null; const y = +ym[1];
    const parts = s.replace(/,?\s*20\d\d.*$/, '').split(/\s+(?:-|to|–)\s+/);
    if (parts.length !== 2) return null;
    const tok = p => { const m = /(\d+)\D*?(?:\s+([A-Za-z]+))?\s*$/.exec(p.trim()); return m ? { d: +m[1], m: m[2] ? monIdx(m[2]) : -1 } : null; };
    const a = tok(parts[0]), b = tok(parts[1]); if (!a || !b || b.m < 0) return null;
    if (a.m < 0) a.m = b.m;
    const ya = a.m > b.m ? y - 1 : y;
    return { open: bsToAd(ya, a.m, a.d), close: bsToAd(y, b.m, b.d) };
  }
  const num = v => { const n = +String(v ?? '').replace(/,/g, ''); return isFinite(n) ? n : 0; };
  const r1 = n => Math.round(n * 10) / 10;
  const QN = { 'First Quarter': 1, 'Second Quarter': 2, 'Third Quarter': 3, 'Fourth Quarter': 4 };

  function normalize(raw, days = 250) {
    const sectorOf = {};
    for (const [sec, list] of Object.entries(raw.sectors)) if (!SKIP.has(sec)) for (const x of list) sectorOf[x.symbol] = SHORT[sec] || sec;
    /* dates across shards */
    const allDates = new Set();
    for (const sh of raw.shards) sh.dates.forEach(d => allDates.add(d));
    const priceDay = (raw.prices.find(p => p.last_updated) || {}).last_updated?.slice(0, 10);
    if (priceDay) allDates.add(priceDay);
    const dates = [...allDates].sort().slice(-days);
    const di = Object.fromEntries(dates.map((d, i) => [d, i]));
    /* latest financial report per symbol (most recent period) */
    const fin = {}, hist = {};
    for (const f of raw.fin || []) {
      const rows = (f.reports || []).filter(r => parseInt(r.fy) && r.eps != null).map(r => ({ k: parseInt(r.fy) * 10 + (r.type === 'Annual Report' ? 4.5 : QN[r.quarter] || 0), q: r.type === 'Annual Report' ? 'A' : 'Q' + (QN[r.quarter] || ''), fy: r.fy_nepali || r.fy, eps: r.eps, pr: r.profit, bv: r.net_worth_per_share }));
      rows.sort((a, b) => b.k - a.k);
      hist[f.symbol] = rows.slice(0, 10).map(r => [r.q, r.fy, r.eps, r.pr, r.bv]);
      let best = null, bk = -1;
      for (const r of f.reports || []) {
        const fy = parseInt(r.fy); if (!fy || r.eps == null) continue;
        const k = fy * 10 + (r.type === 'Annual Report' ? 4.5 : QN[r.quarter] || 0);
        if (k > bk) { bk = k; best = r; }
      }
      if (best) fin[f.symbol] = { eps: best.eps, bv: best.net_worth_per_share, per: (best.quarter ? best.quarter.replace(' Quarter', ' qtr') : 'Annual') + ' ' + best.fy_nepali };
    }
    /* dividends: last 5 per symbol */
    const div = {};
    if (raw.div) for (const r of raw.div.records) {
      const s = raw.div.symbols[r[0]]; if (!s) continue;
      (div[s] = div[s] || []).push([r[6], num(r[1]), num(r[2]), r[4]]);
    }
    for (const s in div) div[s] = div[s].sort((a, b) => String(b[0]).localeCompare(String(a[0]))).slice(0, 5);
    /* profiles, websites, disclosures */
    const about = {}, web = {}, addr = {}, disc = {};
    for (const x of raw.profiles || []) { if (x.profile && x.profile.length > 40) about[x.symbol] = x.profile.trim().slice(0, 2500); if (x.address) addr[x.symbol] = x.address; }
    for (const x of raw.secs || []) if (x.website && /^(https?:\/\/)?[\w-]+(\.[\w-]+)+\/?$/i.test(x.website.trim())) web[x.symbol] = 'https://' + x.website.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
    for (const x of raw.disc || []) { if (!x.symbol) continue; const u = ((x.documents || [])[0] || {}).fileUrl || ''; (disc[x.symbol] = disc[x.symbol] || []).push([String(x.publishedAt || '').slice(0, 10), x.title || '', /^https:\/\/www\.nepalstock\.com\.np\//.test(u) ? u : '']); }
    for (const k in disc) disc[k] = disc[k].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
    const names = {}; for (const x of raw.secs || []) names[(x.companyName || '').toLowerCase()] = x.symbol;
    /* stocks */
    const stocks = [];
    for (const p of raw.prices) {
      const sec = sectorOf[p.symbol]; if (!sec || p.asset_type || !(p.ltp > 0)) continue;
      const c = new Array(dates.length).fill(null), v = new Array(dates.length).fill(0);
      for (const sh of raw.shards) {
        const ser = sh.series[p.symbol]; if (!ser) continue;
        for (const row of ser) { const i = di[sh.dates[row[0]]]; if (i != null) { c[i] = row[1]; v[i] = row[2]; } }
      }
      const li = dates.length - 1; if (priceDay === dates[li]) { c[li] = p.ltp; v[li] = p.volume || 0; }
      let first = c.findIndex(x => x != null);
      if (first < 0) continue;
      for (let i = first + 1; i < c.length; i++) if (c[i] == null) c[i] = c[i - 1];
      const f = fin[p.symbol] || {};
      stocks.push({ s: p.symbol, n: p.name, sec, ltp: p.ltp, prev: p.previous_close, hi: p.high, lo: p.low, vol: p.volume, to: p.turnover, tr: p.trades, mcap: p.market_cap * 1e6, first, c: c.map(x => x == null ? null : r1(x)), v, eps: f.eps ?? null, bv: f.bv ?? null, per: f.per || '', div: div[p.symbol] || [], hist: hist[p.symbol] || [], about: about[p.symbol] || '', web: web[p.symbol] || '', addr: addr[p.symbol] || '', disc: disc[p.symbol] || [] });
    }
    /* NEPSE index curve: market-cap-weighted chain of constituent prices, scaled to the official close */
    const nepse = raw.indices.find(x => x.index === 'NEPSE Index') || raw.indices[0];
    const sh = stocks.map(s => s.mcap / s.ltp);
    const lvl = [1];
    for (let t = 1; t < dates.length; t++) {
      let a = 0, b = 0;
      stocks.forEach((s, k) => { if (s.c[t] != null && s.c[t - 1] != null && t > s.first) { a += sh[k] * s.c[t]; b += sh[k] * s.c[t - 1]; } });
      lvl.push(lvl[t - 1] * (b ? a / b : 1));
    }
    const kk = nepse.close / lvl[lvl.length - 1];
    const idx = lvl.map(x => Math.round(x * kk * 100) / 100);
    /* IPOs */
    const ipos = [...(raw.ipoUp || []), ...(raw.ipoOld || [])].map(x => {
      const r = parseRange(x.date_range); const t = (x.full_text || '').toLowerCase();
      const sym = names[(x.company || '').toLowerCase()] || '';
      return { sym, about: sym ? (about[sym] || '') : '', co: x.company, units: num(x.units), range: x.date_range, open: r && r.open, close: r && r.close, ann: x.announcement_date, res: x.reserved_for || (x.is_reserved_share ? 'Reserved' : ''), url: /^https:\/\/(www\.)?merolagani\.com\//.test(x.url || '') ? x.url : '', type: /right share/.test(t) ? 'Right share' : /\bfpo\b/.test(t) ? 'FPO' : /mutual fund|scheme/.test(t) ? 'Mutual fund' : 'IPO' };
    }).filter((x, i, a) => a.findIndex(y => y.co === x.co && y.range === x.range) === i);
    const brokers = (raw.brokers || []).filter(b => b.activeStatus === 'A' && /^tms\d+\.nepsetms\.com\.np$/.test(b.tmsLink || '')).map(b => ({ no: b.memberCode, name: b.memberName, tms: b.tmsLink, ph: b.phone || '', dist: (b.districts || []).slice(0, 12), rate: b.rating ? b.rating.averageRating : null, nr: b.rating ? b.rating.totalRatings : 0, xfer: b.rating ? b.rating.averageShareTransferDays : null, to30: b.thirtyDaysTurnover || 0, dealer: b.isDealer === 'Y' })).sort((a, b) => a.no - b.no);
    const sm = {}; (raw.summary || []).forEach(x => sm[x.detail] = x.value);
    return {
      asOf: (raw.prices.find(p => p.last_updated) || {}).last_updated || '',
      open: !!(raw.status && raw.status.is_open),
      indices: raw.indices.map(x => ({ name: x.index, close: x.close, chg: x.change, pct: x.perChange, hi52: x.fiftyTwoWeekHigh, lo52: x.fiftyTwoWeekLow, prev: x.previousClose })),
      sum: { turnover: sm['Total Turnover Rs:'] || 0, shares: sm['Total Traded Shares'] || 0, trades: sm['Total Transactions'] || 0, scrips: sm['Total Scrips Traded'] || 0, mcap: sm['Total Market Capitalization Rs:'] || 0 },
      turnover: (raw.turnover || []).map(x => [x.businessDate, x.totalTurnover]).sort((a, b) => a[0].localeCompare(b[0])),
      dates, idx, stocks, ipos, brokers
    };
  }

  /* browser loader: fetch everything from the live feed, with byte progress */
  async function loadLive(onProgress) {
    let got = 0;
    const get = async (path) => {
      const r = await fetch(FEED + path, { cache: 'no-store' });
      if (!r.ok) throw new Error(path + ' ' + r.status);
      const reader = r.body.getReader(), chunks = [];
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress && onProgress(got); }
      return JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
    };
    const man = await get('ltp/manifest.json');
    const months = man.availableMonths.slice(-13);
    const [prices, indices, summary, status, turnover, sectors, fin, div, ipoUp, ipoOld, profiles, secs, disc, brokers, ...shards] = await Promise.all([
      get('nepse_data.json'), get('market/indices.json'), get('market/summary.json'), get('market/status.json'), get('market/history.json'), get('other/sector_codes.json'), get('company/financials.json'), get('dividend/history.json'), get('ipo/upcoming.json'), get('ipo/old.json'), get('company/profiles.json'), get('other/securities.json'), get('notify/disclosures.json'), get('other/brokers.json'), ...months.map(m => get('ltp/monthly/' + m + '.json'))]);
    return normalize({ prices, indices, summary, status, turnover, sectors, fin, div, ipoUp, ipoOld, profiles, secs, disc, brokers, shards });
  }

  const api = { normalize, loadLive, parseRange, FEED };
  if (typeof module !== 'undefined') module.exports = api; else root.NepseModel = api;
})(this);
