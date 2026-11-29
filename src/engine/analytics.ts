import {
  ASSETS,
  ASSET_MAP,
  type AssetCategory,
  type AssetMarketCtx,
  type BasketMode,
  type CandlePoint,
} from '../data/assets';
import type { BasketConstituent } from '../data/presets';
import { normalizeWeights } from './quant';

export type RadarSignal = 'Crowded Long' | 'High Carry' | 'Short Squeeze Risk' | 'Balanced';
export type RadarSortKey = 'netBasisApy' | 'funding' | 'oi' | 'change24h';

export interface YieldRadarRow {
  ticker: string;
  name: string;
  category: AssetCategory;
  venue: string;
  markPx: number;
  change24hPct: number;
  grossFundingApyPct: number;
  netBasisApyPct: number; // Honest 1x unlevered 50/50 split = 0.5 * gross funding
  openInterestUsd: number;
  volume24hUsd: number;
  signal: RadarSignal;
}

export interface CorrelationMatrixResult {
  tickers: string[];
  matrix: Record<string, Record<string, number | null>>;
  sampleCounts: Record<string, Record<string, number>>;
}

export interface StressLegImpact {
  ticker: string;
  weightPct: number;
  beta: number | null;
  estimatedMovePct: number;
  pnlUsd: number;
}

export interface StressTestResult {
  factorTicker: string;
  shockPct: number;
  portfolioBeta: number | null;
  estimatedImpactPct: number;
  estimatedPnlUsd: number;
  mode: BasketMode;
  legs: StressLegImpact[];
}

export interface HedgeCandidate {
  ticker: string;
  name: string;
  category: AssetCategory;
  correlationToBasket: number;
  netBasisApyPct: number;
}

const MIN_RETURN_SAMPLES = 5;

function classifySignal(grossFundingApyPct: number, openInterestUsd: number): RadarSignal {
  if (grossFundingApyPct <= -15) return 'Short Squeeze Risk';
  if (grossFundingApyPct >= 35) return 'Crowded Long';
  if (grossFundingApyPct * 0.5 >= 10 && openInterestUsd >= 10_000_000) return 'High Carry';
  return 'Balanced';
}

export function rankYieldRadar(
  contexts: Record<string, AssetMarketCtx>,
  opts?: { category?: AssetCategory | 'All'; sortBy?: RadarSortKey },
): YieldRadarRow[] {
  const category = opts?.category ?? 'All';
  const sortBy = opts?.sortBy ?? 'netBasisApy';

  const rows: YieldRadarRow[] = [];
  for (const [ticker, ctx] of Object.entries(contexts)) {
    if (!ctx || !Number.isFinite(ctx.markPx) || ctx.markPx <= 0) continue;
    const meta = ASSET_MAP[ticker];
    if (!meta) continue;
    if (category !== 'All' && meta.category !== category) continue;

    const gross = Number.isFinite(ctx.annualizedFundingPct) ? ctx.annualizedFundingPct : 0;
    const netBasis = gross * 0.5;
    rows.push({
      ticker,
      name: meta.name,
      category: meta.category,
      venue: meta.venue,
      markPx: ctx.markPx,
      change24hPct: Number.isFinite(ctx.change24hPct) ? ctx.change24hPct : 0,
      grossFundingApyPct: gross,
      netBasisApyPct: netBasis,
      openInterestUsd: Number.isFinite(ctx.openInterestUsd) ? ctx.openInterestUsd : 0,
      volume24hUsd: Number.isFinite(ctx.volume24hUsd) ? ctx.volume24hUsd : 0,
      signal: classifySignal(gross, ctx.openInterestUsd),
    });
  }

  rows.sort((a, b) => {
    if (sortBy === 'oi') return b.openInterestUsd - a.openInterestUsd;
    if (sortBy === 'funding') return b.grossFundingApyPct - a.grossFundingApyPct;
    if (sortBy === 'change24h') return b.change24hPct - a.change24hPct;
    return b.netBasisApyPct - a.netBasisApyPct;
  });
  return rows;
}

/** Builds a clean 100%-sum basket from the highest positive-carry liquid assets. */
export function buildTopCarryBasketConstituents(
  contexts: Record<string, AssetMarketCtx>,
  maxAssets = 4,
): BasketConstituent[] {
  const ranked = rankYieldRadar(contexts, { sortBy: 'netBasisApy' }).filter(
    (r) => r.netBasisApyPct > 0 && r.openInterestUsd >= 1_000_000,
  );
  const picks = ranked.slice(0, Math.max(2, Math.min(maxAssets, 6)));
  if (picks.length < 2) {
    const fallback = ASSETS.slice(0, 3);
    return [
      { ticker: fallback[0].ticker, weight: 34 },
      { ticker: fallback[1].ticker, weight: 33 },
      { ticker: fallback[2].ticker, weight: 33 },
    ];
  }

  const totalScore = picks.reduce((s, r) => s + Math.max(r.netBasisApyPct, 0.1), 0);
  const out = picks.map((r) => ({
    ticker: r.ticker,
    weight: Math.max(10, Math.round((r.netBasisApyPct / totalScore) * 100)),
  }));
  const diff = 100 - out.reduce((s, c) => s + c.weight, 0);
  out[0].weight = Math.max(1, out[0].weight + diff);
  return out;
}

/** Extracts timestamp-aligned simple returns between two candle series. */
function alignedReturns(
  ptsA: CandlePoint[] | undefined,
  ptsB: CandlePoint[] | undefined,
): { rA: number[]; rB: number[] } {
  if (!ptsA || !ptsB || ptsA.length < MIN_RETURN_SAMPLES + 1 || ptsB.length < MIN_RETURN_SAMPLES + 1) {
    return { rA: [], rB: [] };
  }
  const mapA = new Map<number, number>();
  for (const p of ptsA) {
    if (p.c > 0 && Number.isFinite(p.c)) mapA.set(p.t, p.c);
  }
  const mapB = new Map<number, number>();
  for (const p of ptsB) {
    if (p.c > 0 && Number.isFinite(p.c)) mapB.set(p.t, p.c);
  }

  const ts = [...mapA.keys()].filter((t) => mapB.has(t)).sort((a, b) => a - b);
  if (ts.length < MIN_RETURN_SAMPLES + 1) return { rA: [], rB: [] };

  const rA: number[] = [];
  const rB: number[] = [];
  for (let i = 1; i < ts.length; i++) {
    const a0 = mapA.get(ts[i - 1])!;
    const a1 = mapA.get(ts[i])!;
    const b0 = mapB.get(ts[i - 1])!;
    const b1 = mapB.get(ts[i])!;
    if (a0 > 0 && b0 > 0) {
      rA.push((a1 - a0) / a0);
      rB.push((b1 - b0) / b0);
    }
  }
  return { rA, rB };
}

function pearsonCorrelation(x: number[], y: number[]): number | null {
  const n = Math.min(x.length, y.length);
  if (n < MIN_RETURN_SAMPLES) return null;
  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i++) {
    meanX += x[i];
    meanY += y[i];
  }
  meanX /= n;
  meanY /= n;

  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 1e-16 || varY <= 1e-16) return null;
  const corr = cov / Math.sqrt(varX * varY);
  if (!Number.isFinite(corr)) return null;
  return Math.max(-1, Math.min(1, corr));
}

function empiricalBeta(assetReturns: number[], factorReturns: number[]): number | null {
  const n = Math.min(assetReturns.length, factorReturns.length);
  if (n < MIN_RETURN_SAMPLES) return null;
  let meanA = 0;
  let meanF = 0;
  for (let i = 0; i < n; i++) {
    meanA += assetReturns[i];
    meanF += factorReturns[i];
  }
  meanA /= n;
  meanF /= n;

  let cov = 0;
  let varF = 0;
  for (let i = 0; i < n; i++) {
    const df = factorReturns[i] - meanF;
    cov += (assetReturns[i] - meanA) * df;
    varF += df * df;
  }
  if (varF <= 1e-16) return null;
  const beta = cov / varF;
  return Number.isFinite(beta) ? Math.max(-4, Math.min(4, beta)) : null;
}

export function computeCorrelationMatrix(
  tickers: string[],
  candles: Record<string, CandlePoint[]>,
): CorrelationMatrixResult {
  const matrix: Record<string, Record<string, number | null>> = {};
  const sampleCounts: Record<string, Record<string, number>> = {};

  for (const tA of tickers) {
    matrix[tA] = {};
    sampleCounts[tA] = {};
    for (const tB of tickers) {
      if (tA === tB) {
        matrix[tA][tB] = 1;
        sampleCounts[tA][tB] = Math.max(0, (candles[tA]?.length ?? 1) - 1);
        continue;
      }
      if (matrix[tB]?.[tA] !== undefined) {
        matrix[tA][tB] = matrix[tB][tA];
        sampleCounts[tA][tB] = sampleCounts[tB][tA];
        continue;
      }
      const { rA, rB } = alignedReturns(candles[tA], candles[tB]);
      matrix[tA][tB] = pearsonCorrelation(rA, rB);
      sampleCounts[tA][tB] = rA.length;
    }
  }
  return { tickers, matrix, sampleCounts };
}

export function runFactorStressTest(input: {
  constituents: BasketConstituent[];
  mode: BasketMode;
  factorTicker: string;
  shockPct: number;
  capitalUsd: number;
  candles: Record<string, CandlePoint[]>;
}): StressTestResult {
  const weights = normalizeWeights(input.constituents);
  const factorPts = input.candles[input.factorTicker];
  const safeCapital = Number.isFinite(input.capitalUsd) && input.capitalUsd > 0 ? input.capitalUsd : 0;
  const clampedShock = Math.max(-60, Math.min(60, input.shockPct));

  let weightedBeta = 0;
  let betaWeightSum = 0;
  const legs: StressLegImpact[] = [];

  for (const c of input.constituents) {
    const w = weights[c.ticker] ?? 0;
    if (w <= 0) continue;

    let beta: number | null = null;
    if (c.ticker === input.factorTicker) {
      beta = 1;
    } else {
      const { rA, rB } = alignedReturns(input.candles[c.ticker], factorPts);
      beta = empiricalBeta(rA, rB);
    }

    if (beta !== null) {
      weightedBeta += w * beta;
      betaWeightSum += w;
    }

    // In Delta-Neutral Basis mode, paired Spot Long + 1x Short Perp targets near-zero directional beta
    const directionalScale = input.mode === 'basis' ? 0 : 1;
    const rawMove = beta !== null ? beta * clampedShock * directionalScale : 0;
    const clampedMove = Math.max(-95, Math.min(300, rawMove));
    const pnlUsd = safeCapital * w * (clampedMove / 100);

    legs.push({
      ticker: c.ticker,
      weightPct: w * 100,
      beta,
      estimatedMovePct: clampedMove,
      pnlUsd,
    });
  }

  const portfolioBeta =
    betaWeightSum > 0
      ? input.mode === 'basis'
        ? 0
        : weightedBeta / betaWeightSum
      : null;
  const estimatedPnlUsd = legs.reduce((s, l) => s + l.pnlUsd, 0);
  const estimatedImpactPct = safeCapital > 0 ? (estimatedPnlUsd / safeCapital) * 100 : 0;

  return {
    factorTicker: input.factorTicker,
    shockPct: clampedShock,
    portfolioBeta,
    estimatedImpactPct,
    estimatedPnlUsd,
    mode: input.mode,
    legs,
  };
}

/** Finds the candidate asset (not currently in the basket) with the lowest empirical correlation to the basket. */
export function findBestHedge(input: {
  constituents: BasketConstituent[];
  candidateTickers: string[];
  candles: Record<string, CandlePoint[]>;
  contexts?: Record<string, AssetMarketCtx>;
}): HedgeCandidate | null {
  const inBasket = new Set(input.constituents.filter((c) => c.weight > 0).map((c) => c.ticker));
  const weights = normalizeWeights(input.constituents);

  // Build synthetic basket candle series on common timestamps across constituents
  const active = input.constituents
    .map((c) => c.ticker)
    .filter((t) => (weights[t] ?? 0) > 0 && (input.candles[t]?.length ?? 0) > MIN_RETURN_SAMPLES);
  if (active.length === 0) return null;

  const priceMaps = active.map((t) => {
    const m = new Map<number, number>();
    for (const pt of input.candles[t] ?? []) {
      if (pt.c > 0) m.set(pt.t, pt.c);
    }
    return { ticker: t, map: m };
  });

  let commonTs = [...priceMaps[0].map.keys()];
  for (let i = 1; i < priceMaps.length; i++) {
    commonTs = commonTs.filter((t) => priceMaps[i].map.has(t));
  }
  commonTs.sort((a, b) => a - b);
  if (commonTs.length < MIN_RETURN_SAMPLES + 1) return null;

  const wSum = active.reduce((s, t) => s + (weights[t] ?? 0), 0) || 1;
  const basePx = priceMaps.map((pm) => pm.map.get(commonTs[0]) ?? 1);
  const basketCandles: CandlePoint[] = commonTs.map((t) => {
    let nav = 0;
    priceMaps.forEach((pm, idx) => {
      const px = pm.map.get(t) ?? basePx[idx];
      nav += ((weights[pm.ticker] ?? 0) / wSum) * (px / basePx[idx]) * 100;
    });
    return { t, o: nav, h: nav, l: nav, c: nav };
  });

  let best: HedgeCandidate | null = null;
  for (const ticker of input.candidateTickers) {
    if (inBasket.has(ticker)) continue;
    const meta = ASSET_MAP[ticker];
    if (!meta) continue;
    const { rA, rB } = alignedReturns(basketCandles, input.candles[ticker]);
    const corr = pearsonCorrelation(rA, rB);
    if (corr === null) continue;
    if (!best || corr < best.correlationToBasket) {
      best = {
        ticker,
        name: meta.name,
        category: meta.category,
        correlationToBasket: corr,
        netBasisApyPct: (input.contexts?.[ticker]?.annualizedFundingPct ?? 0) * 0.5,
      };
    }
  }
  return best;
}
