<div align="center">

<a href="https://thalysfi.com">
  <img src="./assets/readme-hero.svg" alt="Thalys — 24/7 On-Chain Stock & Pre-IPO AI ETF Composer on Elysium 99901 and Hyperliquid HIP-3" width="100%" />
</a>

<br /><br />

[![Live App](https://img.shields.io/badge/LIVE_APP-thalysfi.com-D4B475?style=for-the-badge&logo=vercel&logoColor=07080A&labelColor=0E1015)](https://thalysfi.com)
[![Trade THAL](https://img.shields.io/badge/ASCEND_LAUNCH-$THAL_GMGN-34D399?style=for-the-badge&labelColor=0E1015)](https://gmgn.ai/elysium/token/0x715e99b710da1d8a1fb082c2650325189c984118)
[![Follow X](https://img.shields.io/badge/X-@thalyshl-F5F3EE?style=for-the-badge&logo=x&logoColor=F5F3EE&labelColor=0E1015)](https://x.com/thalyshl)
[![Elysium Mainnet](https://img.shields.io/badge/ELYSIUM-Chain_99901_~100ms-34D399?style=for-the-badge&labelColor=0E1015)](https://elysium.kinetiq.xyz)
[![Hyperliquid HIP-3](https://img.shields.io/badge/HYPERLIQUID-HIP--3_Mainnet-34D399?style=for-the-badge&labelColor=0E1015)](https://app.hyperliquid.xyz)
[![License: MIT](https://img.shields.io/badge/LICENSE-MIT-98A1B2?style=for-the-badge&labelColor=0E1015)](./LICENSE)

<br />

**Institutional 24/7 On-Chain Stock Basket & Synthetic ETF Composer for Elysium (`99901`) × Hyperliquid HIP-3.**  
*Compose, backtest, stress-test, optimize, and execute US equities, Pre-IPO AI leaders, gold, and crypto baskets — 100% non-custodial.*

</div>

---

## Live Platform Overview

**Thalys** bridges 24/7 Hyperliquid HIP-3 equity markets (`xyz`, `io`) and HyperCore crypto with **Elysium Mainnet (`99901`)** sub-second execution telemetry — with zero backend custody and zero market close.

| Module | What It Does | Wallet Required? |
| :--- | :--- | :---: |
| **24/7 ETF Composer** | Build 2–10 asset custom baskets across `NVDA`, `ANT` (Anthropic), `SPCX` (SpaceX), `OAI` (OpenAI), `TSLA`, `MU`, `SKHX`, `SP500`, `GOLD`, `HYPE`, `BTC`, and `ETH`. Compare **Long Exposure** vs. **1× Unlevered Delta-Neutral Basis** carry with `S&P 500` & `BTC` benchmark overlays (`24H` / `7D` / `30D`). | No |
| **Deterministic Quant Optimizer** | One-click `Risk-Parity`, `Momentum`, and mode-aware `Carry Max` weight rebalancing backed by transparent quantitative rationale. | No |
| **24/7 Quant Lab** | **Live Funding & Basis Yield Radar** across all 22 markets (`Crowded Long`, `High Carry`, `Short Squeeze Risk`), **9×9 Cross-Asset Correlation Matrix (`7D` / `30D`)**, and interactive **Empirical Beta Crash Stress-Test + Best Hedge Finder**. | No |
| **Non-Custodial Live Execution** | MetaMask-first **EIP-6963** connection, one-time `ApproveAgent` ephemeral browser-only session signer (zero withdrawal permissions), live HIP-3 Asset ID & `szDecimals` resolution, per-venue IOC batch execution, live positions, and 1-click reduce-only close. | Yes (MetaMask / EVM) |
| **Elysium (`99901`) Telemetry** | Live `~100ms` block cadence, `$HYPE` gas estimation, bridged `kHYPE` supply, live `kHYPE/HYPE` conversion rate via HyperEVM `StakingAccountant`, and 1-click MetaMask network switcher. | Optional |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Thalys Web Client (100% Non-Custodial · Zero Backend)"]
        UI["Overview · Discover · ETF Composer · Quant Lab"]
        Engine["Quant & Analytics Engine\n(NAV · Risk-Parity · Correlation · Beta · Order Planner)"]
        Wallet["MetaMask EIP-6963 + Ephemeral Session Signer\n(sessionStorage · Zero Withdrawal Rights)"]
        UI <--> Engine
        UI <--> Wallet
    end

    subgraph HL["Hyperliquid Mainnet"]
        Info["Info API\n(HyperCore · HIP-3 xyz & io Candles, OI, Funding)"]
        Exch["Exchange API\n(Per-Venue IOC Batch Orders + Builder Codes)"]
    end

    subgraph Ely["Elysium Mainnet (Chain ID 99901) & HyperEVM"]
        ElyRPC["rpc.elysium.kinetiq.xyz\n(~100ms Blocks · HYPE Gas · kHYPE)"]
        Staking["HyperEVM StakingAccountant\n(Live kHYPE / HYPE Rate)"]
    end

    Engine -->|"Keyless 24/7 Feeds"| Info
    Wallet -->|"Signed IOC Orders"| Exch
    UI -->|"JSON-RPC Telemetry"| ElyRPC
    UI -->|"eth_call"| Staking
```

---

## Quick Start

```bash
git clone https://github.com/Thalysfi/thalys.git
cd thalys
pnpm install
cp .env.example .env.local
pnpm dev
```

### Testing & Production Build

```bash
pnpm test     # Vitest unit suite (quant math, execution wire planning, analytics)
pnpm build    # TypeScript strict check + production Vite bundle
pnpm preview  # Local production preview server
```

---

## Environment Variables & Deployment

Copy [`.env.example`](./.env.example) to `.env.local` or configure the same `VITE_*` variables in **Vercel** / **Cloudflare Pages**:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_HYPERLIQUID_BUILDER_ADDRESS` | Optional Treasury `0x` address holding `>= 100 USDC` on Hyperliquid Perps (standard mode) to collect builder fees. Automatically falls back to `0%` fee when unset or below threshold. | `""` (`0%` fee) |
| `VITE_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS` | Builder fee in tenths of a basis point (`50` = `0.05%`, capped at `100` = `0.10%`). | `50` |
| `VITE_LAUNCHPAD_URL` | Official Ascend / GMGN token trading link. | `gmgn.ai/elysium/token/0x715e…4118` |
| `VITE_TOKEN_CONTRACT_ADDRESS` | Official Elysium ERC-20 `$THAL` contract address. | `0x715e99b710da1d8a1fb082c2650325189c984118` |
| `VITE_TWITTER_URL` | Official X / Twitter profile URL. | `https://x.com/thalyshl` |
| `VITE_TELEGRAM_URL` | Official Telegram community URL. | `https://t.me/thalysfi` |
| `VITE_DOCS_URL` | Documentation URL. | Elysium Docs |

A production [`vercel.json`](./vercel.json) is included for zero-config SPA routing and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).

---

## V2 Roadmap

Planned post-launch milestones following the **Ascend Launchpad (Elysium `99901`)** deployment (`$THAL`: `0x715e99b710da1d8a1fb082c2650325189c984118`):

- **V2.1 — Token Staking, Real Yield & Live Burn Dashboard:** Elysium `99901` smart contracts routing protocol revenue (`50%` Buyback & Burn, `30%` Real Yield in `kHYPE`/`USDC` for staked holders, `20%` Curator Bounties & Treasury) with a live on-chain revenue and burn dashboard.
- **V2.2 — Verified Basket Curators & Copy-Execution (`20%` Fee Share):** Curators publish tracked baskets to Discover with verified performance and earn `20%` of protocol fees whenever followers execute their basket.
- **V2.3 — 1-Click Drift Rebalancing & Basket Risk Guard:** Automatic delta calculation to rebalance drifted portfolio weights back to target allocations, plus basket-level TP/SL and trailing stop protection.
- **V2.4 — ERC-20 Smart Basket Vaults (`EL1Read` / `EL1Write`):** Single-token composable ETF vault shares on Elysium `99901` with automated Spot + 1× Short Perp pairing for full Delta-Neutral Basis yield.
- **V2.5 — Universal HIP-3 Universe Expansion:** Support for additional Hyperliquid HIP-3 deployers (`para`, `km`, `mkts`), global indices, commodities, and newly listed Pre-IPO markets.

---

## License

MIT — see [`LICENSE`](./LICENSE).
