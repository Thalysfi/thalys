import { describe, expect, it } from 'vitest';
import type { AssetMarketCtx, CandlePoint } from '../data/assets';
import {
  buildCapitalPlan,
  buildSyntheticNav,
  computeBasketMetrics,
  normalizeWeights,
} from './quant';
import { optimizeWeights } from './optimizer';
import { buildBlueprintJson, decodeBasketState, encodeBasketState } from './codec';

function makeCandles(closes: number[], startMs = 1_700_000_000_000, stepMs = 4 * 3600 * 1000): CandlePoint[] {
  return closes.map((c, idx) => ({
    t: startMs + idx * stepMs,
    o: c,
    h: c * 1.01,
    l: c * 0.99,
    c,
  }));
}

function makeCtx(
  ticker: string,
  overrides: Partial<AssetMarketCtx> = {},
): AssetMarketCtx {
  return {
    ticker,
    coin: `xyz:${ticker}`,
    markPx: 100,
    oraclePx: 100,
    prevDayPx: 98,
    change24hPct: 2.04,
    hourlyFunding: 0.0000125,
    annualizedFundingPct: 10.95,
    openInterestUsd: 50_000_000,
    volume24hUsd: 10_000_000,
    premiumPct: 0.01,
    ...overrides,
  };
}

describe('normalizeWeights', () => {
  it('normalizes positive weights to sum to 1', () => {
    const out = normalizeWeights([
      { ticker: 'NVDA', weight: 30 },
      { ticker: 'ANT', weight: 30 },
    ]);
    expect(out.NVDA).toBeCloseTo(0.5, 6);
    expect(out.ANT).toBeCloseTo(0.5, 6);
  });

  it('falls back to equal weights when all weights are zero or negative', () => {
    const out = normalizeWeights([
      { ticker: 'NVDA', weight: 0 },
      { ticker: 'ANT', weight: -5 },
      { ticker: 'HYPE', weight: 0 },
    ]);
    expect(out.NVDA).toBeCloseTo(1 / 3, 6);
    expect(out.ANT).toBeCloseTo(1 / 3, 6);
    expect(out.HYPE).toBeCloseTo(1 / 3, 6);
  });
});

describe('buildSyntheticNav & computeBasketMetrics', () => {
  it('computes rebased Long Exposure NAV and handles timestamp intersection cleanly', () => {
    const candles: Record<string, CandlePoint[]> = {
      // NVDA has 4 points, ANT only has last 3 points -> intersect on last 3 timestamps
      NVDA: makeCandles([100, 100, 110, 120]),
      ANT: makeCandles([50, 55, 60], 1_700_000_000_000 + 4 * 3600 * 1000),
    };
    const contexts: Record<string, AssetMarketCtx> = {
      NVDA: makeCtx('NVDA', { annualizedFundingPct: 10 }),
      ANT: makeCtx('ANT', { annualizedFundingPct: 20 }),
    };

    const nav = buildSyntheticNav(
      [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'ANT', weight: 50 },
      ],
      candles,
      contexts,
      'long',
    );

    expect(nav.series).toHaveLength(3);
    expect(nav.series[0].nav).toBeCloseTo(100, 6);
    // NVDA 100->120 (+20%), ANT 50->60 (+20%) => NAV 120
    expect(nav.series[2].nav).toBeCloseTo(120, 6);

    const metrics = computeBasketMetrics(
      [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'ANT', weight: 50 },
      ],
      nav,
      contexts,
      'long',
      '7D',
    );

    expect(metrics.periodReturnPct).toBeCloseTo(20, 4);
    // CRITICAL: Long Exposure pays positive funding -> negative carry (-15%)
    expect(metrics.netCarryApyPct).toBeCloseTo(-15, 4);
    expect(metrics.grossFundingApyPct).toBeCloseTo(15, 4);
    expect(metrics.maxDrawdownPct).toBeCloseTo(0, 4);
    expect(metrics.annualizedVolPct).toBeGreaterThan(0);
    expect(metrics.directionalDrawdownLabel).toBeNull();
  });

  it('uses honest 1x unlevered 50/50 split and non-fake risk metrics in Delta-Neutral Basis mode', () => {
    const candles: Record<string, CandlePoint[]> = {
      TSLA: makeCandles([100, 112, 94, 105, 98, 110]),
      SKHX: makeCandles([200, 190, 215, 205, 220, 210]),
    };
    const contexts: Record<string, AssetMarketCtx> = {
      TSLA: makeCtx('TSLA', { annualizedFundingPct: 80 }),
      SKHX: makeCtx('SKHX', { annualizedFundingPct: -20 }),
    };

    const nav = buildSyntheticNav(
      [
        { ticker: 'TSLA', weight: 60 },
        { ticker: 'SKHX', weight: 40 },
      ],
      candles,
      contexts,
      'basis',
    );

    const metrics = computeBasketMetrics(
      [
        { ticker: 'TSLA', weight: 60 },
        { ticker: 'SKHX', weight: 40 },
      ],
      nav,
      contexts,
      'basis',
      '7D',
    );

    // Gross funding = 0.6*80 + 0.4*(-20) = 48 - 8 = +40%
    // Honest 1x unlevered 50/50 split => Net Capital APY = +20%
    expect(metrics.grossFundingApyPct).toBeCloseTo(40, 4);
    expect(metrics.netCarryApyPct).toBeCloseTo(20, 4);
    // Must expose real unhedged underlying volatility (NOT 0% from linear line!)
    expect(metrics.unhedgedSpotVolPct).toBeGreaterThan(5);
    expect(metrics.directionalDrawdownLabel).toBe('Hedged (Δ≈0)');
    expect(metrics.positiveCarryCoveragePct).toBeCloseTo(60, 4);
  });
});

describe('buildCapitalPlan', () => {
  it('emits single long legs in long mode and paired 50/50 Spot+Perp legs in basis mode', () => {
    const contexts: Record<string, AssetMarketCtx> = {
      NVDA: makeCtx('NVDA', { markPx: 150 }),
      HYPE: makeCtx('HYPE', { markPx: 50 }),
    };
    const constituents = [
      { ticker: 'NVDA', weight: 60 },
      { ticker: 'HYPE', weight: 40 },
    ];

    const longPlan = buildCapitalPlan(10_000, constituents, contexts, 'long');
    expect(longPlan.legs[0].allocationUsd).toBeCloseTo(6000, 2);
    expect(longPlan.legs[0].spotLongUsd).toBeCloseTo(6000, 2);
    expect(longPlan.legs[0].perpShortUsd).toBe(0);
    expect(longPlan.legs[0].units).toBeCloseTo(40, 4);

    const basisPlan = buildCapitalPlan(10_000, constituents, contexts, 'basis');
    expect(basisPlan.legs[0].allocationUsd).toBeCloseTo(6000, 2);
    expect(basisPlan.legs[0].spotLongUsd).toBeCloseTo(3000, 2);
    expect(basisPlan.legs[0].perpShortUsd).toBeCloseTo(3000, 2);
    expect(basisPlan.legs[0].units).toBeCloseTo(20, 4);
  });
});

describe('optimizeWeights', () => {
  const candles: Record<string, CandlePoint[]> = {
    GOLD: makeCandles([100, 100.2, 100.1, 100.4, 100.3, 100.5]),
    NVDA: makeCandles([100, 106, 103, 112, 115, 120]),
    TSLA: makeCandles([100, 115, 88, 109, 92, 102]),
    ARB: makeCandles([100, 99, 98, 97, 96, 95]),
  };

  it('risk-parity assigns higher weight to low-vol GOLD, caps max 40%, and sums to 100', () => {
    const contexts: Record<string, AssetMarketCtx> = {
      GOLD: makeCtx('GOLD'),
      NVDA: makeCtx('NVDA'),
      TSLA: makeCtx('TSLA'),
      ARB: makeCtx('ARB'),
    };
    const res = optimizeWeights(
      [
        { ticker: 'GOLD', weight: 25 },
        { ticker: 'NVDA', weight: 25 },
        { ticker: 'TSLA', weight: 25 },
        { ticker: 'ARB', weight: 25 },
      ],
      candles,
      contexts,
      'risk-parity',
      'long',
      '7D',
    );
    const sum = res.constituents.reduce((acc, c) => acc + c.weight, 0);
    expect(sum).toBe(100);
    const gold = res.constituents.find((c) => c.ticker === 'GOLD')!;
    const tsla = res.constituents.find((c) => c.ticker === 'TSLA')!;
    expect(gold.weight).toBeLessThanOrEqual(40);
    expect(gold.weight).toBeGreaterThan(tsla.weight);
    expect(res.rationale.length).toBeGreaterThanOrEqual(2);
  });

  it('carry optimizer is mode-aware: suppresses negative funding in basis mode, minimizes drag in long mode', () => {
    const contexts: Record<string, AssetMarketCtx> = {
      GOLD: makeCtx('GOLD', { annualizedFundingPct: 8 }),
      NVDA: makeCtx('NVDA', { annualizedFundingPct: 45 }),
      TSLA: makeCtx('TSLA', { annualizedFundingPct: 85 }),
      ARB: makeCtx('ARB', { annualizedFundingPct: -12 }),
    };
    const items = [
      { ticker: 'GOLD', weight: 25 },
      { ticker: 'NVDA', weight: 25 },
      { ticker: 'TSLA', weight: 25 },
      { ticker: 'ARB', weight: 25 },
    ];

    // Basis mode: TSLA (+85%) gets highest weight, ARB (-12%) suppressed to 0% (row preserved!)
    const basisRes = optimizeWeights(items, candles, contexts, 'carry', 'basis', '7D');
    expect(basisRes.constituents).toHaveLength(4);
    expect(basisRes.constituents.reduce((s, c) => s + c.weight, 0)).toBe(100);
    expect(basisRes.constituents.find((c) => c.ticker === 'ARB')!.weight).toBe(0);
    expect(basisRes.constituents.find((c) => c.ticker === 'TSLA')!.weight).toBeGreaterThan(
      basisRes.constituents.find((c) => c.ticker === 'GOLD')!.weight,
    );

    // Long mode: ARB (-12% funding => +12% long carry!) should get highest weight, TSLA (+85% cost) lowest!
    const longRes = optimizeWeights(items, candles, contexts, 'carry', 'long', '7D');
    expect(longRes.constituents.reduce((s, c) => s + c.weight, 0)).toBe(100);
    expect(longRes.constituents.find((c) => c.ticker === 'ARB')!.weight).toBeGreaterThan(
      longRes.constituents.find((c) => c.ticker === 'TSLA')!.weight,
    );
  });
});

describe('Share URL codec & blueprint export', () => {
  it('round-trips valid basket state cleanly', () => {
    const encoded = encodeBasketState({
      name: 'My AI Basket',
      ticker: '$MYAI',
      mode: 'long',
      constituents: [
        { ticker: 'NVDA', weight: 60 },
        { ticker: 'ANT', weight: 40 },
      ],
    });
    const decoded = decodeBasketState(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.name).toBe('My AI Basket');
    expect(decoded!.ticker).toBe('$MYAI');
    expect(decoded!.mode).toBe('long');
    expect(decoded!.constituents).toEqual([
      { ticker: 'NVDA', weight: 60 },
      { ticker: 'ANT', weight: 40 },
    ]);
  });

  it('sanitizes XSS payloads and rejects invalid or adversarial URL inputs', () => {
    const xssPayload = encodeBasketState({
      name: '<script>alert(1)</script>Alpha',
      ticker: '$<BAD>',
      mode: 'basis',
      constituents: [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'OAI', weight: 50 },
      ],
    });
    const sanitized = decodeBasketState(xssPayload);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.name).not.toContain('<');
    expect(sanitized!.name).not.toContain('>');
    expect(sanitized!.ticker).not.toContain('<');

    // Corrupt base64 -> null
    expect(decodeBasketState('!!!not-valid-base64!!!')).toBeNull();

    // Unknown ticker or <2 valid constituents -> null
    const badJson = btoa(
      JSON.stringify({ n: 'Bad', t: '$BAD', m: 'long', w: [['FAKECOIN', 100]] }),
    );
    expect(decodeBasketState(badJson)).toBeNull();

    // All zero weights -> null
    const zeroJson = btoa(
      JSON.stringify({
        n: 'Zero',
        t: '$Z',
        m: 'long',
        w: [
          ['NVDA', 0],
          ['ANT', 0],
        ],
      }),
    );
    expect(decodeBasketState(zeroJson)).toBeNull();
  });

  it('builds valid blueprint JSON with protocol metadata and leg sizing', () => {
    const json = buildBlueprintJson({
      name: 'AI Frontier',
      ticker: 'AI-247',
      mode: 'basis',
      capitalUsd: 10_000,
      plan: buildCapitalPlan(
        10_000,
        [
          { ticker: 'NVDA', weight: 50 },
          { ticker: 'ANT', weight: 50 },
        ],
        { NVDA: makeCtx('NVDA', { markPx: 150 }), ANT: makeCtx('ANT', { markPx: 92 }) },
        'basis',
      ),
      netCarryApyPct: 14.5,
      elysiumBlock: 12_975_612,
    });
    const parsed = JSON.parse(json);
    expect(parsed.protocol).toBe('Thalys');
    expect(parsed.settlementChain.chainId).toBe(99901);
    expect(parsed.legs).toHaveLength(2);
    expect(parsed.legs[0].spotLongUsd).toBe(2500);
    expect(parsed.legs[0].perpShortUsd).toBe(2500);
  });
});
