# NEPSE trading desk

A research and trading dashboard for the Nepal Stock Exchange (NEPSE), built on real exchange data.

- **Market:** NEPSE, Sensitive and Float indices, turnover, breadth, a market map by sector, a 0–100 market risk score, sector returns and the day's movers.
- **Screener:** every listed equity with P/E, P/B, dividend yield, RSI, volatility, beta, a risk score, short- and long-term scores and a Buy-to-Avoid signal. Click any stock for its chart, the reasoning, a stop-loss and target, and its dividend history.
- **Where to invest:** short-term and long-term picks among liquid stocks, a list to avoid, and a suggested allocation for today's market risk.
- **IPOs:** open, upcoming and closed issues, with Bikram Sambat dates converted to AD.
- **Portfolio & risk:** value, P&L, beta, 1-day value at risk and concentration warnings (stored only in your browser).
- **Costs:** broker commission, SEBON fee, DP charge and capital gains tax, with break-even price.

## Data

When the page opens it loads the latest data straight from [YONEPSE](https://github.com/Shubhamnpk/yonepse) (MIT licence), an open mirror of the official NEPSE API that updates during market hours. The page then re-checks every 5 minutes while the market is open (Monday to Friday, 11:00–15:00 Nepal time). If the feed can't be reached, it falls back to `snapshot.json`, a saved copy.

The NEPSE index history is rebuilt from the market-cap-weighted prices of all listed equities and matched to the official close, so past levels can differ slightly from the official series.

## Files

- `index.html`: the app
- `model.js`: turns the raw feed into one compact data model (runs in the browser and in Node)
- `snapshot.json`: the offline fallback
- `build-snapshot.js`: rebuilds the snapshot from a local copy of the YONEPSE `data` folder: `node build-snapshot.js path/to/data`

## Disclaimer

Scores and signals are rule-based screens on public data, not investment advice. Read company filings before you trade.
