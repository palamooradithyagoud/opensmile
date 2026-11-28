import { useEffect } from 'react';
import { DentalCanvas } from '../components/sim';
import {
  ANESTHESIA_ONSET_SEC,
  DentalTool,
  formatCountdown,
  MAX_SAFE_DOSE_ML,
  MAX_SYRINGE_ML,
  MIN_SAFE_DOSE_ML,
  PatientStatus,
  useSimStore,
} from '../store/useSimStore';

const TOOLS: Array<{ id: DentalTool; label: string }> = [
  { id: 'diamond_bur', label: 'Diamond Bur' },
  { id: 'excavator', label: 'Excavator' },
  { id: 'suction', label: 'Suction' },
  { id: 'syringe', label: 'Syringe' },
];

function getStatusBadge(status: PatientStatus): { label: string; className: string } {
  switch (status) {
    case 'underdosed':
      return { label: 'Under-Dosed', className: 'text-amber-300' };
    case 'anesthetized':
      return { label: 'Anesthetized', className: 'text-emerald-400' };
    case 'waking_up':
      return { label: 'WAKING UP!', className: 'text-orange-400 animate-pulse' };
    case 'coma':
      return { label: 'COMA (OVERDOSE)', className: 'text-red-500 animate-pulse' };
    case 'awake':
    default:
      return { label: 'Awake', className: 'text-slate-300' };
  }
}

interface SimPreviewProps {
  embedded?: boolean;
}

export function SimPreview({ embedded = false }: SimPreviewProps) {
  const activeTool = useSimStore((s) => s.activeTool);
  const currentDepthMm = useSimStore((s) => s.currentDepthMm);
  const hoveredLayer = useSimStore((s) => s.hoveredLayer);
  const cariesRemainingPct = useSimStore((s) => s.cariesRemainingPct);
  const bleedingOpacity = useSimStore((s) => s.bleedingOpacity);
  const gumBleedingOpacity = useSimStore((s) => s.gumBleedingOpacity);
  const pusOpacity = useSimStore((s) => s.pusOpacity);
  const hasPusAbscess = useSimStore((s) => s.hasPusAbscess);
  const isFlinching = useSimStore((s) => s.isFlinching);
  const errorMarkers = useSimStore((s) => s.errorMarkers);

  const hasAnesthesiaBottle = useSimStore((s) => s.hasAnesthesiaBottle);
  const bottleRemainingMl = useSimStore((s) => s.bottleRemainingMl);
  const syringeDoseMl = useSimStore((s) => s.syringeDoseMl);
  const administeredDoseMl = useSimStore((s) => s.administeredDoseMl);
  const patientStatus = useSimStore((s) => s.patientStatus);
  const anesthesiaNotice = useSimStore((s) => s.anesthesiaNotice);
  const anesthesiaOnsetRemainingSec = useSimStore((s) => s.anesthesiaOnsetRemainingSec);
  const anesthesiaDurationRemainingSec = useSimStore((s) => s.anesthesiaDurationRemainingSec);
  const anesthesiaDurationTotalSec = useSimStore((s) => s.anesthesiaDurationTotalSec);
  const hasAnesthesiaOnsetCompleted = useSimStore((s) => s.hasAnesthesiaOnsetCompleted);

  const toggleTool = useSimStore((s) => s.toggleTool);
  const toggleAnesthesiaBottle = useSimStore((s) => s.toggleAnesthesiaBottle);
  const advanceAnesthesiaTimer = useSimStore((s) => s.advanceAnesthesiaTimer);
  const setActiveTool = useSimStore((s) => s.setActiveTool);
  const triggerBleeding = useSimStore((s) => s.triggerBleeding);
  const triggerPusAbscess = useSimStore((s) => s.triggerPusAbscess);
  const triggerFlinch = useSimStore((s) => s.triggerFlinch);
  const resetTooth = useSimStore((s) => s.resetTooth);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTool(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveTool]);

  const isWearingOff =
    anesthesiaOnsetRemainingSec === 0 &&
    anesthesiaDurationRemainingSec > 0 &&
    anesthesiaDurationRemainingSec <= 300;

  const statusBadge =
    patientStatus === 'coma'
      ? getStatusBadge('coma')
      : isFlinching && anesthesiaOnsetRemainingSec > 0
        ? { label: 'IN PAIN', className: 'text-rose-400 animate-pulse' }
        : anesthesiaOnsetRemainingSec > 0
          ? {
              label: `Numbing ${formatCountdown(anesthesiaOnsetRemainingSec)}`,
              className: 'text-sky-300',
            }
          : isWearingOff && patientStatus === 'anesthetized'
            ? { label: 'Wearing Off', className: 'text-amber-300 animate-pulse' }
            : getStatusBadge(patientStatus);
  const onsetProgressPct =
    anesthesiaOnsetRemainingSec > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((ANESTHESIA_ONSET_SEC - anesthesiaOnsetRemainingSec) / ANESTHESIA_ONSET_SEC) * 100,
          ),
        )
      : hasAnesthesiaOnsetCompleted
        ? 100
        : 0;
  const durationRemainingPct =
    anesthesiaDurationTotalSec > 0
      ? Math.min(100, Math.max(0, (anesthesiaDurationRemainingSec / anesthesiaDurationTotalSec) * 100))
      : 0;

  return (
    <div className="relative h-screen w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      <div className="relative z-0 h-full w-full">
        <DentalCanvas />
      </div>

      {/* Symmetric Top Telemetry & Anesthesia Monitor */}
      <div
        className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-[820px] px-4 ${
          embedded ? 'top-[76px]' : 'top-3.5'
        }`}
      >
        <div className="w-full grid grid-cols-7 items-center rounded-2xl border border-slate-700/60 bg-slate-900/85 px-4 py-2 backdrop-blur-md shadow-xl divide-x divide-slate-700/70">
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Layer</div>
            <div className="text-xs font-semibold capitalize text-sky-300">{hoveredLayer}</div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Depth</div>
            <div className="text-xs font-semibold tabular-nums">{currentDepthMm.toFixed(2)} mm</div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Caries</div>
            <div className="text-xs font-semibold tabular-nums text-amber-300">
              {cariesRemainingPct.toFixed(1)}%
            </div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Bleeding</div>
            <div className="text-xs font-semibold tabular-nums text-rose-400">
              {Math.round(Math.max(bleedingOpacity, gumBleedingOpacity) * 100)}%
            </div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Pus</div>
            <div className="text-xs font-semibold tabular-nums text-yellow-300">
              {Math.round(pusOpacity * 100)}%
            </div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Patient</div>
            <div className={`text-xs font-semibold ${statusBadge.className}`}>
              {statusBadge.label}
              {isFlinching ? ' (FLINCH)' : ''}
            </div>
          </div>
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Errors</div>
            <div className="text-xs font-semibold tabular-nums text-red-400">
              {errorMarkers.length}
            </div>
          </div>
        </div>

        {/* Symmetric Anesthesia Dosage, Onset Timer & Numbing Duration Panel */}
        <div
          className={`w-full rounded-2xl border px-4 py-2 backdrop-blur-md shadow-lg flex flex-col gap-1.5 ${
            patientStatus === 'coma' || (isFlinching && anesthesiaOnsetRemainingSec > 0)
              ? 'border-red-500/70 bg-red-950/85 text-red-100'
              : anesthesiaOnsetRemainingSec > 0
                ? 'border-sky-500/60 bg-slate-900/85 text-slate-100'
                : patientStatus === 'waking_up' || patientStatus === 'underdosed' || isWearingOff
                  ? 'border-amber-500/60 bg-amber-950/80 text-amber-100'
                  : 'border-slate-700/60 bg-slate-900/80 text-slate-200'
          }`}
        >
          <div className="grid grid-cols-5 items-center text-center text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                Bottle
              </span>
              <span className="font-semibold tabular-nums text-sky-300">
                {bottleRemainingMl.toFixed(2)} mL
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                Syringe
              </span>
              <span className="font-semibold tabular-nums text-cyan-300">
                {syringeDoseMl.toFixed(2)} / {MAX_SYRINGE_ML.toFixed(1)} mL
              </span>
              {syringeDoseMl >= MAX_SYRINGE_ML - 0.01 && (
                <span className="ml-1 rounded bg-cyan-500/20 px-1 py-0.5 text-[10px] font-bold text-cyan-300">
                  MAX
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                Injected
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  patientStatus === 'coma'
                    ? 'text-red-400'
                    : patientStatus === 'anesthetized' && anesthesiaOnsetRemainingSec === 0
                      ? 'text-emerald-400'
                      : patientStatus === 'underdosed' || patientStatus === 'waking_up'
                        ? 'text-amber-300'
                        : 'text-sky-300'
                }`}
              >
                {administeredDoseMl.toFixed(2)} mL
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                Onset
              </span>
              {patientStatus === 'coma' ? (
                <span className="font-semibold text-red-400">COMA</span>
              ) : anesthesiaOnsetRemainingSec > 0 ? (
                <span className="font-semibold tabular-nums text-amber-300">
                  {formatCountdown(anesthesiaOnsetRemainingSec)}
                </span>
              ) : hasAnesthesiaOnsetCompleted && administeredDoseMl > 0.01 ? (
                <span className="font-semibold tabular-nums text-emerald-400">READY</span>
              ) : (
                <span className="font-semibold tabular-nums text-slate-400">
                  {formatCountdown(ANESTHESIA_ONSET_SEC)} wait
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                Numb Left
              </span>
              {patientStatus === 'coma' ? (
                <span className="font-semibold text-red-400">COMA</span>
              ) : anesthesiaOnsetRemainingSec > 0 ? (
                <span className="font-semibold tabular-nums text-sky-300">
                  ~{formatCountdown(anesthesiaDurationRemainingSec)}
                </span>
              ) : anesthesiaDurationRemainingSec > 0 ? (
                <span
                  className={`font-semibold tabular-nums ${
                    isWearingOff ? 'text-amber-300 animate-pulse' : 'text-emerald-400'
                  }`}
                >
                  {formatCountdown(anesthesiaDurationRemainingSec)}
                </span>
              ) : (
                <span className="font-semibold tabular-nums text-slate-400">00:00</span>
              )}
            </div>
          </div>

          {/* 3-Zone Clinical Threshold Gauge (0.0 -> 3.0 mL) */}
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90 flex">
            <div
              className="h-full bg-amber-500/35 border-r border-slate-950/70"
              style={{ width: `${(MIN_SAFE_DOSE_ML / MAX_SYRINGE_ML) * 100}%` }}
              title="Under-dose (< 1.2 mL): Wake-up risk"
            />
            <div
              className="h-full bg-emerald-500/45 border-r border-slate-950/70"
              style={{ width: `${((MAX_SAFE_DOSE_ML - MIN_SAFE_DOSE_ML) / MAX_SYRINGE_ML) * 100}%` }}
              title="Safe anesthesia window (1.2–2.2 mL)"
            />
            <div
              className="h-full bg-red-500/45 flex-1"
              title="Overdose (> 2.2 mL): Coma risk"
            />
            <div
              className="absolute top-0 bottom-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] transition-all duration-75"
              style={{
                left: `${Math.min(100, Math.max(0, (administeredDoseMl / MAX_SYRINGE_ML) * 100))}%`,
              }}
            />
          </div>

          {/* Active Countdown Progress Bar: Phase 1 Onset (02:00) OR Phase 2 Numbing Duration Remaining (~60:00) */}
          {anesthesiaOnsetRemainingSec > 0 ? (
            <div className="flex items-center gap-2 text-[10px] text-sky-200">
              <span className="uppercase tracking-wider text-sky-400 whitespace-nowrap">
                2% Lidocaine Onset
              </span>
              <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${onsetProgressPct}%` }}
                />
              </div>
              <span className="tabular-nums font-semibold text-amber-300 whitespace-nowrap">
                {formatCountdown(anesthesiaOnsetRemainingSec)} until numb (lasts ~
                {formatCountdown(anesthesiaDurationRemainingSec)})
              </span>
            </div>
          ) : (
            anesthesiaDurationRemainingSec > 0 &&
            patientStatus !== 'coma' && (
              <div className="flex items-center gap-2 text-[10px] text-emerald-200">
                <span className="uppercase tracking-wider text-emerald-400 whitespace-nowrap">
                  Numbing Remaining
                </span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isWearingOff
                        ? 'bg-gradient-to-r from-amber-500 to-rose-400'
                        : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                    }`}
                    style={{ width: `${durationRemainingPct}%` }}
                  />
                </div>
                <span
                  className={`tabular-nums font-semibold whitespace-nowrap ${
                    isWearingOff ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {formatCountdown(anesthesiaDurationRemainingSec)} until sensation returns
                </span>
              </div>
            )
          )}

          <div className="text-center text-[11px] font-medium opacity-95">
            {anesthesiaNotice ??
              `Safe Window: ${MIN_SAFE_DOSE_ML.toFixed(2)}–${MAX_SAFE_DOSE_ML.toFixed(2)} mL | Onset: ${formatCountdown(ANESTHESIA_ONSET_SEC)} | Pulpal Numbing: ~60 min (<${MIN_SAFE_DOSE_ML.toFixed(1)} mL: Wake-Up | >${MAX_SAFE_DOSE_ML.toFixed(1)} mL: Coma)`}
          </div>
        </div>
      </div>

      {/* Symmetric Bottom Controls & Debug Bar */}
      <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-slate-700/60 bg-slate-900/85 p-2 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={() => toggleAnesthesiaBottle()}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-all ${
              hasAnesthesiaBottle
                ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/30'
                : 'bg-slate-800/90 text-cyan-300 hover:bg-slate-700'
            }`}
          >
            {hasAnesthesiaBottle ? 'Anesthesia Bottle (On)' : 'Anesthesia Bottle'}
          </button>

          <div className="h-6 w-px bg-slate-700/70" />

          {TOOLS.map((tool) => {
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => toggleTool(tool.id)}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/30'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {tool.label}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/80 px-3 py-1.5 backdrop-blur-md shadow-lg">
          <button
            type="button"
            onClick={() => triggerBleeding(0.85)}
            className="rounded-lg bg-rose-950/80 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-900/80"
          >
            Trigger Bleeding (85%)
          </button>
          <button
            type="button"
            onClick={() => triggerPusAbscess()}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              hasPusAbscess
                ? 'bg-yellow-400 text-slate-950 shadow-sm shadow-yellow-400/30'
                : 'bg-yellow-950/80 text-yellow-300 hover:bg-yellow-900/80'
            }`}
          >
            {hasPusAbscess ? 'Pus Abscess (On)' : 'Simulate Pus Abscess'}
          </button>
          <button
            type="button"
            onClick={() => advanceAnesthesiaTimer()}
            disabled={
              patientStatus === 'coma' ||
              (anesthesiaOnsetRemainingSec <= 0 && anesthesiaDurationRemainingSec <= 0)
            }
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              patientStatus !== 'coma' &&
              (anesthesiaOnsetRemainingSec > 0 || anesthesiaDurationRemainingSec > 0)
                ? 'bg-sky-950/90 text-sky-300 hover:bg-sky-900/90'
                : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
            }`}
          >
            {anesthesiaOnsetRemainingSec > 0
              ? 'Wait +30s (Onset)'
              : anesthesiaDurationRemainingSec > 0
                ? 'Wait +15m (Decay)'
                : 'Fast-Forward Wait'}
          </button>
          <button
            type="button"
            onClick={() => triggerFlinch()}
            className="rounded-lg bg-amber-950/80 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-900/80"
          >
            Trigger Flinch
          </button>
          <button
            type="button"
            onClick={() => resetTooth()}
            className="rounded-lg bg-emerald-950/80 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-900/80"
          >
            Reset Tooth / Clear Errors
          </button>
        </div>
      </div>
    </div>
  );
}
