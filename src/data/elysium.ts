import { createPublicClient, defineChain, http, parseAbi } from 'viem';

export const ELYSIUM_RPC_URL = 'https://rpc.elysium.kinetiq.xyz';
export const HYPEREVM_RPC_URL = 'https://rpc.hyperliquid.xyz/evm';

export const ELYSIUM_KHYPE_ADDRESS = '0x248888D396A546A69A188f3Deb476964e581E9d0' as const;
export const HYPEREVM_STAKING_ACCOUNTANT = '0x9209648Ec9D448EF57116B73A2f081835643dc7A' as const;

export const elysiumChain = defineChain({
  id: 99901,
  name: 'Elysium Mainnet',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: [ELYSIUM_RPC_URL] } },
  blockExplorers: { default: { name: 'Elysium Explorer', url: 'https://elysium.kinetiq.xyz' } },
});

const hyperEvmChain = defineChain({
  id: 999,
  name: 'HyperEVM',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: [HYPEREVM_RPC_URL] } },
});

const hyperEvmClient = createPublicClient({
  chain: hyperEvmChain,
  transport: http(HYPEREVM_RPC_URL, { timeout: 7_000 }),
});

const STAKING_ACCOUNTANT_ABI = parseAbi([
  'function kHYPEToHYPE(uint256 kHYPEAmount) view returns (uint256)',
]);

export interface ElysiumTelemetry {
  chainId: number | null;
  blockNumber: number | null;
  blockTimeMs: number | null;
  latestBlockTxCount: number | null;
  gasGwei: number | null;
  estRebalanceHypeCost: number | null;
  elysiumKHypeSupply: number | null;
  kHypeToHypeRate: number | null;
  rpcLatencyMs: number | null;
  status: 'live' | 'degraded';
  updatedAt: number;
}

interface JsonRpcResponse {
  id: number;
  result?: unknown;
  error?: { message: string };
}

interface RawBlock {
  number?: string;
  timestamp?: string;
  transactions?: string[];
}

const REBALANCE_BENCHMARK_GAS = 250_000; // Estimated gas for an Elysium EL1Write basket rebalance

export async function fetchElysiumTelemetry(
  existingKHypeRate: number | null,
  signal?: AbortSignal,
): Promise<ElysiumTelemetry> {
  const t0 = performance.now();
  try {
    const batch1 = [
      { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] },
      { jsonrpc: '2.0', id: 2, method: 'eth_gasPrice', params: [] },
      { jsonrpc: '2.0', id: 3, method: 'eth_getBlockByNumber', params: ['latest', false] },
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'eth_call',
        params: [{ to: ELYSIUM_KHYPE_ADDRESS, data: '0x18160ddd' }, 'latest'],
      },
    ];

    const res = await fetch(ELYSIUM_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch1),
      signal,
    });
    if (!res.ok) throw new Error(`Elysium RPC ${res.status}`);
    const payload = (await res.json()) as JsonRpcResponse[];
    const rpcLatencyMs = Math.round(performance.now() - t0);

    const byId = new Map(payload.map((r) => [r.id, r.result]));
    const chainHex = byId.get(1) as string | undefined;
    const gasHex = byId.get(2) as string | undefined;
    const latestBlk = byId.get(3) as RawBlock | undefined;
    const supplyHex = byId.get(4) as string | undefined;

    const chainId = chainHex ? parseInt(chainHex, 16) : null;
    const blockNumber = latestBlk?.number ? parseInt(latestBlk.number, 16) : null;
    const latestTs = latestBlk?.timestamp ? parseInt(latestBlk.timestamp, 16) : null;
    const latestBlockTxCount = Array.isArray(latestBlk?.transactions)
      ? latestBlk.transactions.length
      : null;

    const gasWei = gasHex ? BigInt(gasHex) : null;
    const gasGwei = gasWei !== null ? Number(gasWei) / 1e9 : null;
    const estRebalanceHypeCost =
      gasWei !== null ? (Number(gasWei) * REBALANCE_BENCHMARK_GAS) / 1e18 : null;

    const elysiumKHypeSupply =
      supplyHex && supplyHex !== '0x' ? Number(BigInt(supplyHex)) / 1e18 : null;

    // Sample 20 blocks earlier to compute real observed block cadence (~100ms)
    let blockTimeMs: number | null = null;
    if (blockNumber !== null && latestTs !== null && blockNumber > 20) {
      try {
        const prevHex = '0x' + (blockNumber - 20).toString(16);
        const rPrev = await fetch(ELYSIUM_RPC_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 5,
            method: 'eth_getBlockByNumber',
            params: [prevHex, false],
          }),
          signal,
        });
        if (rPrev.ok) {
          const prevJson = (await rPrev.json()) as JsonRpcResponse;
          const prevBlk = prevJson.result as RawBlock | undefined;
          const prevTs = prevBlk?.timestamp ? parseInt(prevBlk.timestamp, 16) : null;
          if (prevTs !== null && latestTs > prevTs) {
            blockTimeMs = Math.round(((latestTs - prevTs) * 1000) / 20);
          }
        }
      } catch {
        // Keep blockTimeMs null on secondary sample failure
      }
    }

    return {
      chainId,
      blockNumber,
      blockTimeMs,
      latestBlockTxCount,
      gasGwei,
      estRebalanceHypeCost,
      elysiumKHypeSupply,
      kHypeToHypeRate: existingKHypeRate,
      rpcLatencyMs,
      status: blockNumber !== null ? 'live' : 'degraded',
      updatedAt: Date.now(),
    };
  } catch {
    return {
      chainId: 99901,
      blockNumber: null,
      blockTimeMs: null,
      latestBlockTxCount: null,
      gasGwei: null,
      estRebalanceHypeCost: null,
      elysiumKHypeSupply: null,
      kHypeToHypeRate: existingKHypeRate,
      rpcLatencyMs: null,
      status: 'degraded',
      updatedAt: Date.now(),
    };
  }
}

export async function fetchKHypeExchangeRate(): Promise<number | null> {
  try {
    const out = await hyperEvmClient.readContract({
      address: HYPEREVM_STAKING_ACCOUNTANT,
      abi: STAKING_ACCOUNTANT_ABI,
      functionName: 'kHYPEToHYPE',
      args: [10n ** 18n],
    });
    const rate = Number(out) / 1e18;
    return Number.isFinite(rate) && rate >= 0.9 && rate < 5 ? rate : null;
  } catch {
    return null;
  }
}
