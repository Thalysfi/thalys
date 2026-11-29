import type { AssetMarketCtx, BasketMode, CandlePoint, Timeframe } from '../data/assets';
import type { BasketConstituent } from '../data/presets';

export interface NavPoint {
  t: number;
  nav: number;
  unhedgedNav: number;
}

export interface SyntheticNavResult {
  series: NavPoint[];
  grossFundingApyPct: number;
  netCarryApyPct: number;
}

export interface BasketMetrics {
  latestNav: number;
  periodReturnPct: number;
  grossFundingApyPct: number;
  netCarryApyPct: number;
  annualizedVolPct: number | null;
  unhedgedSpotVolPct: number;
  maxDrawdownPct: number | null;
  directionalDrawdownLabel: string | null;
  sharpeProxy: number | null;
  positiveCarryCoveragePct: number;
  totalUnderlyingOiUsd: number;
}

export interface CapitalLeg {
  ticker: string;
  weightPct: number;
  allocationUsd: number;
  spotLongUsd: number;
  perpShortUsd: number;
  markPx: number;
  units: number;
  annualizedFundingPct: number;
}

export interface CapitalPlan {
  capitalUsd: number;
  mode: BasketMode;
  notionalFactor: number;
  legs: CapitalLeg[];
}

const PERIODS_PER_YEAR: Record<Timeframe, number> = {
  '24H': 24 * 365,
  '7D': 6 * 365, // 4h candles
  '30D': 365,
};

const YEAR_MS = 365 * 24 * 3600 * 1000;

/** Normalizes constituent weights to fractions summing to 1, falling back to equal weights if sum <= 0. */
export function normalizeWeights(constituents: BasketConstituent[]): Record<string, number> {
  if (constituents.length === 0) return {};
  const cleaned = constituents.map((c) => ({
    ticker: c.ticker,
    weight: Number.isFinite(c.weight) && c.weight > 0 ? c.weight : 0,
  }));
  const sum = cleaned.reduce((acc, c) => acc + c.weight, 0);
  const out: Record<string, number> = {};
  if (sum <= 0) {
    const eq = 1 / cleaned.length;
    for (const c of cleaned) out[c.ticker] = eq;
    return out;
  }
  for (const c of cleaned) {
    out[c.ticker] = c.weight / sum;
  }
  return out;
}

/** Computes annualized volatility (%) from a sequence of close prices or NAV points. */
export function computeSeriesAnnualizedVolPct(values: number[], timeframe: Timeframe): number {
  if (values.length < 3) return 0;
  const returns: number[] = [];
  for (let i = 1; i < values.length; i++) {
    const prev = values[i - 1];
    const curr = values[i];
    if (prev > 0 && Number.isFinite(curr)) {
      returns.push((curr - prev) / prev);
    }
  }
  if (returns.length < 2) return 0;
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance =
    returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(Math.max(variance, 0) * PERIODS_PER_YEAR[timeframe]) * 100;
}

export function buildSyntheticNav(
  constituents: BasketConstituent[],
  candlesByTicker: Record<string, CandlePoint[]>,
  contexts: Record<string, AssetMarketCtx>,
  mode: BasketMode,
): SyntheticNavResult {
  const weights = normalizeWeights(constituents);

  // Gross weighted perp funding (annualized %)
  let grossFundingApyPct = 0;
  for (const c of constituents) {
    const w = weights[c.ticker] ?? 0;
    const funding = contexts[c.ticker]?.annualizedFundingPct ?? 0;
    grossFundingApyPct += w * funding;
  }

  // Funding sign & capital efficiency:
  // Long Exposure pays positive funding (-gross).
  // Delta-Neutral Basis (1x unlevered 50/50 Spot Long + 1x Short Perp Margin) earns +0.5 * gross.
  const netCarryApyPct = mode === 'basis' ? grossFundingApyPct * 0.5 : -grossFundingApyPct;

  // Build maps of timestamp -> close price for constituents with candles
  const activeTickers = constituents
    .map((c) => c.ticker)
    .filter((t) => (candlesByTicker[t]?.length ?? 0) > 1);

  if (activeTickers.length === 0) {
    return { series: [], grossFundingApyPct, netCarryApyPct };
  }

  const priceMaps: Record<string, Map<number, number>> = {};
  for (const t of activeTickers) {
    const map = new Map<number, number>();
    for (const pt of candlesByTicker[t]) {
      if (pt.c > 0 && Number.isFinite(pt.c)) map.set(pt.t, pt.c);
    }
    priceMaps[t] = map;
  }

  // Intersect timestamps across all active constituents to guarantee clean alignment
  let commonTimestamps = [...priceMaps[activeTickers[0]].keys()];
  for (let i = 1; i < activeTickers.length; i++) {
    const m = priceMaps[activeTickers[i]];
    commonTimestamps = commonTimestamps.filter((ts) => m.has(ts));
  }
  commonTimestamps.sort((a, b) => a - b);

  if (commonTimestamps.length === 0) {
    return { series: [], grossFundingApyPct, netCarryApyPct };
  }

  // Renormalize weights strictly across tickers that have candle history
  const activeWeightSum = activeTickers.reduce((s, t) => s + (weights[t] ?? 0), 0);
  const t0 = commonTimestamps[0];
  const basePrices: Record<string, number> = {};
  for (const t of activeTickers) {
    basePrices[t] = priceMaps[t].get(t0) ?? 1;
  }

  const series: NavPoint[] = commonTimestamps.map((ts) => {
    let unhedgedNav = 0;
    for (const t of activeTickers) {
      const w = activeWeightSum > 0 ? (weights[t] ?? 0) / activeWeightSum : 1 / activeTickers.length;
      const px = priceMaps[t].get(ts) ?? basePrices[t];
      unhedgedNav += 100 * w * (px / basePrices[t]);
    }
    const elapsedFrac = Math.max(0, ts - t0) / YEAR_MS;
    const carryNav = 100 * (1 + (netCarryApyPct / 100) * elapsedFrac);
    return {
      t: ts,
      nav: mode === 'basis' ? carryNav : unhedgedNav,
      unhedgedNav,
    };
  });

  return { series, grossFundingApyPct, netCarryApyPct };
}

export function computeBasketMetrics(
  constituents: BasketConstituent[],
  navResult: SyntheticNavResult,
  contexts: Record<string, AssetMarketCtx>,
  mode: BasketMode,
  timeframe: Timeframe,
): BasketMetrics {
  const weights = normalizeWeights(constituents);
  const { series, grossFundingApyPct, netCarryApyPct } = navResult;

  const latestNav = series.length > 0 ? series[series.length - 1].nav : 100;
  const periodReturnPct = latestNav - 100;

  const unhedgedValues = series.map((p) => p.unhedgedNav);
  const unhedgedSpotVolPct = computeSeriesAnnualizedVolPct(unhedgedValues, timeframe);

  // Underlying OI and positive carry coverage
  let totalUnderlyingOiUsd = 0;
  let positiveCarryWeight = 0;
  for (const c of constituents) {
    const w = weights[c.ticker] ?? 0;
    const ctx = contexts[c.ticker];
    if (ctx) {
      totalUnderlyingOiUsd += ctx.openInterestUsd;
      const effCarry = mode === 'basis' ? ctx.annualizedFundingPct : -ctx.annualizedFundingPct;
      if (effCarry > 0) positiveCarryWeight += w;
    }
  }
  const positiveCarryCoveragePct = positiveCarryWeight * 100;

  if (mode === 'basis') {
    // Honest Delta-Neutral risk metrics: never fabricate 0% vol/Sharpe from linear carry projection
    return {
      latestNav,
      periodReturnPct,
      grossFundingApyPct,
      netCarryApyPct,
      annualizedVolPct: null,
      unhedgedSpotVolPct,
      maxDrawdownPct: null,
      directionalDrawdownLabel: 'Hedged (Δ≈0)',
      sharpeProxy: null,
      positiveCarryCoveragePct,
      totalUnderlyingOiUsd,
    };
  }

  // Long Exposure directional metrics
  let peak = -Infinity;
  let maxDd = 0;
  for (const p of series) {
    if (p.nav > peak) peak = p.nav;
    if (peak > 0) {
      const dd = ((p.nav - peak) / peak) * 100;
      if (dd < maxDd) maxDd = dd;
    }
  }

  const daysInWindow = timeframe === '24H' ? 1 : timeframe === '7D' ? 7 : 30;
  const annualizedReturnPct = periodReturnPct * (365 / daysInWindow);
  const sharpeProxy =
    unhedgedSpotVolPct > 0.5
      ? Math.max(-9.9, Math.min(9.9, annualizedReturnPct / unhedgedSpotVolPct))
      : null;

  return {
    latestNav,
    periodReturnPct,
    grossFundingApyPct,
    netCarryApyPct,
    annualizedVolPct: unhedgedSpotVolPct,
    unhedgedSpotVolPct,
    maxDrawdownPct: maxDd,
    directionalDrawdownLabel: null,
    sharpeProxy,
    positiveCarryCoveragePct,
    totalUnderlyingOiUsd,
  };
}

export function buildCapitalPlan(
  capitalUsd: number,
  constituents: BasketConstituent[],
  contexts: Record<string, AssetMarketCtx>,
  mode: BasketMode,
): CapitalPlan {
  const safeCapital = Number.isFinite(capitalUsd) && capitalUsd > 0 ? capitalUsd : 0;
  const weights = normalizeWeights(constituents);
  const notionalFactor = mode === 'basis' ? 0.5 : 1;

  const legs: CapitalLeg[] = constituents.map((c) => {
    const w = weights[c.ticker] ?? 0;
    const allocationUsd = safeCapital * w;
    const spotLongUsd = allocationUsd * notionalFactor;
    const perpShortUsd = mode === 'basis' ? allocationUsd * 0.5 : 0;
    const ctx = contexts[c.ticker];
    const markPx = ctx?.markPx ?? 0;
    const units = markPx > 0 ? spotLongUsd / markPx : 0;
    return {
      ticker: c.ticker,
      weightPct: w * 100,
      allocationUsd,
      spotLongUsd,
      perpShortUsd,
      markPx,
      units,
      annualizedFundingPct: ctx?.annualizedFundingPct ?? 0,
    };
  });

  return {
    capitalUsd: safeCapital,
    mode,
    notionalFactor,
    legs,
  };
}

/** Rebase single benchmark asset (e.g. SP500 or BTC) onto the exact basket timestamps starting at 100. */
export function buildBenchmarkSeries(
  benchmarkCandles: CandlePoint[] | undefined,
  targetTimestamps: number[],
): Array<{ t: number; nav: number }> {
  if (!benchmarkCandles || benchmarkCandles.length < 2 || targetTimestamps.length === 0) {
    return [];
  }
  const map = new Map<number, number>();
  for (const pt of benchmarkCandles) {
    if (pt.c > 0) map.set(pt.t, pt.c);
  }
  const firstPx = map.get(targetTimestamps[0]);
  if (!firstPx || firstPx <= 0) return [];

  const out: Array<{ t: number; nav: number }> = [];
  let lastKnown = firstPx;
  for (const ts of targetTimestamps) {
    const px = map.get(ts) ?? lastKnown;
    lastKnown = px;
    out.push({ t: ts, nav: 100 * (px / firstPx) });
  }
  return out;
}
