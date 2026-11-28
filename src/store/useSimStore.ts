/**
 * DentalSim - Central Zustand State & Clinical Rules Engine
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 * 
 * Direct contract consumed by Person A's Three.js canvas.
 */

import { create } from 'zustand';
import { CLINICAL_CASES, ENAMEL_MAX_MM, TOXIC_LIDOCAINE_MG_PER_KG } from '../data/clinicalCases';
import type { ClinicalCase } from '../data/clinicalCases';

// Exported exact core data contract types (PRD Section 3)
export type ToolType = 'diamond_bur' | 'excavator' | 'suction' | 'syringe';
export type TissueLayer = 'none' | 'caries' | 'enamel' | 'dentin' | 'pulp';
export type StressEvent = 'none' | 'bleeding' | 'flinch' | 'tachycardia';

export type { ClinicalCase };

export interface TelemetryPoint {
  timestamp_ms: number;
  active_tool: ToolType;
  depth_mm: number;
  target_layer: TissueLayer;
  tremor_index: number;        // Rolling cursor velocity jitter (0.0 - 10.0)
  is_hesitating: boolean;      // True if idle over tooth > 2500ms
  active_stress_event: StressEvent;
  error_flag?: string;         // e.g., "PULP_EXPOSURE", "BLIND_DRILLING", "FLINCH_LACERATION"
}

export interface SimState {
  // Session & Progress
  sessionId: string;
  selectedCase: ClinicalCase;
  phase: 'pre_op' | 'active' | 'completed';
  elapsedMs: number;
  cariesRemainingPct: number;  // Starts at 100%, completes at <= 5%

  // Pre-Op Decisions
  selectedAnesthesiaMg: number;
  anesthesiaConfirmed: boolean;

  // Real-Time Tool & Raycast Metrics (Updated by Person A)
  activeTool: ToolType;
  isDrilling: boolean;
  currentDepthMm: number;
  hoveredLayer: TissueLayer;
  tremorIndex: number;

  // Clinical Pressure Events (Controlled by Person B)
  activeStressEvent: StressEvent;
  bleedingOpacity: number;     // 0.0 to 1.0 (Person A binds BloodPool mesh opacity)
  isFlinching: boolean;        // True for 600ms (Person A animates tooth jerk)
  heartRateBpm: number;        // Baseline 76 BPM -> spikes to 134 BPM

  // Grading & Telemetry Buffers
  safetyScore: number;         // Starts at 100, deducts on clinical errors
  alerts: { id: string; timeSec: number; message: string; severity: 'warn' | 'critical' }[];
  telemetryBuffer: TelemetryPoint[];

  // Actions
  selectCase: (c: ClinicalCase) => void;
  startProcedure: (anesthesiaMg: number) => void;
  setTool: (tool: ToolType) => void;
  setDrilling: (drilling: boolean) => void;
  updateRaycastMetrics: (depthMm: number, layer: TissueLayer, cursorDelta: number) => void;
  erodeCaries: (pctRemoved: number) => void;
  applySuction: (deltaSec: number) => void;
  administerTopUpBlock: () => void;
  logError: (code: string, message: string, penalty: number, severity: 'warn' | 'critical') => void;
  resetSession: () => void;
}

// Internal session lifecycle management & timers
let flinchTimeoutId: ReturnType<typeof setTimeout> | null = null;
let flinchReactionTimeoutId: ReturnType<typeof setTimeout> | null = null;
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
  isFlinching: false,
  heartRateBpm: 76,

  // Grading & Telemetry Buffers Initial State
  safetyScore: 100,
  alerts: [],
  telemetryBuffer: [],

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
        'critical'
      );
    }

    set({
      selectedAnesthesiaMg: anesthesiaMg,
      anesthesiaConfirmed: true,
      phase: 'active',
    });
  },

  // Action: Switch Active Instrument
  setTool: (tool: ToolType) => {
    set({ activeTool: tool });
  },

  // Action: Set Drilling State (Mouse Down / Key Down)
  setDrilling: (drilling: boolean) => {
    set({ isDrilling: drilling });
  },

  // Action: Real-Time Raycast Evaluation from Person A (60fps stream)
  updateRaycastMetrics: (depthMm: number, layer: TissueLayer, cursorDelta: number) => {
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
            'critical'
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
              'warn'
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
              'warn'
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
    if (state.phase !== 'active') return;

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
            'critical'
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
            'critical'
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
            'critical'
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
    if (state.activeTool !== 'suction' || !state.isDrilling) return;

    // 1.5s of suction drops bleedingOpacity from 0.92 to < 0.15 (0.55/s drop rate)
    const reductionRate = 0.55;
    const nextOpacity = Math.max(0, state.bleedingOpacity - reductionRate * deltaSec);
    const clearsStress = nextOpacity < 0.15 && state.activeStressEvent === 'bleeding';

    set({
      bleedingOpacity: Number(nextOpacity.toFixed(3)),
      ...(clearsStress ? { activeStressEvent: 'none' } : {}),
    });
  },

  // Action: Administer Top-Up Anesthesia Nerve Block
  administerTopUpBlock: () => {
    const state = get();
    if (state.activeTool === 'syringe') {
      set({
        heartRateBpm: 76,
        activeStressEvent: state.activeStressEvent === 'tachycardia' ? 'none' : state.activeStressEvent,
      });
    }
  },

  // Action: Log Clinical Error & Deduct Safety Score
  logError: (code: string, message: string, penalty: number, severity: 'warn' | 'critical') => {
    const state = get();
    const alertId = `alert-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timeSec = Math.floor(state.elapsedMs / 1000);
    const formattedMessage = `[${code}] ${message}`;

    set({
      safetyScore: Math.max(0, state.safetyScore - penalty),
      alerts: [
        ...state.alerts,
        {
          id: alertId,
          timeSec,
          message: formattedMessage,
          severity,
        },
      ],
    });
  },

  // Action: Clean Up Timers & Reset Simulation Session
  resetSession: () => {
    clearAllTimers();
    triggeredBleeding = false;
    triggeredFlinch = false;
    triggeredTachycardia = false;
    cursorDeltaBuffer = [];
    for (const key of Object.keys(throttleTimestamps)) {
      delete throttleTimestamps[key];
    }

    set({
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
      isFlinching: false,
      heartRateBpm: 76,
      safetyScore: 100,
      alerts: [],
      telemetryBuffer: [],
    });
  },
}));

export default useSimStore;
