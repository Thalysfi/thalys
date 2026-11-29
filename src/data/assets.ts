export type AssetCategory =
  | 'Pre-IPO AI'
  | 'US Tech & Semis'
  | 'Crypto Equities'
  | 'Indices & Macro'
  | 'Crypto & Elysium';

export type AssetVenue = 'xyz' | 'io' | 'hypercore';
export type Timeframe = '24H' | '7D' | '30D';
export type BasketMode = 'long' | 'basis';

export interface AssetMeta {
  ticker: string;
  coin: string;
  name: string;
  category: AssetCategory;
  venue: AssetVenue;
  accent: string;
  description: string;
}

export interface AssetMarketCtx {
  ticker: string;
  coin: string;
  markPx: number;
  oraclePx: number;
  prevDayPx: number;
  change24hPct: number;
  hourlyFunding: number;
  annualizedFundingPct: number; // percentage e.g. 10.95 means +10.95%
  openInterestUsd: number;
  volume24hUsd: number;
  premiumPct: number;
}

export interface CandlePoint {
  t: number; // unix ms
  o: number;
  h: number;
  l: number;
  c: number;
}

export const ASSETS: AssetMeta[] = [
  // Pre-IPO AI
  {
    ticker: 'ANT',
    coin: 'xyz:ANT',
    name: 'Anthropic',
    category: 'Pre-IPO AI',
    venue: 'xyz',
    accent: '#D4B475',
    description: 'Frontier AI lab — 24/7 HIP-3 pre-IPO equity market',
  },
  {
    ticker: 'SPCX',
    coin: 'xyz:SPCX',
    name: 'SpaceX',
    category: 'Pre-IPO AI',
    venue: 'xyz',
    accent: '#94A3B8',
    description: 'Aerospace & Starlink — 24/7 HIP-3 pre-IPO market',
  },
  {
    ticker: 'OAI',
    coin: 'io:OAI',
    name: 'OpenAI',
    category: 'Pre-IPO AI',
    venue: 'io',
    accent: '#34D399',
    description: 'Frontier AI lab — EntropyIO HIP-3 pre-IPO equity',
  },

  // US Tech & Semis
  {
    ticker: 'NVDA',
    coin: 'xyz:NVDA',
    name: 'NVIDIA',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#76B900',
    description: 'AI compute leader — 24/7 US equity perpetual',
  },
  {
    ticker: 'TSLA',
    coin: 'xyz:TSLA',
    name: 'Tesla',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#E31937',
    description: 'Autonomy, robotics & EV — 24/7 US equity perpetual',
  },
  {
    ticker: 'AAPL',
    coin: 'xyz:AAPL',
    name: 'Apple',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#E5E7EB',
    description: 'Consumer hardware & silicon — 24/7 US equity',
  },
  {
    ticker: 'GOOGL',
    coin: 'xyz:GOOGL',
    name: 'Alphabet',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#60A5FA',
    description: 'Search, DeepMind & cloud — 24/7 US equity',
  },
  {
    ticker: 'MSFT',
    coin: 'xyz:MSFT',
    name: 'Microsoft',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#38BDF8',
    description: 'Enterprise cloud & AI — 24/7 US equity',
  },
  {
    ticker: 'META',
    coin: 'xyz:META',
    name: 'Meta',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#818CF8',
    description: 'Social graph & open AI infra — 24/7 US equity',
  },
  {
    ticker: 'MU',
    coin: 'xyz:MU',
    name: 'Micron',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#22D3EE',
    description: 'HBM & DRAM memory — 24/7 US semiconductor equity',
  },
  {
    ticker: 'SKHX',
    coin: 'xyz:SKHX',
    name: 'SK Hynix',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#FB923C',
    description: 'AI HBM memory leader — 24/7 semiconductor perp',
  },
  {
    ticker: 'SOXL',
    coin: 'xyz:SOXL',
    name: 'Semis 3x ETF',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#F59E0B',
    description: 'Leveraged semiconductor sector proxy',
  },
  {
    ticker: 'PLTR',
    coin: 'xyz:PLTR',
    name: 'Palantir',
    category: 'US Tech & Semis',
    venue: 'xyz',
    accent: '#CBD5E1',
    description: 'Defense & enterprise AI software — 24/7 equity',
  },

  // Crypto Equities
  {
    ticker: 'MSTR',
    coin: 'xyz:MSTR',
    name: 'Strategy',
    category: 'Crypto Equities',
    venue: 'xyz',
    accent: '#F97316',
    description: 'Bitcoin treasury corporate equity — 24/7 perp',
  },
  {
    ticker: 'COIN',
    coin: 'xyz:COIN',
    name: 'Coinbase',
    category: 'Crypto Equities',
    venue: 'xyz',
    accent: '#3B82F6',
    description: 'US digital asset exchange equity — 24/7 perp',
  },
  {
    ticker: 'HOOD',
    coin: 'xyz:HOOD',
    name: 'Robinhood',
    category: 'Crypto Equities',
    venue: 'xyz',
    accent: '#4ADE80',
    description: 'Retail brokerage & RWA L2 equity — 24/7 perp',
  },

  // Indices & Macro
  {
    ticker: 'SP500',
    coin: 'xyz:SP500',
    name: 'S&P 500',
    category: 'Indices & Macro',
    venue: 'xyz',
    accent: '#E2E8F0',
    description: 'US large-cap benchmark index — 24/7 perpetual',
  },
  {
    ticker: 'XYZ100',
    coin: 'xyz:XYZ100',
    name: 'Nasdaq 100',
    category: 'Indices & Macro',
    venue: 'xyz',
    accent: '#A78BFA',
    description: 'US tech-heavy 100 index proxy — 24/7 perpetual',
  },
  {
    ticker: 'GOLD',
    coin: 'xyz:GOLD',
    name: 'Gold Spot',
    category: 'Indices & Macro',
    venue: 'xyz',
    accent: '#D4B475',
    description: 'Sovereign hard-asset macro hedge — 24/7 perp',
  },

  // Crypto & Elysium
  {
    ticker: 'HYPE',
    coin: 'HYPE',
    name: 'Hyperliquid / Elysium',
    category: 'Crypto & Elysium',
    venue: 'hypercore',
    accent: '#34D399',
    description: 'Native gas of Elysium L2 (99901) & HyperCore',
  },
  {
    ticker: 'BTC',
    coin: 'BTC',
    name: 'Bitcoin',
    category: 'Crypto & Elysium',
    venue: 'hypercore',
    accent: '#F59E0B',
    description: 'Digital gold & macro crypto anchor',
  },
  {
    ticker: 'ETH',
    coin: 'ETH',
    name: 'Ethereum',
    category: 'Crypto & Elysium',
    venue: 'hypercore',
    accent: '#818CF8',
    description: 'Smart contract settlement benchmark',
  },
];

export const ASSET_MAP: Record<string, AssetMeta> = Object.fromEntries(
  ASSETS.map((a) => [a.ticker, a]),
);

export const ASSET_BY_COIN: Record<string, AssetMeta> = Object.fromEntries(
  ASSETS.map((a) => [a.coin, a]),
);

export const ASSET_CATEGORIES: AssetCategory[] = [
  'Pre-IPO AI',
  'US Tech & Semis',
  'Crypto Equities',
  'Indices & Macro',
  'Crypto & Elysium',
];

export const TAPE_TICKERS = [
  'SP500',
  'XYZ100',
  'NVDA',
  'TSLA',
  'ANT',
  'SPCX',
  'OAI',
  'MU',
  'SKHX',
  'HOOD',
  'GOLD',
  'HYPE',
  'BTC',
];
