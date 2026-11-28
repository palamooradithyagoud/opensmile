import { create } from 'zustand';

export type DentalTool = 'diamond_bur' | 'excavator' | 'suction' | 'syringe';
export type ToothLayer =
  | 'none'
  | 'gum'
  | 'caries'
  | 'enamel'
  | 'dentin'
  | 'cementum'
  | 'pulp'
  | 'nerve';
export type ErrorSeverity = 'warn' | 'critical';
export type PatientStatus = 'awake' | 'underdosed' | 'anesthetized' | 'waking_up' | 'coma';

export const MAX_SYRINGE_ML = 3.0;
export const MIN_SAFE_DOSE_ML = 1.2;
export const MAX_SAFE_DOSE_ML = 2.2;
// Clinical reference: 2% lidocaine (1:100,000 epi) buccal infiltration onset is 2–3 minutes
export const ANESTHESIA_ONSET_SEC = 120;
// Clinical reference: 2% lidocaine (1:100,000 epi) pulpal anesthesia lasts ~60 minutes per 1.8 mL carpule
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

export interface BleedSite {
  id: string;
  position: [number, number, number];
  normal: [number, number, number];
  dripPoints: [number, number, number][];
  intensity: number;
  rotation: number;
}

export interface SimErrorLog {
  id: string;
  code: string;
  message: string;
  penalty: number;
  severity: ErrorSeverity;
  timestamp: number;
}

export interface SimState {
  activeTool: DentalTool | null;
  isDrilling: boolean;
  currentDepthMm: number;
  hoveredLayer: ToothLayer;
  tremorIndex: number;
  bleedingOpacity: number;
  gumBleedingOpacity: number;
  pusOpacity: number;
  hasPusAbscess: boolean;
  isFlinching: boolean;
  cariesRemainingPct: number;
  errorMarkers: SimErrorMarker[];
  errorLogs: SimErrorLog[];
  toothBleedSites: BleedSite[];
  gumBleedSites: BleedSite[];
  resetCounter: number;

  // Anesthesia workflow state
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

  setTool: (tool: DentalTool | null) => void;
  setActiveTool: (tool: DentalTool | null) => void;
  toggleTool: (tool: DentalTool) => void;
  toggleAnesthesiaBottle: () => void;
  setDrilling: (drilling: boolean) => void;
  updateRaycastMetrics: (depthMm: number, layer: ToothLayer, cursorDelta: number) => void;
  erodeCaries: (pctRemoved: number) => void;
  applySuction: (deltaSec: number, area?: 'tooth' | 'gum') => void;
  triggerGumTrauma: (
    deltaSec: number,
    tool: 'diamond_bur' | 'excavator',
    point: [number, number, number],
    normal: [number, number, number],
    dripPoints?: [number, number, number][],
  ) => void;
  addToothBleedSite: (
    point: [number, number, number],
    normal: [number, number, number],
    dripPoints?: [number, number, number][],
  ) => void;
  triggerToothTrauma: (
    deltaSec: number,
    tool: 'diamond_bur' | 'excavator',
    point: [number, number, number],
    normal: [number, number, number],
    dripPoints?: [number, number, number][],
  ) => void;
  drawAnesthesia: (deltaSec: number) => void;
  injectAnesthesia: (deltaSec: number) => void;
  tickOperationAnesthesia: (deltaSec: number) => void;
  advanceAnesthesiaTimer: (seconds?: number) => void;
  setAnesthesiaNotice: (notice: string | null) => void;
  administerTopUpBlock: () => void;
  triggerBleeding: (opacity?: number) => void;
  triggerPusAbscess: () => void;
  triggerFlinch: () => void;
  resetTooth: () => void;
  logError: (
    code: string,
    message: string,
    penalty: number,
    severity: ErrorSeverity,
    position?: [number, number, number],
  ) => void;
}

let flinchTimeoutId: ReturnType<typeof setTimeout> | null = null;
let anesthesiaIntervalId: ReturnType<typeof setInterval> | null = null;
let lastPrematurePainLogTime = 0;
let lastGumTraumaLogTime = 0;

function upsertBleedSite(
  sites: BleedSite[],
  point: [number, number, number],
  normal: [number, number, number],
  dripPoints: [number, number, number][],
  intensityStep: number,
  maxSites: number,
): BleedSite[] {
  const existingIdx = sites.findIndex(
    (s) =>
      Math.hypot(
        s.position[0] - point[0],
        s.position[1] - point[1],
        s.position[2] - point[2],
      ) < 0.06,
  );
  if (existingIdx >= 0) {
    const existing = sites[existingIdx];
    const updated: BleedSite = {
      ...existing,
      dripPoints: existing.dripPoints.length >= 2 ? existing.dripPoints : dripPoints,
      intensity: Math.min(1, Number((existing.intensity + intensityStep).toFixed(3))),
    };
    return sites.map((s, idx) => (idx === existingIdx ? updated : s));
  }
  const nextSite: BleedSite = {
    id: `bleed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    position: point,
    normal,
    dripPoints,
    intensity: Math.min(1, Math.max(0.28, intensityStep)),
    rotation: ((sites.length * 1.37 + Math.abs(point[0] * 17 + point[1] * 23)) % (Math.PI * 2)),
  };
  return [...sites.slice(-(maxSites - 1)), nextSite];
}

function scheduleFlinchReset() {
  if (flinchTimeoutId) clearTimeout(flinchTimeoutId);
  flinchTimeoutId = setTimeout(() => {
    useSimStore.setState({ isFlinching: false });
    flinchTimeoutId = null;
  }, 900);
}

function stopAnesthesiaInterval() {
  if (anesthesiaIntervalId) {
    clearInterval(anesthesiaIntervalId);
    anesthesiaIntervalId = null;
  }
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

function evaluatePatientStatus(doseMl: number): PatientStatus {
  if (doseMl <= 0.01) return 'awake';
  if (doseMl < MIN_SAFE_DOSE_ML) return 'underdosed';
  if (doseMl <= MAX_SAFE_DOSE_ML) return 'anesthetized';
  return 'coma';
}

export const useSimStore = create<SimState>((set) => ({
  activeTool: null,
  isDrilling: false,
  currentDepthMm: 0,
  hoveredLayer: 'none',
  tremorIndex: 0,
  bleedingOpacity: 0,
  gumBleedingOpacity: 0,
  pusOpacity: 0,
  hasPusAbscess: false,
  isFlinching: false,
  cariesRemainingPct: 100,
  errorMarkers: [],
  errorLogs: [],
  toothBleedSites: [],
  gumBleedSites: [],
  resetCounter: 0,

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

  setTool: (tool) =>
    set((state) => ({
      activeTool: tool === null ? null : state.activeTool === tool ? null : tool,
      isDrilling: false,
      anesthesiaNotice:
        tool === 'syringe' && !state.hasAnesthesiaBottle && state.syringeDoseMl <= 0.01
          ? 'Take the Anesthesia Bottle first to fill the syringe.'
          : null,
    })),

  setActiveTool: (tool) =>
    set((state) => ({
      activeTool: tool === null ? null : state.activeTool === tool ? null : tool,
      isDrilling: false,
      anesthesiaNotice:
        tool === 'syringe' && !state.hasAnesthesiaBottle && state.syringeDoseMl <= 0.01
          ? 'Take the Anesthesia Bottle first to fill the syringe.'
          : null,
    })),

  toggleTool: (tool) =>
    set((state) => {
      const nextTool = state.activeTool === tool ? null : tool;
      return {
        activeTool: nextTool,
        isDrilling: false,
        anesthesiaNotice:
          nextTool === 'syringe' && !state.hasAnesthesiaBottle && state.syringeDoseMl <= 0.01
            ? 'Take the Anesthesia Bottle first to fill the syringe.'
            : null,
      };
    }),

  toggleAnesthesiaBottle: () =>
    set((state) => ({
      hasAnesthesiaBottle: !state.hasAnesthesiaBottle,
      anesthesiaNotice: !state.hasAnesthesiaBottle
        ? 'Anesthesia Bottle placed — select Syringe and hold on bottle cap to draw.'
        : null,
    })),

  setDrilling: (drilling) => set({ isDrilling: drilling }),

  updateRaycastMetrics: (depthMm, layer, cursorDelta) =>
    set((state) => {
      const clampedDepth = Math.max(0, Number(depthMm.toFixed(2)));
      const instantTremor = Math.min(1, Math.max(0, cursorDelta * 18));
      const nextTremor = Number((state.tremorIndex * 0.8 + instantTremor * 0.2).toFixed(3));
      return {
        currentDepthMm: clampedDepth,
        hoveredLayer: layer,
        tremorIndex: nextTremor,
      };
    }),

  erodeCaries: (pctRemoved) =>
    set((state) => ({
      cariesRemainingPct: Math.max(0, Number((state.cariesRemainingPct - pctRemoved).toFixed(1))),
    })),

  applySuction: (deltaSec, area) =>
    set((state) => {
      const toothRate = area === 'gum' ? 0.35 : 0.95;
      const gumRate = area === 'gum' ? 0.95 : 0.35;
      const nextToothBleed = Math.max(
        0,
        Number((state.bleedingOpacity - deltaSec * toothRate).toFixed(3)),
      );
      const nextGumBleed = Math.max(
        0,
        Number((state.gumBleedingOpacity - deltaSec * gumRate).toFixed(3)),
      );
      const nextPus = Math.max(0, Number((state.pusOpacity - deltaSec * 0.85).toFixed(3)));
      const clearedGumNotice =
        nextGumBleed <= 0.02 && state.anesthesiaNotice?.startsWith('Gingival')
          ? null
          : state.anesthesiaNotice;

      return {
        bleedingOpacity: nextToothBleed <= 0.015 ? 0 : nextToothBleed,
        gumBleedingOpacity: nextGumBleed <= 0.015 ? 0 : nextGumBleed,
        pusOpacity: nextPus <= 0.015 ? 0 : nextPus,
        toothBleedSites: nextToothBleed <= 0.015 ? [] : state.toothBleedSites,
        gumBleedSites: nextGumBleed <= 0.015 ? [] : state.gumBleedSites,
        anesthesiaNotice: clearedGumNotice,
      };
    }),

  triggerGumTrauma: (deltaSec, tool, point, normal, dripPoints = []) =>
    set((state) => {
      const rate = tool === 'diamond_bur' ? 0.56 : 0.38;
      const nextGumOpacity = Math.min(
        1,
        Number((state.gumBleedingOpacity + deltaSec * rate).toFixed(3)),
      );
      const nextSites = upsertBleedSite(
        state.gumBleedSites,
        point,
        normal,
        dripPoints,
        deltaSec * 1.15,
        8,
      );

      const isNumb =
        state.patientStatus === 'anesthetized' && state.anesthesiaOnsetRemainingSec <= 0;
      const shouldFlinch = state.patientStatus !== 'coma' && !isNumb;
      if (shouldFlinch) {
        scheduleFlinchReset();
      }

      const now = Date.now();
      let nextLogs = state.errorLogs;
      if (now - lastGumTraumaLogTime > 2500) {
        lastGumTraumaLogTime = now;
        const toolName = tool === 'diamond_bur' ? 'Diamond Bur' : 'Excavator';
        nextLogs = [
          ...state.errorLogs,
          {
            id: `GUM_TRAUMA-${now}`,
            code: 'GUM_TRAUMA',
            message: `Gingival bleeding caused by ${toolName} on front gum — apply Suction.`,
            penalty: 10,
            severity: 'warn',
            timestamp: now,
          },
        ];
      }

      return {
        gumBleedingOpacity: nextGumOpacity,
        gumBleedSites: nextSites,
        isFlinching: shouldFlinch ? true : state.isFlinching,
        anesthesiaNotice:
          state.patientStatus === 'coma'
            ? state.anesthesiaNotice
            : shouldFlinch
              ? 'Gingival laceration & pain! Keep tool off the gum and use Suction.'
              : 'Gingival bleeding! Keep tool off the pink gum and apply Suction to clear blood.',
        errorLogs: nextLogs,
      };
    }),

  addToothBleedSite: (point, normal, dripPoints = []) =>
    set((state) => ({
      toothBleedSites: upsertBleedSite(state.toothBleedSites, point, normal, dripPoints, 0.78, 6),
    })),

  triggerToothTrauma: (deltaSec, tool, point, normal, dripPoints = []) =>
    set((state) => {
      const rate = tool === 'diamond_bur' ? 0.45 : 0.34;
      const nextBleed = Math.min(1, Number((state.bleedingOpacity + deltaSec * rate).toFixed(3)));
      const nextSites = upsertBleedSite(
        state.toothBleedSites,
        point,
        normal,
        dripPoints,
        deltaSec * 1.15,
        6,
      );
      return {
        bleedingOpacity: nextBleed,
        toothBleedSites: nextSites,
      };
    }),

  drawAnesthesia: (deltaSec) =>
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

  injectAnesthesia: (deltaSec) =>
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

  tickOperationAnesthesia: (deltaSec) =>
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

  administerTopUpBlock: () => {
    if (flinchTimeoutId) {
      clearTimeout(flinchTimeoutId);
      flinchTimeoutId = null;
    }
    set({ isFlinching: false });
  },

  triggerBleeding: (opacity = 0.85) =>
    set((state) => ({
      bleedingOpacity: Math.min(1, Math.max(0, opacity)),
      toothBleedSites:
        opacity <= 0.01 ? [] : state.toothBleedSites,
    })),

  triggerPusAbscess: () =>
    set((state) => ({
      hasPusAbscess: !state.hasPusAbscess,
      pusOpacity: !state.hasPusAbscess ? 0.9 : 0,
    })),

  triggerFlinch: () => {
    scheduleFlinchReset();
    set({ isFlinching: true });
  },

  resetTooth: () => {
    if (flinchTimeoutId) {
      clearTimeout(flinchTimeoutId);
      flinchTimeoutId = null;
    }
    stopAnesthesiaInterval();
    lastPrematurePainLogTime = 0;
    lastGumTraumaLogTime = 0;
    set((state) => ({
      isDrilling: false,
      currentDepthMm: 0,
      hoveredLayer: 'none',
      tremorIndex: 0,
      bleedingOpacity: 0,
      gumBleedingOpacity: 0,
      pusOpacity: 0,
      hasPusAbscess: false,
      isFlinching: false,
      cariesRemainingPct: 100,
      errorMarkers: [],
      errorLogs: [],
      toothBleedSites: [],
      gumBleedSites: [],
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

  logError: (code, message, penalty, severity, position) => {
    const id = `${code}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (severity === 'critical') {
      scheduleFlinchReset();
    }

    set((state) => ({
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
    }));
  },
}));
