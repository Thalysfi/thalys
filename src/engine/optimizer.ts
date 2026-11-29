import type { AssetMarketCtx, BasketMode, CandlePoint, Timeframe } from '../data/assets';
import type { BasketConstituent } from '../data/presets';
import { computeSeriesAnnualizedVolPct } from './quant';

export type OptimizerStrategy = 'risk-parity' | 'momentum' | 'carry';

export interface OptimizationResult {
  strategy: OptimizerStrategy;
  constituents: BasketConstituent[];
  rationale: string[];
}

/** Largest-remainder integer allocation guaranteed to sum to exact target (default 100). */
function allocateIntegers(
  tickers: string[],
  rawScores: number[],
  targetSum = 100,
  maxCap?: number,
): number[] {
  const n = tickers.length;
  if (n === 0) return [];
  const scores = rawScores.map((s) => (Number.isFinite(s) && s > 0 ? s : 0));
  const total = scores.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    const base = Math.floor(targetSum / n);
    const rem = targetSum - base * n;
    return tickers.map((_, idx) => base + (idx < rem ? 1 : 0));
  }

  let floats = scores.map((s) => (s / total) * targetSum);

  // Iterative water-filling cap (e.g. max 40% per asset when >= 3 assets)
  if (maxCap && maxCap * n >= targetSum) {
    const locked = new Array<boolean>(n).fill(false);
    for (let iter = 0; iter < n; iter++) {
      let excess = 0;
      let unlockedSum = 0;
      for (let i = 0; i < n; i++) {
        if (!locked[i] && floats[i] > maxCap) {
          excess += floats[i] - maxCap;
          floats[i] = maxCap;
          locked[i] = true;
        } else if (!locked[i]) {
          unlockedSum += floats[i];
        }
      }
      if (excess <= 1e-9 || unlockedSum <= 1e-9) break;
      for (let i = 0; i < n; i++) {
        if (!locked[i]) {
          floats[i] += excess * (floats[i] / unlockedSum);
        }
      }
    }
  }

  const floors = floats.map((v) => Math.floor(v));
  let remainder = targetSum - floors.reduce((a, b) => a + b, 0);
  const order = floats
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (const item of order) {
    if (remainder <= 0) break;
    if (maxCap && floors[item.idx] >= maxCap) continue;
    floors[item.idx] += 1;
    remainder -= 1;
  }
  // Fallback if cap prevented exact remainder placement
  for (let i = 0; i < n && remainder > 0; i++) {
    floors[i] += 1;
    remainder -= 1;
  }
  return floors;
}

export function optimizeWeights(
  constituents: BasketConstituent[],
  candlesByTicker: Record<string, CandlePoint[]>,
  contexts: Record<string, AssetMarketCtx>,
  strategy: OptimizerStrategy,
  mode: BasketMode,
  timeframe: Timeframe,
): OptimizationResult {
  if (constituents.length === 0) {
    return { strategy, constituents: [], rationale: [] };
  }

  const stats = constituents.map((c) => {
    const pts = candlesByTicker[c.ticker] ?? [];
    const closes = pts.map((p) => p.c);
    const volPct = computeSeriesAnnualizedVolPct(closes, timeframe);
    const volDec = Math.max(volPct / 100, 0.05);
    const periodRetDec =
      closes.length >= 2 && closes[0] > 0
        ? closes[closes.length - 1] / closes[0] - 1
        : (contexts[c.ticker]?.change24hPct ?? 0) / 100;
    const fundingPct = contexts[c.ticker]?.annualizedFundingPct ?? 0;
    const oiUsd = contexts[c.ticker]?.openInterestUsd ?? 1_000_000;
    return {
      ticker: c.ticker,
      volPct,
      volDec,
      periodRetPct: periodRetDec * 100,
      periodRetDec,
      fundingPct,
      oiUsd,
    };
  });

  const tickers = stats.map((s) => s.ticker);
  const rationale: string[] = [];
  let weights: number[] = [];

  if (strategy === 'risk-parity') {
    const scores = stats.map((s) => 1 / s.volDec);
    const cap = stats.length >= 3 ? 40 : undefined;
    weights = allocateIntegers(tickers, scores, 100, cap);

    const sortedByVol = [...stats].sort((a, b) => a.volPct - b.volPct);
    const lowest = sortedByVol[0];
    const highest = sortedByVol[sortedByVol.length - 1];
    const lowW = weights[tickers.indexOf(lowest.ticker)];
    const highW = weights[tickers.indexOf(highest.ticker)];
    rationale.push(
      `Overweighted ${lowest.ticker} (${lowW}%) as lowest realized ${timeframe} vol anchor (${lowest.volPct.toFixed(1)}% ann.).`,
    );
    rationale.push(
      `Trimmed ${highest.ticker} to ${highW}% to dampen drawdown pressure (${highest.volPct.toFixed(1)}% ann. vol)${cap ? ', enforcing a 40% single-name cap.' : '.'}`,
    );
  } else if (strategy === 'momentum') {
    const scores = stats.map(
      (s) =>
        (Math.max(s.periodRetDec + 0.05, 0.01) * Math.log10(Math.max(s.oiUsd, 1e5))) /
        Math.max(s.volDec, 0.1),
    );
    const cap = stats.length >= 3 ? 45 : undefined;
    weights = allocateIntegers(tickers, scores, 100, cap);

    const ranked = stats
      .map((s, idx) => ({ ...s, w: weights[idx] }))
      .sort((a, b) => b.w - a.w);
    const top = ranked[0];
    const bottom = ranked[ranked.length - 1];
    rationale.push(
      `Tilted into ${top.ticker} (${top.w}%) combining ${top.periodRetPct >= 0 ? '+' : ''}${top.periodRetPct.toFixed(2)}% ${timeframe} trend with $${(top.oiUsd / 1e6).toFixed(1)}M OI depth.`,
    );
    rationale.push(
      `Reduced ${bottom.ticker} to ${bottom.w}% due to weaker risk-adjusted momentum (${bottom.periodRetPct >= 0 ? '+' : ''}${bottom.periodRetPct.toFixed(2)}%).`,
    );
  } else {
    // Mode-aware Carry Max:
    // Delta-Neutral Basis => effCarry = +fundingPct (collect short perp funding)
    // Long Exposure       => effCarry = -fundingPct (minimize funding drag / earn negative funding)
    const effCarries = stats.map((s) => (mode === 'basis' ? s.fundingPct : -s.fundingPct));
    const liqFactors = stats.map((s) => Math.min(1, s.oiUsd / 5_000_000));
    const positiveCount = effCarries.filter((c) => c > 0).length;

    if (positiveCount >= 2) {
      const scores = effCarries.map((c, i) => (c > 0 ? c * Math.max(liqFactors[i], 0.15) : 0));
      weights = allocateIntegers(tickers, scores, 100);
      const zeroed = stats.filter((_, i) => weights[i] === 0).map((s) => s.ticker);
      const bestIdx = weights.indexOf(Math.max(...weights));
      rationale.push(
        mode === 'basis'
          ? `Allocated ${weights[bestIdx]}% to ${tickers[bestIdx]} (${stats[bestIdx].fundingPct >= 0 ? '+' : ''}${stats[bestIdx].fundingPct.toFixed(1)}% gross perp funding, ${(stats[bestIdx].fundingPct * 0.5).toFixed(1)}% net 1× capital APY).`
          : `Minimized long funding drag via ${tickers[bestIdx]} (${weights[bestIdx]}%, ${stats[bestIdx].fundingPct.toFixed(1)}% perp funding).`,
      );
      if (zeroed.length > 0) {
        rationale.push(
          `Suppressed ${zeroed.join(', ')} to 0% (negative effective carry in ${mode === 'basis' ? 'Basis' : 'Long'} mode; rows preserved).`,
        );
      } else {
        rationale.push(
          `All ${stats.length} constituents show positive effective carry weighted by live OI liquidity.`,
        );
      }
    } else {
      // Fewer than 2 positive-carry constituents: shift by min and keep 5% floor per constituent
      const floor = Math.min(5, Math.floor(100 / stats.length));
      const remaining = 100 - floor * stats.length;
      const minC = Math.min(...effCarries);
      const shifted = effCarries.map((c, i) => (c - minC + 0.5) * Math.max(liqFactors[i], 0.2));
      const extras = allocateIntegers(tickers, shifted, remaining);
      weights = extras.map((e) => e + floor);

      const bestIdx = weights.indexOf(Math.max(...weights));
      rationale.push(
        `Tilted to least-cost carry ${tickers[bestIdx]} (${weights[bestIdx]}%) with a ${floor}% diversification floor across constituents.`,
      );
      if (mode === 'long') {
        rationale.push(
          'Most holdings have positive perp funding (a cost when Long). Switch to Delta-Neutral Basis mode to harvest funding as yield.',
        );
      }
    }
  }

  return {
    strategy,
    constituents: constituents.map((c, idx) => ({
      ticker: c.ticker,
      weight: weights[idx],
    })),
    rationale,
  };
}
