/**
 * DentalSim - Central Zustand State & Clinical Rules Engine
 * Unified Module: Person A (Three.js 3D Simulation) + Person B (Clinical Engine & Surgical HUD)
 */

import { create } from 'zustand';
import { CLINICAL_CASES, ENAMEL_MAX_MM, TOXIC_LIDOCAINE_MG_PER_KG } from '../data/clinicalCases';
import type { ClinicalCase } from '../data/clinicalCases';

// Exported core data contract types (PRD Section 3 & Three.js Canvas)
export type ToolType = 'diamond_bur' | 'excavator' | 'suction' | 'syringe';
export type DentalTool = ToolType;

export type ToothLayer =
  | 'none'
  | 'gum'
  | 'caries'
  | 'enamel'
  | 'dentin'
  | 'cementum'
  | 'pulp'
  | 'nerve';
export type TissueLayer = ToothLayer;

export type StressEvent = 'none' | 'bleeding' | 'flinch' | 'tachycardia';
export type ErrorSeverity = 'warn' | 'critical';
export type PatientStatus = 'awake' | 'underdosed' | 'anesthetized' | 'waking_up' | 'coma';

export const MAX_SYRINGE_ML = 3.0;
export const MIN_SAFE_DOSE_ML = 1.2;
export const MAX_SAFE_DOSE_ML = 2.2;
export const ANESTHESIA_ONSET_SEC = 120;
export const BASE_PULPAL_DURATION_SEC = 3600;
const STANDARD_CARPULE_ML = 1.8;

export function computePulpalDurationSec(doseMl: number): number {
  if (doseMl <= 0.01) return 0;
  const scaled = (doseMl / STANDARD_CARPULE_ML) * BASE_PULPAL_DURATION_SEC;
  return Math.round(Math.min(4500, Math.max(1500, scaled)));
}

export function formatCountdown(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface SimErrorMarker {
  id: string;
  position: [number, number, number];
  severity: ErrorSeverity;
}

export interface SimErrorLog {
  id: string;
  code: string;
  message: string;
  penalty: number;
  severity: ErrorSeverity;
  timestamp: number;
}

export type { ClinicalCase };

export interface TelemetryPoint {
  timestamp_ms: number;
  active_tool: ToolType;
  depth_mm: number;
  target_layer: TissueLayer;
  tremor_index: number; // Rolling cursor velocity jitter (0.0 - 10.0)
  is_hesitating: boolean; // True if idle over tooth > 2500ms
  active_stress_event: StressEvent;
  error_flag?: string; // e.g., "PULP_EXPOSURE", "BLIND_DRILLING", "FLINCH_LACERATION"
}

export interface SimState {
  // Session & Progress
  sessionId: string;
  selectedCase: ClinicalCase;
  phase: 'pre_op' | 'active' | 'completed';
  elapsedMs: number;
  cariesRemainingPct: number; // Starts at 100%, completes at <= 5%

  // Pre-Op Decisions
  selectedAnesthesiaMg: number;
  anesthesiaConfirmed: boolean;

  // Real-Time Tool & Raycast Metrics (Updated by Person A)
  activeTool: ToolType | null;
  isDrilling: boolean;
  currentDepthMm: number;
  hoveredLayer: ToothLayer;
  tremorIndex: number;

  // Clinical Pressure Events (Controlled by Person B)
  activeStressEvent: StressEvent;
  bleedingOpacity: number; // 0.0 to 1.0 (Person A binds BloodPool mesh opacity)
  pusOpacity: number;
  hasPusAbscess: boolean;
  isFlinching: boolean; // True for 600ms (Person A animates tooth jerk)
  heartRateBpm: number; // Baseline 76 BPM -> spikes to 134 BPM

  // Anesthesia 3D Workflow (Person A)
  hasAnesthesiaBottle: boolean;
  bottleRemainingMl: number;
  syringeDoseMl: number;
  administeredDoseMl: number;
  patientStatus: PatientStatus;
  anesthesiaNotice: string | null;
  operationDrillSec: number;
  anesthesiaOnsetRemainingSec: number;
  anesthesiaDurationRemainingSec: number;
  anesthesiaDurationTotalSec: number;
  hasAnesthesiaOnsetCompleted: boolean;

  // Grading & Telemetry Buffers
  safetyScore: number; // Starts at 100, deducts on clinical errors
  alerts: { id: string; timeSec: number; message: string; severity: ErrorSeverity }[];
  telemetryBuffer: TelemetryPoint[];
  errorMarkers: SimErrorMarker[];
  errorLogs: SimErrorLog[];
  resetCounter: number;

  // Actions
  selectCase: (c: ClinicalCase) => void;
  startProcedure: (anesthesiaMg: number) => void;
  setTool: (tool: ToolType | null) => void;
  setActiveTool: (tool: ToolType | null) => void;
  toggleTool: (tool: ToolType) => void;
  toggleAnesthesiaBottle: () => void;
  setDrilling: (drilling: boolean) => void;
  updateRaycastMetrics: (depthMm: number, layer: ToothLayer, cursorDelta: number) => void;
  erodeCaries: (pctRemoved: number) => void;
  applySuction: (deltaSec: number) => void;
  drawAnesthesia: (deltaSec: number) => void;
  injectAnesthesia: (deltaSec: number) => void;
  tickOperationAnesthesia: (deltaSec: number) => void;
  advanceAnesthesiaTimer: (seconds?: number) => void;
  setAnesthesiaNotice: (notice: string | null) => void;
  administerTopUpBlock: () => void;
  triggerBleeding: (opacity?: number) => void;
  triggerPusAbscess: () => void;
  triggerFlinch: () => void;
  logError: (
    code: string,
    message: string,
    penalty: number,
    severity: ErrorSeverity,
    position?: [number, number, number],
  ) => void;
  resetTooth: () => void;
  resetSession: () => void;
}

// Internal session lifecycle management & timers
let flinchTimeoutId: ReturnType<typeof setTimeout> | null = null;
let flinchReactionTimeoutId: ReturnType<typeof setTimeout> | null = null;
let anesthesiaIntervalId: ReturnType<typeof setInterval> | null = null;
let lastPrematurePainLogTime = 0;
let triggeredBleeding = false;
let triggeredFlinch = false;
let triggeredTachycardia = false;
let cursorDeltaBuffer: number[] = [];
const throttleTimestamps: Record<string, number> = {};

function clearAllTimers(): void {
  if (flinchTimeoutId) {
    clearTimeout(flinchTimeoutId);
    flinchTimeoutId = null;
  }
  if (flinchReactionTimeoutId) {
    clearTimeout(flinchReactionTimeoutId);
    flinchReactionTimeoutId = null;
  }
  if (anesthesiaIntervalId) {
    clearInterval(anesthesiaIntervalId);
    anesthesiaIntervalId = null;
  }
}

function scheduleFlinchReset(): void {
  if (flinchTimeoutId) clearTimeout(flinchTimeoutId);
  flinchTimeoutId = setTimeout(() => {
    useSimStore.setState({ isFlinching: false });
    flinchTimeoutId = null;
  }, 900);
}

function isThrottled(key: string, cooldownMs = 5000): boolean {
  const now = Date.now();
  const lastTime = throttleTimestamps[key] || 0;
  if (now - lastTime < cooldownMs) {
    return true;
  }
  throttleTimestamps[key] = now;
  return false;
}

function evaluatePatientStatus(doseMl: number): PatientStatus {
  if (doseMl <= 0.01) return 'awake';
  if (doseMl < MIN_SAFE_DOSE_ML) return 'underdosed';
  if (doseMl <= MAX_SAFE_DOSE_ML) return 'anesthetized';
  return 'coma';
}

function resolveOnsetCompletionNotice(doseMl: number, durationRemainingSec: number): string {
  const resolvedStatus = evaluatePatientStatus(doseMl);
  const durationLabel = formatCountdown(durationRemainingSec);
  if (resolvedStatus === 'anesthetized') {
    return `Anesthesia active (2% Lidocaine onset complete) — numb for ${durationLabel} before wearing off!`;
  }
  if (resolvedStatus === 'underdosed') {
    return `Onset finished (${durationLabel} left), but dose is low (${doseMl.toFixed(2)} mL < ${MIN_SAFE_DOSE_ML.toFixed(1)} mL) — wake-up risk!`;
  }
  return 'Anesthesia onset timer finished.';
}

function stopAnesthesiaInterval() {
  if (anesthesiaIntervalId) {
    clearInterval(anesthesiaIntervalId);
    anesthesiaIntervalId = null;
  }
}

function startAnesthesiaInterval() {
  if (anesthesiaIntervalId) return;
  anesthesiaIntervalId = setInterval(() => {
    const state = useSimStore.getState();
    if (
      state.patientStatus === 'coma' ||
      (state.anesthesiaOnsetRemainingSec <= 0 && state.anesthesiaDurationRemainingSec <= 0)
    ) {
      stopAnesthesiaInterval();
      return;
    }

    if (state.anesthesiaOnsetRemainingSec > 0) {
      const nextOnset = Math.max(0, state.anesthesiaOnsetRemainingSec - 1);
      if (nextOnset === 0) {
        useSimStore.setState({
          anesthesiaOnsetRemainingSec: 0,
          hasAnesthesiaOnsetCompleted: true,
          patientStatus: evaluatePatientStatus(state.administeredDoseMl),
          anesthesiaNotice: resolveOnsetCompletionNotice(
            state.administeredDoseMl,
            state.anesthesiaDurationRemainingSec,
          ),
        });
      } else {
        useSimStore.setState({ anesthesiaOnsetRemainingSec: nextOnset });
      }
      return;
    }

    const nextDuration = Math.max(0, state.anesthesiaDurationRemainingSec - 1);
    if (nextDuration === 0) {
      stopAnesthesiaInterval();
      useSimStore.setState({
        anesthesiaDurationRemainingSec: 0,
        anesthesiaDurationTotalSec: 0,
        administeredDoseMl: 0,
        patientStatus: 'awake',
        hasAnesthesiaOnsetCompleted: false,
        operationDrillSec: 0,
        anesthesiaNotice:
          'Anesthesia wore off! Tooth feeling has returned — inject anesthesia before operating.',
      });
    } else if (nextDuration === 300) {
      useSimStore.setState({
        anesthesiaDurationRemainingSec: nextDuration,
        anesthesiaNotice:
          'Anesthesia wearing off (05:00 left) — consider topping up before numbing ends.',
      });
    } else {
      useSimStore.setState({ anesthesiaDurationRemainingSec: nextDuration });
    }
  }, 1000);
}

function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sim-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export const useSimStore = create<SimState>((set, get) => ({
  // Session & Progress Initial State
  sessionId: generateSessionId(),
  selectedCase: CLINICAL_CASES[0],
  phase: 'pre_op',
  elapsedMs: 0,
  cariesRemainingPct: 100,

  // Pre-Op Decisions Initial State
  selectedAnesthesiaMg: 0,
  anesthesiaConfirmed: false,

  // Real-Time Tool & Raycast Metrics Initial State
  activeTool: 'diamond_bur',
  isDrilling: false,
  currentDepthMm: 0.0,
  hoveredLayer: 'none',
  tremorIndex: 0.0,

  // Clinical Pressure Events Initial State
  activeStressEvent: 'none',
  bleedingOpacity: 0.0,
  pusOpacity: 0.0,
  hasPusAbscess: false,
  isFlinching: false,
  heartRateBpm: 76,

  // Anesthesia 3D Workflow (Person A)
  hasAnesthesiaBottle: false,
  bottleRemainingMl: 10.0,
  syringeDoseMl: 0.0,
  administeredDoseMl: 0.0,
  patientStatus: 'awake',
  anesthesiaNotice: null,
  operationDrillSec: 0,
  anesthesiaOnsetRemainingSec: 0,
  anesthesiaDurationRemainingSec: 0,
  anesthesiaDurationTotalSec: 0,
  hasAnesthesiaOnsetCompleted: false,

  // Grading & Telemetry Buffers Initial State
  safetyScore: 100,
  alerts: [],
  telemetryBuffer: [],
  errorMarkers: [],
  errorLogs: [],
  resetCounter: 0,

  // Action: Select Diagnostic Case
  selectCase: (c: ClinicalCase) => {
    set({ selectedCase: c });
  },

  // Action: Confirm Anesthesia & Transition to Active Procedure
  startProcedure: (anesthesiaMg: number) => {
    const { selectedCase, logError } = get();
    const maxSafeMg = selectedCase.weightKg * TOXIC_LIDOCAINE_MG_PER_KG;

    if (anesthesiaMg > maxSafeMg) {
      logError(
        'TOXIC_ANESTHESIA_OVERDOSE',
        `Toxic Lidocaine overdose (${anesthesiaMg}mg exceeds maximum safe limit ${maxSafeMg.toFixed(1)}mg for ${selectedCase.weightKg}kg patient)`,
        15,
        'critical',
      );
    }

    set({
      selectedAnesthesiaMg: anesthesiaMg,
      anesthesiaConfirmed: true,
      phase: 'active',
    });
  },

  // Action: Switch Active Instrument
  setTool: (tool: ToolType | null) => {
    set((state) => ({
      activeTool: tool === null ? null : state.activeTool === tool ? null : tool,
      isDrilling: false,
      anesthesiaNotice:
        tool === 'syringe' && !state.hasAnesthesiaBottle && state.syringeDoseMl <= 0.01
          ? 'Take the Anesthesia Bottle first to fill the syringe.'
          : null,
    }));
  },

  setActiveTool: (tool: ToolType | null) => {
    get().setTool(tool);
  },

  toggleTool: (tool: ToolType) => {
    get().setTool(tool);
  },

  toggleAnesthesiaBottle: () =>
    set((state) => ({
      hasAnesthesiaBottle: !state.hasAnesthesiaBottle,
      anesthesiaNotice: !state.hasAnesthesiaBottle
        ? 'Anesthesia Bottle placed — select Syringe and hold on bottle cap to draw.'
        : null,
    })),

  // Action: Set Drilling State (Mouse Down / Key Down)
  setDrilling: (drilling: boolean) => {
    set({ isDrilling: drilling });
  },

  // Action: Real-Time Raycast Evaluation from Person A (60fps stream)
  updateRaycastMetrics: (depthMm: number, layer: ToothLayer, cursorDelta: number) => {
    // 1. Maintain rolling 5-sample cursor jitter buffer (500ms at 10Hz)
    cursorDeltaBuffer.push(cursorDelta);
    if (cursorDeltaBuffer.length > 5) {
      cursorDeltaBuffer.shift();
    }

    let rollingTremor = 0.0;
    if (cursorDeltaBuffer.length > 1) {
      const mean = cursorDeltaBuffer.reduce((sum, val) => sum + val, 0) / cursorDeltaBuffer.length;
      const variance =
        cursorDeltaBuffer.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) /
        cursorDeltaBuffer.length;
      rollingTremor = Math.min(10.0, Math.max(0.0, Math.sqrt(variance) * 2.0));
    } else if (cursorDeltaBuffer.length === 1) {
      rollingTremor = Math.min(10.0, Math.max(0.0, cursorDeltaBuffer[0]));
    }
    rollingTremor = Number(rollingTremor.toFixed(1));

    const state = get();
    const { selectedCase, isDrilling, activeTool, phase, logError } = state;
    let nextBleedingOpacity = state.bleedingOpacity;

    // 2. Clinical safety rules evaluation during active phase
    if (phase === 'active') {
      // Pulp Zone Breach: layer === 'pulp' OR depth exceeds patient safe ceiling
      if (layer === 'pulp' || depthMm > selectedCase.maxSafeDepthMm) {
        nextBleedingOpacity = 1.0;
        if (!isThrottled('PULP_EXPOSURE_CRITICAL', 5000)) {
          logError(
            'PULP_EXPOSURE_CRITICAL',
            `Critical pulp breach! Depth ${depthMm.toFixed(2)}mm exceeded safe ceiling (${selectedCase.maxSafeDepthMm.toFixed(1)}mm).`,
            30,
            'critical',
          );
        }
      }
      // Dentin Zone: 2.01 <= depthMm <= maxSafeDepthMm
      else if (depthMm >= 2.01 && depthMm <= selectedCase.maxSafeDepthMm) {
        if (isDrilling && activeTool === 'diamond_bur') {
          if (!isThrottled('THERMAL_PULP_IRRITATION', 5000)) {
            logError(
              'THERMAL_PULP_IRRITATION',
              'High-speed diamond bur used in dentin zone causing thermal pulp irritation. Switch to low-speed excavator.',
              5,
              'warn',
            );
          }
        }
      }
      // Enamel Zone: 0.00 <= depthMm <= 2.00
      else if (depthMm >= 0.00 && depthMm <= ENAMEL_MAX_MM) {
        if (isDrilling && activeTool === 'excavator') {
          if (!isThrottled('INEFFECTIVE_TOOL_ON_ENAMEL', 5000)) {
            logError(
              'INEFFECTIVE_TOOL_ON_ENAMEL',
              'Spoon excavator is ineffective on intact enamel. Switch to diamond bur for initial enamel access.',
              3,
              'warn',
            );
          }
        }
      }
    }

    set({
      currentDepthMm: depthMm,
      hoveredLayer: layer,
      tremorIndex: rollingTremor,
      bleedingOpacity: nextBleedingOpacity,
    });
  },

  // Action: Caries Erosion & Dynamic Pressure Complications Trigger
  erodeCaries: (pctRemoved: number) => {
    const state = get();
    if (state.phase !== 'active') {
      // Still allow erosion if testing outside formal pre_op
      set((s) => ({
        cariesRemainingPct: Math.max(0, Number((s.cariesRemainingPct - pctRemoved).toFixed(1))),
      }));
      return;
    }

    const { isDrilling, bleedingOpacity, heartRateBpm, selectedAnesthesiaMg, logError } = state;

    // Check active complication penalties while drilling
    if (isDrilling) {
      // Penalty: Blind drilling through active bleeding pool
      if (bleedingOpacity > 0.4) {
        if (!isThrottled('BLIND_DRILLING_HAZARD', 3000)) {
          logError(
            'BLIND_DRILLING_HAZARD',
            'Blind drilling hazard: operating in cavity obscured by blood (opacity > 0.4).',
            10,
            'critical',
          );
        }
      }

      // Penalty: Drilling while patient is in severe distress/tachycardia
      if (heartRateBpm > 115) {
        if (!isThrottled('PATIENT_DISTRESS_TRAUMA', 3000)) {
          logError(
            'PATIENT_DISTRESS_TRAUMA',
            'Patient distress trauma: drilling during severe tachycardia (> 115 BPM).',
            12,
            'critical',
          );
        }
      }
    }

    // Decrement remaining caries clamped at 0
    const nextCaries = Math.max(0, state.cariesRemainingPct - pctRemoved);
    const nextPhase = nextCaries <= 5 ? 'completed' : state.phase;

    const updates: Partial<SimState> = {
      cariesRemainingPct: Number(nextCaries.toFixed(1)),
      phase: nextPhase,
    };

    // Complication 1: Acute Gingival Bleeding at <= 65% caries remaining (once per session)
    if (nextCaries <= 65 && !triggeredBleeding) {
      triggeredBleeding = true;
      updates.activeStressEvent = 'bleeding';
      updates.bleedingOpacity = 0.92;
    }

    // Complication 2: Sudden Patient Flinch at <= 35% caries remaining (once per session)
    if (nextCaries <= 35 && !triggeredFlinch) {
      triggeredFlinch = true;
      updates.activeStressEvent = 'flinch';
      updates.isFlinching = true;

      // Reaction timer: 400ms release window
      if (flinchReactionTimeoutId) clearTimeout(flinchReactionTimeoutId);
      flinchReactionTimeoutId = setTimeout(() => {
        const s = get();
        if (s.isDrilling) {
          s.logError(
            'SOFT_TISSUE_LACERATION',
            'Soft tissue laceration! Drill was not released within 400ms of patient flinch.',
            15,
            'critical',
          );
        }
        flinchReactionTimeoutId = null;
      }, 400);

      // Flinch duration: 600ms jerk animation
      if (flinchTimeoutId) clearTimeout(flinchTimeoutId);
      flinchTimeoutId = setTimeout(() => {
        set((s) => ({
          isFlinching: false,
          activeStressEvent: s.activeStressEvent === 'flinch' ? 'none' : s.activeStressEvent,
        }));
        flinchTimeoutId = null;
      }, 600);
    }

    // Complication 3: Anesthesia Wear-off / Tachycardia at <= 18% (or <= 50% if under-anesthetized < 36mg)
    const tachyThreshold = selectedAnesthesiaMg < 36 ? 50 : 18;
    if (nextCaries <= tachyThreshold && !triggeredTachycardia) {
      triggeredTachycardia = true;
      updates.activeStressEvent = 'tachycardia';
      updates.heartRateBpm = 134;
    }

    set(updates);
  },

  // Action: Apply High-Volume Evacuation (HVE) Suction
  applySuction: (deltaSec: number) => {
    const state = get();
    const reductionRate = 0.55;
    const nextOpacity = Math.max(0, state.bleedingOpacity - reductionRate * deltaSec);
    const nextPus = Math.max(0, state.pusOpacity - deltaSec * 0.85);
    const clearsStress = nextOpacity < 0.15 && state.activeStressEvent === 'bleeding';

    set({
      bleedingOpacity: Number(nextOpacity.toFixed(3)),
      pusOpacity: Number(nextPus.toFixed(3)),
      ...(clearsStress ? { activeStressEvent: 'none' } : {}),
    });
  },

  drawAnesthesia: (deltaSec: number) =>
    set((state) => {
      if (!state.hasAnesthesiaBottle) {
        return { anesthesiaNotice: 'Place the Anesthesia Bottle first.' };
      }
      if (state.syringeDoseMl >= MAX_SYRINGE_ML) {
        return {
          syringeDoseMl: MAX_SYRINGE_ML,
          anesthesiaNotice: `Maximum syringe capacity (${MAX_SYRINGE_ML.toFixed(1)} mL) reached!`,
        };
      }
      if (state.bottleRemainingMl <= 0.01) {
        return {
          bottleRemainingMl: 0,
          anesthesiaNotice: 'Anesthesia bottle is empty.',
        };
      }
      const requested = deltaSec * 0.85;
      const roomLeft = MAX_SYRINGE_ML - state.syringeDoseMl;
      const drawn = Math.min(requested, roomLeft, state.bottleRemainingMl);
      const nextSyringe = Number((state.syringeDoseMl + drawn).toFixed(3));
      const nextBottle = Number((state.bottleRemainingMl - drawn).toFixed(3));
      const atMax = nextSyringe >= MAX_SYRINGE_ML - 0.001;

      return {
        syringeDoseMl: Math.min(MAX_SYRINGE_ML, nextSyringe),
        bottleRemainingMl: Math.max(0, nextBottle),
        anesthesiaNotice: atMax
          ? `Syringe full at ${MAX_SYRINGE_ML.toFixed(2)} mL limit — inject onto the front gum.`
          : `Drawing anesthesia into syringe (${nextSyringe.toFixed(2)} / ${MAX_SYRINGE_ML.toFixed(1)} mL)...`,
      };
    }),

  injectAnesthesia: (deltaSec: number) =>
    set((state) => {
      if (state.syringeDoseMl <= 0.005) {
        return {
          syringeDoseMl: 0,
          anesthesiaNotice: 'Syringe is empty! Draw anesthesia from the bottle first.',
        };
      }

      const injected = Math.min(deltaSec * 0.65, state.syringeDoseMl);
      const nextSyringe = Number(Math.max(0, state.syringeDoseMl - injected).toFixed(3));
      const nextAdministered = Number((state.administeredDoseMl + injected).toFixed(3));
      const nextStatus = evaluatePatientStatus(nextAdministered);

      const shouldStartTimer =
        !state.hasAnesthesiaOnsetCompleted && state.anesthesiaOnsetRemainingSec <= 0;
      let nextOnsetRemaining = shouldStartTimer
        ? ANESTHESIA_ONSET_SEC
        : state.anesthesiaOnsetRemainingSec;

      const fullDurationForNextDose = computePulpalDurationSec(nextAdministered);
      const oldDurationForPrevDose = computePulpalDurationSec(state.administeredDoseMl);
      let nextDurationRemaining = state.hasAnesthesiaOnsetCompleted
        ? Math.min(
            4500,
            state.anesthesiaDurationRemainingSec +
              Math.max(0, fullDurationForNextDose - oldDurationForPrevDose),
          )
        : fullDurationForNextDose;
      let nextDurationTotal = state.hasAnesthesiaOnsetCompleted
        ? Math.max(state.anesthesiaDurationTotalSec, nextDurationRemaining)
        : fullDurationForNextDose;

      if (nextStatus === 'coma') {
        stopAnesthesiaInterval();
        nextOnsetRemaining = 0;
        nextDurationRemaining = 0;
        nextDurationTotal = 0;
      } else {
        startAnesthesiaInterval();
      }

      let notice = `Injected ${nextAdministered.toFixed(2)} mL`;
      let nextLogs = state.errorLogs;

      if (nextStatus === 'coma') {
        notice = `OVERDOSE (${nextAdministered.toFixed(2)} mL > ${MAX_SAFE_DOSE_ML.toFixed(1)} mL) — Patient went into a COMA!`;
        if (state.patientStatus !== 'coma') {
          nextLogs = [
            ...state.errorLogs,
            {
              id: `ANESTHESIA_COMA-${Date.now()}`,
              code: 'ANESTHESIA_COMA',
              message: `Anesthesia overdose (${nextAdministered.toFixed(2)} mL > ${MAX_SAFE_DOSE_ML.toFixed(1)} mL): Patient entered coma.`,
              penalty: 40,
              severity: 'critical',
              timestamp: Date.now(),
            },
          ];
        }
      } else if (nextOnsetRemaining > 0) {
        notice =
          nextStatus === 'anesthetized'
            ? `Dose reached (${nextAdministered.toFixed(2)} mL) — wait ${formatCountdown(nextOnsetRemaining)} until numb (lasts ${formatCountdown(nextDurationRemaining)}).`
            : `Injecting (${nextAdministered.toFixed(2)} mL < ${MIN_SAFE_DOSE_ML.toFixed(1)} mL) — onset ${formatCountdown(nextOnsetRemaining)} (est. duration ${formatCountdown(nextDurationRemaining)}).`;
      } else if (nextStatus === 'underdosed') {
        notice = `Under-dosed (${nextAdministered.toFixed(2)} mL) — numbing fades in ${formatCountdown(nextDurationRemaining)} (wake-up risk!).`;
      } else if (nextStatus === 'anesthetized') {
        notice = `Optimal anesthesia (${nextAdministered.toFixed(2)} mL) — numb for ${formatCountdown(nextDurationRemaining)} before wearing off.`;
      }

      return {
        syringeDoseMl: nextSyringe,
        administeredDoseMl: nextAdministered,
        patientStatus: nextStatus,
        anesthesiaOnsetRemainingSec: nextOnsetRemaining,
        anesthesiaDurationRemainingSec: nextDurationRemaining,
        anesthesiaDurationTotalSec: nextDurationTotal,
        isFlinching: nextStatus === 'coma' ? false : state.isFlinching,
        anesthesiaNotice: notice,
        errorLogs: nextLogs,
      };
    }),

  tickOperationAnesthesia: (deltaSec: number) =>
    set((state) => {
      if (state.patientStatus === 'coma') {
        return {};
      }

      // If operating before the 2-minute onset timer finishes, the tooth is not yet numb and flinches in pain
      if (state.anesthesiaOnsetRemainingSec > 0) {
        scheduleFlinchReset();
        const now = Date.now();
        let nextLogs = state.errorLogs;
        if (now - lastPrematurePainLogTime > 2500) {
          lastPrematurePainLogTime = now;
          nextLogs = [
            ...state.errorLogs,
            {
              id: `PREMATURE_OPERATION-${now}`,
              code: 'PREMATURE_OPERATION',
              message: `Operated before anesthesia took effect (${formatCountdown(state.anesthesiaOnsetRemainingSec)} left).`,
              penalty: 15,
              severity: 'warn',
              timestamp: now,
            },
          ];
        }

        return {
          isFlinching: true,
          anesthesiaNotice: `PAIN! Anesthesia still taking effect (${formatCountdown(state.anesthesiaOnsetRemainingSec)} left) — stop and wait until 00:00!`,
          errorLogs: nextLogs,
        };
      }

      if (state.patientStatus === 'anesthetized') {
        return {};
      }

      const nextDrillSec = state.operationDrillSec + deltaSec;

      // If patient is awake or under-anesthetized (< 1.2 mL), patient wakes up / reacts in pain
      const wakeThresholdSec = state.patientStatus === 'awake' ? 0.15 : 2.2;
      if (nextDrillSec >= wakeThresholdSec && state.patientStatus !== 'waking_up') {
        scheduleFlinchReset();
        return {
          operationDrillSec: nextDrillSec,
          patientStatus: 'waking_up',
          isFlinching: true,
          anesthesiaNotice:
            state.administeredDoseMl <= 0.01
              ? 'No anesthesia! Patient reacted in pain — inject 1.20–2.20 mL on the gum.'
              : `Insufficient anesthesia (${state.administeredDoseMl.toFixed(2)} mL < ${MIN_SAFE_DOSE_ML.toFixed(1)} mL)! Patient woke up mid-operation!`,
          errorLogs: [
            ...state.errorLogs,
            {
              id: `PATIENT_WOKE_UP-${Date.now()}`,
              code: 'PATIENT_WOKE_UP',
              message: 'Patient woke up mid-operation due to insufficient anesthesia.',
              penalty: 20,
              severity: 'warn',
              timestamp: Date.now(),
            },
          ],
        };
      }

      // Periodic flinch spasms while operating on an unanesthetized / waking-up patient
      if (
        state.patientStatus === 'waking_up' &&
        Math.floor(nextDrillSec * 1.5) > Math.floor(state.operationDrillSec * 1.5)
      ) {
        scheduleFlinchReset();
        return { operationDrillSec: nextDrillSec, isFlinching: true };
      }

      return { operationDrillSec: nextDrillSec };
    }),

  advanceAnesthesiaTimer: (seconds) =>
    set((state) => {
      if (state.patientStatus === 'coma') {
        return {};
      }
      if (state.anesthesiaOnsetRemainingSec > 0) {
        const step = seconds ?? 30;
        const nextRemaining = Math.max(0, state.anesthesiaOnsetRemainingSec - step);
        if (nextRemaining === 0) {
          return {
            anesthesiaOnsetRemainingSec: 0,
            hasAnesthesiaOnsetCompleted: true,
            patientStatus: evaluatePatientStatus(state.administeredDoseMl),
            anesthesiaNotice: resolveOnsetCompletionNotice(
              state.administeredDoseMl,
              state.anesthesiaDurationRemainingSec,
            ),
          };
        }
        return {
          anesthesiaOnsetRemainingSec: nextRemaining,
          anesthesiaNotice: `Simulated wait (+${step}s) — ${formatCountdown(nextRemaining)} remaining until numb.`,
        };
      }

      if (state.anesthesiaDurationRemainingSec > 0) {
        const step = seconds ?? 900;
        const nextDuration = Math.max(0, state.anesthesiaDurationRemainingSec - step);
        if (nextDuration === 0) {
          stopAnesthesiaInterval();
          return {
            anesthesiaDurationRemainingSec: 0,
            anesthesiaDurationTotalSec: 0,
            administeredDoseMl: 0,
            patientStatus: 'awake',
            hasAnesthesiaOnsetCompleted: false,
            operationDrillSec: 0,
            anesthesiaNotice:
              'Anesthesia wore off! Tooth sensation returned — inject anesthesia again before operating.',
          };
        }
        return {
          anesthesiaDurationRemainingSec: nextDuration,
          anesthesiaNotice:
            nextDuration <= 300
              ? `Anesthesia wearing off (${formatCountdown(nextDuration)} left) — consider topping up.`
              : `Simulated elapsed time (+${Math.round(step / 60)}m) — ${formatCountdown(nextDuration)} of numbing left.`,
        };
      }

      return {};
    }),

  setAnesthesiaNotice: (notice) => set({ anesthesiaNotice: notice }),

  // Action: Administer Top-Up Anesthesia Nerve Block
  administerTopUpBlock: () => {
    if (flinchTimeoutId) {
      clearTimeout(flinchTimeoutId);
      flinchTimeoutId = null;
    }
    const state = get();
    if (state.activeTool === 'syringe') {
      set({
        isFlinching: false,
        heartRateBpm: 76,
        activeStressEvent:
          state.activeStressEvent === 'tachycardia' ? 'none' : state.activeStressEvent,
      });
    } else {
      set({ isFlinching: false });
    }
  },

  triggerBleeding: (opacity = 0.85) =>
    set({ bleedingOpacity: Math.min(1, Math.max(0, opacity)) }),

  triggerPusAbscess: () =>
    set((state) => ({
      hasPusAbscess: !state.hasPusAbscess,
      pusOpacity: !state.hasPusAbscess ? 0.9 : 0,
    })),

  triggerFlinch: () => {
    scheduleFlinchReset();
    set({ isFlinching: true });
  },

  // Action: Log Clinical Error & Deduct Safety Score
  logError: (
    code: string,
    message: string,
    penalty: number,
    severity: ErrorSeverity,
    position?: [number, number, number],
  ) => {
    const state = get();
    const id = `${code}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timeSec = Math.floor(state.elapsedMs / 1000);
    const formattedMessage = `[${code}] ${message}`;

    if (severity === 'critical') {
      scheduleFlinchReset();
    }

    set({
      safetyScore: Math.max(0, state.safetyScore - penalty),
      isFlinching: severity === 'critical' ? true : state.isFlinching,
      bleedingOpacity:
        severity === 'critical'
          ? Math.min(0.95, Number((state.bleedingOpacity + 0.5).toFixed(3)))
          : state.bleedingOpacity,
      pusOpacity:
        severity === 'critical' && state.hasPusAbscess
          ? Math.min(0.95, Number((state.pusOpacity + 0.45).toFixed(3)))
          : state.pusOpacity,
      errorMarkers: position
        ? [...state.errorMarkers, { id, position, severity }]
        : state.errorMarkers,
      errorLogs: [
        ...state.errorLogs,
        {
          id,
          code,
          message,
          penalty,
          severity,
          timestamp: Date.now(),
        },
      ],
      alerts: [
        ...state.alerts,
        {
          id,
          timeSec,
          message: formattedMessage,
          severity,
        },
      ],
    });
  },

  resetTooth: () => {
    get().resetSession();
  },

  // Action: Clean Up Timers & Reset Simulation Session
  resetSession: () => {
    clearAllTimers();
    stopAnesthesiaInterval();
    lastPrematurePainLogTime = 0;
    triggeredBleeding = false;
    triggeredFlinch = false;
    triggeredTachycardia = false;
    cursorDeltaBuffer = [];
    for (const key of Object.keys(throttleTimestamps)) {
      delete throttleTimestamps[key];
    }

    set((state) => ({
      sessionId: generateSessionId(),
      selectedCase: CLINICAL_CASES[0],
      phase: 'pre_op',
      elapsedMs: 0,
      cariesRemainingPct: 100,
      selectedAnesthesiaMg: 0,
      anesthesiaConfirmed: false,
      activeTool: 'diamond_bur',
      isDrilling: false,
      currentDepthMm: 0.0,
      hoveredLayer: 'none',
      tremorIndex: 0.0,
      activeStressEvent: 'none',
      bleedingOpacity: 0.0,
      pusOpacity: 0.0,
      hasPusAbscess: false,
      isFlinching: false,
      heartRateBpm: 76,
      safetyScore: 100,
      alerts: [],
      telemetryBuffer: [],
      errorMarkers: [],
      errorLogs: [],
      bottleRemainingMl: 10.0,
      syringeDoseMl: 0.0,
      administeredDoseMl: 0.0,
      patientStatus: 'awake',
      anesthesiaNotice: null,
      operationDrillSec: 0,
      anesthesiaOnsetRemainingSec: 0,
      anesthesiaDurationRemainingSec: 0,
      anesthesiaDurationTotalSec: 0,
      hasAnesthesiaOnsetCompleted: false,
      resetCounter: state.resetCounter + 1,
    }));
  },
}));

export default useSimStore;
