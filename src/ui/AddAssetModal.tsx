import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Search, X } from 'lucide-react';
import {
  ASSETS,
  ASSET_CATEGORIES,
  type AssetCategory,
  type AssetMarketCtx,
} from '../data/assets';
import { AssetChip } from './BrandMark';
import { fmtCompactUsd, fmtPrice, fmtSignedPct } from './format';

interface AddAssetModalProps {
  open: boolean;
  onClose: () => void;
  selectedTickers: string[];
  contexts: Record<string, AssetMarketCtx>;
  onToggleTicker: (ticker: string) => void;
}

export function AddAssetModal({
  open,
  onClose,
  selectedTickers,
  contexts,
  onToggleTicker,
}: AddAssetModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AssetCategory>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ASSETS.filter((a) => (category === 'All' ? true : a.category === category)).filter(
      (a) =>
        !q ||
        a.ticker.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.coin.toLowerCase().includes(q),
    );
  }, [query, category]);

  const atMax = selectedTickers.length >= 10;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0E1015] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-[#F3F1EC]">
                  Add 24/7 Stocks, Pre-IPO AI &amp; Crypto
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-[#B8C0CE]">
                  {selectedTickers.length}/10 constituents selected · Live HIP-3 &amp; HyperCore
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#B8C0CE] transition hover:bg-white/[0.06] hover:text-[#F3F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Search & Category Tabs */}
            <div className="space-y-3 border-b border-white/[0.06] px-5 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98A1B2]" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search NVDA, Anthropic, SpaceX, OpenAI, HYPE…"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#090B0F] py-2 pl-9 pr-3 text-xs text-[#F3F1EC] placeholder-[#98A1B2] focus:border-[#D4B475]/45 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['All', ...ASSET_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[10px] transition ${
                      category === cat
                        ? 'bg-[#D4B475] font-semibold text-[#07080A]'
                        : 'border border-white/[0.07] bg-white/[0.02] text-[#B8C0CE] hover:text-[#F3F1EC]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Asset List */}
            <div className="flex-1 divide-y divide-white/[0.04] overflow-y-auto px-2 py-1">
              {filtered.map((asset) => {
                const isSelected = selectedTickers.includes(asset.ticker);
                const disabled = (!isSelected && atMax) || (isSelected && selectedTickers.length <= 2);
                const ctx = contexts[asset.ticker];

                return (
                  <button
                    key={asset.ticker}
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggleTicker(asset.ticker)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      disabled
                        ? 'cursor-not-allowed opacity-45'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <AssetChip ticker={asset.ticker} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#F3F1EC]">
                            {asset.ticker}
                          </span>
                          <span className="text-xs text-[#B8C0CE]">{asset.name}</span>
                          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#98A1B2]">
                            {asset.venue}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#98A1B2]">{asset.category}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="hidden text-right font-mono text-[11px] sm:block">
                        <p className="tabular-nums text-[#F3F1EC]">{fmtPrice(ctx?.markPx)}</p>
                        <p
                          className={`tabular-nums text-[10px] ${
                            (ctx?.change24hPct ?? 0) >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                          }`}
                        >
                          {fmtSignedPct(ctx?.change24hPct)}
                        </p>
                      </div>
                      <div className="hidden min-w-[74px] text-right font-mono text-[10px] sm:block">
                        <p className="tabular-nums text-[#D4B475]">
                          {ctx ? `${fmtSignedPct(ctx.annualizedFundingPct, 1)} F` : '—'}
                        </p>
                        <p className="tabular-nums text-[#98A1B2]">
                          OI {fmtCompactUsd(ctx?.openInterestUsd)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                          isSelected
                            ? 'border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]'
                            : 'border-white/10 bg-[#141720] text-[#B8C0CE]'
                        }`}
                      >
                        {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
