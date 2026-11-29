import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Cpu,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ASSET_MAP, type AssetMarketCtx, type CandlePoint } from '../data/assets';
import type { ElysiumTelemetry } from '../data/elysium';
import { THALYS_LINKS } from '../data/links';
import { PRESET_BASKETS, type BasketDefinition } from '../data/presets';
import { buildSyntheticNav, computeBasketMetrics } from '../engine/quant';
import { AssetChip, BrandMark } from './BrandMark';
import { fmtCompactUsd, fmtSignedPct } from './format';
import { Sparkline } from './NavChart';

interface OverviewViewProps {
  contexts: Record<string, AssetMarketCtx>;
  candles7d: Record<string, CandlePoint[]>;
  totalHip3EquityOiUsd: number;
  telemetry: ElysiumTelemetry;
  onOpenComposer: (preset?: BasketDefinition) => void;
  onOpenDiscover: () => void;
}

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
    a: 'Elysium delivers ~100ms block times, native $HYPE gas, bridged kHYPE liquidity, and direct EL1Read/EL1Write precompiles into HyperCore. That makes it the ideal settlement layer for V2 Smart Basket Vaults that programmatically rebalance multi-asset stock and crypto indices.',
  },
  {
    q: 'How does the Thalys token align with protocol growth?',
    a: 'V1 is an open, non-custodial composer and quant simulator live from day one. In V2 Smart Basket Vaults, transparent micro-fees (0.15% rebalance, 0.50% annual streaming) route 50% to Thalys Buyback & Burn, 30% to Real Yield in kHYPE/USDC for staked Thalys holders, and 20% to Curator Bounties & Treasury—plus Verified Basket Curators earn a 20% fee share on vaults they publish.',
  },
  {
    q: 'Does V1 custody funds or require connecting a wallet?',
    a: 'No. V1 is completely non-custodial and permissionless—you can compose, live-backtest, optimize, share via URL, and export rebalance blueprints immediately without signing any transaction. Wallet connection and audited Smart Basket Vaults ship in V2.',
  },
];

export function OverviewView({
  contexts,
  candles7d,
  totalHip3EquityOiUsd,
  telemetry,
  onOpenComposer,
  onOpenDiscover,
}: OverviewViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [bustLoaded, setBustLoaded] = useState(true);

  const basketSnapshots = PRESET_BASKETS.map((b) => {
    const nav = buildSyntheticNav(b.constituents, candles7d, contexts, b.mode);
    const metrics = computeBasketMetrics(b.constituents, nav, contexts, b.mode, '7D');
    return { basket: b, nav, metrics };
  });

  const flagship = basketSnapshots[0];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      {/* HERO SECTION */}
      <section className="relative grid items-center gap-10 pb-20 lg:grid-cols-12 lg:gap-8 lg:pb-28">
        {/* Left Editorial Copy */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="lg:col-span-7"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#D4B475]/25 bg-[#D4B475]/[0.07] px-3 py-1 font-mono text-[11px] text-[#D4B475]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
            ELYSIUM 99901 · HYPERLIQUID HIP-3 · MONTRA LAUNCHPAD
          </div>

          <h1 className="font-serif text-[44px] leading-[1.03] tracking-[-0.015em] text-[#F3F1EC] sm:text-[62px] lg:text-[72px]">
            Compose 24/7 Wall Street{' '}
            <span className="italic text-[#D4B475]">&amp; Pre-IPO AI</span> ETFs on
            Elysium.
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-[#949BA8] sm:text-base">
            The institutional on-chain stock basket composer. Combine live US equities,
            Pre-IPO AI labs (<span className="text-[#F3F1EC]">Anthropic, SpaceX, OpenAI</span>),
            gold, and Elysium <span className="text-[#F3F1EC]">HYPE</span>—backtested on
            real 24/7 candles and balanced by a deterministic quant optimizer.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenComposer(PRESET_BASKETS[0])}
              className="group inline-flex items-center gap-2 rounded-full bg-[#D4B475] px-6 py-3 text-sm font-semibold text-[#07080A] shadow-[0_0_30px_rgba(212,180,117,0.22)] transition hover:bg-[#E7CE98]"
            >
              <span>Open ETF Composer</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#0E1015] px-6 py-3 text-sm font-medium text-[#F3F1EC] transition hover:border-white/25 hover:bg-[#141720]"
            >
              <span>Discover Baskets</span>
            </button>
          </div>

          {/* 3 Live Institutional KPIs */}
          <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/[0.07] pt-6 sm:max-w-lg">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6673]">
                Live HIP-3 OI
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F3F1EC] sm:text-xl">
                {totalHip3EquityOiUsd > 0 ? fmtCompactUsd(totalHip3EquityOiUsd) : '—'}
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6673]">
                Elysium Speed
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#34D399] sm:text-xl">
                {telemetry.blockTimeMs ? `~${telemetry.blockTimeMs}ms` : '~100ms'}
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5F6673]">
                Elysium kHYPE
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#D4B475] sm:text-xl">
                {telemetry.elysiumKHypeSupply
                  ? `${(telemetry.elysiumKHypeSupply / 1000).toFixed(1)}K`
                  : '—'}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Right Bespoke Greek Marble Bust + Live Flagship Preview Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.08 }}
          className="relative flex flex-col items-center justify-center lg:col-span-5"
        >
          <div className="relative mx-auto w-full max-w-[440px]">
            {/* Subtle ambient gold/emerald aura behind marble bust */}
            <div className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle_at_35%_40%,rgba(212,180,117,0.14),transparent_55%),radial-gradient(circle_at_70%_60%,rgba(52,211,153,0.10),transparent_55%)] blur-2xl" />

            {bustLoaded ? (
              <div className="relative overflow-hidden rounded-3xl">
                <img
                  src="/hero-bust.jpg"
                  alt="Thalys Classical Greek Obsidian Marble Sculpture"
                  onError={() => setBustLoaded(false)}
                  className="mx-auto aspect-square w-full object-cover"
                  style={{
                    maskImage:
                      'radial-gradient(ellipse 78% 78% at 50% 48%, black 58%, transparent 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 78% 78% at 50% 48%, black 58%, transparent 100%)',
                  }}
                />
              </div>
            ) : (
              /* Approved editorial Greek column architectural SVG fallback */
              <div className="flex aspect-square w-full items-center justify-center rounded-3xl border border-white/[0.06] bg-[#0B0D12]">
                <BrandMark size={140} />
              </div>
            )}

            {/* Floating Live Flagship ETF Snapshot Card */}
            <motion.button
              type="button"
              onClick={() => onOpenComposer(flagship.basket)}
              whileHover={{ y: -2 }}
              className="relative -mt-12 w-full rounded-2xl border border-white/[0.1] bg-[#0E1015]/90 p-4 text-left shadow-2xl shadow-black/80 backdrop-blur-xl transition hover:border-[#D4B475]/40 sm:-mt-16"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#D4B475]">
                      {flagship.basket.ticker}
                    </span>
                    <span className="rounded bg-[#34D399]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#34D399]">
                      LIVE 7D
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#F3F1EC]">
                    {flagship.basket.name}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-sm font-semibold tabular-nums text-[#F3F1EC]">
                    NAV {flagship.metrics.latestNav.toFixed(2)}
                  </p>
                  <p
                    className={`text-xs tabular-nums ${
                      flagship.metrics.periodReturnPct >= 0
                        ? 'text-[#34D399]'
                        : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(flagship.metrics.periodReturnPct)} (7D)
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <div className="flex items-center -space-x-1.5">
                  {flagship.basket.constituents.map((c) => (
                    <AssetChip key={c.ticker} ticker={c.ticker} size="sm" />
                  ))}
                  <span className="pl-3 font-mono text-[10px] text-[#949BA8]">
                    NVDA · ANT · OAI · MU · SKHX
                  </span>
                </div>
                <Sparkline
                  values={flagship.nav.series.map((p) => p.nav)}
                  width={74}
                  height={22}
                />
              </div>
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* CURATED BASKETS STRIP */}
      <section className="border-t border-white/[0.06] py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4B475]">
              Curated Index Folios
            </p>
            <h2 className="mt-2 font-serif text-3xl text-[#F3F1EC] sm:text-4xl">
              Live 24/7 Equity &amp; Basis Baskets
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenDiscover}
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#949BA8] transition hover:text-[#D4B475]"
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
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#0E1015] p-5 text-left transition hover:border-[#D4B475]/35 hover:bg-[#12151D]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#D4B475]">
                      {basket.ticker}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        isBasis
                          ? 'bg-[#D4B475]/15 text-[#D4B475]'
                          : 'bg-white/[0.06] text-[#949BA8]'
                      }`}
                    >
                      {isBasis ? '1× Basis Carry' : 'Long Index'}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-[15px] font-semibold text-[#F3F1EC] group-hover:text-[#D4B475]">
                    {basket.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#949BA8]">
                    {basket.narrative}
                  </p>
                </div>

                <div className="mt-5 border-t border-white/[0.06] pt-4">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-[#5F6673]">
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
                    <div className="flex -space-x-1.5">
                      {basket.constituents.slice(0, 4).map((c) => (
                        <AssetChip key={c.ticker} ticker={c.ticker} size="sm" />
                      ))}
                      {basket.constituents.length > 4 && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-[#141720] font-mono text-[9px] text-[#949BA8]">
                          +{basket.constituents.length - 4}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#949BA8] transition group-hover:text-[#F3F1EC]">
                      Compose →
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* ARCHITECTURE V1 -> V2 */}
      <section className="border-t border-white/[0.06] py-16">
        <div className="mb-10 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4B475]">
            System Architecture
          </p>
          <h2 className="mt-2 font-serif text-3xl text-[#F3F1EC] sm:text-4xl">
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
              className="rounded-2xl border border-white/[0.07] bg-[#0E1015] p-6"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-[#141720] text-[#D4B475]">
                  <card.icon className="h-4 w-4" />
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                    card.badge === 'LIVE V1'
                      ? 'bg-[#34D399]/12 text-[#34D399]'
                      : 'bg-[#D4B475]/12 text-[#D4B475]'
                  }`}
                >
                  {card.badge}
                </span>
              </div>
              <p className="mt-5 font-mono text-[11px] text-[#5F6673]">LAYER {card.step}</p>
              <h3 className="mt-1 text-base font-semibold text-[#F3F1EC]">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#949BA8]">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* THALYS HOLDER REWARDS (2 CONFIRMED PILLARS) */}
      <section className="border-t border-white/[0.06] py-16">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4B475]">
              Thalys Holder Alignment · Montra Launchpad
            </p>
            <h2 className="mt-2 font-serif text-3xl text-[#F3F1EC] sm:text-4xl">
              Protocol-Fee Flywheel, Not Empty Emissions.
            </h2>
            <p className="mt-2 text-sm text-[#949BA8]">
              Aligned with Kinetiq and Montra: transparent V2 vault
              micro-fees (0.15% rebalance · 0.50% annual streaming) routed programmatically.
              No guaranteed APY claims—pure real protocol revenue.
            </p>
          </div>
          <span className="rounded-full border border-[#D4B475]/30 bg-[#D4B475]/10 px-3 py-1 font-mono text-[11px] text-[#D4B475]">
            {THALYS_LINKS.tokenContractAddress}
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Pillar 1 */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4B475]/12 text-[#D4B475]">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#D4B475]">
                    Pillar 01 · V2 Vault Flywheel
                  </p>
                  <h3 className="text-base font-semibold text-[#F3F1EC]">
                    Real-Fee Buyback &amp; Staked Yield
                  </h3>
                </div>
              </div>
              <span className="font-mono text-[11px] text-[#949BA8]">50 / 30 / 20</span>
            </div>

            {/* Proportional Bar */}
            <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/[0.05]">
              <div className="w-1/2 bg-[#D4B475]" title="50% Buyback & Burn Thalys" />
              <div className="w-[30%] bg-[#34D399]" title="30% Staked Real Yield (kHYPE / USDC)" />
              <div className="w-[20%] bg-[#64748B]" title="20% Curator Bounties & Treasury" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3.5">
                <p className="font-mono text-lg font-semibold text-[#D4B475]">50%</p>
                <p className="mt-1 text-xs font-medium text-[#F3F1EC]">Buyback &amp; Burn</p>
                <p className="mt-0.5 text-[11px] text-[#949BA8]">
                  Open-market Thalys buyback &amp; permanent burn.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3.5">
                <p className="font-mono text-lg font-semibold text-[#34D399]">30%</p>
                <p className="mt-1 text-xs font-medium text-[#F3F1EC]">Staker Real Yield</p>
                <p className="mt-0.5 text-[11px] text-[#949BA8]">
                  Distributed in kHYPE / USDC—zero token inflation.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3.5">
                <p className="font-mono text-lg font-semibold text-[#F3F1EC]">20%</p>
                <p className="mt-1 text-xs font-medium text-[#F3F1EC]">Curators &amp; Treasury</p>
                <p className="mt-0.5 text-[11px] text-[#949BA8]">
                  Top basket bounties &amp; protocol security audits.
                </p>
              </div>
            </div>
          </div>

          {/* Pillar 2 */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0E1015] p-6">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#34D399]/12 text-[#34D399]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#34D399]">
                      Pillar 02 · Curator Economy
                    </p>
                    <h3 className="text-base font-semibold text-[#F3F1EC]">
                      Verified Basket Curator Revenue Share
                    </h3>
                  </div>
                </div>
                <span className="rounded-full bg-[#34D399]/12 px-2.5 py-0.5 font-mono text-[11px] text-[#34D399]">
                  20% Fee Share
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#949BA8]">
                Thalys holders unlock Verified Curator status to publish custom equity &amp;
                crypto baskets into the public Discover directory. Whenever traders allocate
                into your published basket in V2 vaults, <span className="text-[#F3F1EC]">20% of that vault&apos;s protocol fees</span> stream
                directly to you as the index author.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#090B0F] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#949BA8]">
                <Layers className="h-4 w-4 text-[#D4B475]" />
                <span>Start designing &amp; sharing your flagship index today in V1.</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenComposer(PRESET_BASKETS[0])}
                className="font-mono text-xs font-medium text-[#D4B475] transition hover:text-[#E7CE98]"
              >
                Draft a Basket →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* INDEX COOP-INSPIRED FAQ ACCORDION */}
      <section className="border-t border-white/[0.06] py-16">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4B475]">
              Methodology &amp; Trust
            </p>
            <h2 className="mt-2 font-serif text-3xl text-[#F3F1EC]">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#949BA8]">
              Transparent answers on live HIP-3 pricing, 1× Delta-Neutral Basis math, and
              Elysium 99901 settlement.
            </p>
          </div>

          <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-[#0E1015] lg:col-span-8">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-[#F3F1EC] transition hover:text-[#D4B475]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#949BA8] transition-transform ${
                        open ? 'rotate-180 text-[#D4B475]' : ''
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
                        <p className="px-5 pb-4 text-xs leading-relaxed text-[#949BA8]">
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
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-8 text-xs text-[#5F6673]">
        <div className="flex items-center gap-2.5">
          <BrandMark size={22} />
          <span className="font-mono uppercase tracking-[0.2em] text-[#F3F1EC]">
            Thalys
          </span>
          <span>· Built for Elysium Mainnet (99901)</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
          <a
            href={THALYS_LINKS.montraLaunchpadUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#D4B475] hover:text-[#E7CE98]"
          >
            Montra Launchpad <ArrowUpRight className="h-3 w-3" />
          </a>
          <a
            href={THALYS_LINKS.twitterUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#949BA8] hover:text-[#F3F1EC]"
          >
            X / Twitter
          </a>
          <a
            href={THALYS_LINKS.telegramUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#949BA8] hover:text-[#F3F1EC]"
          >
            Telegram
          </a>
          <a
            href={THALYS_LINKS.elysiumExplorerUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#949BA8] hover:text-[#F3F1EC]"
          >
            Elysium Explorer
          </a>
        </div>
      </footer>
    </div>
  );
}

// Re-export ASSET_MAP usage helper if needed
export { ASSET_MAP };
