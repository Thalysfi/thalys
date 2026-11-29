import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Bookmark,
  Check,
  ChevronDown,
  Cpu,
  Download,
  Equal,
  Plus,
  Scale,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  ASSET_MAP,
  type AssetMarketCtx,
  type BasketMode,
  type CandlePoint,
  type Timeframe,
} from '../data/assets';
import type { ElysiumTelemetry } from '../data/elysium';
import { submitClosePositionOrder, type LivePosition } from '../data/hyperliquidExec';
import { THALYS_LINKS } from '../data/links';
import { PRESET_BASKETS, type BasketConstituent, type BasketDefinition } from '../data/presets';
import { buildBlueprintJson, encodeBasketState } from '../engine/codec';
import { buildClosePositionOrder } from '../engine/execution';
import { optimizeWeights, type OptimizerStrategy } from '../engine/optimizer';
import {
  buildBenchmarkSeries,
  buildCapitalPlan,
  buildSyntheticNav,
  computeBasketMetrics,
} from '../engine/quant';
import type { WalletState } from '../hooks/useWallet';
import { AddAssetModal } from './AddAssetModal';
import { AssetChip } from './BrandMark';
import { ExecuteBasketModal } from './ExecuteBasketModal';
import { fmtCompactUsd, fmtPct, fmtPrice, fmtSignedPct, fmtUsd } from './format';
import { NavChart } from './NavChart';

interface ComposerViewProps {
  basket: BasketDefinition;
  onChangeBasket: (next: BasketDefinition) => void;
  contexts: Record<string, AssetMarketCtx>;
  candlesByTimeframe: Record<Timeframe, Record<string, CandlePoint[]>>;
  loadingCandles: boolean;
  ensureCandles: (tickers: string[], timeframe: Timeframe) => Promise<void>;
  telemetry: ElysiumTelemetry;
  onSaveBasket: (basket: BasketDefinition) => void;
  wallet: WalletState;
}

type BenchmarkOpt = 'none' | 'SP500' | 'BTC';
type TableTab = 'exposure' | 'funding';

export function ComposerView({
  basket,
  onChangeBasket,
  contexts,
  candlesByTimeframe,
  loadingCandles,
  ensureCandles,
  telemetry,
  onSaveBasket,
  wallet,
}: ComposerViewProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('7D');
  const [benchmark, setBenchmark] = useState<BenchmarkOpt>('SP500');
  const [tableTab, setTableTab] = useState<TableTab>('exposure');
  const [capitalUsd, setCapitalUsd] = useState<number>(10_000);
  const [showLegs, setShowLegs] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [execModalOpen, setExecModalOpen] = useState(false);
  const [closingCoin, setClosingCoin] = useState<string | null>(null);
  const [lastStrategy, setLastStrategy] = useState<OptimizerStrategy | null>(null);
  const [rationale, setRationale] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const activeTickersKey = basket.constituents.map((c) => c.ticker).join(',');

  // Ensure candles exist for all active constituents + benchmark on selected timeframe
  useEffect(() => {
    const needed = basket.constituents.map((c) => c.ticker);
    if (benchmark !== 'none') needed.push(benchmark);
    ensureCandles(needed, timeframe);
  }, [activeTickersKey, timeframe, benchmark, ensureCandles]);

  const candles = candlesByTimeframe[timeframe] ?? {};

  const navResult = useMemo(
    () => buildSyntheticNav(basket.constituents, candles, contexts, basket.mode),
    [basket.constituents, candles, contexts, basket.mode],
  );

  const metrics = useMemo(
    () => computeBasketMetrics(basket.constituents, navResult, contexts, basket.mode, timeframe),
    [basket.constituents, navResult, contexts, basket.mode, timeframe],
  );

  const benchmarkSeries = useMemo(() => {
    if (benchmark === 'none' || basket.mode === 'basis') return [];
    const targetTs = navResult.series.map((p) => p.t);
    return buildBenchmarkSeries(candles[benchmark], targetTs);
  }, [benchmark, basket.mode, candles, navResult.series]);

  const capitalPlan = useMemo(
    () => buildCapitalPlan(capitalUsd, basket.constituents, contexts, basket.mode),
    [capitalUsd, basket.constituents, contexts, basket.mode],
  );

  const rawWeightSum = basket.constituents.reduce((s, c) => s + c.weight, 0);
  const daysInWindow = timeframe === '24H' ? 1 : timeframe === '7D' ? 7 : 30;
  const projectedPeriodPnlUsd =
    basket.mode === 'basis'
      ? capitalUsd * (metrics.netCarryApyPct / 100) * (daysInWindow / 365)
      : capitalUsd * (metrics.periodReturnPct / 100);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }

  function updateWeight(ticker: string, value: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    onChangeBasket({
      ...basket,
      constituents: basket.constituents.map((c) =>
        c.ticker === ticker ? { ...c, weight: clamped } : c,
      ),
    });
  }

  function handleNormalize() {
    const sum = basket.constituents.reduce((s, c) => s + c.weight, 0);
    if (sum <= 0) {
      handleEqualWeight();
      return;
    }
    const floats = basket.constituents.map((c) => (c.weight / sum) * 100);
    const floors = floats.map((f) => Math.floor(f));
    let rem = 100 - floors.reduce((a, b) => a + b, 0);
    const order = floats
      .map((f, i) => ({ i, frac: f - floors[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (const o of order) {
      if (rem <= 0) break;
      floors[o.i] += 1;
      rem -= 1;
    }
    onChangeBasket({
      ...basket,
      constituents: basket.constituents.map((c, idx) => ({ ...c, weight: floors[idx] })),
    });
  }

  function handleEqualWeight() {
    const n = basket.constituents.length;
    if (n === 0) return;
    const base = Math.floor(100 / n);
    const rem = 100 - base * n;
    onChangeBasket({
      ...basket,
      constituents: basket.constituents.map((c, idx) => ({
        ...c,
        weight: base + (idx < rem ? 1 : 0),
      })),
    });
    setLastStrategy(null);
    setRationale([]);
  }

  function handleToggleTicker(ticker: string) {
    const exists = basket.constituents.some((c) => c.ticker === ticker);
    let nextConstituents: BasketConstituent[];
    if (exists) {
      if (basket.constituents.length <= 2) return;
      nextConstituents = basket.constituents.filter((c) => c.ticker !== ticker);
    } else {
      if (basket.constituents.length >= 10) return;
      nextConstituents = [...basket.constituents, { ticker, weight: 15 }];
    }
    // Cleanly rebalance to 100
    const sum = nextConstituents.reduce((s, c) => s + c.weight, 0) || 1;
    const normalized = nextConstituents.map((c) => ({
      ...c,
      weight: Math.round((c.weight / sum) * 100),
    }));
    const diff = 100 - normalized.reduce((s, c) => s + c.weight, 0);
    if (normalized.length > 0) normalized[0].weight = Math.max(0, normalized[0].weight + diff);
    onChangeBasket({ ...basket, constituents: normalized });
    setLastStrategy(null);
    setRationale([]);
  }

  function handleOptimize(strategy: OptimizerStrategy) {
    const res = optimizeWeights(
      basket.constituents,
      candles,
      contexts,
      strategy,
      basket.mode,
      timeframe,
    );
    onChangeBasket({ ...basket, constituents: res.constituents });
    setLastStrategy(strategy);
    setRationale(res.rationale);
  }

  function handleCopyShareUrl() {
    const encoded = encodeBasketState({
      name: basket.name,
      ticker: basket.ticker,
      mode: basket.mode,
      constituents: basket.constituents,
    });
    const url = `${window.location.origin}${window.location.pathname}?b=${encoded}`;
    window.history.replaceState(null, '', `?b=${encoded}`);
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Shareable Basket URL copied to clipboard');
  }

  function handleSaveLocal() {
    const saved: BasketDefinition = {
      ...basket,
      id: basket.isCustom ? basket.id : `custom-${Date.now()}`,
      isCustom: true,
      tags: ['Custom', basket.mode === 'basis' ? '1× Basis' : 'Long Index'],
    };
    onSaveBasket(saved);
    showToast(`Saved ${saved.ticker} to Discover`);
  }

  function handleExportJson() {
    const json = buildBlueprintJson({
      name: basket.name,
      ticker: basket.ticker,
      mode: basket.mode,
      capitalUsd,
      plan: capitalPlan,
      netCarryApyPct: metrics.netCarryApyPct,
      elysiumBlock: telemetry.blockNumber,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${basket.ticker.replace(/[^a-zA-Z0-9-_]/g, '').toLowerCase() || 'thalys-basket'}-blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Rebalance Blueprint JSON exported');
  }

  async function handleClosePosition(pos: LivePosition) {
    if (!wallet.agentKey) {
      const ok = await wallet.authorizeSession();
      if (!ok) return;
    }
    const meta = wallet.execMeta[pos.ticker];
    const markPx = contexts[pos.ticker]?.markPx ?? pos.entryPx;
    if (!meta || !markPx || !wallet.agentKey) {
      showToast(`Missing live market metadata for ${pos.ticker}`);
      return;
    }
    setClosingCoin(pos.coin);
    try {
      const order = buildClosePositionOrder({
        coin: pos.coin,
        szi: pos.szi,
        markPx,
        meta,
      });
      const builderAddr = THALYS_LINKS.hyperliquidBuilderAddress;
      const builder = /^0x[a-fA-F0-9]{40}$/.test(builderAddr)
        ? {
            b: builderAddr.toLowerCase() as `0x${string}`,
            f: THALYS_LINKS.hyperliquidBuilderFeeTenthsBps,
          }
        : undefined;
      const msg = await submitClosePositionOrder(wallet.agentKey, order, builder);
      showToast(`${pos.ticker}: ${msg}`);
      await wallet.refreshAccount();
    } catch (e) {
      showToast(e instanceof Error ? e.message : `Failed to close ${pos.ticker}`);
    } finally {
      setClosingCoin(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6"
    >
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border border-[#D4B475]/40 bg-[#0E1015]/95 px-4 py-2.5 font-mono text-xs text-[#F3F1EC] shadow-2xl backdrop-blur-xl">
          <Check className="h-3.5 w-3.5 text-[#34D399]" />
          {toast}
        </div>
      )}

      {/* Quick Preset Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#98A1B2]">
            Presets:
          </span>
          {PRESET_BASKETS.map((p) => {
            const active = basket.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onChangeBasket(p);
                  setLastStrategy(null);
                  setRationale([]);
                }}
                className={`rounded-full px-3 py-1 font-mono text-[11px] transition ${
                  active
                    ? 'border border-[#D4B475]/50 bg-[#D4B475]/15 text-[#D4B475]'
                    : 'border border-white/[0.07] bg-[#0E1015] text-[#B8C0CE] hover:text-[#F3F1EC]'
                }`}
              >
                {p.ticker}
              </button>
            );
          })}
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0E1015] p-1">
          {(
            [
              { id: 'long' as BasketMode, label: 'Long Exposure' },
              { id: 'basis' as BasketMode, label: 'Delta-Neutral Basis (1×)' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onChangeBasket({ ...basket, mode: m.id });
                setLastStrategy(null);
                setRationale([]);
              }}
              className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-medium transition ${
                basket.mode === m.id
                  ? m.id === 'basis'
                    ? 'bg-[#D4B475] text-[#07080A]'
                    : 'bg-[#F3F1EC] text-[#07080A]'
                  : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-Column Institutional Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (65% -> 8 cols): Identity, Chart, Constituents */}
        <div className="space-y-5 lg:col-span-8">
          {/* Identity + Chart Card */}
          <div className="rounded-2xl border border-white/[0.07] bg-[#0E1015] p-5">
            {/* Editable Identity + Readout */}
            <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-[200px] flex-1">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Basket Ticker"
                    value={basket.ticker}
                    maxLength={12}
                    onChange={(e) =>
                      onChangeBasket({ ...basket, ticker: e.target.value.toUpperCase() })
                    }
                    className="w-28 rounded-lg border border-white/[0.08] bg-[#090B0F] px-2 py-0.5 font-mono text-xs font-semibold text-[#D4B475] focus:border-[#D4B475]/50 focus:outline-none"
                  />
                  <span className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-[#B8C0CE]">
                    {basket.constituents.length} Assets
                  </span>
                </div>
                <input
                  type="text"
                  aria-label="Basket Name"
                  value={basket.name}
                  maxLength={28}
                  onChange={(e) => onChangeBasket({ ...basket, name: e.target.value })}
                  className="mt-2 w-full bg-transparent text-xl font-semibold text-[#F3F1EC] focus:outline-none sm:text-2xl"
                />
              </div>

              <div className="text-left font-mono sm:text-right">
                <div className="flex items-baseline gap-2 sm:justify-end">
                  <span className="text-2xl font-semibold tabular-nums text-[#F3F1EC]">
                    {metrics.latestNav.toFixed(2)}
                  </span>
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      metrics.periodReturnPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                    }`}
                  >
                    {fmtSignedPct(metrics.periodReturnPct)} ({timeframe})
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#B8C0CE]">
                  {basket.mode === 'basis'
                    ? `Net 1× Capital APY ${fmtSignedPct(metrics.netCarryApyPct, 1)} · Gross ${fmtSignedPct(metrics.grossFundingApyPct, 1)}`
                    : `Net Funding Carry ${fmtSignedPct(metrics.netCarryApyPct, 1)} APY`}
                </p>
              </div>
            </div>

            {/* Chart Controls: Timeframe + Benchmark */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-white/[0.07] bg-[#090B0F] p-0.5 font-mono text-[11px]">
                {(['24H', '7D', '30D'] as Timeframe[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      timeframe === tf
                        ? 'bg-white/[0.1] font-semibold text-[#F3F1EC]'
                        : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              {basket.mode === 'long' && (
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] bg-[#090B0F] p-0.5 font-mono text-[10px]">
                  <span className="px-2 text-[#98A1B2]">BENCHMARK</span>
                  {(
                    [
                      { id: 'none' as BenchmarkOpt, label: 'Off' },
                      { id: 'SP500' as BenchmarkOpt, label: 'S&P 500' },
                      { id: 'BTC' as BenchmarkOpt, label: 'BTC' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBenchmark(b.id)}
                      className={`rounded-md px-2 py-1 transition ${
                        benchmark === b.id
                          ? 'bg-[#D4B475]/20 font-medium text-[#D4B475]'
                          : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live SVG Morphing NAV Chart */}
            <NavChart
              series={navResult.series}
              benchmarkSeries={benchmarkSeries}
              benchmarkLabel={benchmark === 'SP500' ? 'S&P 500' : benchmark === 'BTC' ? 'BTC' : undefined}
              mode={basket.mode}
              loading={loadingCandles}
            />
          </div>

          {/* Constituents Table (Reserve Exposure vs Funding & OI Tabs) */}
          <div className="rounded-2xl border border-white/[0.07] bg-[#0E1015] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-white/[0.07] bg-[#090B0F] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setTableTab('exposure')}
                  className={`rounded-md px-3 py-1 transition ${
                    tableTab === 'exposure'
                      ? 'bg-white/[0.1] font-medium text-[#F3F1EC]'
                      : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
                  }`}
                >
                  Exposure &amp; Weights
                </button>
                <button
                  type="button"
                  onClick={() => setTableTab('funding')}
                  className={`rounded-md px-3 py-1 transition ${
                    tableTab === 'funding'
                      ? 'bg-white/[0.1] font-medium text-[#F3F1EC]'
                      : 'text-[#B8C0CE] hover:text-[#F3F1EC]'
                  }`}
                >
                  Funding &amp; OI
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleEqualWeight}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#141720] px-2.5 py-1.5 font-mono text-[11px] text-[#B8C0CE] transition hover:text-[#F3F1EC]"
                >
                  <Equal className="h-3 w-3" />
                  Equal
                </button>
                {rawWeightSum !== 100 && (
                  <button
                    type="button"
                    onClick={handleNormalize}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4B475]/40 bg-[#D4B475]/15 px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#D4B475] transition hover:bg-[#D4B475]/25"
                  >
                    <Scale className="h-3 w-3" />
                    Normalize ({rawWeightSum}% → 100%)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D4B475] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#07080A] transition hover:bg-[#E7CE98]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Stock / Crypto
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {basket.constituents.map((item) => {
                const meta = ASSET_MAP[item.ticker];
                const ctx = contexts[item.ticker];
                const pts = candles[item.ticker] ?? [];
                const periodChange =
                  pts.length >= 2 && pts[0].c > 0
                    ? ((pts[pts.length - 1].c - pts[0].c) / pts[0].c) * 100
                    : ctx?.change24hPct;
                const effCarry = ctx
                  ? basket.mode === 'basis'
                    ? ctx.annualizedFundingPct * 0.5
                    : -ctx.annualizedFundingPct
                  : null;
                const suppressedNegCarry = item.weight === 0 && (effCarry ?? 0) <= 0;

                return (
                  <div
                    key={item.ticker}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 sm:flex-nowrap"
                  >
                    {/* Asset Info */}
                    <div className="flex min-w-[155px] items-center gap-2.5">
                      <AssetChip ticker={item.ticker} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#F3F1EC]">
                            {item.ticker}
                          </span>
                          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#98A1B2]">
                            {meta?.venue ?? 'hip-3'}
                          </span>
                          {suppressedNegCarry && (
                            <span className="rounded bg-[#F87171]/12 px-1.5 py-0.5 font-mono text-[9px] text-[#F87171]">
                              0% · Neg Carry
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#B8C0CE]">{meta?.name ?? item.ticker}</p>
                      </div>
                    </div>

                    {tableTab === 'exposure' ? (
                      <>
                        {/* Interactive Weight Slider */}
                        <div className="flex flex-1 items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={item.weight}
                            aria-label={`${item.ticker} weight`}
                            style={{ '--slider-pct': `${item.weight}%` } as React.CSSProperties}
                            onChange={(e) => updateWeight(item.ticker, Number(e.target.value))}
                            className="thalys-slider w-full"
                          />
                          <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#090B0F] px-2.5 py-1 font-mono text-xs transition focus-within:border-[#D4B475]/50">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={item.weight}
                              onChange={(e) => updateWeight(item.ticker, Number(e.target.value))}
                              className="w-8 bg-transparent text-right tabular-nums text-[#F3F1EC] focus:outline-none"
                            />
                            <span className="ml-0.5 text-[#98A1B2]">%</span>
                          </div>
                        </div>

                        {/* Mark & Period Return */}
                        <div className="min-w-[92px] text-right font-mono text-xs tabular-nums">
                          <p className="text-[#F3F1EC]">{fmtPrice(ctx?.markPx)}</p>
                          <p
                            className={`text-[11px] ${
                              (periodChange ?? 0) >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                            }`}
                          >
                            {fmtSignedPct(periodChange)}
                          </p>
                        </div>
                      </>
                    ) : (
                      /* Funding & OI Tab */
                      <div className="grid flex-1 grid-cols-3 gap-3 text-right font-mono text-xs tabular-nums">
                        <div>
                          <p className="text-[10px] text-[#98A1B2]">Perp Funding</p>
                          <p
                            className={
                              (ctx?.annualizedFundingPct ?? 0) >= 0
                                ? 'text-[#D4B475]'
                                : 'text-[#F87171]'
                            }
                          >
                            {fmtSignedPct(ctx?.annualizedFundingPct, 1)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#98A1B2]">
                            {basket.mode === 'basis' ? '1× Net Yield' : 'Long Carry'}
                          </p>
                          <p
                            className={
                              (effCarry ?? 0) >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                            }
                          >
                            {fmtSignedPct(effCarry, 1)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#98A1B2]">Open Interest</p>
                          <p className="text-[#F3F1EC]">{fmtCompactUsd(ctx?.openInterestUsd)}</p>
                        </div>
                      </div>
                    )}

                    {/* Remove Asset */}
                    <button
                      type="button"
                      disabled={basket.constituents.length <= 2}
                      onClick={() => handleToggleTicker(item.ticker)}
                      title={
                        basket.constituents.length <= 2
                          ? 'Minimum 2 constituents required'
                          : `Remove ${item.ticker}`
                      }
                      className="rounded-lg p-1.5 text-[#98A1B2] transition hover:bg-white/[0.06] hover:text-[#F87171] disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT RAIL (35% -> 4 cols): Capital Simulator, AI Optimizer, Elysium Telemetry, Actions */}
        <div className="space-y-5 lg:col-span-4">
          {/* Capital & Risk Simulator Card (Index Coop right-rail style) */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F3F1EC]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4B475]" />
                Capital &amp; Risk Simulator
              </span>
              <span className="font-mono text-[10px] text-[#B8C0CE]">
                {basket.mode === 'basis' ? '1× Unlevered 50/50' : '1× Spot-Equiv'}
              </span>
            </div>

            <div className="mt-3 flex items-center rounded-xl border border-white/[0.09] bg-[#090B0F] px-3 py-2.5 transition focus-within:border-[#D4B475]/50">
              <span className="font-mono text-sm text-[#98A1B2]">$</span>
              <input
                type="number"
                min={100}
                step={500}
                aria-label="Simulated Capital USD"
                value={capitalUsd}
                onChange={(e) => setCapitalUsd(Math.max(0, Number(e.target.value)))}
                className="ml-1.5 w-full bg-transparent font-mono text-base font-semibold tabular-nums text-[#F3F1EC] focus:outline-none"
              />
              <span className="font-mono text-[11px] text-[#98A1B2]">USDC</span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5 font-mono text-[11px]">
              {[1_000, 10_000, 50_000, 100_000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setCapitalUsd(amt)}
                  className={`rounded-lg border py-1 transition ${
                    capitalUsd === amt
                      ? 'border-[#D4B475]/50 bg-[#D4B475]/15 text-[#D4B475]'
                      : 'border-white/[0.06] bg-[#090B0F] text-[#B8C0CE] hover:text-[#F3F1EC]'
                  }`}
                >
                  ${amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              ))}
            </div>

            {/* Mode-Honest KPI Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                <p className="font-mono text-[10px] text-[#98A1B2]">
                  Est. {timeframe} P&amp;L
                </p>
                <p
                  className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                    projectedPeriodPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                  }`}
                >
                  {projectedPeriodPnlUsd >= 0 ? '+' : '-'}
                  {fmtUsd(Math.abs(projectedPeriodPnlUsd))}
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                <p className="font-mono text-[10px] text-[#98A1B2]">
                  {basket.mode === 'basis' ? 'Net 1× Capital APY' : 'Net Funding Carry'}
                </p>
                <p
                  className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                    metrics.netCarryApyPct >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                  }`}
                >
                  {fmtSignedPct(metrics.netCarryApyPct, 1)}
                </p>
              </div>

              {basket.mode === 'long' ? (
                <>
                  <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                    <p className="font-mono text-[10px] text-[#98A1B2]">Annualized Vol</p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F3F1EC]">
                      {fmtPct(metrics.annualizedVolPct, 1)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                    <p className="font-mono text-[10px] text-[#98A1B2]">
                      Max DD / Sharpe
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F3F1EC]">
                      <span className="text-[#F87171]">{fmtPct(metrics.maxDrawdownPct, 1)}</span>
                      <span className="mx-1 text-[#98A1B2]">·</span>
                      <span>
                        {metrics.sharpeProxy !== null ? metrics.sharpeProxy.toFixed(2) : '—'}
                      </span>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                    <p className="font-mono text-[10px] text-[#98A1B2]">
                      Unhedged Spot Vol
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F3F1EC]">
                      {fmtPct(metrics.unhedgedSpotVolPct, 1)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[#090B0F] p-3">
                    <p className="font-mono text-[10px] text-[#98A1B2]">
                      Delta · Pos Carry
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#D4B475]">
                      {metrics.directionalDrawdownLabel} ·{' '}
                      <span className="text-[#34D399]">
                        {Math.round(metrics.positiveCarryCoveragePct)}%
                      </span>
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Expandable Leg Breakdown */}
            <button
              type="button"
              onClick={() => setShowLegs((s) => !s)}
              className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-[#090B0F] px-3 py-2 font-mono text-[11px] text-[#B8C0CE] transition hover:text-[#F3F1EC]"
            >
              <span>
                {basket.mode === 'basis'
                  ? 'Inspect Paired Spot + 1× Short Perp Legs'
                  : 'Inspect Per-Asset USD Leg Sizing'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showLegs ? 'rotate-180' : ''}`}
              />
            </button>

            {showLegs && (
              <div className="mt-2 space-y-1.5 rounded-xl border border-white/[0.05] bg-[#090B0F] p-3 font-mono text-[11px]">
                {capitalPlan.legs.map((leg) => (
                  <div key={leg.ticker} className="flex items-center justify-between gap-2">
                    <span className="text-[#F3F1EC]">
                      {leg.ticker}{' '}
                      <span className="text-[#98A1B2]">({leg.weightPct.toFixed(0)}%)</span>
                    </span>
                    {basket.mode === 'basis' ? (
                      <span className="tabular-nums text-[#B8C0CE]">
                        <span className="text-[#34D399]">{fmtUsd(leg.spotLongUsd)} Spot</span> /{' '}
                        <span className="text-[#D4B475]">{fmtUsd(leg.perpShortUsd)} Short</span>
                      </span>
                    ) : (
                      <span className="tabular-nums text-[#B8C0CE]">
                        {fmtUsd(leg.allocationUsd)} ({leg.units.toFixed(2)} u)
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Quant Auto-Optimizer Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F3F1EC]">
                <Cpu className="h-3.5 w-3.5 text-[#D4B475]" />
                AI Quant Auto-Optimizer
              </span>
              <span className="font-mono text-[10px] text-[#98A1B2]">Deterministic</span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'risk-parity' as OptimizerStrategy, label: 'Risk-Parity', sub: 'Low Vol' },
                  { id: 'momentum' as OptimizerStrategy, label: 'Momentum', sub: 'Trend+OI' },
                  { id: 'carry' as OptimizerStrategy, label: 'Carry Max', sub: basket.mode === 'basis' ? 'Max Yield' : 'Min Drag' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleOptimize(opt.id)}
                  className={`rounded-xl border px-2 py-2.5 text-center transition ${
                    lastStrategy === opt.id
                      ? 'border-[#D4B475]/55 bg-[#D4B475]/15 text-[#D4B475]'
                      : 'border-white/[0.07] bg-[#090B0F] text-[#F3F1EC] hover:border-white/20'
                  }`}
                >
                  <p className="font-mono text-[11px] font-semibold">{opt.label}</p>
                  <p className="mt-0.5 font-mono text-[9px] text-[#B8C0CE]">{opt.sub}</p>
                </button>
              ))}
            </div>

            {rationale.length > 0 ? (
              <div className="mt-3 space-y-1.5 rounded-xl border border-[#D4B475]/20 bg-[#D4B475]/[0.04] p-3">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#D4B475]">
                  <Sparkles className="h-3 w-3" /> Quant Rationale
                </p>
                {rationale.map((line, i) => (
                  <p key={i} className="text-[11px] leading-relaxed text-[#F3F1EC]/90">
                    • {line}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[11px] text-[#98A1B2]">
                Select a quant mandate above to rebalance weights from live {timeframe} volatility,
                funding rates, and OI depth.
              </p>
            )}
          </div>

          {/* Elysium 99901 Settlement Card + Share/Export Actions */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0E1015] p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#F3F1EC]">
                <Activity className="h-3.5 w-3.5 text-[#34D399]" />
                Elysium 99901 Settlement
              </span>
              <span className="font-mono text-[10px] text-[#34D399]">
                {telemetry.blockTimeMs ? `~${telemetry.blockTimeMs}ms` : '~100ms'}
              </span>
            </div>

            <dl className="mt-3 space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between">
                <dt className="text-[#B8C0CE]">Live Block</dt>
                <dd className="tabular-nums text-[#F3F1EC]">
                  {telemetry.blockNumber
                    ? `#${telemetry.blockNumber.toLocaleString('en-US')}`
                    : 'Syncing…'}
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
              <div className="flex justify-between">
                <dt className="text-[#B8C0CE]">kHYPE Exchange Rate</dt>
                <dd className="tabular-nums text-[#D4B475]">
                  {telemetry.kHypeToHypeRate !== null
                    ? `1 kHYPE = ${telemetry.kHypeToHypeRate.toFixed(5)} HYPE`
                    : 'Unavailable'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => setExecModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4B475] py-3 text-xs font-semibold text-[#07080A] shadow-[0_0_24px_rgba(212,180,117,0.22)] transition hover:bg-[#EAD29E]"
              >
                <Zap className="h-3.5 w-3.5" />
                Execute Basket Live (Non-Custodial)
              </button>

              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#141720] py-2.5 text-xs font-medium text-[#F3F1EC] transition hover:border-[#D4B475]/45"
              >
                <Share2 className="h-3.5 w-3.5 text-[#D4B475]" />
                Copy Shareable Basket URL
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSaveLocal}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#141720] py-2 text-xs font-medium text-[#F3F1EC] transition hover:border-white/20"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[#D4B475]" />
                  Save Local
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#141720] py-2 text-xs font-medium text-[#F3F1EC] transition hover:border-white/20"
                >
                  <Download className="h-3.5 w-3.5 text-[#34D399]" />
                  Export JSON
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#090B0F] px-3 py-2 text-[10px] text-[#B8C0CE]">
                <Shield className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                <span>
                  100% Non-Custodial via Hyperliquid Builder Codes · V2 Elysium{' '}
                  <span className="font-mono text-[#F3F1EC]">EL1Read/EL1Write</span> Vaults next.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Connected Hyperliquid & HIP-3 Open Positions */}
      {wallet.address && wallet.hlAccount && wallet.hlAccount.positions.length > 0 && (
        <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#0E1118] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F5F3EE]">
                Live Hyperliquid &amp; HIP-3 Positions
              </h3>
              <p className="font-mono text-[11px] text-[#98A1B2]">
                Account Equity {fmtUsd(wallet.hlAccount.accountValueUsd)} · Margin Used{' '}
                {fmtUsd(wallet.hlAccount.totalMarginUsedUsd)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => wallet.refreshAccount()}
              className="rounded-lg border border-white/[0.08] bg-[#141720] px-3 py-1 font-mono text-[11px] text-[#B8C0CE] hover:text-[#F5F3EE]"
            >
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] text-[10px] uppercase text-[#98A1B2]">
                  <th className="py-2">Asset</th>
                  <th className="py-2">Side</th>
                  <th className="py-2 text-right">Size</th>
                  <th className="py-2 text-right">Entry Px</th>
                  <th className="py-2 text-right">Position Value</th>
                  <th className="py-2 text-right">Unrealized PnL</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {wallet.hlAccount.positions.map((pos) => (
                  <tr key={pos.coin}>
                    <td className="py-2.5 font-semibold text-[#F5F3EE]">
                      {pos.ticker}{' '}
                      <span className="text-[10px] uppercase text-[#98A1B2]">({pos.venue})</span>
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          pos.szi > 0
                            ? 'bg-[#34D399]/15 text-[#34D399]'
                            : 'bg-[#F87171]/15 text-[#F87171]'
                        }`}
                      >
                        {pos.szi > 0 ? 'LONG' : 'SHORT'} {pos.leverage}×
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[#F5F3EE]">
                      {Math.abs(pos.szi)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[#B8C0CE]">
                      {fmtPrice(pos.entryPx)}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[#F5F3EE]">
                      {fmtUsd(pos.positionValueUsd)}
                    </td>
                    <td
                      className={`py-2.5 text-right tabular-nums font-semibold ${
                        pos.unrealizedPnlUsd >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {pos.unrealizedPnlUsd >= 0 ? '+' : '-'}
                      {fmtUsd(Math.abs(pos.unrealizedPnlUsd))}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={closingCoin === pos.coin}
                        onClick={() => handleClosePosition(pos)}
                        className="rounded-lg border border-[#F87171]/40 bg-[#F87171]/12 px-2.5 py-1 text-[10px] font-semibold text-[#F87171] transition hover:bg-[#F87171]/25 disabled:opacity-50"
                      >
                        {closingCoin === pos.coin ? 'Closing…' : 'Close'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Stock / Crypto Modal */}
      <AddAssetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        selectedTickers={basket.constituents.map((c) => c.ticker)}
        contexts={contexts}
        onToggleTicker={handleToggleTicker}
      />

      {/* Non-Custodial Live Execution Modal */}
      <ExecuteBasketModal
        open={execModalOpen}
        onClose={() => setExecModalOpen(false)}
        basket={basket}
        capitalUsd={capitalUsd}
        contexts={contexts}
        wallet={wallet}
      />
    </motion.div>
  );
}
