/**
 * DentalSim - Patient Vitals & ECG Monitor Component
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * Real-time animated ECG oscilloscope waveform synced to heartRateBpm,
 * with hemodynamic distress indicators (distress > 115 BPM).
 */

import React from 'react';
import { Heart, Activity, AlertTriangle } from 'lucide-react';
import { useSimStore } from '../../store/useSimStore';

export const VitalsMonitor: React.FC = () => {
  const heartRateBpm = useSimStore((s) => s.heartRateBpm);
  const activeStressEvent = useSimStore((s) => s.activeStressEvent);

  const isDistressed = heartRateBpm > 115;
  const isTachycardia = activeStressEvent === 'tachycardia';

  // ECG pulse animation speed dynamically calibrated to BPM (60s / BPM)
  const pulseDurationSec = Number((60 / Math.max(40, heartRateBpm)).toFixed(2));

  return (
    <div
      className={`flex items-center gap-3 px-3.5 py-1.5 rounded-lg border transition-all duration-300 backdrop-blur-md ${
        isDistressed
          ? 'bg-rose-950/40 border-rose-500/60 shadow-lg shadow-rose-900/30'
          : 'bg-slate-900/70 border-slate-800 shadow-sm'
      }`}
    >
      {/* Animated Heart Icon */}
      <div className="relative flex items-center justify-center">
        <Heart
          className={`w-5 h-5 transition-transform duration-150 ${
            isDistressed
              ? 'text-rose-500 fill-rose-500 animate-ping'
              : 'text-emerald-400 fill-emerald-500/30'
          }`}
          style={{ animationDuration: `${pulseDurationSec}s` }}
        />
        <Heart
          className={`w-5 h-5 absolute ${
            isDistressed ? 'text-rose-400 fill-rose-500' : 'text-emerald-400'
          }`}
        />
      </div>

      {/* SVG Oscilloscope ECG Waveform */}
      <div className="w-24 h-7 overflow-hidden relative flex items-center">
        <svg
          viewBox="0 0 120 30"
          className="w-full h-full stroke-current"
          preserveAspectRatio="none"
        >
          {/* Subtle Grid Baseline */}
          <line
            x1="0"
            y1="15"
            x2="120"
            y2="15"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
            strokeDasharray="2,2"
          />

          {/* Animated Clinical ECG Trace */}
          <path
            d="M 0,15 L 20,15 L 24,12 L 28,15 L 34,15 L 38,28 L 44,2 L 50,22 L 54,15 L 64,15 L 70,11 L 76,15 L 120,15"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`${
              isDistressed
                ? 'stroke-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.8)]'
                : 'stroke-emerald-400 drop-shadow-[0_0_4px_rgba(52,211,153,0.5)]'
            }`}
            style={{
              strokeDasharray: 140,
              strokeDashoffset: 0,
              animation: `ecgSweep ${pulseDurationSec}s linear infinite`,
            }}
          />
        </svg>

        {/* CSS Animation keyframe for continuous ECG sweep */}
        <style>{`
          @keyframes ecgSweep {
            0% { stroke-dashoffset: 140; opacity: 0.3; }
            40% { stroke-dashoffset: 0; opacity: 1; }
            80% { stroke-dashoffset: -70; opacity: 0.8; }
            100% { stroke-dashoffset: -140; opacity: 0.2; }
          }
        `}</style>
      </div>

      {/* Numeric BPM Readout */}
      <div className="flex flex-col items-start leading-none">
        <div className="flex items-center gap-1">
          <span
            className={`font-mono text-base font-bold tracking-tight ${
              isDistressed ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
            }`}
          >
            {heartRateBpm}
          </span>
          <span className="text-[10px] text-slate-400 uppercase font-semibold">
            BPM
          </span>
        </div>
        <div className="flex items-center gap-1 text-[9px] font-medium tracking-wide">
          {isTachycardia ? (
            <span className="text-rose-400 flex items-center gap-0.5 font-bold">
              <AlertTriangle className="w-2.5 h-2.5" /> TACHYCARDIA
            </span>
          ) : isDistressed ? (
            <span className="text-amber-400">DISTRESS</span>
          ) : (
            <span className="text-slate-400 flex items-center gap-0.5">
              <Activity className="w-2.5 h-2.5 text-emerald-500" /> NORMAL SINUS
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default VitalsMonitor;
