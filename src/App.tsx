import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { PRESET_BASKETS, type BasketDefinition } from './data/presets';
import { decodeBasketState } from './engine/codec';
import { useElysiumTelemetry } from './hooks/useElysiumTelemetry';
import { useMarketData } from './hooks/useMarketData';
import { useWallet } from './hooks/useWallet';
import { ComposerView } from './ui/ComposerView';
import { DiscoverView } from './ui/DiscoverView';
import { OverviewView } from './ui/OverviewView';
import { QuantLabView } from './ui/QuantLabView';
import { TopNav, type AppView } from './ui/TopNav';

const SAVED_STORAGE_KEY = 'thalys_saved_baskets_v1';

function loadSavedBaskets(): BasketDefinition[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BasketDefinition[]) : [];
  } catch {
    return [];
  }
}

function getInitialBasketAndView(): { view: AppView; basket: BasketDefinition } {
  try {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('b');
    if (encoded) {
      const decoded = decodeBasketState(encoded);
      if (decoded) {
        return {
          view: 'composer',
          basket: {
            id: 'shared-url',
            name: decoded.name,
            ticker: decoded.ticker,
            mode: decoded.mode,
            narrative: 'Shared custom synthetic ETF loaded via Thalys URL.',
            tags: ['Shared', decoded.mode === 'basis' ? '1× Basis' : 'Long Index'],
            constituents: decoded.constituents,
            isCustom: true,
          },
        };
      }
    }
  } catch {
    // Ignore URL parsing errors and fall back to Overview
  }
  return { view: 'overview', basket: PRESET_BASKETS[0] };
}

export function App() {
  const initial = getInitialBasketAndView();
  const [view, setView] = useState<AppView>(initial.view);
  const [activeBasket, setActiveBasket] = useState<BasketDefinition>(initial.basket);
  const [savedBaskets, setSavedBaskets] = useState<BasketDefinition[]>(loadSavedBaskets);

  const market = useMarketData();
  const telemetry = useElysiumTelemetry();
  const wallet = useWallet();

  // Preload 7D candles for all preset baskets + benchmarks so Overview & Discover sparklines are immediately live
  useEffect(() => {
    const presetTickers = new Set<string>(['SP500', 'BTC']);
    for (const p of PRESET_BASKETS) {
      for (const c of p.constituents) presetTickers.add(c.ticker);
    }
    for (const s of savedBaskets) {
      for (const c of s.constituents) presetTickers.add(c.ticker);
    }
    market.ensureCandles([...presetTickers], '7D');
  }, [savedBaskets, market.ensureCandles]);

  function handleSaveBasket(next: BasketDefinition) {
    setSavedBaskets((prev) => {
      const filtered = prev.filter((b) => b.id !== next.id);
      const updated = [next, ...filtered].slice(0, 12);
      try {
        window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
  }

  function handleDeleteSaved(id: string) {
    setSavedBaskets((prev) => {
      const updated = prev.filter((b) => b.id !== id);
      try {
        window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  }

  function handleOpenInComposer(basket?: BasketDefinition) {
    if (basket) setActiveBasket(basket);
    setView('composer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectTickerFromTape(ticker: string) {
    setActiveBasket((prev) => {
      const exists = prev.constituents.some((c) => c.ticker === ticker);
      if (exists || prev.constituents.length >= 10) return prev;
      const next = [...prev.constituents, { ticker, weight: 15 }];
      const sum = next.reduce((s, c) => s + c.weight, 0);
      const norm = next.map((c) => ({ ...c, weight: Math.round((c.weight / sum) * 100) }));
      const diff = 100 - norm.reduce((s, c) => s + c.weight, 0);
      norm[0].weight = Math.max(0, norm[0].weight + diff);
      return { ...prev, constituents: norm };
    });
    setView('composer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#07080A] text-[#F3F1EC]">
        <TopNav
          view={view}
          onNavigate={(v) => {
            setView(v);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          telemetry={telemetry}
          contexts={market.contexts}
          onSelectTicker={handleSelectTickerFromTape}
          wallet={wallet}
        />

        <main>
          {view === 'overview' && (
            <OverviewView
              contexts={market.contexts}
              candles7d={market.candlesByTimeframe['7D']}
              totalHip3EquityOiUsd={market.totalHip3EquityOiUsd}
              telemetry={telemetry}
              onOpenComposer={handleOpenInComposer}
              onOpenDiscover={() => {
                setView('discover');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSelectAsset={handleSelectTickerFromTape}
            />
          )}

          {view === 'discover' && (
            <DiscoverView
              contexts={market.contexts}
              candles7d={market.candlesByTimeframe['7D']}
              savedBaskets={savedBaskets}
              onDeleteSaved={handleDeleteSaved}
              onSelectBasket={handleOpenInComposer}
              onNewCustom={() =>
                handleOpenInComposer({
                  id: `draft-${Date.now()}`,
                  name: 'Custom Alpha ETF',
                  ticker: 'CUSTOM-1',
                  mode: 'long',
                  narrative: 'Custom 24/7 equity & crypto synthetic basket.',
                  tags: ['Custom'],
                  constituents: [
                    { ticker: 'NVDA', weight: 40 },
                    { ticker: 'ANT', weight: 30 },
                    { ticker: 'HYPE', weight: 30 },
                  ],
                })
              }
            />
          )}

          {view === 'composer' && (
            <ComposerView
              basket={activeBasket}
              onChangeBasket={setActiveBasket}
              contexts={market.contexts}
              candlesByTimeframe={market.candlesByTimeframe}
              loadingCandles={market.loadingCandles}
              ensureCandles={market.ensureCandles}
              telemetry={telemetry}
              onSaveBasket={handleSaveBasket}
              wallet={wallet}
            />
          )}

          {view === 'lab' && (
            <QuantLabView
              contexts={market.contexts}
              candlesByTimeframe={market.candlesByTimeframe}
              loadingCandles={market.loadingCandles}
              ensureCandles={market.ensureCandles}
              activeBasket={activeBasket}
              onOpenComposer={handleOpenInComposer}
              onAddTickerToBasket={handleSelectTickerFromTape}
            />
          )}
        </main>
      </div>
    </MotionConfig>
  );
}

export default App;
