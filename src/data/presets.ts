import type { BasketMode } from './assets';

export interface BasketConstituent {
  ticker: string;
  weight: number; // 0..100 integer/number
}

export interface BasketDefinition {
  id: string;
  name: string;
  ticker: string;
  mode: BasketMode;
  narrative: string;
  tags: string[];
  constituents: BasketConstituent[];
  isCustom?: boolean;
}

export const PRESET_BASKETS: BasketDefinition[] = [
  {
    id: 'thalys-ai',
    name: 'AI Frontier & Compute',
    ticker: 'AI-247',
    mode: 'long',
    narrative: 'Public AI silicon & HBM memory paired with 24/7 Pre-IPO frontier AI labs.',
    tags: ['Pre-IPO AI', 'Semiconductors', 'Flagship'],
    constituents: [
      { ticker: 'NVDA', weight: 25 },
      { ticker: 'ANT', weight: 20 },
      { ticker: 'OAI', weight: 15 },
      { ticker: 'MU', weight: 20 },
      { ticker: 'SKHX', weight: 20 },
    ],
  },
  {
    id: 'thalys-eq',
    name: 'Crypto × Wall Street Beta',
    ticker: 'EQ-BETA',
    mode: 'long',
    narrative: 'High-conviction bridge between Elysium native HYPE, BTC, and public crypto equities.',
    tags: ['Elysium', 'Crypto Equities', 'Growth'],
    constituents: [
      { ticker: 'HYPE', weight: 30 },
      { ticker: 'MSTR', weight: 20 },
      { ticker: 'HOOD', weight: 20 },
      { ticker: 'COIN', weight: 15 },
      { ticker: 'BTC', weight: 15 },
    ],
  },
  {
    id: 'thalys-247',
    name: '24/7 American Giants',
    ticker: 'US-247',
    mode: 'long',
    narrative: 'Always-on US mega-cap equities & SpaceX exposure that never closes on weekends.',
    tags: ['US Equities', '24/7 Index', 'Core'],
    constituents: [
      { ticker: 'SP500', weight: 25 },
      { ticker: 'NVDA', weight: 20 },
      { ticker: 'TSLA', weight: 15 },
      { ticker: 'AAPL', weight: 15 },
      { ticker: 'GOOGL', weight: 15 },
      { ticker: 'SPCX', weight: 10 },
    ],
  },
  {
    id: 'thalys-cry',
    name: 'Elysium Basis Carry',
    ticker: 'BASIS-1X',
    mode: 'basis',
    narrative: '1× unlevered delta-neutral carry harvesting elevated equity & HYPE funding spreads.',
    tags: ['Delta-Neutral', 'Funding Carry', 'Yield'],
    constituents: [
      { ticker: 'TSLA', weight: 25 },
      { ticker: 'SKHX', weight: 25 },
      { ticker: 'SPCX', weight: 20 },
      { ticker: 'HOOD', weight: 15 },
      { ticker: 'HYPE', weight: 15 },
    ],
  },
];
