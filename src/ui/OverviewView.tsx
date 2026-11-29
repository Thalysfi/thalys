import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Cpu,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { ASSET_MAP, type AssetMarketCtx, type CandlePoint } from '../data/assets';
import type { ElysiumTelemetry } from '../data/elysium';
import { THALYS_LINKS } from '../data/links';
import { PRESET_BASKETS, type BasketDefinition } from '../data/presets';
import { buildSyntheticNav, computeBasketMetrics } from '../engine/quant';
import { AssetChip, BrandMark } from './BrandMark';
import { fmtCompactUsd, fmtPrice, fmtSignedPct } from './format';
import { Sparkline } from './NavChart';

interface OverviewViewProps {
  contexts: Record<string, AssetMarketCtx>;
  candles7d: Record<string, CandlePoint[]>;
  totalHip3EquityOiUsd: number;
  telemetry: ElysiumTelemetry;
  onOpenComposer: (preset?: BasketDefinition) => void;
  onOpenDiscover: () => void;
  onSelectAsset: (ticker: string) => void;
}

const PULSE_TICKERS = ['NVDA', 'ANT', 'SPCX', 'OAI', 'TSLA', 'SKHX', 'MU', 'HYPE'];

const FAQS = [
  {
    q: 'Where do the 24/7 stock, Pre-IPO AI, and Elysium numbers come from?',
    a: 'Every price, funding rate, open interest readout, and historical candle streams live in your browser from Hyperliquid HIP-3 venues (Trade.xyz & EntropyIO), HyperCore, Elysium Mainnet JSON-RPC (Chain ID 99901), and HyperEVM StakingAccountant. Zero mock data.',
  },
  {
    q: 'What is the difference between Long Exposure and Delta-Neutral Basis (1×)?',
    a: 'Long Exposure tracks the rebased directional performance of your stock & crypto basket (where positive perp funding is a carry cost). Delta-Neutral Basis models a 1× unlevered 50/50 split (50% Spot Long + 50% 1× Short Perp margin) designed to harvest positive perp funding as yield with near-zero directional delta—displaying honest Net Capital APY (0.5× gross funding) alongside unhedged underlying volatility.',
  },
  {
    q: 'Why build Thalys natively on Elysium (99901) by Kinetiq?',
    a: 'Elysium delivers ~100ms block times, native HYPE gas, bridged kHYPE liquidity, and direct EL1Read/EL1Write precompiles into HyperCore. That makes it the ideal settlement layer for V2 Smart Basket Vaults that programmatically rebalance multi-asset stock and crypto indices.',
  },
  {
    q: 'How does the Thalys token align with protocol growth?',
    a: 'Live multi-leg basket execution routes directly through Hyperliquid & HIP-3 Builder Codes (0.05% non-custodial builder fee paid in USDC to protocol treasury). Protocol revenue from live builder execution and upcoming V2 Elysium Smart Basket Vaults routes 50% to Thalys Buyback & Burn, 30% to Real Yield in kHYPE/USDC for staked holders, and 20% to Curator Bounties & Treasury—plus Verified Basket Curators earn a 20% fee share.',
  },
  {
    q: 'Is live basket execution non-custodial?',
    a: 'Yes—100% non-custodial. You can explore, backtest, and optimize without connecting a wallet. When you execute live, your main wallet signs a one-time ApproveAgent + ApproveBuilderFee authorization creating an ephemeral browser-only session signer that can place/close Hyperliquid & HIP-3 orders directly in your own account but can never withdraw or transfer your funds.',
  },
];

export function OverviewView({
  contexts,
  candles7d,
  totalHip3EquityOiUsd,
  telemetry,
  onOpenComposer,
  onOpenDiscover,
  onSelectAsset,
}: OverviewViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroIdx, setHeroIdx] = useState<number>(0);
  const [bustLoaded, setBustLoaded] = useState(true);

  const basketSnapshots = PRESET_BASKETS.map((b) => {
    const nav = buildSyntheticNav(b.constituents, candles7d, contexts, b.mode);
    const metrics = computeBasketMetrics(b.constituents, nav, contexts, b.mode, '7D');
    return { basket: b, nav, metrics };
  });

  const activeHero = basketSnapshots[heroIdx] ?? basketSnapshots[0];

  return (
    <div className="relative overflow-hidden">
      {/* Architectural ambient backdrop strictly behind the Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[780px] overflow-hidden"
      >
        {/* Crisp Swiss-Quant coordinate grid */}
        <div className="thalys-hero-grid absolute inset-0" />

        {/* Subtle breathing champagne-gold & Elysium-emerald studio lighting */}
        <div className="thalys-aurora-gold absolute -top-24 left-[14%] h-[420px] w-[560px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(212,180,117,0.16),rgba(212,180,117,0.03)_55%,transparent_75%)] blur-3xl" />
        <div className="thalys-aurora-emerald absolute top-16 right-[6%] h-[440px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(52,211,153,0.11),rgba(212,180,117,0.04)_52%,transparent_75%)] blur-3xl" />

        {/* Delicate hairline light pulses gliding along exact 56px grid axes */}
        <div className="absolute inset-x-0 top-[112px] h-px overflow-hidden">
          <div className="thalys-beam-x h-px w-64 bg-gradient-to-r from-transparent via-[#EAD29E]/65 to-transparent" />
        </div>
        <div className="absolute inset-x-0 top-[392px] h-px overflow-hidden">
          <div className="thalys-beam-x-delayed h-px w-56 bg-gradient-to-r from-transparent via-[#34D399]/50 to-transparent" />
        </div>
        <div className="absolute inset-y-0 left-[56%] hidden w-px overflow-hidden lg:block">
          <div className="thalys-beam-y h-48 w-px bg-gradient-to-b from-transparent via-[#D4B475]/50 to-transparent" />
        </div>

        {/* Faint slow-rotating classical geometric halo behind the marble sculpture */}
        <div className="thalys-orbit-ring absolute top-6 right-[8%] hidden h-[520px] w-[520px] rounded-full border border-dashed border-[#D4B475]/[0.11] lg:block">
          <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#EAD29E]/70 shadow-[0_0_12px_rgba(234,210,158,0.85)]" />
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#34D399]/60 shadow-[0_0_10px_rgba(52,211,153,0.75)]" />
        </div>

        {/* Bottom fade into obsidian canvas */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#07080A] to-transparent" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        {/* HERO SECTION */}
        <section className="relative grid items-center gap-12 pb-16 lg:grid-cols-12 lg:gap-10 lg:pb-24">
          {/* Left Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="lg:col-span-7"
          >
            <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#D4B475]/35 bg-[#D4B475]/[0.09] px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-[#EAD29E]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34D399] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
              </span>
              ELYSIUM 99901 · HYPERLIQUID HIP-3 · 24/7 MARKETS LIVE
            </div>

            <h1 className="font-serif text-[46px] leading-[1.01] tracking-[-0.015em] text-[#F5F3EE] sm:text-[64px] lg:text-[74px]">
              Compose 24/7 Wall Street{' '}
              <span className="bg-gradient-to-r from-[#F5E5BD] via-[#D4B475] to-[#E7CE98] bg-clip-text italic text-transparent">
                &amp; Pre-IPO AI
              </span>{' '}
              ETFs on Elysium.
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-[#C4CBD7] sm:text-[16px]">
              The institutional on-chain stock basket composer. Blend live US equities,
              Pre-IPO AI leaders (
              <span className="font-medium text-[#F5F3EE]">Anthropic, SpaceX, OpenAI</span>
              ), gold, and Elysium <span className="font-medium text-[#F5F3EE]">HYPE</span>
              —backtested on synchronized 24/7 candles and balanced by a deterministic quant
              optimizer.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenComposer(activeHero.basket)}
                className="group inline-flex items-center gap-2 rounded-full bg-[#D4B475] px-6 py-3 text-sm font-semibold text-[#07080A] shadow-[0_0_36px_rgba(212,180,117,0.28)] transition hover:bg-[#EAD29E]"
              >
                <span>Open ETF Composer</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={onOpenDiscover}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#10131A] px-6 py-3 text-sm font-medium text-[#F5F3EE] transition hover:border-[#D4B475]/45 hover:bg-[#161A24]"
              >
                <span>Discover Baskets</span>
              </button>
            </div>

            {/* 3 High-Contrast Institutional KPI Tiles */}
            <div className="mt-10 grid grid-cols-3 gap-3 sm:max-w-xl">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1016]/85 px-4 py-3.5 backdrop-blur-md">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#98A1B2]">
                  Live HIP-3 OI
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#F5F3EE] sm:text-2xl">
                  {totalHip3EquityOiUsd > 0 ? fmtCompactUsd(totalHip3EquityOiUsd) : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1016]/85 px-4 py-3.5 backdrop-blur-md">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#98A1B2]">
                  Elysium Block
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#34D399] sm:text-2xl">
                  {telemetry.blockTimeMs ? `~${telemetry.blockTimeMs}ms` : '~100ms'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D1016]/85 px-4 py-3.5 backdrop-blur-md">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#98A1B2]">
                  Elysium kHYPE
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#EAD29E] sm:text-2xl">
                  {telemetry.elysiumKHypeSupply
                    ? `${(telemetry.elysiumKHypeSupply / 1000).toFixed(1)}K`
                    : '—'}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Right: Museum-Grade Carrara Marble Apollo + Interactive Live Basket Switcher */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut', delay: 0.08 }}
            className="relative flex flex-col items-center justify-center lg:col-span-5"
          >
            <div className="relative mx-auto w-full max-w-[460px]">
              {/* Dramatic editorial golden-emerald rim aura */}
              <div className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle_at_45%_32%,rgba(212,180,117,0.2),transparent_58%),radial-gradient(circle_at_72%_68%,rgba(52,211,153,0.09),transparent_55%)] blur-2xl" />

              {/* Floating Live On-Chain Pill (top-right of sculpture) */}
              <div className="animate-float-slow pointer-events-none absolute right-2 top-4 z-20 hidden rounded-full border border-white/15 bg-[#0D1016]/90 px-3 py-1.5 font-mono text-[10px] text-[#E4E7EE] shadow-xl backdrop-blur-md sm:flex sm:items-center sm:gap-2">
                <Activity className="h-3 w-3 text-[#34D399]" />
                <span className="tabular-nums">
                  {telemetry.blockNumber
                    ? `BLK #${telemetry.blockNumber.toLocaleString('en-US')}`
                    : 'ELYSIUM 99901'}
                </span>
              </div>

              {/* Floating Live kHYPE Rate Pill (top-left of sculpture) */}
              {telemetry.kHypeToHypeRate !== null && (
                <div className="pointer-events-none absolute left-2 top-16 z-20 hidden rounded-full border border-[#D4B475]/30 bg-[#0D1016]/90 px-3 py-1.5 font-mono text-[10px] text-[#EAD29E] shadow-xl backdrop-blur-md sm:block">
                  1 kHYPE = {telemetry.kHypeToHypeRate.toFixed(4)} HYPE
                </div>
              )}

              {bustLoaded ? (
                <div className="relative overflow-hidden rounded-3xl">
                  <img
                    src="/hero-bust.jpg"
                    alt="Thalys Classical Greek Carrara Marble Sculpture"
                    onError={() => setBustLoaded(false)}
                    className="mx-auto aspect-square w-full object-cover"
                    style={{
                      maskImage:
                        'radial-gradient(ellipse 80% 80% at 50% 46%, black 56%, transparent 100%)',
                      WebkitMaskImage:
                        'radial-gradient(ellipse 80% 80% at 50% 46%, black 56%, transparent 100%)',
                    }}
                  />
                </div>
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded-3xl border border-white/[0.08] bg-[#0B0D12]">
                  <BrandMark size={140} />
                </div>
              )}

              {/* Interactive Live Basket Switcher Card */}
              <div className="relative z-20 -mt-14 w-full rounded-2xl border border-white/[0.12] bg-[#0D1016]/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:-mt-20">
                {/* Preset Switcher Tabs inside Hero Card */}
                <div className="mb-3 flex items-center justify-between gap-1.5 border-b border-white/[0.07] pb-2.5">
                  <div className="flex flex-wrap gap-1">
                    {basketSnapshots.map((snap, idx) => (
                      <button
                        key={snap.basket.id}
                        type="button"
                        onClick={() => setHeroIdx(idx)}
                        className={`rounded-md px-2 py-1 font-mono text-[10px] font-medium transition ${
                          heroIdx === idx
                            ? 'bg-[#D4B475] text-[#07080A]'
                            : 'bg-white/[0.05] text-[#B4BCCB] hover:bg-white/[0.1] hover:text-[#F5F3EE]'
                        }`}
                      >
                        {snap.basket.ticker}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-[#34D399]">LIVE 7D</span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F5F3EE]">
                      {activeHero.basket.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#A4ADBE]">
                      {activeHero.basket.mode === 'basis'
                        ? `Net 1× Carry ${fmtSignedPct(activeHero.metrics.netCarryApyPct, 1)} APY`
                        : `OI ${fmtCompactUsd(activeHero.metrics.totalUnderlyingOiUsd)}`}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-sm font-semibold tabular-nums text-[#F5F3EE]">
                      NAV {activeHero.metrics.latestNav.toFixed(2)}
                    </p>
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        activeHero.metrics.periodReturnPct >= 0
                          ? 'text-[#34D399]'
                          : 'text-[#F87171]'
                      }`}
                    >
                      {fmtSignedPct(activeHero.metrics.periodReturnPct)} (7D)
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center -space-x-1">
                    {activeHero.basket.constituents.slice(0, 5).map((c) => (
                      <AssetChip key={c.ticker} ticker={c.ticker} size="sm" />
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <Sparkline
                      values={activeHero.nav.series.map((p) => p.nav)}
                      color={activeHero.basket.mode === 'basis' ? '#D4B475' : undefined}
                      width={78}
                      height={24}
                    />
                    <button
                      type="button"
                      onClick={() => onOpenComposer(activeHero.basket)}
                      className="rounded-lg border border-[#D4B475]/45 bg-[#D4B475]/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#EAD29E] transition hover:bg-[#D4B475] hover:text-[#07080A]"
                    >
                      Edit →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* LIVE 24/7 WALL STREET & PRE-IPO AI MARKET PULSE MATRIX */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="border-t border-white/[0.08] py-14"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4B475]">
                <TrendingUp className="h-3.5 w-3.5" />
                Live 24/7 Equity &amp; Pre-IPO Feed
              </p>
              <h2 className="mt-1.5 font-serif text-3xl text-[#F5F3EE] sm:text-4xl">
                Click Any Market to Add to Your ETF
              </h2>
            </div>
            <p className="font-mono text-xs text-[#98A1B2]">
              22 live HIP-3 &amp; HyperCore feeds · Wall Street never closes
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
            {PULSE_TICKERS.map((ticker) => {
              const meta = ASSET_MAP[ticker];
              const ctx = contexts[ticker];
              const pos = (ctx?.change24hPct ?? 0) >= 0;
              return (
                <button
                  key={ticker}
                  type="button"
                  onClick={() => onSelectAsset(ticker)}
                  className="group rounded-2xl border border-white/[0.08] bg-[#0E1118] p-4 text-left transition hover:border-[#D4B475]/45 hover:bg-[#141823]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AssetChip ticker={ticker} size="sm" />
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#F5F3EE] group-hover:text-[#EAD29E]">
                          {ticker}
                        </p>
                        <p className="text-[11px] text-[#98A1B2]">{meta?.name}</p>
                      </div>
                    </div>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#B4BCCB]">
                      {meta?.category === 'Pre-IPO AI' ? 'PRE-IPO' : meta?.venue}
                    </span>
                  </div>

                  <div className="mt-3.5 flex items-baseline justify-between font-mono">
                    <span className="text-sm font-semibold tabular-nums text-[#F5F3EE]">
                      {fmtPrice(ctx?.markPx)}
                    </span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        pos ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {ctx ? fmtSignedPct(ctx.change24hPct) : '…'}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2 font-mono text-[10px]">
                    <span className="text-[#98A1B2]">
                      OI {fmtCompactUsd(ctx?.openInterestUsd)}
                    </span>
                    <span className="text-[#D4B475]">
                      {ctx ? `${fmtSignedPct(ctx.annualizedFundingPct, 1)} F` : '—'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* CURATED BASKETS STRIP */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="border-t border-white/[0.08] py-16"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4B475]">
                Curated Index Folios
              </p>
              <h2 className="mt-2 font-serif text-3xl text-[#F5F3EE] sm:text-4xl">
                Live 24/7 Equity &amp; Basis Baskets
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#C4CBD7] transition hover:text-[#EAD29E]"
            >
              View full discovery table <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {basketSnapshots.map(({ basket, nav, metrics }) => {
              const isBasis = basket.mode === 'basis';
              const headlineVal = isBasis
                ? `${fmtSignedPct(metrics.netCarryApyPct, 1)} APY`
                : fmtSignedPct(metrics.periodReturnPct, 2);
              const positive = isBasis
                ? metrics.netCarryApyPct >= 0
                : metrics.periodReturnPct >= 0;

              return (
                <motion.button
                  key={basket.id}
                  type="button"
                  whileHover={{ y: -3 }}
                  onClick={() => onOpenComposer(basket)}
                  className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0E1118] p-5 text-left transition hover:border-[#D4B475]/45 hover:bg-[#141823]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#EAD29E]">
                        {basket.ticker}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                          isBasis
                            ? 'bg-[#D4B475]/18 text-[#EAD29E]'
                            : 'bg-white/[0.08] text-[#C4CBD7]'
                        }`}
                      >
                        {isBasis ? '1× Basis Carry' : 'Long Index'}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-[15px] font-semibold text-[#F5F3EE] group-hover:text-[#EAD29E]">
                      {basket.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#B4BCCB]">
                      {basket.narrative}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-white/[0.07] pt-4">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#98A1B2]">
                          {isBasis ? 'Net 1× Capital APY' : '7D Live Return'}
                        </p>
                        <p
                          className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                            positive ? 'text-[#34D399]' : 'text-[#F87171]'
                          }`}
                        >
                          {headlineVal}
                        </p>
                      </div>
                      <Sparkline
                        values={nav.series.map((p) => p.nav)}
                        color={isBasis ? '#D4B475' : undefined}
                        width={76}
                        height={24}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex -space-x-1">
                        {basket.constituents.slice(0, 4).map((c) => (
                          <AssetChip key={c.ticker} ticker={c.ticker} size="sm" />
                        ))}
                        {basket.constituents.length > 4 && (
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-[#141720] font-mono text-[9px] text-[#C4CBD7] ring-2 ring-[#0E1118]">
                            +{basket.constituents.length - 4}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-medium text-[#B4BCCB] transition group-hover:text-[#F5F3EE]">
                        Compose →
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        {/* ARCHITECTURE V1 -> V2 */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="border-t border-white/[0.08] py-16"
        >
          <div className="mb-10 max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4B475]">
              System Architecture
            </p>
            <h2 className="mt-2 font-serif text-3xl text-[#F5F3EE] sm:text-4xl">
              Live Utility Today. Native Elysium Vaults Next.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                step: '01',
                icon: Zap,
                badge: 'LIVE V1',
                title: '24/7 HIP-3 & HyperCore Feed',
                desc: 'Direct keyless ingestion of 22 live US stocks, Pre-IPO AI labs (ANT, SPCX, OAI), gold, and HyperCore crypto with aligned 24H/7D/30D candles.',
              },
              {
                step: '02',
                icon: Cpu,
                badge: 'LIVE V1',
                title: 'Deterministic Quant Optimizer',
                desc: 'Zero hallucination math: Risk-Parity, Momentum, and mode-aware Carry Max with honest 1× unlevered basis accounting and shareable URL codecs.',
              },
              {
                step: '03',
                icon: ShieldCheck,
                badge: 'V2 ROADMAP',
                title: 'Elysium EL1Read / EL1Write Vaults',
                desc: 'Non-custodial Smart Basket Vaults on Elysium (99901) executing atomic 100ms multi-asset rebalances directly against HyperCore liquidity.',
              },
            ].map((card) => (
              <div
                key={card.step}
                className="rounded-2xl border border-white/[0.08] bg-[#0E1118] p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#151923] text-[#EAD29E]">
                    <card.icon className="h-4 w-4" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium ${
                      card.badge === 'LIVE V1'
                        ? 'bg-[#34D399]/15 text-[#34D399]'
                        : 'bg-[#D4B475]/18 text-[#EAD29E]'
                    }`}
                  >
                    {card.badge}
                  </span>
                </div>
                <p className="mt-5 font-mono text-[11px] font-medium text-[#98A1B2]">
                  LAYER {card.step}
                </p>
                <h3 className="mt-1 text-base font-semibold text-[#F5F3EE]">{card.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#B4BCCB]">{card.desc}</p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* THALYS HOLDER REWARDS (2 CONFIRMED PILLARS) */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="border-t border-white/[0.08] py-16"
        >
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4B475]">
                Thalys Holder Alignment · Ascend Launchpad
              </p>
              <h2 className="mt-2 font-serif text-3xl text-[#F5F3EE] sm:text-4xl">
                Protocol-Fee Flywheel, Not Empty Emissions.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B4BCCB]">
                Aligned with Kinetiq and Ascend: transparent V2 vault micro-fees (0.15%
                rebalance · 0.50% annual streaming) routed programmatically. No guaranteed APY
                claims—pure real protocol revenue.
              </p>
            </div>
            <a
              href={THALYS_LINKS.launchpadUrl}
              target="_blank"
              rel="noreferrer"
              title={THALYS_LINKS.tokenContractAddress}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4B475]/45 bg-[#D4B475]/14 px-4 py-1.5 font-mono text-[11px] font-medium text-[#EAD29E] transition hover:bg-[#D4B475]/22"
            >
              <span>
                CA: {THALYS_LINKS.tokenContractAddress.slice(0, 6)}…
                {THALYS_LINKS.tokenContractAddress.slice(-4)}
              </span>
              <span className="text-[#98A1B2]">·</span>
              <span className="text-[#34D399]">Live on Ascend / GMGN</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Pillar 1 */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#0E1118] p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4B475]/15 text-[#EAD29E]">
                    <Flame className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#EAD29E]">
                      Pillar 01 · V2 Vault Flywheel
                    </p>
                    <h3 className="text-base font-semibold text-[#F5F3EE]">
                      Real-Fee Buyback &amp; Staked Yield
                    </h3>
                  </div>
                </div>
                <span className="font-mono text-xs font-medium text-[#C4CBD7]">50 / 30 / 20</span>
              </div>

              <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="w-1/2 bg-[#D4B475]" title="50% Buyback & Burn Thalys" />
                <div className="w-[30%] bg-[#34D399]" title="30% Staker Real Yield (kHYPE / USDC)" />
                <div className="w-[20%] bg-[#94A3B8]" title="20% Curator Bounties & Treasury" />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/[0.07] bg-[#090B0F] p-3.5">
                  <p className="font-mono text-lg font-semibold text-[#EAD29E]">50%</p>
                  <p className="mt-1 text-xs font-semibold text-[#F5F3EE]">Buyback &amp; Burn</p>
                  <p className="mt-0.5 text-xs text-[#B4BCCB]">
                    Open-market Thalys buyback &amp; permanent burn.
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#090B0F] p-3.5">
                  <p className="font-mono text-lg font-semibold text-[#34D399]">30%</p>
                  <p className="mt-1 text-xs font-semibold text-[#F5F3EE]">Staker Real Yield</p>
                  <p className="mt-0.5 text-xs text-[#B4BCCB]">
                    Distributed in kHYPE / USDC—zero token inflation.
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#090B0F] p-3.5">
                  <p className="font-mono text-lg font-semibold text-[#F5F3EE]">20%</p>
                  <p className="mt-1 text-xs font-semibold text-[#F5F3EE]">Curators &amp; Treasury</p>
                  <p className="mt-0.5 text-xs text-[#B4BCCB]">
                    Top basket bounties &amp; protocol security audits.
                  </p>
                </div>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#0E1118] p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#34D399]/15 text-[#34D399]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#34D399]">
                        Pillar 02 · Curator Economy
                      </p>
                      <h3 className="text-base font-semibold text-[#F5F3EE]">
                        Verified Basket Curator Revenue Share
                      </h3>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#34D399]/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#34D399]">
                    20% Fee Share
                  </span>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#C4CBD7]">
                  Thalys holders unlock Verified Curator status to publish custom equity &amp;
                  crypto baskets into the public Discover directory. Whenever traders allocate
                  into your published basket in V2 vaults,{' '}
                  <span className="font-medium text-[#F5F3EE]">
                    20% of that vault&apos;s protocol fees
                  </span>{' '}
                  stream directly to you as the index author.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090B0F] px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-[#C4CBD7]">
                  <Layers className="h-4 w-4 text-[#EAD29E]" />
                  <span>Start designing &amp; sharing your flagship index today in V1.</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenComposer(PRESET_BASKETS[0])}
                  className="font-mono text-xs font-semibold text-[#EAD29E] transition hover:text-[#F5F3EE]"
                >
                  Draft a Basket →
                </button>
              </div>
            </div>
          </div>
        </motion.section>

        {/* FAQ ACCORDION */}
        <section className="border-t border-white/[0.08] py-16">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4B475]">
                Methodology &amp; Trust
              </p>
              <h2 className="mt-2 font-serif text-3xl text-[#F5F3EE]">
                Frequently Asked Questions
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B4BCCB]">
                Transparent answers on live HIP-3 pricing, 1× Delta-Neutral Basis math, and
                Elysium 99901 settlement.
              </p>
            </div>

            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#0E1118] lg:col-span-8">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-[#F5F3EE] transition hover:text-[#EAD29E]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#B4BCCB] transition-transform ${
                          open ? 'rotate-180 text-[#EAD29E]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="px-5 pb-4 text-[13px] leading-relaxed text-[#C4CBD7]">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-8 text-xs text-[#98A1B2]">
          <div className="flex items-center gap-2.5">
            <BrandMark size={22} />
            <span className="font-mono font-semibold uppercase tracking-[0.2em] text-[#F5F3EE]">
              Thalys
            </span>
            <span>· Built for Elysium Mainnet (99901)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
            <a
              href={THALYS_LINKS.launchpadUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#EAD29E] hover:text-[#F5F3EE]"
            >
              Ascend / GMGN ($THAL) <ArrowUpRight className="h-3 w-3" />
            </a>
            <a
              href={THALYS_LINKS.twitterUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#C4CBD7] hover:text-[#F5F3EE]"
            >
              X / Twitter
            </a>
            <a
              href={THALYS_LINKS.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#C4CBD7] hover:text-[#F5F3EE]"
            >
              Telegram
            </a>
            <a
              href={THALYS_LINKS.elysiumExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#C4CBD7] hover:text-[#F5F3EE]"
            >
              Elysium Explorer
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
