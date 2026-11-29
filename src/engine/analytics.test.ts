import { describe, expect, it } from 'vitest';
import type { AssetMarketCtx, CandlePoint } from '../data/assets';
import {
  buildTopCarryBasketConstituents,
  computeCorrelationMatrix,
  findBestHedge,
  rankYieldRadar,
  runFactorStressTest,
} from './analytics';

function makeCtx(
  ticker: string,
  annualizedFundingPct: number,
  openInterestUsd: number,
  change24hPct = 1.5,
): AssetMarketCtx {
  return {
    ticker,
    coin: ticker,
    markPx: 100,
    oraclePx: 100,
    prevDayPx: 98.5,
    change24hPct,
    hourlyFunding: annualizedFundingPct / 100 / (24 * 365),
    annualizedFundingPct,
    openInterestUsd,
    volume24hUsd: openInterestUsd * 0.5,
    premiumPct: 0.02,
  };
}

function makeCandles(closes: number[], startMs = 1_700_000_000_000, stepMs = 14_400_000): CandlePoint[] {
  return closes.map((c, i) => ({
    t: startMs + i * stepMs,
    o: c,
    h: c * 1.01,
    l: c * 0.99,
    c,
  }));
}

describe('rankYieldRadar', () => {
  it('computes honest 1x Net Basis APY (0.5x gross) and deterministic market signals', () => {
    const contexts: Record<string, AssetMarketCtx> = {
      NVDA: makeCtx('NVDA', 42, 120_000_000), // Crowded Long (>= 35%)
      ANT: makeCtx('ANT', 24, 45_000_000), // High Carry (net 12% >= 10%, OI >= 10M)
      TSLA: makeCtx('TSLA', -18, 60_000_000), // Short Squeeze Risk (<= -15%)
      GOLD: makeCtx('GOLD', 8, 80_000_000), // Balanced
    };

    const ranked = rankYieldRadar(contexts, { sortBy: 'netBasisApy' });
    expect(ranked).toHaveLength(4);
    expect(ranked[0].ticker).toBe('NVDA');
    expect(ranked[0].netBasisApyPct).toBeCloseTo(21, 5);
    expect(ranked[0].signal).toBe('Crowded Long');

    expect(ranked[1].ticker).toBe('ANT');
    expect(ranked[1].netBasisApyPct).toBeCloseTo(12, 5);
    expect(ranked[1].signal).toBe('High Carry');

    const gold = ranked.find((r) => r.ticker === 'GOLD');
    expect(gold?.signal).toBe('Balanced');

    const tsla = ranked.find((r) => r.ticker === 'TSLA');
    expect(tsla?.signal).toBe('Short Squeeze Risk');
    expect(tsla?.netBasisApyPct).toBeCloseTo(-9, 5);
  });

  it('builds an exact 100%-sum top carry basket from positive-funding liquid assets', () => {
    const contexts: Record<string, AssetMarketCtx> = {
      NVDA: makeCtx('NVDA', 30, 120_000_000),
      ANT: makeCtx('ANT', 25, 45_000_000),
      OAI: makeCtx('OAI', 20, 30_000_000),
      HYPE: makeCtx('HYPE', 15, 300_000_000),
      TSLA: makeCtx('TSLA', -10, 80_000_000),
    };
    const constituents = buildTopCarryBasketConstituents(contexts, 4);
    expect(constituents).toHaveLength(4);
    expect(constituents.some((c) => c.ticker === 'TSLA')).toBe(false);
    expect(constituents.reduce((s, c) => s + c.weight, 0)).toBe(100);
  });
});

describe('computeCorrelationMatrix', () => {
  it('computes +1 for identical return paths, -1 for exact inverse, and null for flat series', () => {
    // 10 points -> 9 returns
    const base = [100, 102, 105.06, 101.9082, 106.0, 109.18, 107.0, 111.28, 110.1672, 115.67556];
    // Construct exact opposite simple returns each step
    const inv = [100];
    for (let i = 1; i < base.length; i++) {
      const r = (base[i] - base[i - 1]) / base[i - 1];
      inv.push(inv[i - 1] * (1 - r));
    }
    const flat = base.map(() => 100);

    const candles = {
      NVDA: makeCandles(base),
      HYPE: makeCandles(base.map((x) => x * 2)),
      GOLD: makeCandles(inv),
      FLAT: makeCandles(flat),
    };

    const res = computeCorrelationMatrix(['NVDA', 'HYPE', 'GOLD', 'FLAT'], candles);
    expect(res.matrix.NVDA.NVDA).toBe(1);
    expect(res.matrix.NVDA.HYPE).toBeCloseTo(1, 5);
    expect(res.matrix.NVDA.GOLD).toBeCloseTo(-1, 5);
    expect(res.matrix.NVDA.FLAT).toBeNull();
  });
});

describe('runFactorStressTest & findBestHedge', () => {
  it('computes accurate empirical beta impact and identifies lowest-correlation hedge', () => {
    const btc = [100, 102, 99, 104, 101, 107, 103, 110, 106, 112];
    // NVDA moves ~1.5x BTC returns
    const nvda = [100];
    // GOLD moves -0.5x BTC returns
    const gold = [100];
    for (let i = 1; i < btc.length; i++) {
      const r = (btc[i] - btc[i - 1]) / btc[i - 1];
      nvda.push(nvda[i - 1] * (1 + 1.5 * r));
      gold.push(gold[i - 1] * (1 - 0.5 * r));
    }

    const candles = {
      BTC: makeCandles(btc),
      NVDA: makeCandles(nvda),
      GOLD: makeCandles(gold),
    };

    const stress = runFactorStressTest({
      constituents: [
        { ticker: 'NVDA', weight: 100 },
      ],
      mode: 'long',
      factorTicker: 'BTC',
      shockPct: -20,
      capitalUsd: 10_000,
      candles,
    });

    expect(stress.portfolioBeta).toBeCloseTo(1.5, 2);
    expect(stress.estimatedImpactPct).toBeCloseTo(-30, 1);
    expect(stress.estimatedPnlUsd).toBeCloseTo(-3000, 0);

    const hedge = findBestHedge({
      constituents: [{ ticker: 'NVDA', weight: 100 }],
      candidateTickers: ['BTC', 'GOLD'],
      candles,
    });
    expect(hedge?.ticker).toBe('GOLD');
    expect(hedge?.correlationToBasket).toBeCloseTo(-1, 4);
  });
});
