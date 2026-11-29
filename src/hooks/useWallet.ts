import { useCallback, useEffect, useRef, useState } from 'react';
import type { EIP1193Provider } from 'viem';
import {
  addOrSwitchElysiumNetwork,
  authorizeNonCustodialSession,
  checkBuilderEligible,
  checkBuilderFeeApproved,
  fetchAssetExecutionMeta,
  fetchUserElysiumBalances,
  fetchUserHyperliquidAccount,
  getDiscoveredWallets,
  setActiveProvider,
  subscribeDiscoveredWallets,
  type DiscoveredWallet,
  type ElysiumWalletBalances,
  type HyperliquidAccountState,
} from '../data/hyperliquidExec';
import { THALYS_LINKS } from '../data/links';
import type { AssetExecutionMeta } from '../engine/execution';

const AGENT_STORAGE_PREFIX = 'thalys_hl_agent_v1_';

export interface WalletState {
  address: `0x${string}` | null;
  chainIdHex: string | null;
  activeWalletName: string | null;
  wallets: DiscoveredWallet[];
  metaMaskDetected: boolean;
  connecting: boolean;
  authorizing: boolean;
  agentKey: `0x${string}` | null;
  builderFeeApproved: boolean;
  activeBuilderAddress: string | null;
  error: string | null;
  hlAccount: HyperliquidAccountState | null;
  elysiumBalances: ElysiumWalletBalances;
  execMeta: Record<string, AssetExecutionMeta>;
  hasInjectedWallet: boolean;
  connect: (preferred?: DiscoveredWallet) => Promise<void>;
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

export function formatWalletError(err: unknown, fallback: string): string {
  const code = (err as { code?: number })?.code;
  if (code === 4001) return 'Request rejected in MetaMask.';
  if (code === -32002) {
    return 'MetaMask request already open — check your browser extension.';
  }
  const raw = err instanceof Error ? err.message : fallback;
  if (/must deposit before performing actions/i.test(raw)) {
    return 'Hyperliquid account has $0 balance. Deposit USDC on Hyperliquid first to authorize live trading.';
  }
  // Strip raw 42-char addresses appended by exchange errors so alerts stay compact and readable
  return raw.replace(/\s*User:\s*0x[a-fA-F0-9]{40}\.?/gi, '').trim() || fallback;
}

export function useWallet(): WalletState {
  const [address, setAddress] = useState<`0x${string}` | null>(null);
  const [chainIdHex, setChainIdHex] = useState<string | null>(null);
  const [activeWalletName, setActiveWalletName] = useState<string | null>(null);
  const [wallets, setWallets] = useState<DiscoveredWallet[]>(() => getDiscoveredWallets());
  const [connecting, setConnecting] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  const [agentKey, setAgentKey] = useState<`0x${string}` | null>(null);
  const [builderFeeApproved, setBuilderFeeApproved] = useState(false);
  const [builderEligible, setBuilderEligible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hlAccount, setHlAccount] = useState<HyperliquidAccountState | null>(null);
  const [elysiumBalances, setElysiumBalances] = useState<ElysiumWalletBalances>({
    hypeBalance: null,
    kHypeBalance: null,
  });
  const [execMeta, setExecMeta] = useState<Record<string, AssetExecutionMeta>>({});
  const connectedProviderRef = useRef<EIP1193Provider | null>(null);
  const autoCheckedRef = useRef(false);

  const metaMaskDetected = wallets.some((w) => w.isMetaMask);
  const hasInjectedWallet = wallets.length > 0;

  // Listen for EIP-6963 browser wallet announcements (MetaMask Extension, Rabby, OKX, etc.)
  useEffect(() => {
    setWallets(getDiscoveredWallets());
    return subscribeDiscoveredWallets(() => {
      setWallets(getDiscoveredWallets());
    });
  }, []);

  // Passively restore an already-authorized MetaMask session without triggering any popup
  useEffect(() => {
    if (autoCheckedRef.current || wallets.length === 0 || address) return;
    autoCheckedRef.current = true;
    const preferred = wallets.find((w) => w.isMetaMask) ?? wallets[0];
    if (!preferred) return;
    let active = true;
    preferred.provider
      .request({ method: 'eth_accounts' })
      .then(async (accs) => {
        const list = accs as `0x${string}`[];
        if (!active || !list || !list[0]) return;
        setActiveProvider(preferred.provider);
        connectedProviderRef.current = preferred.provider;
        setActiveWalletName(preferred.name);
        setAddress(list[0]);
        const cid = (await preferred.provider
          .request({ method: 'eth_chainId' })
          .catch(() => null)) as string | null;
        if (active && cid) setChainIdHex(cid.toLowerCase());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [wallets, address]);

  // Keep MetaMask account and active network synced if changed inside the extension popup
  useEffect(() => {
    const provider = connectedProviderRef.current;
    if (!provider || !address) return;

    const handleAccountsChanged = (accs: `0x${string}`[]) => {
      const list = Array.isArray(accs) ? accs : [];
      if (list.length === 0) {
        setActiveProvider(null);
        connectedProviderRef.current = null;
        setAddress(null);
        setActiveWalletName(null);
        setAgentKey(null);
      } else {
        setAddress(list[0]);
      }
    };

    const handleChainChanged = (cid: string) => {
      if (typeof cid === 'string') setChainIdHex(cid.toLowerCase());
    };

    provider.on?.('accountsChanged', handleAccountsChanged);
    provider.on?.('chainChanged', handleChainChanged);
    return () => {
      provider.removeListener?.('accountsChanged', handleAccountsChanged);
      provider.removeListener?.('chainChanged', handleChainChanged);
    };
  }, [address]);

  // Load Hyperliquid & HIP-3 asset IDs + verify Treasury builder eligibility once per session
  useEffect(() => {
    let active = true;
    fetchAssetExecutionMeta()
      .then((meta) => {
        if (active) setExecMeta(meta);
      })
      .catch(() => {});
    if (THALYS_LINKS.hyperliquidBuilderAddress) {
      checkBuilderEligible(THALYS_LINKS.hyperliquidBuilderAddress)
        .then((ok) => {
          if (active) setBuilderEligible(ok);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  const configuredBuilder = THALYS_LINKS.hyperliquidBuilderAddress || null;
  const activeBuilderAddress =
    configuredBuilder &&
    builderEligible &&
    (!address || address.toLowerCase() !== configuredBuilder.toLowerCase())
      ? configuredBuilder
      : null;

  const refreshAccount = useCallback(async () => {
    if (!address) return;
    const [hl, ely, bApproved] = await Promise.all([
      fetchUserHyperliquidAccount(address).catch(() => null),
      fetchUserElysiumBalances(address),
      checkBuilderFeeApproved(address, activeBuilderAddress ?? ''),
    ]);
    if (hl) setHlAccount(hl);
    setElysiumBalances(ely);
    setBuilderFeeApproved(bApproved);
  }, [address, activeBuilderAddress]);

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

  const connect = useCallback(
    async (preferred?: DiscoveredWallet) => {
      setError(null);
      const currentWallets = getDiscoveredWallets();
      const target =
        preferred ?? currentWallets.find((w) => w.isMetaMask) ?? currentWallets[0] ?? null;

      if (!target) {
        setError('MetaMask Extension not detected. Install MetaMask to connect.');
        return;
      }

      setConnecting(true);
      try {
        setActiveProvider(target.provider);
        connectedProviderRef.current = target.provider;
        const accounts = (await target.provider.request({
          method: 'eth_requestAccounts',
        })) as `0x${string}`[];
        if (accounts && accounts[0]) {
          setAddress(accounts[0]);
          setActiveWalletName(target.name);
          const cid = (await target.provider
            .request({ method: 'eth_chainId' })
            .catch(() => null)) as string | null;
          if (cid) setChainIdHex(cid.toLowerCase());
        }
      } catch (e) {
        setError(formatWalletError(e, 'Wallet connection rejected.'));
      } finally {
        setConnecting(false);
      }
    },
    [],
  );

  const disconnect = useCallback(() => {
    if (address) {
      try {
        window.sessionStorage.removeItem(`${AGENT_STORAGE_PREFIX}${address.toLowerCase()}`);
      } catch {
        // ignore
      }
    }
    setActiveProvider(null);
    connectedProviderRef.current = null;
    setAddress(null);
    setChainIdHex(null);
    setActiveWalletName(null);
    setAgentKey(null);
    setHlAccount(null);
    setError(null);
  }, [address]);

  const authorizeSession = useCallback(async (): Promise<boolean> => {
    if (!address) return false;
    setError(null);
    setAuthorizing(true);
    try {
      const res = await authorizeNonCustodialSession(address, activeBuilderAddress);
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
      setError(formatWalletError(e, 'Session authorization failed.'));
      return false;
    } finally {
      setAuthorizing(false);
    }
  }, [address, activeBuilderAddress]);

  const addElysiumChain = useCallback(async () => {
    setError(null);
    try {
      await addOrSwitchElysiumNetwork();
      const provider = connectedProviderRef.current;
      if (provider) {
        const cid = (await provider
          .request({ method: 'eth_chainId' })
          .catch(() => null)) as string | null;
        if (cid) setChainIdHex(cid.toLowerCase());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add Elysium network.');
    }
  }, []);

  return {
    address,
    chainIdHex,
    activeWalletName,
    wallets,
    metaMaskDetected,
    connecting,
    authorizing,
    agentKey,
    builderFeeApproved,
    activeBuilderAddress,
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
