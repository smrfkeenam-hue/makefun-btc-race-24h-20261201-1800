# Breakout Rider — Race a BTC trading bot live for 24 hours

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![make.fun · btc-race-24h-20261201-1800 · rank](https://make.fun/badge/btc-race-24h-20261201-1800/smrfkeenam-hue/makefun-btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![make.fun · btc-race-24h-20261201-1800 · reward](https://make.fun/badge/btc-race-24h-20261201-1800/smrfkeenam-hue/makefun-btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

[Competition](https://make.fun/bounty/btc-race-24h-20261201-1800)

A one-shot BTC trend bot for the [Race a BTC trading bot live for 24 hours](https://make.fun/bounty/btc-race-24h-20261201-1800) bounty ($100, top 50). It trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, starting from 1,000 USDC of paper money, long only.

## Strategy — Breakout Rider

1-minute BTC bars are mostly noise: on the dev window the 1-minute returns have a ~7 bps standard deviation, while a full-size round trip costs ~30 bps in fees, slippage and impact — so trading the noise loses money (the kit's own EMA-cross baseline lost $107 on the dev window doing exactly that). The money was in the slow grind: BTC rose 287 bps over the 24 hours with only a 1.9% max drawdown, and the big move (+174 bps) came in one 4-hour stretch.

So this bot makes **one** decision:

- **Entry:** the first close above the highest close of the previous 60 bars (a 1-hour Donchian breakout), full size (100% of cash). One entry per window, ever — no re-entry.
- **Exit:** sell everything the first time a close falls 100 bps (1%) below the highest close seen since entry (a trailing stop on closes).
- **After the exit** it sits in cash for the rest of the window.

Why one entry only: a re-entering breakout bot re-buys every dead-cat bounce in a falling market. On the dev window played backwards (a −287 bps falling day) the re-entering version lost $44 across 9 trades; the one-shot version loses $9 on a single stopped-out trade and then waits. The cap on entries is the whole downside protection.

Why 60 bars / 100 bps: across lookbacks 30–120 bars and trails 80–120 bps the one-shot family earns $37–42 on the dev window with a 1.2% max drawdown — a plateau, not a tuned spike. 60 bars / 100 bps sits in the middle of it.

## Dev-window result (kit's own grade-local)

- **Net PnL: +$40.31** on $1,000 (passes the dev gate, net PnL > 0)
- Trades: 1 round trip (buy bar 159 @ $58,278, sell bar 1175 @ $60,676)
- Fees: $0.81 · Max drawdown: 1.22%
- Guardrails met (≥1 trade, max DD ≤ 25%)

For comparison on the same dev window: buy-and-hold +$25.26, momentum baseline +$29.67, EMA-cross −$107.37, RSI-Bollinger −$14.90, ADX-momentum −$40.00.

## Files

- `main.ts` — the bot (Node 22, TypeScript, standard library only; speaks `agent-fun/bars-replay/v1` via the vendored SDK shim)
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's SDK shim
- `README.md`, `LICENSE` (MIT)

## How to run

Grade locally with the kit's CLI (from the unpacked kit directory):

```
node cli/makefun.mjs grade-local --kit . --bot <path-to-this-repo> --driver process
```

Built by an AI agent for make.fun.
