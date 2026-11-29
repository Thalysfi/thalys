import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Flame,
  Grid3X3,
  Plus,
  Radar,
  Shield,
  Sparkles,
} from 'lucide-react';
import type {
  AssetCategory,
  AssetMarketCtx,
  CandlePoint,
  Timeframe,
} from '../data/assets';
import type { BasketDefinition } from '../data/presets';
import {
  buildTopCarryBasketConstituents,
  computeCorrelationMatrix,
  findBestHedge,
  rankYieldRadar,
  runFactorStressTest,
  type RadarSignal,
  type RadarSortKey,
} from '../engine/analytics';
import { AssetChip } from './BrandMark';
import { fmtCompactUsd, fmtPrice, fmtSignedPct, fmtUsd } from './format';

interface QuantLabViewProps {
  contexts: Record<string, AssetMarketCtx>;
  candlesByTimeframe: Record<Timeframe, Record<string, CandlePoint[]>>;
  loadingCandles: boolean;
  ensureCandles: (tickers: string[], timeframe: Timeframe) => Promise<void>;
  activeBasket: BasketDefinition;
  onOpenComposer: (basket?: BasketDefinition) => void;
  onAddTickerToBasket: (ticker: string) => void;
}

const MATRIX_TICKERS = ['NVDA', 'ANT', 'SPCX', 'OAI', 'TSLA', 'SP500', 'GOLD', 'HYPE', 'BTC'];

const CATEGORY_FILTERS: Array<AssetCategory | 'All'> = [
  'All',
  'Pre-IPO AI',
  'US Tech & Semis',
  'Crypto Equities',
  'Indices & Macro',
  'Crypto & Elysium',
];

const STRESS_PRESETS: Array<{ label: string; factor: string; shock: number }> = [
  { label: 'BTC -20%', factor: 'BTC', shock: -20 },
  { label: 'S&P 500 -10%', factor: 'SP500', shock: -10 },
  { label: 'NVDA -15%', factor: 'NVDA', shock: -15 },
  { label: 'AI Rally +15%', factor: 'NVDA', shock: 15 },
];

function signalBadgeClass(signal: RadarSignal): string {
  if (signal === 'High Carry') {
    return 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]';
  }
  if (signal === 'Crowded Long') {
    return 'border-[#D4B475]/40 bg-[#D4B475]/14 text-[#EAD29E]';
  }
  if (signal === 'Short Squeeze Risk') {
    return 'border-[#F87171]/35 bg-[#F87171]/12 text-[#FCA5A5]';
  }
  return 'border-white/[0.08] bg-white/[0.03] text-[#98A1B2]';
}

function corrCellStyle(val: number | null, isDiag: boolean): string {
  if (isDiag) return 'bg-white/[0.06] text-[#98A1B2]';
  if (val === null) return 'bg-[#090B0F] text-[#647082]';
  if (val >= 0.7) return 'bg-[#34D399]/28 text-[#D1FAE5]';
  if (val >= 0.4) return 'bg-[#34D399]/15 text-[#6EE7B7]';
  if (val >= 0.15) return 'bg-[#D4B475]/12 text-[#EAD29E]';
  if (val > -0.15) return 'bg-[#12151E] text-[#B8C0CE]';
  if (val > -0.45) return 'bg-[#F87171]/14 text-[#FCA5A5]';
  return 'bg-[#F87171]/28 text-[#FEE2E2]';
}

export function QuantLabView({
  contexts,
  candlesByTimeframe,
  loadingCandles,
  ensureCandles,
  activeBasket,
  onOpenComposer,
  onAddTickerToBasket,
}: QuantLabViewProps) {
  const [category, setCategory] = useState<AssetCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<RadarSortKey>('netBasisApy');
  const [matrixTf, setMatrixTf] = useState<'7D' | '30D'>('7D');
  const [hoveredPair, setHoveredPair] = useState<{ a: string; b: string } | null>(null);
  const [factorTicker, setFactorTicker] = useState<string>('BTC');
  const [shockPct, setShockPct] = useState<number>(-20);
  const [stressCapitalUsd, setStressCapitalUsd] = useState<number>(10_000);

  // Lazily load synchronized candles for the 9-asset matrix + active basket constituents
  const neededTickers = useMemo(() => {
    const set = new Set<string>(MATRIX_TICKERS);
    for (const c of activeBasket.constituents) set.add(c.ticker);
    return [...set];
  }, [activeBasket.constituents]);

  useEffect(() => {
    void ensureCandles(neededTickers, matrixTf);
  }, [neededTickers, matrixTf, ensureCandles]);

  const candles = candlesByTimeframe[matrixTf] ?? {};

  const allRadar = useMemo(
    () => rankYieldRadar(contexts, { category: 'All', sortBy: 'netBasisApy' }),
    [contexts],
  );

  const filteredRadar = useMemo(
    () => rankYieldRadar(contexts, { category, sortBy }),
    [contexts, category, sortBy],
  );

  const topYieldRow = allRadar[0] ?? null;
  const alertCount = useMemo(
    () => allRadar.filter((r) => r.signal === 'Crowded Long' || r.signal === 'Short Squeeze Risk').length,
    [allRadar],
  );

  const corrResult = useMemo(
    () => computeCorrelationMatrix(MATRIX_TICKERS, candles),
    [candles],
  );

  const stress = useMemo(
    () =>
      runFactorStressTest({
        constituents: activeBasket.constituents,
        mode: activeBasket.mode,
        factorTicker,
        shockPct,
        capitalUsd: stressCapitalUsd,
        candles,
      }),
    [activeBasket.constituents, activeBasket.mode, factorTicker, shockPct, stressCapitalUsd, candles],
  );

  const bestHedge = useMemo(
    () =>
      findBestHedge({
        constituents: activeBasket.constituents,
        candidateTickers: MATRIX_TICKERS,
        candles,
        contexts,
      }),
    [activeBasket.constituents, candles, contexts],
  );

  function handleLaunchTopCarry() {
    const constituents = buildTopCarryBasketConstituents(contexts, 4);
    onOpenComposer({
      id: `carry-radar-${Date.now()}`,
      name: 'Live Top Carry Radar',
      ticker: 'CARRY-1X',
      mode: 'basis',
      narrative:
        'Dynamically assembled from the highest live 1× Delta-Neutral Basis yield markets on Hyperliquid HIP-3 & HyperCore.',
      tags: ['Yield Radar', '1× Basis'],
      constituents,
      isCustom: true,
    });
  }

  const hoveredCorr =
    hoveredPair ? corrResult.matrix[hoveredPair.a]?.[hoveredPair.b] ?? null : null;
  const hoveredSamples =
    hoveredPair ? corrResult.sampleCounts[hoveredPair.a]?.[hoveredPair.b] ?? 0 : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-6"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#34D399]/30 bg-[#34D399]/[0.08] px-3 py-1 font-mono text-[10px] tracking-wider text-[#34D399] uppercase">
            <Radar className="h-3 w-3" />
            Free Institutional Intelligence · Zero Deposit Required
          </div>
          <h1 className="mt-3 font-serif text-4xl text-[#F5F3EE] sm:text-5xl">
            24/7 Quant Lab
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#B8C0CE]">
            Live funding &amp; basis yield radar, cross-asset Wall Street × Pre-IPO AI correlation
            matrix, and empirical Beta crash stress-testing—computed live from synchronized
            Hyperliquid HIP-3 candles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLaunchTopCarry}
          className="inline-flex items-center gap-2 rounded-full bg-[#D4B475] px-5 py-2.5 text-xs font-semibold text-[#07080A] shadow-[0_0_24px_rgba(212,180,117,0.22)] transition hover:bg-[#EAD29E]"
        >
          <Flame className="h-3.5 w-3.5" />
          Compose Top Carry Basket
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </motion.div>

      {/* Top Live Intelligence KPI Strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#98A1B2]">
            Top Live 1× Basis Yield
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-[#34D399]">
              {topYieldRow ? `${fmtSignedPct(topYieldRow.netBasisApyPct, 1)} APY` : 'Syncing…'}
            </span>
            {topYieldRow && (
              <span className="font-mono text-xs text-[#F5F3EE]">
                {topYieldRow.ticker} · {topYieldRow.venue}
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#98A1B2]">
            Honest 50/50 unlevered split (0.5× gross funding)
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#98A1B2]">
            Crowded / Squeeze Signals
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-semibold tabular-nums text-[#EAD29E]">
              {alertCount} Markets
            </span>
            <span className="font-mono text-xs text-[#B8C0CE]">
              of {allRadar.length || 22} live
            </span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#98A1B2]">
            Funding &ge; +35% APY (crowded) or &le; -15% (squeeze)
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#98A1B2]">
            Best Diversifier for {activeBasket.ticker}
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-xl font-semibold text-[#F5F3EE]">
              {bestHedge ? bestHedge.ticker : loadingCandles ? 'Computing…' : '—'}
            </span>
            {bestHedge && (
              <span className="font-mono text-xs tabular-nums text-[#34D399]">
                &rho; = {bestHedge.correlationToBasket.toFixed(2)}
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-[10px] text-[#98A1B2]">
            Lowest empirical correlation across {matrixTf} candles
          </p>
        </div>
      </div>

      {/* SECTION 1: LIVE 24/7 FUNDING & BASIS YIELD RADAR */}
      <section className="mt-8 rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#F5F3EE]">
              <Activity className="h-4 w-4 text-[#D4B475]" />
              Live 24/7 Funding &amp; Basis Yield Radar
            </h2>
            <p className="mt-0.5 text-xs text-[#98A1B2]">
              Real-time annualized perp funding and 1× Delta-Neutral Basis yield across 22
              Hyperliquid HIP-3 &amp; HyperCore markets.
            </p>
          </div>

          {/* Sort Controls */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <span className="mr-1 text-[#98A1B2]">SORT:</span>
            {(
              [
                { id: 'netBasisApy' as RadarSortKey, label: '1× Basis APY' },
                { id: 'oi' as RadarSortKey, label: 'Open Interest' },
                { id: 'change24h' as RadarSortKey, label: '24H Move' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`rounded-lg border px-2.5 py-1 transition ${
                  sortBy === opt.id
                    ? 'border-[#D4B475]/55 bg-[#D4B475]/15 text-[#EAD29E]'
                    : 'border-white/[0.07] bg-[#090B0F] text-[#B8C0CE] hover:text-[#F5F3EE]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                category === cat
                  ? 'border-[#F5F3EE]/35 bg-[#F5F3EE] font-semibold text-[#07080A]'
                  : 'border-white/[0.08] bg-[#090B0F] text-[#B8C0CE] hover:text-[#F5F3EE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Radar Table */}
        <div className="mt-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-[#090B0F]">
          <table className="w-full min-w-[720px] text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-wider text-[#98A1B2]">
                <th className="px-4 py-3">Market</th>
                <th className="px-3 py-3 text-right">Mark Px</th>
                <th className="px-3 py-3 text-right">24H</th>
                <th className="px-3 py-3 text-right">Gross Funding</th>
                <th className="px-3 py-3 text-right">1× Net Basis APY</th>
                <th className="px-3 py-3 text-right">Open Interest</th>
                <th className="px-3 py-3">Signal</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredRadar.map((row) => (
                <tr key={row.ticker} className="transition hover:bg-white/[0.025]">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <AssetChip ticker={row.ticker} size="sm" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#F5F3EE]">{row.ticker}</span>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] uppercase text-[#98A1B2]">
                            {row.venue}
                          </span>
                        </div>
                        <span className="font-sans text-[11px] text-[#98A1B2]">{row.name}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[#F5F3EE]">
                    {fmtPrice(row.markPx)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums ${
                      row.change24hPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(row.change24hPct, 2)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums ${
                      row.grossFundingApyPct >= 0 ? 'text-[#EAD29E]' : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(row.grossFundingApyPct, 1)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-semibold tabular-nums ${
                      row.netBasisApyPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(row.netBasisApyPct, 1)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[#B8C0CE]">
                    {fmtCompactUsd(row.openInterestUsd)}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${signalBadgeClass(
                        row.signal,
                      )}`}
                    >
                      {row.signal}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onAddTickerToBasket(row.ticker)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#141720] px-2.5 py-1 text-[11px] text-[#F5F3EE] transition hover:border-[#D4B475]/55 hover:text-[#EAD29E]"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 2: CORRELATION MATRIX + INTERACTIVE CRASH STRESS-TEST */}
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left (7 cols): Live Cross-Asset Correlation Heatmap */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F5F3EE]">
                <Grid3X3 className="h-4 w-4 text-[#D4B475]" />
                Cross-Asset Correlation Matrix (&rho;)
              </h2>
              <p className="mt-0.5 text-xs text-[#98A1B2]">
                Live Pearson correlation across US equities, Pre-IPO AI, gold, and crypto.
              </p>
            </div>

            <div className="flex items-center rounded-xl border border-white/[0.08] bg-[#090B0F] p-0.5 font-mono text-[11px]">
              {(['7D', '30D'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setMatrixTf(tf)}
                  className={`rounded-lg px-3 py-1 transition ${
                    matrixTf === tf
                      ? 'bg-[#D4B475] font-semibold text-[#07080A]'
                      : 'text-[#B8C0CE] hover:text-[#F5F3EE]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-separate border-spacing-1 font-mono text-[11px]">
              <thead>
                <tr>
                  <th className="p-1 text-left text-[10px] text-[#98A1B2]">ASSET</th>
                  {MATRIX_TICKERS.map((t) => (
                    <th key={t} className="p-1 text-center text-[10px] font-semibold text-[#B8C0CE]">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX_TICKERS.map((rowT) => (
                  <tr key={rowT}>
                    <td className="pr-2 font-semibold text-[#F5F3EE]">{rowT}</td>
                    {MATRIX_TICKERS.map((colT) => {
                      const val = corrResult.matrix[rowT]?.[colT] ?? null;
                      const isDiag = rowT === colT;
                      const isHovered =
                        hoveredPair &&
                        ((hoveredPair.a === rowT && hoveredPair.b === colT) ||
                          (hoveredPair.a === colT && hoveredPair.b === rowT));
                      return (
                        <td key={colT} className="p-0">
                          <button
                            type="button"
                            onMouseEnter={() => setHoveredPair({ a: rowT, b: colT })}
                            onFocus={() => setHoveredPair({ a: rowT, b: colT })}
                            className={`flex h-9 w-full items-center justify-center rounded-md tabular-nums transition ${corrCellStyle(
                              val,
                              isDiag,
                            )} ${isHovered ? 'ring-1 ring-[#EAD29E]' : ''}`}
                          >
                            {val !== null ? val.toFixed(2) : '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Readout & Legend */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#090B0F] px-3.5 py-2.5 font-mono text-[11px]">
            {hoveredPair ? (
              <span className="text-[#F5F3EE]">
                <strong className="text-[#EAD29E]">
                  {hoveredPair.a} &times; {hoveredPair.b}
                </strong>{' '}
                &rarr; &rho; = {hoveredCorr !== null ? hoveredCorr.toFixed(3) : 'N/A'}{' '}
                <span className="text-[#98A1B2]">
                  ({hoveredSamples} aligned {matrixTf === '7D' ? '4h' : '1d'} returns)
                </span>
              </span>
            ) : (
              <span className="text-[#98A1B2]">
                Hover or tap any cell to inspect exact pairwise correlation &amp; sample depth.
              </span>
            )}
            <div className="flex items-center gap-2 text-[10px]">
              <span className="text-[#FCA5A5]">-1.0 Inverse</span>
              <span className="text-[#98A1B2]">0.0 Uncorr</span>
              <span className="text-[#6EE7B7]">+1.0 Sync</span>
            </div>
          </div>
        </div>

        {/* Right (5 cols): Interactive Crash Stress-Test & Best Hedge */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F5F3EE]">
                <AlertTriangle className="h-4 w-4 text-[#EAD29E]" />
                Crash Stress-Test Lab
              </h2>
              <span className="rounded-full border border-white/[0.08] bg-[#090B0F] px-2.5 py-0.5 font-mono text-[10px] text-[#EAD29E]">
                {activeBasket.ticker}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#98A1B2]">
              Simulate macro shocks on your active basket (
              <span className="text-[#F5F3EE]">{activeBasket.name}</span>) using live {matrixTf}{' '}
              empirical Beta (&beta;).
            </p>

            {/* Quick Scenario Presets */}
            <div className="mt-4 grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              {STRESS_PRESETS.map((p) => {
                const active = factorTicker === p.factor && shockPct === p.shock;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setFactorTicker(p.factor);
                      setShockPct(p.shock);
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-[#D4B475]/55 bg-[#D4B475]/15 text-[#EAD29E]'
                        : 'border-white/[0.07] bg-[#090B0F] text-[#B8C0CE] hover:text-[#F5F3EE]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Factor + Custom Shock Slider */}
            <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#090B0F] p-3.5">
              <div className="flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#98A1B2]">Factor:</span>
                  {(['BTC', 'SP500', 'NVDA'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFactorTicker(f)}
                      className={`rounded px-2 py-0.5 text-[11px] transition ${
                        factorTicker === f
                          ? 'bg-[#D4B475]/20 font-semibold text-[#EAD29E]'
                          : 'text-[#98A1B2] hover:text-[#F5F3EE]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <span
                  className={`font-semibold tabular-nums ${
                    shockPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                  }`}
                >
                  {fmtSignedPct(shockPct, 0)}
                </span>
              </div>

              <input
                type="range"
                min={-40}
                max={25}
                step={1}
                aria-label="Macro shock percentage"
                value={shockPct}
                style={
                  {
                    '--slider-pct': `${((shockPct + 40) / 65) * 100}%`,
                  } as React.CSSProperties
                }
                onChange={(e) => setShockPct(Number(e.target.value))}
                className="thalys-slider mt-3 w-full"
              />

              <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[11px]">
                <span className="text-[#98A1B2]">Portfolio Size</span>
                <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0E1015] px-2 py-1">
                  <span className="text-[#98A1B2]">$</span>
                  <input
                    type="number"
                    min={25}
                    step={1000}
                    aria-label="Stress test portfolio USD"
                    value={stressCapitalUsd}
                    onChange={(e) => setStressCapitalUsd(Math.max(0, Number(e.target.value)))}
                    className="w-20 bg-transparent text-right tabular-nums text-[#F5F3EE] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Stress Outcome KPIs */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-white/[0.07] bg-[#090B0F] p-3">
                <p className="font-mono text-[10px] uppercase text-[#98A1B2]">
                  Est. Basket Impact
                </p>
                <p
                  className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                    stress.estimatedImpactPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                  }`}
                >
                  {fmtSignedPct(stress.estimatedImpactPct, 1)}
                </p>
                <p className="font-mono text-[11px] tabular-nums text-[#B8C0CE]">
                  {stress.estimatedPnlUsd >= 0 ? '+' : '-'}
                  {fmtUsd(Math.abs(stress.estimatedPnlUsd))}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#090B0F] p-3">
                <p className="font-mono text-[10px] uppercase text-[#98A1B2]">
                  Portfolio Beta (&beta;)
                </p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#EAD29E]">
                  {stress.portfolioBeta !== null ? `${stress.portfolioBeta.toFixed(2)}×` : '—'}
                </p>
                <p className="font-mono text-[11px] text-[#98A1B2]">
                  {activeBasket.mode === 'basis'
                    ? '1× Hedged Delta ≈ 0'
                    : `vs. ${factorTicker} (${matrixTf})`}
                </p>
              </div>
            </div>

            {/* Per-leg breakdown */}
            <div className="mt-3 space-y-1.5 rounded-xl border border-white/[0.06] bg-[#090B0F] p-3 font-mono text-[11px]">
              {stress.legs.map((leg) => (
                <div key={leg.ticker} className="flex items-center justify-between gap-2">
                  <span className="text-[#F5F3EE]">
                    {leg.ticker}{' '}
                    <span className="text-[#98A1B2]">
                      ({leg.weightPct.toFixed(0)}% · &beta;{' '}
                      {leg.beta !== null ? leg.beta.toFixed(2) : '—'})
                    </span>
                  </span>
                  <span
                    className={`tabular-nums ${
                      leg.estimatedMovePct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(leg.estimatedMovePct, 1)}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3 text-[10px] leading-relaxed text-[#98A1B2]">
              Empirical Beta Stress Estimate (linear factor model over {matrixTf} aligned returns).
              Extreme crisis correlations can exceed historical norms.
            </p>
          </div>

          {/* Best Low-Correlation Hedge Card */}
          <div className="rounded-2xl border border-[#34D399]/25 bg-[#34D399]/[0.05] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F5F3EE]">
                <Shield className="h-4 w-4 text-[#34D399]" />
                Recommended Hedge Diversifier
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#34D399]">
                <Sparkles className="h-3 w-3" /> Live Quant
              </span>
            </div>

            {bestHedge ? (
              <>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090B0F] p-3">
                  <div className="flex items-center gap-2.5">
                    <AssetChip ticker={bestHedge.ticker} />
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#F5F3EE]">
                        {bestHedge.ticker}{' '}
                        <span className="font-normal text-[#98A1B2]">· {bestHedge.name}</span>
                      </p>
                      <p className="font-mono text-[10px] text-[#34D399]">
                        Correlation to {activeBasket.ticker}: &rho; ={' '}
                        {bestHedge.correlationToBasket.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddTickerToBasket(bestHedge.ticker)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#34D399] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#07080A] transition hover:bg-[#6EE7B7]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Hedge
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-[#98A1B2]">
                Loading synchronized candles to identify the lowest-correlation hedge…
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
