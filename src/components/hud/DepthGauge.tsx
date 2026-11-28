/**
 * DentalSim - Precision Vertical Depth Gauge & Biometric Steadiness Rail
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * 0.00mm–6.00mm clinical depth gauge with live sliding needle,
 * zoned for Enamel (0.00-2.00mm), Dentin (2.01-maxSafeDepthMm), and Pulp Danger (> maxSafeDepthMm).
 * Includes tremor steadiness index and idle hesitation badge.
 */

import React from 'react';
import { Clock, ShieldAlert } from 'lucide-react';
import { useSimStore } from '../../store/useSimStore';

interface DepthGaugeProps {
  isHesitating?: boolean;
}

export const DepthGauge: React.FC<DepthGaugeProps> = ({ isHesitating }) => {
  const currentDepthMm = useSimStore((s) => s.currentDepthMm);
  const selectedCase = useSimStore((s) => s.selectedCase);
  const hoveredLayer = useSimStore((s) => s.hoveredLayer);
  const tremorIndex = useSimStore((s) => s.tremorIndex);

  const maxScaleMm = 6.0;
  const maxSafeMm = selectedCase?.maxSafeDepthMm ?? 4.5;

  // Percentage heights for vertical thermometer layout
  const enamelPct = (2.0 / maxScaleMm) * 100; // ~33.3%
  const dentinPct = ((maxSafeMm - 2.0) / maxScaleMm) * 100; // e.g. (4.5 - 2.0)/6.0 = 41.7%
  const pulpPct = ((maxScaleMm - maxSafeMm) / maxScaleMm) * 100; // e.g. (6.0 - 4.5)/6.0 = 25.0%

  // Needle vertical position clamped 0% to 100%
  const needlePosPct = Math.min(
    100,
    Math.max(0, (currentDepthMm / maxScaleMm) * 100)
  );

  const isCriticalDepth = currentDepthMm > maxSafeMm;
  const isDentinZone = currentDepthMm > 2.0 && currentDepthMm <= maxSafeMm;

  // Tremor styling thresholds
  const tremorColor =
    tremorIndex > 6.5
      ? 'text-rose-400 bg-rose-500'
      : tremorIndex > 4.0
      ? 'text-amber-400 bg-amber-500'
      : 'text-emerald-400 bg-emerald-500';

  return (
    <div className="flex flex-col items-center gap-3 p-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-2xl text-slate-200 w-36 select-none">
      {/* Gauge Header */}
      <div className="flex flex-col items-center leading-tight">
        <span className="text-[10px] tracking-wider text-slate-400 font-bold uppercase">
          Depth Gauge
        </span>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span
            className={`font-mono text-xl font-extrabold ${
              isCriticalDepth
                ? 'text-rose-500 animate-pulse'
                : isDentinZone
                ? 'text-amber-400'
                : 'text-slate-100'
            }`}
          >
            {currentDepthMm.toFixed(2)}
          </span>
          <span className="text-[11px] font-semibold text-slate-400">mm</span>
        </div>
        <span
          className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded mt-0.5 ${
            hoveredLayer === 'pulp' || isCriticalDepth
              ? 'bg-rose-950/70 text-rose-400 border border-rose-800'
              : hoveredLayer === 'dentin' || isDentinZone
              ? 'bg-amber-950/70 text-amber-300 border border-amber-800'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {hoveredLayer !== 'none' ? hoveredLayer : 'Surface'}
        </span>
      </div>

      {/* Vertical Thermometer Bar */}
      <div className="relative w-8 h-64 rounded-full bg-slate-900 border border-slate-700/80 overflow-hidden flex flex-col shadow-inner">
        {/* Enamel Zone (0.00 – 2.00 mm) */}
        <div
          style={{ height: `${enamelPct}%` }}
          className="w-full bg-gradient-to-b from-slate-200/25 to-slate-200/10 border-b border-dashed border-slate-500/50 relative group"
        >
          <span className="absolute left-1 top-1 text-[8px] font-bold text-slate-300 opacity-60">
            0mm
          </span>
        </div>

        {/* Dentin Zone (2.01 – maxSafeMm) */}
        <div
          style={{ height: `${dentinPct}%` }}
          className="w-full bg-gradient-to-b from-amber-500/20 to-amber-600/30 border-b border-rose-500/70 relative group"
        >
          <span className="absolute left-1 top-0.5 text-[8px] font-bold text-amber-300/70">
            2mm
          </span>
        </div>

        {/* Pulp Danger Zone (> maxSafeMm) */}
        <div
          style={{ height: `${pulpPct}%` }}
          className="w-full bg-gradient-to-b from-rose-600/35 to-rose-700/55 relative group"
        >
          <span className="absolute left-1 top-0.5 text-[8px] font-bold text-rose-400/80 flex items-center gap-0.5">
            <ShieldAlert className="w-2.5 h-2.5 inline" /> {maxSafeMm.toFixed(1)}
          </span>
          <span className="absolute left-1 bottom-1 text-[8px] font-bold text-rose-400 opacity-50">
            6mm
          </span>
        </div>

        {/* Sliding Depth Indicator Needle */}
        <div
          className="absolute left-0 right-0 h-1 bg-white border-y border-slate-900 shadow-[0_0_8px_rgba(255,255,255,0.9)] transition-all duration-75 z-20"
          style={{ top: `${needlePosPct}%`, transform: 'translateY(-50%)' }}
        >
          {/* Triangular Pointer */}
          <div className="absolute -left-1.5 -top-1 w-0 h-0 border-y-4 border-y-transparent border-r-6 border-r-white" />
        </div>
      </div>

      {/* Zone Legend */}
      <div className="w-full flex flex-col gap-1 text-[9px] text-slate-400 font-medium px-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />{' '}
            Enamel
          </span>
          <span>&lt;2.0</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />{' '}
            Dentin
          </span>
          <span>&le;{maxSafeMm.toFixed(1)}</span>
        </div>
        <div className="flex items-center justify-between text-rose-400 font-semibold">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />{' '}
            Pulp
          </span>
          <span>&gt;{maxSafeMm.toFixed(1)}</span>
        </div>
      </div>

      {/* Divider */}
      <div className="w-full h-px bg-slate-800" />

      {/* Hand Steadiness Meter */}
      <div className="w-full flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-400 font-medium">Tremor</span>
          <span
            className={`font-mono font-bold ${
              tremorIndex > 6.5
                ? 'text-rose-400'
                : tremorIndex > 4.0
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          >
            {tremorIndex.toFixed(1)} / 10
          </span>
        </div>

        {/* Tremor Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              tremorIndex > 6.5
                ? 'bg-rose-500'
                : tremorIndex > 4.0
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, tremorIndex * 10)}%` }}
          />
        </div>
      </div>

      {/* Hesitation Indicator Badge */}
      {isHesitating && (
        <div className="w-full flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-amber-950/80 border border-amber-500/60 text-amber-300 text-[10px] font-bold animate-pulse">
          <Clock className="w-3 h-3" />
          <span>HESITATING &gt;2.5s</span>
        </div>
      )}
    </div>
  );
};

export default DepthGauge;
