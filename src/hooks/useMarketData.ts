import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssetMarketCtx, CandlePoint, Timeframe } from '../data/assets';
import { fetchAllMarketContexts, fetchCandlesBatch } from '../data/hyperliquid';

export interface MarketDataState {
  contexts: Record<string, AssetMarketCtx>;
  candlesByTimeframe: Record<Timeframe, Record<string, CandlePoint[]>>;
  totalHip3EquityOiUsd: number;
  totalCatalogOiUsd: number;
  loadingContexts: boolean;
  loadingCandles: boolean;
  degradedVenues: string[];
  lastUpdatedAt: number | null;
  ensureCandles: (tickers: string[], timeframe: Timeframe) => Promise<void>;
}

export function useMarketData(): MarketDataState {
  const [contexts, setContexts] = useState<Record<string, AssetMarketCtx>>({});
  const [candlesByTimeframe, setCandlesByTimeframe] = useState<
    Record<Timeframe, Record<string, CandlePoint[]>>
  >({
    '24H': {},
    '7D': {},
    '30D': {},
  });
  const [totalHip3EquityOiUsd, setTotalHip3EquityOiUsd] = useState(0);
  const [totalCatalogOiUsd, setTotalCatalogOiUsd] = useState(0);
  const [loadingContexts, setLoadingContexts] = useState(true);
  const [loadingCandles, setLoadingCandles] = useState(false);
  const [degradedVenues, setDegradedVenues] = useState<string[]>([]);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const inflightRef = useRef(0);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();

    async function load() {
      controller.abort();
      controller = new AbortController();
      try {
        const res = await fetchAllMarketContexts(controller.signal);
        if (!active) return;
        setContexts(res.contexts);
        setTotalHip3EquityOiUsd(res.totalHip3EquityOiUsd);
        setTotalCatalogOiUsd(res.totalCatalogOiUsd);
        setDegradedVenues(res.degradedVenues);
        setLastUpdatedAt(res.fetchedAt);
        setLoadingContexts(false);
      } catch {
        if (!active) return;
        setLoadingContexts(false);
      }
    }

    load();
    const timer = window.setInterval(load, 10_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const ensureCandles = useCallback(async (tickers: string[], timeframe: Timeframe) => {
    if (tickers.length === 0) return;
    inflightRef.current += 1;
    setLoadingCandles(true);
    try {
      const batch = await fetchCandlesBatch(tickers, timeframe);
      setCandlesByTimeframe((prev) => ({
        ...prev,
        [timeframe]: {
          ...prev[timeframe],
          ...batch,
        },
      }));
    } finally {
      inflightRef.current = Math.max(0, inflightRef.current - 1);
      if (inflightRef.current === 0) setLoadingCandles(false);
    }
  }, []);

  return {
    contexts,
    candlesByTimeframe,
    totalHip3EquityOiUsd,
    totalCatalogOiUsd,
    loadingContexts,
    loadingCandles,
    degradedVenues,
    lastUpdatedAt,
    ensureCandles,
  };
}
