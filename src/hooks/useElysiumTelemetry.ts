import { useEffect, useRef, useState } from 'react';
import {
  fetchElysiumTelemetry,
  fetchKHypeExchangeRate,
  type ElysiumTelemetry,
} from '../data/elysium';

const INITIAL_STATE: ElysiumTelemetry = {
  chainId: 99901,
  blockNumber: null,
  blockTimeMs: null,
  latestBlockTxCount: null,
  gasGwei: null,
  estRebalanceHypeCost: null,
  elysiumKHypeSupply: null,
  kHypeToHypeRate: null,
  rpcLatencyMs: null,
  status: 'live',
  updatedAt: 0,
};

export function useElysiumTelemetry(): ElysiumTelemetry {
  const [telemetry, setTelemetry] = useState<ElysiumTelemetry>(INITIAL_STATE);
  const kHypeRateRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    async function refreshKHypeRate() {
      const rate = await fetchKHypeExchangeRate();
      if (!active) return;
      if (rate !== null) {
        kHypeRateRef.current = rate;
        setTelemetry((prev) => ({ ...prev, kHypeToHypeRate: rate }));
      }
    }

    async function refreshElysium() {
      const next = await fetchElysiumTelemetry(kHypeRateRef.current);
      if (!active) return;
      setTelemetry((prev) => ({
        ...next,
        // Keep last valid blockTimeMs if single 20-block sample returned null
        blockTimeMs: next.blockTimeMs ?? prev.blockTimeMs,
        kHypeToHypeRate: kHypeRateRef.current ?? prev.kHypeToHypeRate,
      }));
    }

    refreshKHypeRate();
    refreshElysium();

    const rpcTimer = window.setInterval(refreshElysium, 4_000);
    const rateTimer = window.setInterval(refreshKHypeRate, 60_000);

    return () => {
      active = false;
      window.clearInterval(rpcTimer);
      window.clearInterval(rateTimer);
    };
  }, []);

  return telemetry;
}
