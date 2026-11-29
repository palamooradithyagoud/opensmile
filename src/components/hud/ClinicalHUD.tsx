/**
 * DentalSim - Surgical Heads-Up Display (HUD) Master Overlay
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * High-contrast dark clinical theme with pointer-events-none pass-through
 * to the underlying Three.js canvas. Coordinates telemetry recording,
 * Web Audio drill synthesizer, global 1–4 hotkeys, and real-time alerts.
 */

import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  Clock,
  Shield,
  Activity,
  Flame,
  Droplets,
  Zap,
  Syringe,
} from 'lucide-react';
import { useSimStore, ToolType } from '../../store/useSimStore';
import { useTelemetryRecorder } from '../../hooks/useTelemetryRecorder';
import { useDrillAudio } from '../../hooks/useDrillAudio';
import { VitalsMonitor } from './VitalsMonitor';
import { DepthGauge } from './DepthGauge';
import { ToolDock } from './ToolDock';
import { PreOpBriefing } from './PreOpBriefing';
import { PostOpSummary } from './PostOpSummary';

export const ClinicalHUD: React.FC = () => {
  // Mount 10Hz telemetry recorder & Web Audio synthesizer hooks
  const { isHesitating } = useTelemetryRecorder();
  const { resumeAudio } = useDrillAudio();

  // Zustand Store Selectors
  const phase = useSimStore((s) => s.phase);
  const activeTool = useSimStore((s) => s.activeTool);
  const isAnesthetized = useSimStore((s) => s.isAnesthetized);
  const anesthesiaRemainingSec = useSimStore((s) => s.anesthesiaRemainingSec);
  const selectedCase = useSimStore((s) => s.selectedCase);
  const elapsedMs = useSimStore((s) => s.elapsedMs);
  const cariesRemainingPct = useSimStore((s) => s.cariesRemainingPct);
  const activeStressEvent = useSimStore((s) => s.activeStressEvent);
  const bleedingOpacity = useSimStore((s) => s.bleedingOpacity);
  const isFlinching = useSimStore((s) => s.isFlinching);
  const safetyScore = useSimStore((s) => s.safetyScore);
  const alerts = useSimStore((s) => s.alerts);
  const setTool = useSimStore((s) => s.setTool);

  const isPulpBreached = alerts.some((a) =>
    a.message.includes('PULP_EXPOSURE_CRITICAL')
  );

  const eventFeedRef = useRef<HTMLDivElement | null>(null);

  // 1. Procedure Timer (updates elapsedMs during active phase)
  useEffect(() => {
    if (phase !== 'active') return;

    const timer = window.setInterval(() => {
      useSimStore.setState((s) => ({ elapsedMs: s.elapsedMs + 1000 }));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase]);

  // Anesthesia countdown timer
  useEffect(() => {
    if (phase !== 'active' || !isAnesthetized) return;

    const timer = window.setInterval(() => {
      useSimStore.setState((s) => {
        const next = Math.max(0, s.anesthesiaRemainingSec - 1);
        return {
          anesthesiaRemainingSec: next,
          isAnesthetized: next > 0,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, isAnesthetized]);

  // 2. Global Keyboard Shortcuts (1, 2, 3, 4 to switch active instrument)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      const keyMap: Record<string, ToolType> = {
        '1': 'diamond_bur',
        '2': 'excavator',
        '3': 'suction',
        '4': 'syringe',
      };

      if (keyMap[e.key]) {
        e.preventDefault();
        setTool(keyMap[e.key]);
        resumeAudio();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setTool, resumeAudio]);

  // 3. Auto-scroll event feed on new alert
  useEffect(() => {
    if (eventFeedRef.current) {
      eventFeedRef.current.scrollTop = eventFeedRef.current.scrollHeight;
    }
  }, [alerts.length]);

  // Formatted timer MM:SS
  const totalSec = Math.floor(elapsedMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}`;

  // Caries Cleared Progress (0% to 100%)
  const cariesClearedPct = Math.min(
    100,
    Math.max(0, Number((100 - cariesRemainingPct).toFixed(1)))
  );

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden font-sans">
      {/* 1. Modal Phase Overlays */}
      {phase === 'pre_op' && <PreOpBriefing onStartProcedure={resumeAudio} />}
      {phase === 'completed' && <PostOpSummary />}

      {/* 2. Full-Screen Visual Complication Vignettes */}
      {/* Bleeding Blood Pool Vignette */}
      {bleedingOpacity > 0 && phase === 'active' && (
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none z-10"
          style={{
            backgroundColor: `rgba(185, 28, 28, ${Math.min(
              0.8,
              bleedingOpacity * 0.75
            )})`,
            boxShadow: `inset 0 0 ${120 * bleedingOpacity}px rgba(127, 29, 29, 0.95)`,
          }}
        />
      )}

      {/* Sudden Patient Flinch Red Flash & Jolt */}
      {isFlinching && phase === 'active' && (
        <div className="absolute inset-0 bg-rose-600/25 pointer-events-none z-20 animate-ping border-4 border-rose-500" />
      )}

      {/* Critical Pulp Exposure Flash / Vignette */}
      <div
        className={`absolute inset-0 bg-red-600/30 shadow-[inset_0_0_120px_rgba(220,38,38,0.9)] pointer-events-none z-20 transition-opacity duration-300 ${
          phase === 'active' && isPulpBreached ? 'opacity-100 animate-pulse' : 'opacity-0'
        }`}
      />

      {/* 3. Top Telemetry Header */}
      <header className="absolute top-0 left-0 right-0 p-3 flex items-center justify-between gap-4 z-30">
        {/* Left: Case Demographics & Elapsed Time */}
        <div className="flex items-center gap-2.5 p-2 px-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl pointer-events-auto">
          <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-sky-950 text-sky-400 border border-sky-800">
            {selectedCase.id.toUpperCase()}
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-xs font-bold text-white tracking-tight">
              {selectedCase.patientName}
            </span>
            <span className="text-[10px] text-slate-400">
              {selectedCase.age}yo &bull; {selectedCase.weightKg}kg
            </span>
          </div>

          <div className="h-5 w-px bg-slate-800 mx-1" />

          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-200">
            <Clock className="w-4 h-4 text-sky-400" />
            <span>{timeStr}</span>
          </div>
        </div>

        {/* Center: Caries Cleared Progress Bar + Active Stress Banner */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
          {/* Progress Bar Container */}
          <div className="w-full p-2 px-3.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl pointer-events-auto flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Caries Cleared</span>
            </div>

            <div className="flex-1 h-3 rounded-full bg-slate-900 border border-slate-800 overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 transition-all duration-300 rounded-full"
                style={{ width: `${cariesClearedPct}%` }}
              />
            </div>

            <span className="font-mono text-xs font-bold text-white shrink-0">
              {cariesClearedPct.toFixed(1)}%
            </span>
          </div>

          {/* Step 1 Pre-Drilling Local Anesthesia Banner */}
          {phase === 'active' && !isAnesthetized && (
            <div className="w-full py-1.5 px-4 rounded-lg border border-cyan-400 bg-cyan-950/90 text-cyan-200 text-xs font-bold text-center flex items-center justify-center gap-2 shadow-lg animate-pulse pointer-events-auto">
              <Syringe className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>
                {activeTool === 'syringe'
                  ? 'Click or tap the highlighted gum area to inject Lidocaine'
                  : 'Step 1: Select Syringe [4] & click/tap gum area to administer local anesthesia'}
              </span>
            </div>
          )}

          {/* Active Stress Banner */}
          {activeStressEvent !== 'none' && (
            <div
              className={`w-full py-1.5 px-4 rounded-lg border text-xs font-bold text-center flex items-center justify-center gap-2 shadow-lg animate-pulse pointer-events-auto ${
                activeStressEvent === 'bleeding'
                  ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                  : activeStressEvent === 'flinch'
                  ? 'bg-amber-950/90 border-amber-500 text-amber-200'
                  : 'bg-rose-950/90 border-rose-500 text-rose-200'
              }`}
            >
              {activeStressEvent === 'bleeding' && (
                <>
                  <Droplets className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    ACUTE GINGIVAL BLEEDING &mdash; Hold HVE Suction [3] to clear
                    field before drilling!
                  </span>
                </>
              )}

              {activeStressEvent === 'flinch' && (
                <>
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    SUDDEN PATIENT FLINCH &mdash; RELEASE DRILL WITHIN 400MS TO
                    AVOID LACERATION!
                  </span>
                </>
              )}

              {activeStressEvent === 'tachycardia' && (
                <>
                  <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    ANESTHESIA WEAR-OFF / TACHYCARDIA &mdash; Switch to Syringe
                    [4] to administer top-up block!
                  </span>
                </>
              )}
            </div>
          )}

          {/* Adaptive Control Hint Pill */}
          {phase === 'active' && isAnesthetized && activeStressEvent === 'none' && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300 pointer-events-auto">
              <span className="hidden sm:inline">Left-Click &amp; Hold to operate tool &bull; Right-Click Drag to rotate</span>
              <span className="sm:hidden">1-Finger Drag to operate tool &bull; 2-Finger Pinch/Drag to rotate &amp; zoom</span>
              {anesthesiaRemainingSec > 0 && (
                <span className="font-mono text-cyan-400 font-bold ml-1">
                  &bull; Anesthesia: {Math.floor(anesthesiaRemainingSec / 60)}:
                  {String(anesthesiaRemainingSec % 60).padStart(2, '0')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: Vitals Monitor & Safety Score Badge */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <VitalsMonitor />

          <div className="flex items-center gap-2 p-2 px-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl">
            <Shield
              className={`w-4 h-4 ${
                safetyScore >= 80
                  ? 'text-emerald-400'
                  : safetyScore >= 70
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            />
            <div className="flex flex-col leading-tight">
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                Safety
              </span>
              <span
                className={`font-mono text-sm font-extrabold ${
                  safetyScore >= 80
                    ? 'text-emerald-400'
                    : safetyScore >= 70
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {safetyScore} / 100
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 4. Left Instrument Telemetry Rail */}
      <aside className="absolute left-3 top-20 bottom-24 flex flex-col justify-center pointer-events-auto z-30">
        <DepthGauge isHesitating={isHesitating} />
      </aside>

      {/* 5. Right Live Event Feed */}
      <aside className="absolute right-3 top-20 w-72 max-h-80 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-2xl p-3 flex flex-col pointer-events-auto z-30">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-sky-400" /> Surgical
            Telemetry Feed
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {alerts.length} alerts
          </span>
        </div>

        {/* Scrollable Event List */}
        <div
          ref={eventFeedRef}
          className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs max-h-64"
        >
          {alerts.length === 0 ? (
            <div className="text-[11px] text-slate-400 text-center py-6 italic">
              Operative field clear &bull; No alerts logged
            </div>
          ) : (
            alerts.map((alert) => {
              const aMins = Math.floor(alert.timeSec / 60);
              const aSecs = alert.timeSec % 60;
              const aTime = `${String(aMins).padStart(2, '0')}:${String(
                aSecs
              ).padStart(2, '0')}`;
              const isCritical = alert.severity === 'critical';

              return (
                <div
                  key={alert.id}
                  className={`p-2 rounded-lg border leading-tight flex items-start gap-2 ${
                    isCritical
                      ? 'bg-rose-950/40 border-rose-800/60 text-rose-300'
                      : 'bg-amber-950/40 border-amber-800/60 text-amber-300'
                  }`}
                >
                  <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-slate-900 shrink-0 text-slate-300">
                    {aTime}
                  </span>
                  <span className="flex-1 text-[11px]">{alert.message}</span>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* 6. Bottom Instrument Dock */}
      <footer className="absolute bottom-4 left-0 right-0 flex justify-center pointer-events-none z-30">
        <ToolDock />
      </footer>
    </div>
  );
};

export default ClinicalHUD;
