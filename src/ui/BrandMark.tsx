import { ASSET_MAP } from '../data/assets';

/**
 * Thalys Architectural Greek Monogram — tapered Ionic-T crest with
 * golden-ratio bevels and clean optical balance from 16px to 512px.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  const uid = `thalys-mark-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5E5BD" />
          <stop offset="52%" stopColor="#D4B475" />
          <stop offset="100%" stopColor="#9A7A3F" />
        </linearGradient>
        <linearGradient id={`${uid}-ring`} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D4B475" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#F3F1EC" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#D4B475" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Precision Chamfered Obsidian Crest */}
      <rect x="2" y="2" width="60" height="60" rx="15" fill="#0B0D12" />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="14.25"
        stroke={`url(#${uid}-ring)`}
        strokeWidth="1.25"
      />

      {/* Inner Architectural Hairline Diamond Frame */}
      <path
        d="M32 9.5L54.5 32L32 54.5L9.5 32L32 9.5Z"
        stroke="#D4B475"
        strokeOpacity="0.16"
        strokeWidth="1"
      />

      {/* Sculpted Tapered Greek Ionic Capital (Flared Entablature) */}
      <path
        d="M15.5 18.5C15.5 17.67 16.17 17 17 17H47C47.83 17 48.5 17.67 48.5 18.5V19.6C48.5 21.1 47.45 22.38 45.98 22.68L41.5 23.6H22.5L18.02 22.68C16.55 22.38 15.5 21.1 15.5 19.6V18.5Z"
        fill={`url(#${uid}-gold)`}
      />

      {/* Central Chiseled Pillar (Tapered Classical Stem with Negative-Space Flute) */}
      <path
        d="M27.6 25.4H36.4L34.9 47.2C34.82 48.22 33.97 49 32.95 49H31.05C30.03 49 29.18 48.22 29.1 47.2L27.6 25.4Z"
        fill="#F3F1EC"
      />
      {/* Fine Golden Vertical Flute Accent */}
      <path
        d="M32 25.8V46.6"
        stroke="#0B0D12"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Twin Minimalist Ionic Volute Wing Accents */}
      <path
        d="M20 27.5L24.5 27.5L23.5 39.5L20 36.2V27.5Z"
        fill={`url(#${uid}-gold)`}
        fillOpacity="0.58"
      />
      <path
        d="M44 27.5L39.5 27.5L40.5 39.5L44 36.2V27.5Z"
        fill={`url(#${uid}-gold)`}
        fillOpacity="0.58"
      />
    </svg>
  );
}

export function AssetChip({
  ticker,
  size = 'md',
}: {
  ticker: string;
  size?: 'sm' | 'md';
}) {
  const meta = ASSET_MAP[ticker];
  const color = meta?.accent ?? '#D4B475';
  const isSm = size === 'sm';
  return (
    <span
      className={`${
        isSm ? 'h-6 w-6 text-[9px]' : 'h-7 w-7 text-[10px]'
      } inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#141720] font-mono font-semibold tracking-tight text-[#F3F1EC] ring-2 ring-[#0E1015]`}
      style={{
        boxShadow: `inset 0 0 0 1px ${color}55`,
      }}
      title={meta ? `${meta.name} (${meta.coin})` : ticker}
    >
      {isSm ? (
        <span style={{ color }}>{ticker.slice(0, 2)}</span>
      ) : (
        <>
          <span
            className="mr-0.5 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: color }}
          />
          {ticker.slice(0, 2)}
        </>
      )}
    </span>
  );
}
