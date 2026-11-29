import { useCallback, useEffect, useState } from 'react';
import {
  addOrSwitchElysiumNetwork,
  authorizeNonCustodialSession,
  checkBuilderFeeApproved,
  fetchAssetExecutionMeta,
  fetchUserElysiumBalances,
  fetchUserHyperliquidAccount,
  getInjectedProvider,
  type ElysiumWalletBalances,
  type HyperliquidAccountState,
} from '../data/hyperliquidExec';
import { THALYS_LINKS } from '../data/links';
import type { AssetExecutionMeta } from '../engine/execution';

const AGENT_STORAGE_PREFIX = 'thalys_hl_agent_v1_';

export interface WalletState {
  address: `0x${string}` | null;
  connecting: boolean;
  authorizing: boolean;
  agentKey: `0x${string}` | null;
  builderFeeApproved: boolean;
  error: string | null;
  hlAccount: HyperliquidAccountState | null;
  elysiumBalances: ElysiumWalletBalances;
  execMeta: Record<string, AssetExecutionMeta>;
  hasInjectedWallet: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  authorizeSession: () => Promise<boolean>;
  refreshAccount: () => Promise<void>;
  addElysiumChain: () => Promise<void>;
}

function loadSessionAgent(addr: string): `0x${string}` | null {
  try {
    const val = window.sessionStorage.getItem(`${AGENT_STORAGE_PREFIX}${addr.toLowerCase()}`);
    return val && /^0x[a-fA-F0-9]{64}$/.test(val) ? (val as `0x${string}`) : null;
  } catch {
    return null;
  }
}

export function useWallet(): WalletState {
  const [address, setAddress] = useState<`0x${string}` | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  const [agentKey, setAgentKey] = useState<`0x${string}` | null>(null);
  const [builderFeeApproved, setBuilderFeeApproved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hlAccount, setHlAccount] = useState<HyperliquidAccountState | null>(null);
  const [elysiumBalances, setElysiumBalances] = useState<ElysiumWalletBalances>({
    hypeBalance: null,
    kHypeBalance: null,
  });
  const [execMeta, setExecMeta] = useState<Record<string, AssetExecutionMeta>>({});
  const hasInjectedWallet = typeof window !== 'undefined' && getInjectedProvider() !== null;

  // Load Hyperliquid & HIP-3 asset IDs once for instant order planning
  useEffect(() => {
    let active = true;
    fetchAssetExecutionMeta()
      .then((meta) => {
        if (active) setExecMeta(meta);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!address) return;
    const [hl, ely, bApproved] = await Promise.all([
      fetchUserHyperliquidAccount(address).catch(() => null),
      fetchUserElysiumBalances(address),
      checkBuilderFeeApproved(address, THALYS_LINKS.hyperliquidBuilderAddress),
    ]);
    if (hl) setHlAccount(hl);
    setElysiumBalances(ely);
    setBuilderFeeApproved(bApproved);
  }, [address]);

  useEffect(() => {
    if (!address) {
      setHlAccount(null);
      setElysiumBalances({ hypeBalance: null, kHypeBalance: null });
      setAgentKey(null);
      setBuilderFeeApproved(false);
      return;
    }
    setAgentKey(loadSessionAgent(address));
    refreshAccount();
    const timer = window.setInterval(refreshAccount, 15_000);
    return () => window.clearInterval(timer);
  }, [address, refreshAccount]);

  const connect = useCallback(async () => {
    setError(null);
    const provider = getInjectedProvider();
    if (!provider) {
      setError('No EVM wallet detected. Install MetaMask, Rabby, or OKX Wallet.');
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await provider.request({
        method: 'eth_requestAccounts',
      })) as `0x${string}`[];
      if (accounts && accounts[0]) {
        setAddress(accounts[0]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Wallet connection rejected.');
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (address) {
      try {
        window.sessionStorage.removeItem(`${AGENT_STORAGE_PREFIX}${address.toLowerCase()}`);
      } catch {
        // ignore
      }
    }
    setAddress(null);
    setAgentKey(null);
    setHlAccount(null);
    setError(null);
  }, [address]);

  const authorizeSession = useCallback(async (): Promise<boolean> => {
    if (!address) return false;
    setError(null);
    setAuthorizing(true);
    try {
      const res = await authorizeNonCustodialSession(address);
      setAgentKey(res.agentKey);
      setBuilderFeeApproved(res.builderApproved);
      try {
        window.sessionStorage.setItem(
          `${AGENT_STORAGE_PREFIX}${address.toLowerCase()}`,
          res.agentKey,
        );
      } catch {
        // ignore
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Session authorization failed.');
      return false;
    } finally {
      setAuthorizing(false);
    }
  }, [address]);

  const addElysiumChain = useCallback(async () => {
    setError(null);
    try {
      await addOrSwitchElysiumNetwork();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add Elysium network.');
    }
  }, []);

  return {
    address,
    connecting,
    authorizing,
    agentKey,
    builderFeeApproved,
    error,
    hlAccount,
    elysiumBalances,
    execMeta,
    hasInjectedWallet,
    connect,
    disconnect,
    authorizeSession,
    refreshAccount,
    addElysiumChain,
  };
}
