/**
 * Centralized launch links, Elysium metadata, and Hyperliquid Builder Fee config.
 * Update this single file before going live on Montra Launchpad.
 */
export const THALYS_LINKS = {
  brandName: 'Thalys',
  tokenTicker: '$THAL',
  chainName: 'Elysium Mainnet',
  chainId: 99901,
  // Update once deployed on Montra Launchpad:
  montraLaunchpadUrl: 'https://elysium.kinetiq.xyz',
  tokenContractAddress: 'Launching on Montra · Elysium 99901',
  twitterUrl: 'https://x.com/thalysfi',
  telegramUrl: 'https://t.me/thalysfi',
  docsUrl: 'https://elysium.kinetiq.xyz/docs',
  elysiumExplorerUrl: 'https://elysium.kinetiq.xyz',
  /**
   * Hyperliquid Builder Fee configuration (Non-Custodial Protocol Revenue).
   * Paste your Thalys Treasury 0x address (must hold >= 100 USDC on Hyperliquid Perps)
   * to automatically collect 0.05% (5 bps) builder fee in USDC on every live basket order.
   * Leave empty '' to execute with 0% builder fee.
   */
  hyperliquidBuilderAddress: '',
  hyperliquidBuilderFeeTenthsBps: 50, // 50 = 5 bps = 0.05% (Hyperliquid perp max is 100 = 0.10%)
  hyperliquidBuilderMaxFeeRate: '0.05%' as `${string}%`,
} as const;
