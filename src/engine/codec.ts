import { ASSET_MAP, type BasketMode } from '../data/assets';
import type { BasketConstituent } from '../data/presets';
import type { CapitalPlan } from './quant';

export interface ShareableBasketPayload {
  name: string;
  ticker: string;
  mode: BasketMode;
  constituents: BasketConstituent[];
}

interface CompactWireBasket {
  n: string;
  t: string;
  m: BasketMode;
  w: Array<[string, number]>;
}

function sanitizeLabel(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'`\\\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const mod = padded.length % 4;
    const b64 = mod === 0 ? padded : padded + '='.repeat(4 - mod);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeBasketState(payload: ShareableBasketPayload): string {
  const wire: CompactWireBasket = {
    n: sanitizeLabel(payload.name, 24, 'Custom Basket'),
    t: sanitizeLabel(payload.ticker, 12, 'CUSTOM-1'),
    m: payload.mode === 'basis' ? 'basis' : 'long',
    w: payload.constituents.slice(0, 10).map((c) => [c.ticker, Math.round(c.weight)]),
  };
  return toBase64Url(JSON.stringify(wire));
}

export function decodeBasketState(encoded: string): ShareableBasketPayload | null {
  if (!encoded || encoded.length > 2048) return null;
  const jsonStr = fromBase64Url(encoded);
  if (!jsonStr) return null;

  try {
    const parsed = JSON.parse(jsonStr) as Partial<CompactWireBasket>;
    if (!parsed || !Array.isArray(parsed.w)) return null;

    const mode: BasketMode = parsed.m === 'basis' ? 'basis' : 'long';
    const seen = new Set<string>();
    const constituents: BasketConstituent[] = [];

    for (const entry of parsed.w) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const ticker = typeof entry[0] === 'string' ? entry[0].toUpperCase() : '';
      const rawWeight = Number(entry[1]);
      if (!ASSET_MAP[ticker] || seen.has(ticker)) continue;
      if (!Number.isFinite(rawWeight) || rawWeight < 0) continue;
      seen.add(ticker);
      constituents.push({
        ticker,
        weight: Math.min(100, Math.max(0, Math.round(rawWeight))),
      });
    }

    if (constituents.length < 2 || constituents.length > 10) return null;
    const totalWeight = constituents.reduce((s, c) => s + c.weight, 0);
    if (totalWeight <= 0) return null;

    return {
      name: sanitizeLabel(parsed.n, 24, 'Custom Basket'),
      ticker: sanitizeLabel(parsed.t, 12, 'CUSTOM-1'),
      mode,
      constituents,
    };
  } catch {
    return null;
  }
}

export function buildBlueprintJson(input: {
  name: string;
  ticker: string;
  mode: BasketMode;
  capitalUsd: number;
  plan: CapitalPlan;
  netCarryApyPct: number;
  elysiumBlock: number | null;
}): string {
  return JSON.stringify(
    {
      protocol: 'Thalys',
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      settlementChain: {
        name: 'Elysium Mainnet (Kinetiq)',
        chainId: 99901,
        rpcUrl: 'https://rpc.elysium.kinetiq.xyz',
        latestObservedBlock: input.elysiumBlock,
        v2ExecutionRail: 'EL1Read / EL1Write -> HyperCore & HIP-3',
      },
      basket: {
        name: input.name,
        ticker: input.ticker,
        mode: input.mode,
        capitalEfficiency:
          input.mode === 'basis'
            ? '1x unlevered (50% Spot Long / 50% 1x Short Perp Margin)'
            : '1x spot-equivalent directional exposure',
        capitalUsd: Number(input.capitalUsd.toFixed(2)),
        projectedNetCarryApyPct: Number(input.netCarryApyPct.toFixed(2)),
      },
      legs: input.plan.legs.map((leg) => ({
        ticker: leg.ticker,
        coin: ASSET_MAP[leg.ticker]?.coin ?? leg.ticker,
        venue: ASSET_MAP[leg.ticker]?.venue ?? 'hypercore',
        targetWeightPct: Number(leg.weightPct.toFixed(2)),
        allocationUsd: Number(leg.allocationUsd.toFixed(2)),
        spotLongUsd: Number(leg.spotLongUsd.toFixed(2)),
        perpShortUsd: Number(leg.perpShortUsd.toFixed(2)),
        estimatedUnits: Number(leg.units.toFixed(6)),
        referenceMarkPx: leg.markPx,
        annualizedFundingPct: Number(leg.annualizedFundingPct.toFixed(2)),
      })),
    },
    null,
    2,
  );
}
