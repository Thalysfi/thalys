# Thalys

**24/7 On-Chain Stock Basket & Synthetic ETF Composer for Elysium (Chain ID `99901`) × Hyperliquid HIP-3.**

Thalys enables traders and curators to compose, backtest, optimize, share, and non-custodially execute 24/7 thematic equity and crypto baskets combining live US equities (`NVDA`, `TSLA`, `AAPL`, `GOOGL`, `SP500`, `MU`, `SKHX`), Pre-IPO AI markets (`Anthropic`, `SpaceX`, `OpenAI`), commodities (`GOLD`), and Elysium/HyperCore crypto (`HYPE`, `BTC`, `ETH`).

## Features

- **Live 24/7 Market Ingestion:** Direct client-side feeds from Hyperliquid HIP-3 (`xyz`, `io`) and HyperCore with synchronized `24H` (`1h`), `7D` (`4h`), and `30D` (`1d`) candle history.
- **Interactive ETF Composer:** Build 2–10 asset custom baskets, adjust weights in real time, overlay `S&P 500` or `BTC` benchmarks, and compare **Long Exposure** vs. **1× Unlevered Delta-Neutral Basis (50/50 Split)** carry.
- **100% Non-Custodial Live Execution:** MetaMask-first EIP-6963 browser wallet connection, one-time `ApproveAgent` ephemeral browser-only session signer (zero withdrawal rights), per-venue IOC batch routing across HyperCore, `xyz`, and `io`, live position tracking, and 1-click reduce-only close.
- **Deterministic Quant Optimizer:** One-click `Risk-Parity`, `Momentum`, and mode-aware `Carry Max` rebalancing with transparent quantitative rationale.
- **Elysium Mainnet (`99901`) Telemetry:** Live block cadence (`~100ms`), gas pricing (`$HYPE`), Elysium `kHYPE` supply, and live `kHYPE/HYPE` conversion rate via HyperEVM `StakingAccountant`.
- **Shareable Baskets & Blueprint Export:** Self-contained `?b=...` URL codec with strict input validation and structured JSON rebalance blueprint export.

## Local Development

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

## Testing & Production Build

```bash
pnpm test
pnpm build
pnpm preview
```

## Environment Variables & Deployment

Copy [`.env.example`](.env.example) to `.env.local` or configure the same `VITE_*` variables in Vercel / Cloudflare Pages:

- `VITE_HYPERLIQUID_BUILDER_ADDRESS`: Optional Treasury `0x` address (must hold `>= 100 USDC` on Hyperliquid Perps in standard account mode to collect builder fees; automatically falls back to `0%` fee when unset or below threshold).
- `VITE_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS`: Optional builder fee in tenths of a basis point (default `50` = `0.05%`, capped at `100` = `0.10%`).
- `VITE_MONTRA_LAUNCHPAD_URL`, `VITE_TOKEN_CONTRACT_ADDRESS`, `VITE_TWITTER_URL`, `VITE_TELEGRAM_URL`, `VITE_DOCS_URL`: Official launch links.

A ready-to-use [`vercel.json`](vercel.json) is included for zero-config SPA routing and security headers.

## V2 Roadmap

Planned post-launch milestones once the token deploys on Montra Launchpad (Elysium `99901`):

- **V2.1 — Token Staking, Real Yield & Live Burn Dashboard:** Elysium `99901` smart contracts routing protocol revenue (`50%` Buyback & Burn, `30%` Real Yield in `kHYPE`/`USDC` for staked holders, `20%` Curator Bounties & Treasury) with a live on-chain revenue and burn dashboard.
- **V2.2 — Verified Basket Curators & Copy-Execution (`20%` Fee Share):** Curators publish tracked baskets to Discover with verified performance and earn `20%` of protocol fees whenever followers execute their basket.
- **V2.3 — 1-Click Drift Rebalancing & Basket Risk Guard:** Automatic delta calculation to rebalance drifted portfolio weights back to target allocations, plus basket-level TP/SL and trailing stop protection.
- **V2.4 — ERC-20 Smart Basket Vaults (`EL1Read` / `EL1Write`):** Single-token composable ETF vault shares on Elysium `99901` with automated Spot + 1× Short Perp pairing for full Delta-Neutral Basis yield.
- **V2.5 — Universal HIP-3 Universe Expansion:** Support for additional Hyperliquid HIP-3 deployers (`para`, `km`, `mkts`), global indices, commodities, and newly listed Pre-IPO markets.

## License

MIT — see [`LICENSE`](LICENSE).
