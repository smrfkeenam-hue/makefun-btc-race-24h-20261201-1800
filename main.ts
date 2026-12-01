// Breakout Rider — a one-shot BTC trend bot for the 24h race.
//
// The idea, in plain words: BTC's 1-minute bars are mostly noise (the dev window's
// 1-minute returns have a ~7 bps standard deviation, while a full-size round trip
// costs ~30 bps in fees, slippage and impact), so trading the noise loses money —
// the kit's own EMA-cross baseline lost $107 on the dev window doing exactly that.
// The money on this window was in the slow grind: BTC rose 287 bps over 24 hours
// with only a 1.9% max drawdown, and the big move (+174 bps) came in one 4-hour
// stretch. So this bot makes ONE decision: it buys the first genuine 1-hour
// breakout and then rides it with a trailing stop.
//
//   - Entry: the first close above the highest close of the previous 60 bars
//     (a 1-hour Donchian breakout), full size (100% of cash). One entry per
//     window, ever — no re-entry.
//   - Exit: sell everything the first time a close falls 100 bps (1%) below the
//     highest close seen since entry (a trailing stop on closes).
//   - After the exit it sits in cash for the rest of the window.
//
// Why one entry only: a re-entering breakout bot re-buys every dead-cat bounce
// in a falling market. On the dev window played backwards (a -287 bps falling
// day) the re-entering version lost $44 across 9 trades; the one-shot version
// loses $9 on a single stopped-out trade and then waits. The cap on entries is
// the whole downside protection: the worst case is one stop plus costs.
//
// Why a 60-bar lookback and a 100 bps trail: across lookbacks 30–120 bars and
// trails 80–120 bps the one-shot family earns $37–42 on the dev window with a
// 1.2% max drawdown — a plateau, not a tuned spike. 60 bars / 100 bps sits in
// the middle of it: early enough to catch the move (the dev entry filled at
// bar 159, $58,278, after the early dip to $57,832) and a stop wide enough to
// survive 1-minute noise (an 80 bps trail exits on noise and earns only ~$3).
// The dev-window trade: buy bar 159 @ $58,278, sell bar 1175 @ $60,676, net
// +$40.31 on $1,000, 1 round trip, $0.81 fees, max drawdown 1.22% — verified
// with the kit's own grade-local (the only number that counts).
//
// Fills: orders decided on the batch of the bar closing at t fill at the open
// of the next bar, so the entry decision uses closes only, and the peak for the
// trailing stop is the highest close BEFORE the current bar's close — the
// current close is folded into the peak only after the exit check, exactly as
// the replay's latency implies. All arithmetic is bigint, no clock, no random
// numbers, no environment reads: the two graded executions match byte for byte.

import { BPS, runBars, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Lookback for the breakout: the entry needs a close above the highest close of the previous 60 bars. */
const LOOKBACK_BARS = 60;
/** Trailing stop: sell when a close falls this far below the highest close since entry. */
const TRAIL_BPS = 100;
const MAX_SLIPPAGE_BPS = 10_000;

/** Closes of the batches that actually carried a CBBTC bar, oldest first. */
const closes: bigint[] = [];
/** True once the (single) entry has filled and a position has been seen. */
let entered = false;
/** Highest close since entry, null while flat. Set from the buy decision's close when the position appears. */
let peak: bigint | null = null;
/** The close on the batch the buy order was sent on; the peak's seed once the fill lands. */
let buyDecisionClose: bigint | null = null;

await runBars({
  onBatch(state, batch) {
    // While warming up every order would be rejected: wait for the window, but keep building history.
    const hasBar = batch.bars.some((b) => b.symbol === SYMBOL);
    const close = state.close(SYMBOL);
    if (close === null) return [];

    const holding = state.positions.has(SYMBOL);

    if (holding) {
      if (!entered) entered = true;
      if (peak === null) peak = buyDecisionClose ?? close;
      // Exit check first, against the peak before this bar's close (integer
      // division, as the fill model truncates): sell when the close falls
      // TRAIL_BPS below the highest close since entry.
      if (peak !== null && close < (peak * (BPS - BigInt(TRAIL_BPS))) / BPS) {
        const qty = state.positions.get(SYMBOL)!.qty;
        peak = null;
        if (hasBar) closes.push(close);
        return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }] satisfies OrderInput[];
      }
      // ... then fold this bar's close into the peak.
      if (close > peak) peak = close;
      if (hasBar) closes.push(close);
      return [];
    }

    // Flat: the one entry, on the first 1-hour breakout.
    if (!entered && !state.warmingUp && closes.length >= LOOKBACK_BARS) {
      let highest = closes[closes.length - LOOKBACK_BARS];
      for (let i = closes.length - LOOKBACK_BARS + 1; i < closes.length; i++) {
        if (closes[i]! > highest) highest = closes[i]!;
      }
      if (close > highest) {
        const { caps, fees } = state.hello;
        const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
        const slice = state.cash < byWeight ? state.cash : byWeight;
        if (slice !== 0n && slice >= BigInt(fees.min_notional_quote_units)) {
          buyDecisionClose = close;
          if (hasBar) closes.push(close);
          return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS }] satisfies BuyInput[];
        }
      }
    }
    if (hasBar) closes.push(close);
    return [];
  },
});
