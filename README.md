# Thalys

**24/7 On-Chain Stock Basket & Synthetic ETF Composer for Elysium (Chain ID `99901`) × Hyperliquid HIP-3.**

Thalys enables traders and curators to compose, backtest, optimize, and share 24/7 thematic equity and crypto baskets combining live US equities (`NVDA`, `TSLA`, `AAPL`, `GOOGL`, `SP500`, `MU`, `SKHX`), Pre-IPO AI markets (`Anthropic`, `SpaceX`, `OpenAI`), commodities (`GOLD`), and Elysium/HyperCore crypto (`HYPE`, `BTC`, `ETH`).

## Features

- **Live 24/7 Market Ingestion:** Direct client-side feeds from Hyperliquid HIP-3 (`xyz`, `io`) and HyperCore with synchronized `24H` (`1h`), `7D` (`4h`), and `30D` (`1d`) candle history.
- **Interactive ETF Composer:** Build 2–10 asset custom baskets, adjust weights in real time, overlay `S&P 500` or `BTC` benchmarks, and compare **Long Exposure** vs. **1× Unlevered Delta-Neutral Basis (50/50 Split)** carry.
- **Deterministic Quant Optimizer:** One-click `Risk-Parity`, `Momentum`, and mode-aware `Carry Max` rebalancing with transparent quantitative rationale.
- **Elysium Mainnet (`99901`) Telemetry:** Live block cadence (`~100ms`), gas pricing (`$HYPE`), Elysium `kHYPE` supply, and live `kHYPE/HYPE` conversion rate via HyperEVM `StakingAccountant`.
- **Shareable Baskets & Blueprint Export:** Self-contained `?b=...` URL codec with strict input validation and structured JSON rebalance blueprint export.

## Local Development

```bash
pnpm install
pnpm dev
```

## Testing & Production Build

```bash
pnpm test
pnpm build
pnpm preview
```

## Configuration

Update launchpad, social, and explorer URLs in [`src/data/links.ts`](src/data/links.ts) prior to production deployment.

## License

MIT — see [`LICENSE`](LICENSE).
