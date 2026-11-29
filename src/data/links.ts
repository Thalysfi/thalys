/**
 * Centralized launch links, Elysium metadata, and Hyperliquid Builder Fee config.
 * Supports runtime overrides via Vite environment variables (.env.local / Vercel / Cloudflare Pages).
 */

const env = import.meta.env;

function cleanEnv(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

const rawFeeTenths = Number(env.VITE_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS ?? 50);
const builderFeeTenthsBps =
  Number.isFinite(rawFeeTenths) && rawFeeTenths >= 1
    ? Math.min(100, Math.round(rawFeeTenths))
    : 50;

const builderAddr = cleanEnv(env.VITE_HYPERLIQUID_BUILDER_ADDRESS, '');
const validBuilderAddr = /^0x[a-fA-F0-9]{40}$/.test(builderAddr) ? builderAddr : '';

const LIVE_THAL_CA = '0x715e99b710da1d8a1fb082c2650325189c984118';
const LIVE_GMGN_URL = `https://gmgn.ai/elysium/token/${LIVE_THAL_CA}`;

export const THALYS_LINKS = {
  brandName: 'Thalys',
  tokenTicker: '$THAL',
  chainName: 'Elysium Mainnet',
  chainId: 99901,
  launchpadUrl: cleanEnv(env.VITE_LAUNCHPAD_URL, LIVE_GMGN_URL),
  tokenContractAddress: cleanEnv(env.VITE_TOKEN_CONTRACT_ADDRESS, LIVE_THAL_CA),
  twitterUrl: cleanEnv(env.VITE_TWITTER_URL, 'https://x.com/thalyshl'),
  telegramUrl: cleanEnv(env.VITE_TELEGRAM_URL, 'https://t.me/thalysfi'),
  docsUrl: cleanEnv(env.VITE_DOCS_URL, 'https://elysium.kinetiq.xyz/docs'),
  elysiumExplorerUrl: 'https://elysium.kinetiq.xyz',
  /**
   * Hyperliquid Builder Fee configuration (Non-Custodial Protocol Revenue).
   * Set VITE_HYPERLIQUID_BUILDER_ADDRESS to your Treasury 0x address (holding >= 100 USDC on Hyperliquid Perps)
   * to automatically collect the configured builder fee in USDC on every live basket order.
   * Leave unset to execute with 0% builder fee.
   */
  hyperliquidBuilderAddress: validBuilderAddr,
  hyperliquidBuilderFeeTenthsBps: builderFeeTenthsBps,
  hyperliquidBuilderMaxFeeRate: `${(builderFeeTenthsBps / 1000).toFixed(2)}%` as `${string}%`,
} as const;
