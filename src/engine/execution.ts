import { formatPrice, formatSize } from '@nktkas/hyperliquid/utils';
import { ASSET_MAP, type AssetMarketCtx, type BasketMode } from '../data/assets';
import type { BasketConstituent } from '../data/presets';
import { normalizeWeights } from './quant';

export const HYPERLIQUID_MIN_NOTIONAL_USD = 10;
export const HYPERLIQUID_MAX_PERP_BUILDER_FEE_TENTHS_BPS = 100; // 0.10% = 10 bps

export interface AssetExecutionMeta {
  assetId: number;
  szDecimals: number;
}

export interface HyperliquidWireOrder {
  a: number;
  b: boolean;
  p: string;
  s: string;
  r: boolean;
  t: { limit: { tif: 'Ioc' } };
}

export interface PlannedBasketOrder {
  ticker: string;
  coin: string;
  venue: string;
  side: 'LONG' | 'SHORT';
  weightPct: number;
  notionalUsd: number;
  markPx: number;
  wire: HyperliquidWireOrder;
}

export interface BasketOrderPlan {
  executable: boolean;
  orders: PlannedBasketOrder[];
  blockingErrors: string[];
  totalNotionalUsd: number;
  estimatedBuilderFeeUsd: number;
  builder?: { b: `0x${string}`; f: number };
}

function isValidEthAddress(addr: string | null | undefined): addr is `0x${string}` {
  return typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr);
}

export function planBasketOrders(input: {
  capitalUsd: number;
  mode: BasketMode;
  slippageBps: number;
  constituents: BasketConstituent[];
  contexts: Record<string, AssetMarketCtx>;
  execMeta: Record<string, AssetExecutionMeta>;
  builderAddress: string | null;
  builderFeeTenthsBps: number;
}): BasketOrderPlan {
  const safeCapital = Number.isFinite(input.capitalUsd) && input.capitalUsd > 0 ? input.capitalUsd : 0;
  const clampedSlippageBps = Math.min(300, Math.max(10, Math.round(input.slippageBps || 50)));
  const slipFactor = clampedSlippageBps / 10_000;

  const activeConstituents = input.constituents.filter((c) => c.weight > 0);
  const weights = normalizeWeights(activeConstituents);
  const notionalFactor = input.mode === 'basis' ? 0.5 : 1;
  const isBuy = input.mode === 'long';

  const orders: PlannedBasketOrder[] = [];
  const blockingErrors: string[] = [];

  if (safeCapital <= 0) {
    blockingErrors.push('Enter a positive USD allocation to execute.');
  }
  if (activeConstituents.length === 0) {
    blockingErrors.push('Basket has no non-zero weight constituents.');
  }

  for (const c of activeConstituents) {
    const w = weights[c.ticker] ?? 0;
    const notionalUsd = safeCapital * w * notionalFactor;
    const ctx = input.contexts[c.ticker];
    const meta = input.execMeta[c.ticker];
    const asset = ASSET_MAP[c.ticker];

    if (!ctx || ctx.markPx <= 0) {
      blockingErrors.push(`${c.ticker}: live mark price unavailable.`);
      continue;
    }
    if (!meta || !Number.isInteger(meta.assetId)) {
      blockingErrors.push(`${c.ticker}: Hyperliquid asset metadata still loading.`);
      continue;
    }
    if (notionalUsd < HYPERLIQUID_MIN_NOTIONAL_USD) {
      blockingErrors.push(
        `${c.ticker} leg ($${notionalUsd.toFixed(2)}) is below the $10.00 Hyperliquid minimum notional.`,
      );
      continue;
    }

    const rawSz = notionalUsd / ctx.markPx;
    const formattedSz = formatSize(rawSz, meta.szDecimals);
    if (!formattedSz || Number(formattedSz) <= 0) {
      blockingErrors.push(`${c.ticker}: order size rounds to 0 at szDecimals=${meta.szDecimals}.`);
      continue;
    }

    const roundedNotional = Number(formattedSz) * ctx.markPx;
    if (roundedNotional < HYPERLIQUID_MIN_NOTIONAL_USD * 0.995) {
      blockingErrors.push(
        `${c.ticker} rounded leg ($${roundedNotional.toFixed(2)}) falls below $10.00 minimum.`,
      );
      continue;
    }

    const rawLimitPx = isBuy ? ctx.markPx * (1 + slipFactor) : ctx.markPx * (1 - slipFactor);
    const formattedPx = formatPrice(rawLimitPx, meta.szDecimals);

    orders.push({
      ticker: c.ticker,
      coin: asset?.coin ?? ctx.coin,
      venue: asset?.venue ?? 'hypercore',
      side: isBuy ? 'LONG' : 'SHORT',
      weightPct: w * 100,
      notionalUsd: roundedNotional,
      markPx: ctx.markPx,
      wire: {
        a: meta.assetId,
        b: isBuy,
        p: formattedPx,
        s: formattedSz,
        r: false,
        t: { limit: { tif: 'Ioc' } },
      },
    });
  }

  let builder: { b: `0x${string}`; f: number } | undefined;
  if (isValidEthAddress(input.builderAddress)) {
    const f = Math.min(
      HYPERLIQUID_MAX_PERP_BUILDER_FEE_TENTHS_BPS,
      Math.max(1, Math.round(input.builderFeeTenthsBps)),
    );
    builder = { b: input.builderAddress.toLowerCase() as `0x${string}`, f };
  }

  const totalNotionalUsd = orders.reduce((sum, o) => sum + o.notionalUsd, 0);
  const feeRate = builder ? builder.f / 100_000 : 0; // tenths of bps -> decimal (50 => 0.0005 = 0.05%)
  const estimatedBuilderFeeUsd = totalNotionalUsd * feeRate;

  return {
    executable: blockingErrors.length === 0 && orders.length > 0,
    orders,
    blockingErrors,
    totalNotionalUsd,
    estimatedBuilderFeeUsd,
    builder,
  };
}

export function buildClosePositionOrder(input: {
  coin: string;
  szi: number;
  markPx: number;
  meta: AssetExecutionMeta;
  slippageBps?: number;
}): HyperliquidWireOrder {
  const isBuy = input.szi < 0; // closing short => buy; closing long => sell
  const slipFactor = Math.min(300, Math.max(10, input.slippageBps ?? 75)) / 10_000;
  const rawLimitPx = isBuy ? input.markPx * (1 + slipFactor) : input.markPx * (1 - slipFactor);
  return {
    a: input.meta.assetId,
    b: isBuy,
    p: formatPrice(rawLimitPx, input.meta.szDecimals),
    s: formatSize(Math.abs(input.szi), input.meta.szDecimals),
    r: true,
    t: { limit: { tif: 'Ioc' } },
  };
}
