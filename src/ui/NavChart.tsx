import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { BasketMode } from '../data/assets';
import type { NavPoint } from '../engine/quant';
import { fmtDateLabel, fmtSignedPct } from './format';

interface NavChartProps {
  series: NavPoint[];
  benchmarkSeries?: Array<{ t: number; nav: number }>;
  benchmarkLabel?: string;
  mode: BasketMode;
  loading?: boolean;
}

export function NavChart({
  series,
  benchmarkSeries = [],
  benchmarkLabel,
  mode,
  loading = false,
}: NavChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = 760;
  const H = 260;
  const PAD = { top: 20, right: 16, bottom: 28, left: 48 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const computed = useMemo(() => {
    if (series.length < 2) return null;

    const navVals = series.map((p) => p.nav);
    const benchVals = benchmarkSeries.map((p) => p.nav);
    const allVals = [...navVals, ...benchVals, 100];
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const padRange = Math.max((rawMax - rawMin) * 0.14, 0.35);
    const minY = rawMin - padRange;
    const maxY = rawMax + padRange;
    const spanY = maxY - minY || 1;

    const toX = (idx: number) => PAD.left + (idx / (series.length - 1)) * plotW;
    const toY = (val: number) => PAD.top + (1 - (val - minY) / spanY) * plotH;

    const points = series.map((p, i) => ({
      x: toX(i),
      y: toY(p.nav),
      t: p.t,
      nav: p.nav,
    }));

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(' ');

    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(
      PAD.top + plotH
    ).toFixed(2)} L ${points[0].x.toFixed(2)} ${(PAD.top + plotH).toFixed(2)} Z`;

    const benchPath =
      benchmarkSeries.length === series.length
        ? benchmarkSeries
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(2)} ${toY(p.nav).toFixed(2)}`)
            .join(' ')
        : '';

    const yTicks = [0, 0.33, 0.66, 1].map((frac) => {
      const val = maxY - frac * spanY;
      return { val, y: toY(val) };
    });

    const baseLineY = toY(100);
    const xTicks = [0, Math.floor((series.length - 1) / 2), series.length - 1].map((idx) => ({
      x: toX(idx),
      label: fmtDateLabel(series[idx].t, true),
    }));

    const finalNav = series[series.length - 1].nav;
    const strokeColor =
      mode === 'basis' ? '#D4B475' : finalNav >= 100 ? '#34D399' : '#F87171';

    return { points, linePath, areaPath, benchPath, yTicks, baseLineY, xTicks, strokeColor };
  }, [series, benchmarkSeries, mode, plotW, plotH]);

  if (loading && !computed) {
    return (
      <div className="flex h-[260px] items-center justify-center rounded-xl border border-white/[0.06] bg-[#0A0C10]">
        <div className="flex items-center gap-2 font-mono text-xs text-[#949BA8]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#D4B475]" />
          Loading live HIP-3 &amp; HyperCore candles…
        </div>
      </div>
    );
  }

  if (!computed) {
    return (
      <div className="flex h-[260px] items-center justify-center rounded-xl border border-white/[0.06] bg-[#0A0C10] font-mono text-xs text-[#949BA8]">
        Waiting for aligned candle data…
      </div>
    );
  }

  const activePoint = hoverIdx !== null ? computed.points[hoverIdx] : null;
  const activeBench =
    hoverIdx !== null && benchmarkSeries.length === series.length
      ? benchmarkSeries[hoverIdx]
      : null;

  const gradId = `thalys-grad-${mode}`;

  return (
    <div className="relative select-none rounded-xl border border-white/[0.06] bg-[#090B0F] p-2 sm:p-3">
      {/* Hover Readout Bar */}
      <div className="mb-1 flex min-h-[22px] flex-wrap items-center justify-between gap-2 px-2 font-mono text-[11px]">
        {activePoint ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#949BA8]">{fmtDateLabel(activePoint.t)}</span>
            <span className="tabular-nums font-medium text-[#F3F1EC]">
              NAV {activePoint.nav.toFixed(2)}{' '}
              <span
                className={
                  activePoint.nav >= 100 ? 'text-[#34D399]' : 'text-[#F87171]'
                }
              >
                ({fmtSignedPct(activePoint.nav - 100)})
              </span>
            </span>
            {activeBench && benchmarkLabel && (
              <span className="tabular-nums text-[#949BA8]">
                {benchmarkLabel}: {activeBench.nav.toFixed(2)} · Alpha{' '}
                <span
                  className={
                    activePoint.nav - activeBench.nav >= 0
                      ? 'text-[#D4B475]'
                      : 'text-[#F87171]'
                  }
                >
                  {fmtSignedPct(activePoint.nav - activeBench.nav)}
                </span>
              </span>
            )}
          </div>
        ) : (
          <span className="text-[#5F6673]">
            {mode === 'basis'
              ? 'Projected 1× Delta-Neutral Carry Curve (50% Spot Long / 50% 1× Short Perp)'
              : 'Live Rebased Synthetic NAV (Base 100 · Real Hyperliquid HIP-3 & HyperCore Candles)'}
          </span>
        )}
        {benchmarkLabel && computed.benchPath && (
          <span className="flex items-center gap-1.5 text-[10px] text-[#949BA8]">
            <span className="inline-block h-[1px] w-3 border-t border-dashed border-[#949BA8]" />
            {benchmarkLabel}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[220px] w-full sm:h-[250px]"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * W;
          const frac = Math.max(0, Math.min(1, (relX - PAD.left) / plotW));
          const idx = Math.round(frac * (computed.points.length - 1));
          setHoverIdx(idx);
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={computed.strokeColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={computed.strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal grid */}
        {computed.yTicks.map((tk, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={tk.y}
              y2={tk.y}
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={tk.y + 3.5}
              textAnchor="end"
              fill="#5F6673"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {tk.val.toFixed(1)}
            </text>
          </g>
        ))}

        {/* Base 100 reference hairline */}
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={computed.baseLineY}
          y2={computed.baseLineY}
          stroke="rgba(212,180,117,0.22)"
          strokeDasharray="3 4"
          strokeWidth="1"
        />

        {/* Benchmark dashed overlay */}
        {computed.benchPath && (
          <motion.path
            d={computed.benchPath}
            fill="none"
            stroke="rgba(148,155,168,0.55)"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            initial={false}
            animate={{ d: computed.benchPath }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />
        )}

        {/* Smooth area & line */}
        <motion.path
          d={computed.areaPath}
          fill={`url(#${gradId})`}
          initial={false}
          animate={{ d: computed.areaPath }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        />
        <motion.path
          d={computed.linePath}
          fill="none"
          stroke={computed.strokeColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ d: computed.linePath }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        />

        {/* Latest point glow dot */}
        <circle
          cx={computed.points[computed.points.length - 1].x}
          cy={computed.points[computed.points.length - 1].y}
          r="3.5"
          fill={computed.strokeColor}
        />

        {/* Hover crosshair */}
        {activePoint && (
          <g>
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="rgba(255,255,255,0.22)"
              strokeDasharray="2 3"
              strokeWidth="1"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="5"
              fill="#07080A"
              stroke={computed.strokeColor}
              strokeWidth="2"
            />
          </g>
        )}

        {/* X Axis Labels */}
        {computed.xTicks.map((tk, i) => (
          <text
            key={i}
            x={tk.x}
            y={H - 6}
            textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            fill="#5F6673"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {tk.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function Sparkline({
  values,
  color,
  width = 88,
  height = 28,
}: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) {
    return <div style={{ width, height }} className="rounded bg-white/[0.03]" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stroke = color ?? (values[values.length - 1] >= values[0] ? '#34D399' : '#F87171');
  const d = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
