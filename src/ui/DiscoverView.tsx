import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Plus, Search, Trash2 } from 'lucide-react';
import type { AssetMarketCtx, BasketMode, CandlePoint } from '../data/assets';
import { PRESET_BASKETS, type BasketDefinition } from '../data/presets';
import { buildSyntheticNav, computeBasketMetrics } from '../engine/quant';
import { AssetChip } from './BrandMark';
import { fmtCompactUsd, fmtSignedPct } from './format';
import { Sparkline } from './NavChart';

interface DiscoverViewProps {
  contexts: Record<string, AssetMarketCtx>;
  candles7d: Record<string, CandlePoint[]>;
  savedBaskets: BasketDefinition[];
  onDeleteSaved: (id: string) => void;
  onSelectBasket: (basket: BasketDefinition) => void;
  onNewCustom: () => void;
}

type FilterTab = 'all' | BasketMode;

export function DiscoverView({
  contexts,
  candles7d,
  savedBaskets,
  onDeleteSaved,
  onSelectBasket,
  onNewCustom,
}: DiscoverViewProps) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const allBaskets = useMemo(
    () => [...PRESET_BASKETS, ...savedBaskets],
    [savedBaskets],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allBaskets
      .filter((b) => (tab === 'all' ? true : b.mode === tab))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.ticker.toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q)) ||
          b.constituents.some((c) => c.ticker.toLowerCase().includes(q))
        );
      })
      .map((basket) => {
        const nav = buildSyntheticNav(basket.constituents, candles7d, contexts, basket.mode);
        const metrics = computeBasketMetrics(basket.constituents, nav, contexts, basket.mode, '7D');
        return { basket, nav, metrics };
      });
  }, [allBaskets, tab, query, candles7d, contexts]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4B475]">
            Discover Folios · Live HIP-3 &amp; Elysium
          </p>
          <h1 className="mt-1.5 font-serif text-3xl text-[#F3F1EC] sm:text-4xl">
            Index &amp; Carry Baskets
          </h1>
        </div>
        <button
          type="button"
          onClick={onNewCustom}
          className="inline-flex items-center gap-2 rounded-full bg-[#D4B475] px-4 py-2 text-xs font-semibold text-[#07080A] transition hover:bg-[#E7CE98]"
        >
          <Plus className="h-3.5 w-3.5" />
          Compose Custom ETF
        </button>
      </div>

      {/* Reserve-style Mode Tabs + Search */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl border border-white/[0.07] bg-[#0E1015] p-1">
          {[
            { id: 'all' as FilterTab, label: 'All Baskets', sub: `${allBaskets.length}` },
            { id: 'long' as FilterTab, label: 'Index Baskets', sub: 'Long' },
            { id: 'basis' as FilterTab, label: 'Carry Baskets', sub: '1× Basis' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-white/[0.09] text-[#F3F1EC]'
                    : 'text-[#949BA8] hover:text-[#F3F1EC]'
                }`}
              >
                <span>{item.label}</span>
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#D4B475]">
                  {item.sub}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6673]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, ticker, NVDA, ANT…"
            className="w-full rounded-xl border border-white/[0.08] bg-[#0E1015] py-2 pl-9 pr-3 text-xs text-[#F3F1EC] placeholder-[#5F6673] focus:border-[#D4B475]/45 focus:outline-none"
          />
        </div>
      </div>

      {/* 5-Column Institutional Table (Reserve /discover inspired) */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0E1015]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-white/[0.06] font-mono text-[10px] uppercase tracking-wider text-[#5F6673]">
                <th className="px-5 py-3.5">Basket &amp; Narrative</th>
                <th className="px-4 py-3.5">Constituents</th>
                <th className="px-4 py-3.5 text-right">Underlying OI</th>
                <th className="px-4 py-3.5 text-right">NAV (7D Base 100)</th>
                <th className="px-4 py-3.5 text-right">7D Perf / Net Carry</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map(({ basket, nav, metrics }) => {
                const isBasis = basket.mode === 'basis';
                return (
                  <tr
                    key={basket.id}
                    onClick={() => onSelectBasket(basket)}
                    className="group cursor-pointer transition hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#D4B475]">
                          {basket.ticker}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                            isBasis
                              ? 'bg-[#D4B475]/15 text-[#D4B475]'
                              : 'bg-white/[0.06] text-[#949BA8]'
                          }`}
                        >
                          {isBasis ? '1× Basis' : 'Long'}
                        </span>
                        {basket.isCustom && (
                          <span className="rounded bg-[#34D399]/12 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#34D399]">
                            Saved
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#F3F1EC] group-hover:text-[#D4B475]">
                        {basket.name}
                      </p>
                      <p className="mt-0.5 max-w-xs truncate text-[11px] text-[#949BA8]">
                        {basket.narrative}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center -space-x-1.5">
                        {basket.constituents.slice(0, 5).map((c) => (
                          <AssetChip key={c.ticker} ticker={c.ticker} size="sm" />
                        ))}
                        {basket.constituents.length > 5 && (
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-[#141720] font-mono text-[9px] text-[#949BA8]">
                            +{basket.constituents.length - 5}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-[#5F6673]">
                        {basket.constituents.map((c) => `${c.ticker} ${c.weight}%`).join(' · ')}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-right font-mono text-xs tabular-nums text-[#F3F1EC]">
                      {fmtCompactUsd(metrics.totalUnderlyingOiUsd)}
                    </td>

                    <td className="px-4 py-4 text-right font-mono text-xs tabular-nums text-[#F3F1EC]">
                      {metrics.latestNav.toFixed(2)}
                    </td>

                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <Sparkline
                          values={nav.series.map((p) => p.nav)}
                          color={isBasis ? '#D4B475' : undefined}
                          width={70}
                          height={22}
                        />
                        <div className="min-w-[82px] font-mono text-xs tabular-nums">
                          <p
                            className={`font-semibold ${
                              metrics.periodReturnPct >= 0
                                ? 'text-[#34D399]'
                                : 'text-[#F87171]'
                            }`}
                          >
                            {fmtSignedPct(metrics.periodReturnPct)}
                          </p>
                          <p className="text-[10px] text-[#949BA8]">
                            Carry {fmtSignedPct(metrics.netCarryApyPct, 1)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {basket.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSaved(basket.id);
                            }}
                            title="Delete saved basket"
                            className="rounded-lg p-1.5 text-[#5F6673] transition hover:bg-[#F87171]/15 hover:text-[#F87171]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#141720] px-3 py-1.5 font-mono text-[11px] font-medium text-[#F3F1EC] transition group-hover:border-[#D4B475]/50 group-hover:text-[#D4B475]">
                          Compose <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center font-mono text-xs text-[#949BA8]">
                    No baskets match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
