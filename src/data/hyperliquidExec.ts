import { ExchangeClient, HttpTransport } from '@nktkas/hyperliquid';
import { SymbolConverter } from '@nktkas/hyperliquid/utils';
import { createWalletClient, custom, type EIP1193Provider } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { ASSETS, ASSET_BY_COIN } from './assets';
import { ELYSIUM_KHYPE_ADDRESS, ELYSIUM_RPC_URL } from './elysium';
import { THALYS_LINKS } from './links';
import type {
  AssetExecutionMeta,
  BasketOrderPlan,
  HyperliquidWireOrder,
} from '../engine/execution';

const HL_INFO_URL = 'https://api.hyperliquid.xyz/info';
const transport = new HttpTransport();

export interface LivePosition {
  coin: string;
  ticker: string;
  venue: string;
  szi: number;
  entryPx: number;
  positionValueUsd: number;
  unrealizedPnlUsd: number;
  leverage: number;
}

export interface HyperliquidAccountState {
  accountValueUsd: number;
  withdrawableUsd: number;
  totalMarginUsedUsd: number;
  positions: LivePosition[];
}

export interface ElysiumWalletBalances {
  hypeBalance: number | null;
  kHypeBalance: number | null;
}

export interface OrderLegResult {
  ticker: string;
  coin: string;
  status: 'filled' | 'resting' | 'error';
  detail: string;
}

let cachedExecMeta: Record<string, AssetExecutionMeta> | null = null;
let execMetaPromise: Promise<Record<string, AssetExecutionMeta>> | null = null;

/** Resolves official Hyperliquid & HIP-3 integer asset IDs + szDecimals once per session. */
export async function fetchAssetExecutionMeta(): Promise<Record<string, AssetExecutionMeta>> {
  if (cachedExecMeta) return cachedExecMeta;
  if (execMetaPromise) return execMetaPromise;

  execMetaPromise = (async () => {
    const conv = await SymbolConverter.create({ transport, dexs: true });
    const out: Record<string, AssetExecutionMeta> = {};
    for (const asset of ASSETS) {
      const assetId = conv.getAssetId(asset.coin);
      const szDecimals = conv.getSzDecimals(asset.coin);
      if (assetId !== undefined && szDecimals !== undefined) {
        out[asset.ticker] = { assetId, szDecimals };
      }
    }
    cachedExecMeta = out;
    return out;
  })();

  try {
    return await execMetaPromise;
  } catch (err) {
    execMetaPromise = null;
    throw err;
  }
}

interface RawClearinghouse {
  marginSummary?: {
    accountValue?: string;
    totalMarginUsed?: string;
  };
  withdrawable?: string;
  assetPositions?: Array<{
    position?: {
      coin?: string;
      szi?: string;
      entryPx?: string;
      positionValue?: string;
      unrealizedPnl?: string;
      leverage?: { value?: number };
    };
  }>;
}

/** Fetches connected user's live Hyperliquid account equity + open positions across HyperCore, xyz, and io. */
export async function fetchUserHyperliquidAccount(
  user: `0x${string}`,
): Promise<HyperliquidAccountState> {
  const dexs = ['', 'xyz', 'io'];
  const settled = await Promise.allSettled(
    dexs.map(async (dex) => {
      const body = dex
        ? { type: 'clearinghouseState', user, dex }
        : { type: 'clearinghouseState', user };
      const r = await fetch(HL_INFO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`HL clearinghouse ${r.status}`);
      return { dex, data: (await r.json()) as RawClearinghouse };
    }),
  );

  let accountValueUsd = 0;
  let withdrawableUsd = 0;
  let totalMarginUsedUsd = 0;
  const positions: LivePosition[] = [];

  for (const item of settled) {
    if (item.status !== 'fulfilled') continue;
    const { dex, data } = item.value;
    if (dex === '') {
      accountValueUsd = Number(data.marginSummary?.accountValue ?? 0) || 0;
      withdrawableUsd = Number(data.withdrawable ?? 0) || 0;
      totalMarginUsedUsd = Number(data.marginSummary?.totalMarginUsed ?? 0) || 0;
    } else {
      // HIP-3 isolated dex balances add to total account margin visibility when non-zero
      const dexVal = Number(data.marginSummary?.accountValue ?? 0) || 0;
      if (dexVal > 0 && accountValueUsd === 0) accountValueUsd += dexVal;
    }

    for (const ap of data.assetPositions ?? []) {
      const pos = ap.position;
      if (!pos || !pos.coin) continue;
      const szi = Number(pos.szi ?? 0);
      if (!Number.isFinite(szi) || Math.abs(szi) < 1e-12) continue;
      const known = ASSET_BY_COIN[pos.coin];
      positions.push({
        coin: pos.coin,
        ticker: known?.ticker ?? pos.coin.replace(/^[a-z]+:/i, ''),
        venue: known?.venue ?? (dex || 'hypercore'),
        szi,
        entryPx: Number(pos.entryPx ?? 0) || 0,
        positionValueUsd: Number(pos.positionValue ?? 0) || 0,
        unrealizedPnlUsd: Number(pos.unrealizedPnl ?? 0) || 0,
        leverage: Number(pos.leverage?.value ?? 1) || 1,
      });
    }
  }

  return { accountValueUsd, withdrawableUsd, totalMarginUsedUsd, positions };
}

/** Fetches user's native HYPE and bridged kHYPE balance on Elysium Mainnet (99901). */
export async function fetchUserElysiumBalances(
  user: `0x${string}`,
): Promise<ElysiumWalletBalances> {
  try {
    const padded = user.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    const r = await fetch(ELYSIUM_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [user, 'latest'] },
        {
          jsonrpc: '2.0',
          id: 2,
          method: 'eth_call',
          params: [{ to: ELYSIUM_KHYPE_ADDRESS, data: `0x70a08231${padded}` }, 'latest'],
        },
      ]),
    });
    if (!r.ok) return { hypeBalance: null, kHypeBalance: null };
    const rows = (await r.json()) as Array<{ id: number; result?: string }>;
    const byId = new Map(rows.map((x) => [x.id, x.result]));
    const hypeHex = byId.get(1);
    const khypeHex = byId.get(2);
    return {
      hypeBalance: hypeHex ? Number(BigInt(hypeHex)) / 1e18 : null,
      kHypeBalance: khypeHex && khypeHex !== '0x' ? Number(BigInt(khypeHex)) / 1e18 : null,
    };
  } catch {
    return { hypeBalance: null, kHypeBalance: null };
  }
}

export async function checkBuilderFeeApproved(
  user: `0x${string}`,
  builder: string,
): Promise<boolean> {
  if (!/^0x[a-fA-F0-9]{40}$/.test(builder)) return true;
  try {
    const r = await fetch(HL_INFO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'maxBuilderFee', user, builder: builder.toLowerCase() }),
    });
    if (!r.ok) return false;
    const tenthsBps = Number(await r.json());
    return Number.isFinite(tenthsBps) && tenthsBps >= THALYS_LINKS.hyperliquidBuilderFeeTenthsBps;
  } catch {
    return false;
  }
}

export function getInjectedProvider(): EIP1193Provider | null {
  const eth = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
  return eth ?? null;
}

/** Adds or switches the user's browser wallet to Elysium Mainnet (Chain ID 99901). */
export async function addOrSwitchElysiumNetwork(): Promise<void> {
  const provider = getInjectedProvider();
  if (!provider) throw new Error('No browser wallet detected. Install MetaMask, Rabby, or OKX Wallet.');
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: '0x1863d' }],
    });
  } catch {
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: '0x1863d',
          chainName: 'Elysium Mainnet',
          nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
          rpcUrls: [ELYSIUM_RPC_URL],
          blockExplorerUrls: ['https://elysium.kinetiq.xyz'],
        },
      ],
    });
  }
}

/**
 * One-time non-custodial session authorization:
 * 1. Approves Thalys Builder Fee (if configured & not already approved).
 * 2. Generates a browser-ephemeral API Agent wallet (cannot withdraw funds!) and signs ApproveAgent.
 */
export async function authorizeNonCustodialSession(
  mainAddress: `0x${string}`,
): Promise<{ agentKey: `0x${string}`; agentAddress: `0x${string}`; builderApproved: boolean }> {
  const provider = getInjectedProvider();
  if (!provider) throw new Error('No browser wallet detected.');

  const browserWallet = createWalletClient({
    account: mainAddress,
    transport: custom(provider),
  });

  const mainClient = new ExchangeClient({
    transport,
    wallet: browserWallet,
  });

  let builderApproved = true;
  const builderAddr = THALYS_LINKS.hyperliquidBuilderAddress;
  if (/^0x[a-fA-F0-9]{40}$/.test(builderAddr)) {
    const already = await checkBuilderFeeApproved(mainAddress, builderAddr);
    if (!already) {
      await mainClient.approveBuilderFee({
        builder: builderAddr.toLowerCase() as `0x${string}`,
        maxFeeRate: THALYS_LINKS.hyperliquidBuilderMaxFeeRate,
      });
    }
    builderApproved = true;
  }

  const agentKey = generatePrivateKey();
  const agentAccount = privateKeyToAccount(agentKey);

  await mainClient.approveAgent({
    agentAddress: agentAccount.address,
    agentName: 'Thalys Session',
  });

  return { agentKey, agentAddress: agentAccount.address, builderApproved };
}

/** Submits a live multi-leg IOC batch basket order via the non-custodial ephemeral agent signer. */
export async function submitLiveBasketOrders(
  agentKey: `0x${string}`,
  plan: BasketOrderPlan,
): Promise<OrderLegResult[]> {
  if (!plan.executable || plan.orders.length === 0) {
    throw new Error(plan.blockingErrors[0] ?? 'Order plan is not executable.');
  }

  const agentClient = new ExchangeClient({
    transport,
    wallet: privateKeyToAccount(agentKey),
  });

  const response = await agentClient.order({
    orders: plan.orders.map((o) => o.wire),
    grouping: 'na',
    ...(plan.builder ? { builder: plan.builder } : {}),
  });

  const statuses = response.response.data.statuses;
  return plan.orders.map((o, idx) => {
    const st = statuses[idx];
    if (st && typeof st === 'object' && 'filled' in st) {
      return {
        ticker: o.ticker,
        coin: o.coin,
        status: 'filled',
        detail: `Filled ${st.filled.totalSz} @ $${Number(st.filled.avgPx).toLocaleString('en-US', { maximumFractionDigits: 4 })}`,
      };
    }
    if (st && typeof st === 'object' && 'resting' in st) {
      return {
        ticker: o.ticker,
        coin: o.coin,
        status: 'resting',
        detail: `Resting #${st.resting.oid}`,
      };
    }
    const runtimeError =
      st && typeof st === 'object' && 'error' in st
        ? String((st as { error: unknown }).error)
        : null;
    if (runtimeError) {
      return {
        ticker: o.ticker,
        coin: o.coin,
        status: 'error',
        detail: runtimeError,
      };
    }
    return {
      ticker: o.ticker,
      coin: o.coin,
      status: 'error',
      detail: typeof st === 'string' ? st : 'Unknown order status',
    };
  });
}

/** Submits a single reduce-only IOC order to close an open Hyperliquid / HIP-3 position. */
export async function submitClosePositionOrder(
  agentKey: `0x${string}`,
  order: HyperliquidWireOrder,
  builder?: { b: `0x${string}`; f: number },
): Promise<string> {
  const agentClient = new ExchangeClient({
    transport,
    wallet: privateKeyToAccount(agentKey),
  });
  const response = await agentClient.order({
    orders: [order],
    grouping: 'na',
    ...(builder ? { builder } : {}),
  });
  const st = response.response.data.statuses[0];
  if (st && typeof st === 'object' && 'filled' in st) {
    return `Closed ${st.filled.totalSz} @ $${st.filled.avgPx}`;
  }
  if (st && typeof st === 'object' && 'error' in st) {
    throw new Error(String((st as { error: unknown }).error));
  }
  return 'Close order submitted';
}
