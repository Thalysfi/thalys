import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  ExternalLink,
  LogOut,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { ASSET_MAP, TAPE_TICKERS, type AssetMarketCtx } from '../data/assets';
import type { ElysiumTelemetry } from '../data/elysium';
import type { WalletState } from '../hooks/useWallet';
import { BrandMark } from './BrandMark';
import { fmtPrice, fmtSignedPct, fmtUsd } from './format';

function MetaMaskIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M27.3 4.2 17.6 11.4l1.8-4.2 7.9-3Z" fill="#E17726" />
      <path d="M4.7 4.2l9.6 7.3-1.7-4.3-7.9-3Z" fill="#E27625" />
      <path d="M23.8 21.8l-2.6 4 5.5 1.5 1.6-5.4-4.5-.1Z" fill="#E27625" />
      <path d="M3.7 21.9l1.6 5.4 5.5-1.5-2.6-4-4.5.1Z" fill="#E27625" />
      <path d="M10.5 14.3 9 16.6l5.4.2-.2-5.9-3.7 3.4Z" fill="#E27625" />
      <path d="M21.5 14.3l-3.8-3.5-.1 6 5.4-.2-1.5-2.3Z" fill="#E27625" />
      <path d="M10.8 25.8l3.3-1.6-2.9-2.2-.4 3.8Z" fill="#D5BFB2" />
      <path d="M17.9 24.2l3.3 1.6-.4-3.8-2.9 2.2Z" fill="#D5BFB2" />
      <path d="M14.1 24.2l.4-2.8h3l.4 2.8-1.9 1.3-1.9-1.3Z" fill="#C0AC9D" />
      <path d="M14.2 19.6l-3-1 2.1-1 .9 2Z" fill="#233447" />
      <path d="M17.8 19.6l.9-2 2.1 1-3 1Z" fill="#233447" />
    </svg>
  );
}

function formatChainLabel(chainIdHex: string | null): string {
  if (!chainIdHex) return 'EVM Connected';
  const id = parseInt(chainIdHex, 16);
  if (id === 99901) return 'Elysium 99901';
  if (id === 1) return 'Ethereum';
  if (id === 42161) return 'Arbitrum';
  if (id === 999) return 'HyperEVM';
  return Number.isFinite(id) ? `Chain #${id}` : 'EVM Connected';
}

export type AppView = 'overview' | 'discover' | 'composer' | 'lab';

interface TopNavProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  telemetry: ElysiumTelemetry;
  contexts: Record<string, AssetMarketCtx>;
  onSelectTicker: (ticker: string) => void;
  wallet: WalletState;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; mobileLabel?: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'discover', label: 'Discover' },
  { id: 'composer', label: 'ETF Composer', mobileLabel: 'Composer' },
  { id: 'lab', label: 'Quant Lab', mobileLabel: 'Lab' },
];

export function TopNav({
  view,
  onNavigate,
  telemetry,
  contexts,
  onSelectTicker,
  wallet,
}: TopNavProps) {
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);

  const tapeItems = TAPE_TICKERS.map((ticker) => ({
    ticker,
    meta: ASSET_MAP[ticker],
    ctx: contexts[ticker],
  }));

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#07080A]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          aria-label="Thalys Home"
          className="group flex shrink-0 items-center gap-1.5 text-left focus:outline-none sm:gap-2.5"
        >
          <BrandMark size={28} />
          <span className="hidden font-sans text-[13px] font-semibold tracking-[0.14em] text-[#F3F1EC] uppercase min-[440px]:inline sm:text-[15px] sm:tracking-[0.2em]">
            Thalys
          </span>
        </button>

        {/* Center Segmented Nav */}
        <nav
          aria-label="Primary"
          className="flex shrink-0 items-center rounded-full border border-white/[0.07] bg-[#0E1015]/90 p-0.5 sm:p-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] font-medium transition-colors sm:px-4 sm:text-[13px] ${
                  active ? 'text-[#07080A]' : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="thalys-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#F3F1EC]"
                  />
                )}
                <span className="relative z-10">
                  {item.mobileLabel ? (
                    <>
                      <span className="sm:hidden">{item.mobileLabel}</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Elysium Live Telemetry Pill + Non-Custodial Wallet */}
        <div className="relative flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setWalletOpen(false);
              setTelemetryOpen((o) => !o);
            }}
            className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-[#0E1015] px-3 py-1.5 font-mono text-[11px] text-[#F3F1EC] transition hover:border-[#34D399]/35 lg:flex"
          >
            <span className="relative flex h-2 w-2">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  telemetry.status === 'live'
                    ? 'animate-ping bg-[#34D399]'
                    : 'bg-[#F87171]'
                }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  telemetry.status === 'live' ? 'bg-[#34D399]' : 'bg-[#F87171]'
                }`}
              />
            </span>
            <span className="text-[#B8C0CE]">ELYSIUM</span>
            <span className="tabular-nums text-[#F3F1EC]">
              {telemetry.blockTimeMs ? `~${telemetry.blockTimeMs}ms` : '99901'}
            </span>
            <ChevronDown className="h-3 w-3 text-[#B8C0CE]" />
          </button>

          {wallet.address ? (
            <button
              type="button"
              onClick={() => {
                setTelemetryOpen(false);
                setWalletOpen((o) => !o);
              }}
              aria-label="Connected wallet"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4B475]/40 bg-[#D4B475]/12 px-2.5 py-1.5 font-mono text-xs font-medium text-[#EAD29E] transition hover:bg-[#D4B475]/20 sm:gap-2 sm:px-3"
            >
              <MetaMaskIcon className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              <span className="hidden sm:inline">
                {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
              </span>
              <ChevronDown className="hidden h-3 w-3 sm:inline" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Connect MetaMask"
              onClick={() => {
                setTelemetryOpen(false);
                const mm = wallet.wallets.find((w) => w.isMetaMask);
                if (mm && wallet.wallets.length === 1) {
                  void wallet.connect(mm);
                } else {
                  setWalletOpen((o) => !o);
                }
              }}
              disabled={wallet.connecting}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D4B475] p-2 text-xs font-semibold text-[#07080A] transition hover:bg-[#EAD29E] disabled:opacity-60 sm:px-3.5 sm:py-1.5"
            >
              <MetaMaskIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">
                {wallet.connecting ? 'Connecting…' : 'Connect MetaMask'}
              </span>
            </button>
          )}

          {/* MetaMask / EVM Wallet Connect Popover (when not connected) */}
          <AnimatePresence>
            {walletOpen && !wallet.address && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 top-12 z-50 w-76 rounded-2xl border border-white/[0.1] bg-[#0E1118]/95 p-4 shadow-2xl backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                  <span className="text-xs font-semibold text-[#F5F3EE]">
                    Connect Browser Wallet
                  </span>
                  <span className="font-mono text-[10px] text-[#34D399]">Non-Custodial</span>
                </div>

                <div className="mt-3 space-y-2">
                  {/* MetaMask Extension (always pinned first) */}
                  {(() => {
                    const mm = wallet.wallets.find((w) => w.isMetaMask);
                    return mm ? (
                      <button
                        type="button"
                        disabled={wallet.connecting}
                        onClick={async () => {
                          await wallet.connect(mm);
                          setWalletOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-[#D4B475]/40 bg-[#D4B475]/[0.09] px-3 py-2.5 text-left transition hover:bg-[#D4B475]/[0.16]"
                      >
                        <span className="flex items-center gap-2.5">
                          <MetaMaskIcon className="h-5 w-5" />
                          <span>
                            <span className="block text-xs font-semibold text-[#F5F3EE]">
                              MetaMask
                            </span>
                            <span className="block font-mono text-[10px] text-[#34D399]">
                              Extension Detected
                            </span>
                          </span>
                        </span>
                        <span className="rounded-full bg-[#D4B475]/20 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#EAD29E]">
                          Primary
                        </span>
                      </button>
                    ) : (
                      <a
                        href="https://metamask.io/download/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-between rounded-xl border border-[#D4B475]/35 bg-[#D4B475]/[0.07] px-3 py-2.5 text-left transition hover:bg-[#D4B475]/[0.14]"
                      >
                        <span className="flex items-center gap-2.5">
                          <MetaMaskIcon className="h-5 w-5" />
                          <span>
                            <span className="block text-xs font-semibold text-[#F5F3EE]">
                              Install MetaMask
                            </span>
                            <span className="block font-mono text-[10px] text-[#98A1B2]">
                              Chrome · Brave · Edge · Firefox
                            </span>
                          </span>
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#EAD29E]" />
                      </a>
                    );
                  })()}

                  {/* Other detected EIP-6963 browser extensions (if any) */}
                  {wallet.wallets
                    .filter((w) => !w.isMetaMask)
                    .map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        disabled={wallet.connecting}
                        onClick={async () => {
                          await wallet.connect(w);
                          setWalletOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-[#141720] px-3 py-2 text-left transition hover:border-white/20"
                      >
                        <span className="flex items-center gap-2.5">
                          {w.icon ? (
                            <img src={w.icon} alt="" className="h-5 w-5 rounded" />
                          ) : (
                            <span className="flex h-5 w-5 items-center justify-center rounded bg-white/10 font-mono text-[10px] text-[#F5F3EE]">
                              {w.name.slice(0, 1)}
                            </span>
                          )}
                          <span className="text-xs font-medium text-[#F5F3EE]">{w.name}</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#98A1B2]">Detected</span>
                      </button>
                    ))}
                </div>

                {wallet.error && (
                  <div className="mt-2.5 overflow-hidden break-words rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2 text-[11px] leading-relaxed text-[#FCA5A5]">
                    <p>{wallet.error}</p>
                  </div>
                )}

                <p className="mt-3 text-[11px] leading-relaxed text-[#98A1B2]">
                  Connects directly via EIP-6963 / MetaMask Extension. Funds stay 100% in your
                  Hyperliquid account.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Connected Wallet Popover */}
          <AnimatePresence>
            {walletOpen && wallet.address && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 top-12 z-50 w-76 rounded-2xl border border-white/[0.1] bg-[#0E1118]/95 p-4 shadow-2xl backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                  <div className="flex items-center gap-2">
                    <MetaMaskIcon className="h-4 w-4" />
                    <div>
                      <span className="block font-mono text-xs font-semibold text-[#F5F3EE]">
                        {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
                      </span>
                      <span className="block font-mono text-[10px] text-[#98A1B2]">
                        {wallet.activeWalletName ?? 'MetaMask'} ·{' '}
                        {formatChainLabel(wallet.chainIdHex)}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#34D399]/15 px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
                    <ShieldCheck className="h-3 w-3" />
                    {wallet.agentKey ? 'Session Ready' : 'Read-Only'}
                  </span>
                </div>

                <dl className="mt-3 space-y-2 font-mono text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#98A1B2]">HL Account Equity</dt>
                    <dd className="tabular-nums text-[#F5F3EE]">
                      {wallet.hlAccount ? fmtUsd(wallet.hlAccount.accountValueUsd) : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#98A1B2]">Open Positions</dt>
                    <dd className="tabular-nums text-[#EAD29E]">
                      {wallet.hlAccount ? wallet.hlAccount.positions.length : 0}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#98A1B2]">Elysium HYPE</dt>
                    <dd className="tabular-nums text-[#F5F3EE]">
                      {wallet.elysiumBalances.hypeBalance !== null
                        ? `${wallet.elysiumBalances.hypeBalance.toFixed(3)} HYPE`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#98A1B2]">Elysium kHYPE</dt>
                    <dd className="tabular-nums text-[#34D399]">
                      {wallet.elysiumBalances.kHypeBalance !== null
                        ? `${wallet.elysiumBalances.kHypeBalance.toFixed(3)} kHYPE`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                {wallet.error && (
                  <div className="mt-3 overflow-hidden break-words rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 p-2.5 text-[11px] leading-relaxed text-[#FCA5A5]">
                    <p>{wallet.error}</p>
                    {/deposit usdc/i.test(wallet.error) && (
                      <a
                        href="https://app.hyperliquid.xyz/trade"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#EAD29E] underline decoration-[#D4B475]/50 underline-offset-2 hover:text-[#FFF2D1]"
                      >
                        Deposit USDC on Hyperliquid
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3">
                  <button
                    type="button"
                    onClick={() => wallet.addElysiumChain()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#141720] py-2 font-mono text-[11px] text-[#F5F3EE] transition hover:border-[#D4B475]/45"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#34D399]" />
                    {wallet.chainIdHex === '0x1863d'
                      ? 'Elysium 99901 Active'
                      : 'Add / Switch Elysium 99901'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      wallet.disconnect();
                      setWalletOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] py-1.5 font-mono text-[11px] text-[#B8C0CE] transition hover:border-[#F87171]/40 hover:text-[#F87171]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Disconnect
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Elysium Telemetry Popover */}
          <AnimatePresence>
            {telemetryOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-white/[0.09] bg-[#0E1015]/95 p-4 shadow-2xl shadow-black/70 backdrop-blur-xl"
              >
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#34D399]" />
                    <span className="text-xs font-semibold tracking-wide text-[#F3F1EC]">
                      Elysium Mainnet Telemetry
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      telemetry.status === 'live'
                        ? 'bg-[#34D399]/15 text-[#34D399]'
                        : 'bg-[#F87171]/15 text-[#F87171]'
                    }`}
                  >
                    {telemetry.status === 'live' ? 'LIVE RPC' : 'DEGRADED'}
                  </span>
                </div>
                <dl className="space-y-2 font-mono text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">Chain ID</dt>
                    <dd className="tabular-nums text-[#F3F1EC]">
                      {telemetry.chainId ?? 99901} (Arbitrum Orbit)
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">Latest Block</dt>
                    <dd className="tabular-nums text-[#F3F1EC]">
                      {telemetry.blockNumber
                        ? `#${telemetry.blockNumber.toLocaleString('en-US')}`
                        : 'Connecting...'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">Block Cadence</dt>
                    <dd className="tabular-nums text-[#34D399]">
                      {telemetry.blockTimeMs ? `~${telemetry.blockTimeMs}ms / block` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">Gas Price</dt>
                    <dd className="tabular-nums text-[#F3F1EC]">
                      {telemetry.gasGwei !== null ? `${telemetry.gasGwei.toFixed(4)} gwei` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">Est. Rebalance Gas</dt>
                    <dd className="tabular-nums text-[#F3F1EC]">
                      {telemetry.estRebalanceHypeCost !== null
                        ? `${telemetry.estRebalanceHypeCost.toFixed(6)} HYPE`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-white/[0.06] pt-2">
                    <dt className="text-[#B8C0CE]">Elysium kHYPE Supply</dt>
                    <dd className="tabular-nums text-[#D4B475]">
                      {telemetry.elysiumKHypeSupply !== null
                        ? `${Math.round(telemetry.elysiumKHypeSupply).toLocaleString('en-US')} kHYPE`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#B8C0CE]">kHYPE / HYPE Rate</dt>
                    <dd className="tabular-nums text-[#F3F1EC]">
                      {telemetry.kHypeToHypeRate !== null
                        ? `${telemetry.kHypeToHypeRate.toFixed(5)} HYPE`
                        : 'Unavailable'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-[11px] leading-relaxed text-[#98A1B2]">
                  Direct JSON-RPC from <span className="font-mono text-[#B8C0CE]">rpc.elysium.kinetiq.xyz</span> &amp; HyperEVM StakingAccountant.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Trade.xyz-inspired 24/7 Live Market Tape */}
      <div className="thalys-tape-mask overflow-hidden border-t border-white/[0.05] bg-[#0A0C10]/90">
        <div className="animate-tape flex w-max items-center gap-2 py-1.5">
          {[...tapeItems, ...tapeItems].map((item, idx) => {
            const pct = item.ctx?.change24hPct;
            const pos = (pct ?? 0) >= 0;
            return (
              <button
                key={`${item.ticker}-${idx}`}
                type="button"
                onClick={() => onSelectTicker(item.ticker)}
                className="flex items-center gap-2 rounded-full border border-white/[0.05] bg-white/[0.02] px-2.5 py-0.5 font-mono text-[11px] transition hover:border-[#D4B475]/35 hover:bg-white/[0.05]"
              >
                <span className="font-semibold text-[#F3F1EC]">{item.ticker}</span>
                <span className="tabular-nums text-[#B8C0CE]">
                  {fmtPrice(item.ctx?.markPx)}
                </span>
                <span
                  className={`tabular-nums ${
                    pct === undefined
                      ? 'text-[#98A1B2]'
                      : pos
                        ? 'text-[#34D399]'
                        : 'text-[#F87171]'
                  }`}
                >
                  {pct !== undefined ? fmtSignedPct(pct, 2) : '…'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
