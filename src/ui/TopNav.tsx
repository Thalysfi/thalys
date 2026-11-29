import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, ChevronDown, LogOut, PlusCircle, ShieldCheck, Wallet } from 'lucide-react';
import { ASSET_MAP, TAPE_TICKERS, type AssetMarketCtx } from '../data/assets';
import type { ElysiumTelemetry } from '../data/elysium';
import type { WalletState } from '../hooks/useWallet';
import { BrandMark } from './BrandMark';
import { fmtPrice, fmtSignedPct, fmtUsd } from './format';

export type AppView = 'overview' | 'discover' | 'composer';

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
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <BrandMark size={30} />
          <span className="font-sans text-[15px] font-semibold tracking-[0.2em] text-[#F3F1EC] uppercase">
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
                className={`relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:px-4 sm:text-[13px] ${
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
              className="hidden items-center gap-2 rounded-full border border-[#D4B475]/40 bg-[#D4B475]/12 px-3.5 py-1.5 font-mono text-xs font-medium text-[#EAD29E] transition hover:bg-[#D4B475]/20 sm:inline-flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              <span>
                {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
              </span>
              <ChevronDown className="h-3 w-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => wallet.connect()}
              disabled={wallet.connecting}
              className="hidden items-center gap-1.5 rounded-full bg-[#D4B475] px-4 py-1.5 text-xs font-semibold text-[#07080A] transition hover:bg-[#EAD29E] disabled:opacity-60 sm:inline-flex"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{wallet.connecting ? 'Connecting…' : 'Connect Wallet'}</span>
            </button>
          )}

          {/* Connected Wallet Popover */}
          <AnimatePresence>
            {walletOpen && wallet.address && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-white/[0.1] bg-[#0E1118]/95 p-4 shadow-2xl backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                  <span className="font-mono text-xs font-semibold text-[#F5F3EE]">
                    {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
                  </span>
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

                <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3">
                  <button
                    type="button"
                    onClick={() => wallet.addElysiumChain()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#141720] py-2 font-mono text-[11px] text-[#F5F3EE] transition hover:border-[#D4B475]/45"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#34D399]" />
                    Add / Switch Elysium 99901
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
      <div className="overflow-hidden border-t border-white/[0.05] bg-[#0A0C10]/90">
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
