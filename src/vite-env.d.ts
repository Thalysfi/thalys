/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HYPERLIQUID_BUILDER_ADDRESS?: string;
  readonly VITE_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS?: string;
  readonly VITE_MONTRA_LAUNCHPAD_URL?: string;
  readonly VITE_TOKEN_CONTRACT_ADDRESS?: string;
  readonly VITE_TWITTER_URL?: string;
  readonly VITE_TELEGRAM_URL?: string;
  readonly VITE_DOCS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
