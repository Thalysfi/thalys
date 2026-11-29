import { ASSET_BY_COIN, ASSET_MAP, type AssetMarketCtx, type CandlePoint, type Timeframe } from './assets';

const HL_INFO_URL = 'https://api.hyperliquid.xyz/info';

interface RawMetaUniverse {
  name: string;
}

interface RawAssetCtx {
  markPx: string;
  oraclePx: string;
  prevDayPx: string;
  funding: string;
  openInterest: string;
  dayNtlVlm: string;
  premium?: string;
}

export interface MarketContextsResult {
  contexts: Record<string, AssetMarketCtx>;
  totalHip3EquityOiUsd: number;
  totalCatalogOiUsd: number;
  fetchedAt: number;
  degradedVenues: string[];
}

async function postInfo<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const res = await fetch(HL_INFO_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Hyperliquid API ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchAllMarketContexts(signal?: AbortSignal): Promise<MarketContextsResult> {
  const venues: Array<{ label: string; body: Record<string, unknown>; isHip3: boolean }> = [
    { label: 'hypercore', body: { type: 'metaAndAssetCtxs' }, isHip3: false },
    { label: 'xyz', body: { type: 'metaAndAssetCtxs', dex: 'xyz' }, isHip3: true },
    { label: 'io', body: { type: 'metaAndAssetCtxs', dex: 'io' }, isHip3: true },
  ];

  const settled = await Promise.allSettled(
    venues.map((v) => postInfo<[{ universe: RawMetaUniverse[] }, RawAssetCtx[]]>(v.body, signal)),
  );

  const contexts: Record<string, AssetMarketCtx> = {};
  const degradedVenues: string[] = [];
  let totalHip3EquityOiUsd = 0;

  settled.forEach((result, idx) => {
    const venue = venues[idx];
    if (result.status !== 'fulfilled' || !Array.isArray(result.value) || result.value.length < 2) {
      degradedVenues.push(venue.label);
      return;
    }

    const [meta, rawCtxs] = result.value;
    const universe = meta?.universe ?? [];
    for (let i = 0; i < universe.length; i++) {
      const coin = universe[i]?.name;
      const raw = rawCtxs[i];
      if (!coin || !raw) continue;

      const markPx = Number(raw.markPx);
      const oiUsd = Number(raw.openInterest) * markPx;
      if (venue.isHip3 && Number.isFinite(oiUsd) && oiUsd > 0) {
        totalHip3EquityOiUsd += oiUsd;
      }

      const asset = ASSET_BY_COIN[coin];
      if (!asset) continue;

      const prevDayPx = Number(raw.prevDayPx);
      const oraclePx = Number(raw.oraclePx);
      const hourlyFunding = Number(raw.funding);
      const change24hPct =
        prevDayPx > 0 && Number.isFinite(markPx) ? ((markPx - prevDayPx) / prevDayPx) * 100 : 0;

      contexts[asset.ticker] = {
        ticker: asset.ticker,
        coin,
        markPx: Number.isFinite(markPx) ? markPx : 0,
        oraclePx: Number.isFinite(oraclePx) ? oraclePx : markPx,
        prevDayPx: Number.isFinite(prevDayPx) ? prevDayPx : markPx,
        change24hPct,
        hourlyFunding: Number.isFinite(hourlyFunding) ? hourlyFunding : 0,
        annualizedFundingPct: Number.isFinite(hourlyFunding) ? hourlyFunding * 24 * 365 * 100 : 0,
        openInterestUsd: Number.isFinite(oiUsd) ? oiUsd : 0,
        volume24hUsd: Number.isFinite(Number(raw.dayNtlVlm)) ? Number(raw.dayNtlVlm) : 0,
        premiumPct: Number.isFinite(Number(raw.premium)) ? Number(raw.premium) * 100 : 0,
      };
    }
  });

  const totalCatalogOiUsd = Object.values(contexts).reduce((s, c) => s + c.openInterestUsd, 0);

  return {
    contexts,
    totalHip3EquityOiUsd,
    totalCatalogOiUsd,
    fetchedAt: Date.now(),
    degradedVenues,
  };
}

// 5-minute in-memory TTL cache for candle snapshots
const CANDLE_TTL_MS = 5 * 60 * 1000;
const candleCache = new Map<string, { fetchedAt: number; points: CandlePoint[] }>();

interface RawCandle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
}

function getTimeframeSpec(timeframe: Timeframe): { interval: string; durationMs: number } {
  if (timeframe === '24H') return { interval: '1h', durationMs: 24 * 3600 * 1000 };
  if (timeframe === '30D') return { interval: '1d', durationMs: 30 * 24 * 3600 * 1000 };
  return { interval: '4h', durationMs: 7 * 24 * 3600 * 1000 };
}

export async function fetchCandlesBatch(
  tickers: string[],
  timeframe: Timeframe,
  signal?: AbortSignal,
): Promise<Record<string, CandlePoint[]>> {
  const unique = [...new Set(tickers)].filter((t) => Boolean(ASSET_MAP[t]));
  const result: Record<string, CandlePoint[]> = {};
  const missing: string[] = [];
  const now = Date.now();

  for (const ticker of unique) {
    const key = `${ticker}:${timeframe}`;
    const hit = candleCache.get(key);
    if (hit && now - hit.fetchedAt < CANDLE_TTL_MS) {
      result[ticker] = hit.points;
    } else {
      missing.push(ticker);
    }
  }

  if (missing.length === 0) return result;

  const { interval, durationMs } = getTimeframeSpec(timeframe);
  const startTime = now - durationMs;
  const CONCURRENCY = 8;

  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    const chunk = missing.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map(async (ticker) => {
        const coin = ASSET_MAP[ticker].coin;
        const raw = await postInfo<RawCandle[]>(
          {
            type: 'candleSnapshot',
            req: { coin, interval, startTime, endTime: now },
          },
          signal,
        );
        const points: CandlePoint[] = Array.isArray(raw)
          ? raw
              .map((r) => ({
                t: Number(r.t),
                o: Number(r.o),
                h: Number(r.h),
                l: Number(r.l),
                c: Number(r.c),
              }))
              .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.c) && p.c > 0)
              .sort((a, b) => a.t - b.t)
          : [];
        return { ticker, points };
      }),
    );

    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value.points.length > 0) {
        const { ticker, points } = item.value;
        candleCache.set(`${ticker}:${timeframe}`, { fetchedAt: Date.now(), points });
        result[ticker] = points;
      }
    }
  }

  return result;
}
