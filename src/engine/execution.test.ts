import { describe, expect, it } from 'vitest';
import type { EIP1193Provider } from 'viem';
import type { AssetMarketCtx } from '../data/assets';
import { isStrictMetaMask, sortAndSelectWallets } from '../data/hyperliquidExec';
import { formatWalletError } from '../hooks/useWallet';
import {
  buildClosePositionOrder,
  planBasketOrders,
  type AssetExecutionMeta,
} from './execution';

function makeCtx(ticker: string, markPx: number): AssetMarketCtx {
  return {
    ticker,
    coin: ticker === 'HYPE' ? 'HYPE' : `xyz:${ticker}`,
    markPx,
    oraclePx: markPx,
    prevDayPx: markPx,
    change24hPct: 0,
    hourlyFunding: 0.0000125,
    annualizedFundingPct: 10.95,
    openInterestUsd: 100_000_000,
    volume24hUsd: 20_000_000,
    premiumPct: 0,
  };
}

const META: Record<string, AssetExecutionMeta> = {
  NVDA: { assetId: 110002, szDecimals: 3 },
  ANT: { assetId: 110138, szDecimals: 2 },
  HYPE: { assetId: 159, szDecimals: 2 },
};

describe('planBasketOrders', () => {
  it('builds valid IOC long orders with exact szDecimals, 5-sig-fig price, and builder fee', () => {
    const plan = planBasketOrders({
      capitalUsd: 1_000,
      mode: 'long',
      slippageBps: 50, // +0.50%
      constituents: [
        { ticker: 'NVDA', weight: 60 },
        { ticker: 'ANT', weight: 40 },
        { ticker: 'HYPE', weight: 0 }, // 0% must be skipped cleanly
      ],
      contexts: {
        NVDA: makeCtx('NVDA', 151.34),
        ANT: makeCtx('ANT', 92.53),
        HYPE: makeCtx('HYPE', 64.88),
      },
      execMeta: META,
      builderAddress: '0x1111111111111111111111111111111111111111',
      builderFeeTenthsBps: 50, // 0.05% (5 bps)
    });

    expect(plan.executable).toBe(true);
    expect(plan.blockingErrors).toHaveLength(0);
    expect(plan.orders).toHaveLength(2);
    expect(plan.builder).toEqual({
      b: '0x1111111111111111111111111111111111111111',
      f: 50,
    });

    const nvda = plan.orders[0];
    expect(nvda.ticker).toBe('NVDA');
    expect(nvda.wire.a).toBe(110002);
    expect(nvda.wire.b).toBe(true);
    expect(nvda.wire.r).toBe(false);
    expect(nvda.wire.t).toEqual({ limit: { tif: 'Ioc' } });
    // $600 / 151.34 = 3.9645... -> formatted to 3 szDecimals
    expect(Number(nvda.wire.s)).toBeCloseTo(3.965, 2);
    // Limit price > markPx due to +0.5% slippage cap
    expect(Number(nvda.wire.p)).toBeGreaterThan(151.34);
  });

  it('builds short-perp hedge legs at 50% notional in Delta-Neutral Basis (1x) mode', () => {
    const plan = planBasketOrders({
      capitalUsd: 1_000,
      mode: 'basis',
      slippageBps: 50,
      constituents: [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'HYPE', weight: 50 },
      ],
      contexts: {
        NVDA: makeCtx('NVDA', 150),
        HYPE: makeCtx('HYPE', 50),
      },
      execMeta: META,
      builderAddress: null,
      builderFeeTenthsBps: 50,
    });

    expect(plan.executable).toBe(true);
    expect(plan.builder).toBeUndefined();
    expect(plan.orders).toHaveLength(2);
    // $1000 * 50% weight * 0.5 basis split = $250 -> floor to szDecimals=3 (1.666 * $150 = $249.90, never overspends)
    expect(plan.orders[0].wire.b).toBe(false); // short!
    expect(plan.orders[0].notionalUsd).toBeLessThanOrEqual(250);
    expect(plan.orders[0].notionalUsd).toBeCloseTo(249.9, 1);
    expect(Number(plan.orders[0].wire.p)).toBeLessThan(150); // sell IOC limit below mark
  });

  it('flags legs below Hyperliquid $10 minimum notional and prevents broken submission', () => {
    const plan = planBasketOrders({
      capitalUsd: 20, // 50% weight = $10; 25% weight = $5 (< $10!)
      mode: 'long',
      slippageBps: 50,
      constituents: [
        { ticker: 'NVDA', weight: 75 },
        { ticker: 'ANT', weight: 25 },
      ],
      contexts: {
        NVDA: makeCtx('NVDA', 150),
        ANT: makeCtx('ANT', 92),
      },
      execMeta: META,
      builderAddress: null,
      builderFeeTenthsBps: 50,
    });

    expect(plan.executable).toBe(false);
    expect(plan.blockingErrors.some((e) => e.includes('ANT') && e.includes('$10'))).toBe(true);
  });

  it('caps builder fee safely to Hyperliquid max perp cap (100 = 0.10%) and ignores invalid addresses', () => {
    const badAddr = planBasketOrders({
      capitalUsd: 500,
      mode: 'long',
      slippageBps: 50,
      constituents: [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'HYPE', weight: 50 },
      ],
      contexts: { NVDA: makeCtx('NVDA', 150), HYPE: makeCtx('HYPE', 60) },
      execMeta: META,
      builderAddress: 'not-an-address',
      builderFeeTenthsBps: 500,
    });
    expect(badAddr.builder).toBeUndefined();

    const capped = planBasketOrders({
      capitalUsd: 500,
      mode: 'long',
      slippageBps: 50,
      constituents: [
        { ticker: 'NVDA', weight: 50 },
        { ticker: 'HYPE', weight: 50 },
      ],
      contexts: { NVDA: makeCtx('NVDA', 150), HYPE: makeCtx('HYPE', 60) },
      execMeta: META,
      builderAddress: '0x2222222222222222222222222222222222222222',
      builderFeeTenthsBps: 999,
    });
    expect(capped.builder?.f).toBe(100);
  });
});

describe('buildClosePositionOrder', () => {
  it('builds a reduce-only opposite-side IOC order to close an open position', () => {
    const closeLong = buildClosePositionOrder({
      coin: 'xyz:NVDA',
      szi: 2.5,
      markPx: 151.34,
      meta: { assetId: 110002, szDecimals: 3 },
      slippageBps: 75,
    });
    expect(closeLong.a).toBe(110002);
    expect(closeLong.b).toBe(false); // closing long => sell
    expect(closeLong.r).toBe(true);
    expect(closeLong.s).toBe('2.5');
    expect(Number(closeLong.p)).toBeLessThan(151.34);

    const closeShort = buildClosePositionOrder({
      coin: 'HYPE',
      szi: -10,
      markPx: 64.5,
      meta: { assetId: 159, szDecimals: 2 },
      slippageBps: 75,
    });
    expect(closeShort.b).toBe(true); // closing short => buy
    expect(closeShort.r).toBe(true);
    expect(closeShort.s).toBe('10');
    expect(Number(closeShort.p)).toBeGreaterThan(64.5);
  });
});

describe('MetaMask EIP-6963 provider selection', () => {
  it('ranks MetaMask strictly first ahead of other wallets and deduplicates providers', () => {
    const rabbyProv = { request: async () => [] } as unknown as EIP1193Provider;
    const mmProv = { request: async () => [] } as unknown as EIP1193Provider;
    const phantomProv = { request: async () => [] } as unknown as EIP1193Provider;

    expect(isStrictMetaMask('io.metamask')).toBe(true);
    expect(isStrictMetaMask('io.rabby')).toBe(false);
    expect(
      isStrictMetaMask(undefined, {
        ...(rabbyProv as object),
        isMetaMask: true,
        isRabby: true,
      } as never),
    ).toBe(false);

    const { sorted, preferred } = sortAndSelectWallets([
      { id: 'io.rabby', rdns: 'io.rabby', name: 'Rabby Wallet', isMetaMask: false, provider: rabbyProv },
      { id: 'app.phantom', rdns: 'app.phantom', name: 'Phantom', isMetaMask: false, provider: phantomProv },
      { id: 'io.metamask', rdns: 'io.metamask', name: 'MetaMask', isMetaMask: true, provider: mmProv },
      { id: 'legacy-mm', rdns: 'io.metamask', name: 'MetaMask', isMetaMask: true, provider: mmProv },
    ]);

    expect(sorted).toHaveLength(3);
    expect(preferred?.rdns).toBe('io.metamask');
    expect(sorted[0].provider).toBe(mmProv);
  });

  it('humanizes Hyperliquid deposit errors without overflowing raw 42-char addresses', () => {
    const msg = formatWalletError(
      new Error(
        'Must deposit before performing actions. User: 0xd050446cc4a61ab3d511c028edd9526aae049c5a',
      ),
      'Failed',
    );
    expect(msg).toContain('Deposit USDC on Hyperliquid');
    expect(msg).not.toContain('0xd050');
  });
});
