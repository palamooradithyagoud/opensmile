/**
 * DentalSim - Pre-Op Diagnostic Briefing & Anesthesia Gate Modal
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * Patient chart review (age, weight, chief complaint, diagnostic X-ray),
 * case scenario switcher, Lidocaine 2% dosage calculator (0, 18, 36, 72mg),
 * and starting instrument confirmation before unlocking 3D drill.
 */

import React, { useState } from 'react';
import {
  FileText,
  User,
  Scale,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Play,
  ShieldAlert,
  Info,
  Disc,
} from 'lucide-react';
import { useSimStore } from '../../store/useSimStore';
import { CLINICAL_CASES, TOXIC_LIDOCAINE_MG_PER_KG } from '../../data/clinicalCases';

interface PreOpBriefingProps {
  onStartProcedure?: () => void;
}

const DOSAGE_OPTIONS = [0, 18, 36, 72];

export const PreOpBriefing: React.FC<PreOpBriefingProps> = ({
  onStartProcedure,
}) => {
  const selectedCase = useSimStore((s) => s.selectedCase);
  const selectCase = useSimStore((s) => s.selectCase);
  const startProcedure = useSimStore((s) => s.startProcedure);
  const setTool = useSimStore((s) => s.setTool);

  const [selectedDoseMg, setSelectedDoseMg] = useState<number>(
    selectedCase.optimalLidocaineMg || 36
  );

  const maxSafeDoseMg = selectedCase.weightKg * TOXIC_LIDOCAINE_MG_PER_KG;
  const dosePerKg = Number((selectedDoseMg / selectedCase.weightKg).toFixed(2));
  const isOverdose = selectedDoseMg > maxSafeDoseMg;
  const isUnderdose = selectedDoseMg < 36;
  const isOptimal = selectedDoseMg === 36;

  const handleStart = () => {
    // Ensure initial instrument is set to Diamond Bur for enamel entry
    setTool('diamond_bur');
    startProcedure(selectedDoseMg);
    onStartProcedure?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md pointer-events-auto select-none">
      <div className="relative w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col text-slate-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Pre-Operative Clinical Briefing
              </h2>
              <p className="text-xs text-slate-400">
                Review diagnostic chart &amp; calculate safe anesthesia before
                surgical access
              </p>
            </div>
          </div>

          <span className="px-3 py-1 text-xs font-mono font-semibold rounded-full bg-slate-800 border border-slate-700 text-sky-400">
            {selectedCase.id.toUpperCase()}
          </span>
        </div>

        {/* Modal Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
          {/* Scenario Tabs */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Select Patient Scenario
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CLINICAL_CASES.map((c) => {
                const isSelected = selectedCase.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      selectCase(c);
                      setSelectedDoseMg(c.optimalLidocaineMg);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-sky-950/50 border-sky-400 text-white shadow-md'
                        : 'bg-slate-800/40 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{c.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {c.patientName} &bull; {c.age}yo
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Diagnostic Profile Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: Patient Demographics & Complaint */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <User className="w-4 h-4 text-sky-400" /> Patient Chart
              </h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">Name</span>
                    <span className="font-semibold text-white">
                      {selectedCase.patientName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">Age</span>
                    <span className="font-semibold text-white">
                      {selectedCase.age} years
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <Scale className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">Weight</span>
                    <span className="font-semibold text-white">
                      {selectedCase.weightKg} kg
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">
                      Max Safe Depth
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      {selectedCase.maxSafeDepthMm.toFixed(1)} mm
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                  Chief Complaint
                </span>
                <p className="text-xs text-slate-300 p-2.5 rounded-lg bg-slate-900 border border-slate-800/80 italic leading-relaxed">
                  &ldquo;{selectedCase.chiefComplaint}&rdquo;
                </p>
              </div>
            </div>

            {/* Right: Diagnostic X-Ray View */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
                  <Info className="w-4 h-4 text-sky-400 shrink-0" /> Diagnostic Radiograph
                </h3>
                <div className="relative w-full h-48 rounded-xl bg-slate-950 border border-slate-800/80 overflow-hidden flex items-center justify-center shadow-inner">
                  {/* High-tech stylized dental radiograph preview */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-800 opacity-95" />
                  <div className="relative flex flex-col items-center text-center p-3 z-10">
                    <div className="w-16 h-16 rounded-full border-2 border-dashed border-sky-400/50 flex items-center justify-center mb-1 bg-sky-950/40">
                      <span className="font-mono text-sm font-bold text-sky-300">
                        #30
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-200">
                      Mandibular 1st Molar
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Caries depth ceiling: {selectedCase.maxSafeDepthMm.toFixed(1)}mm &bull; Safe margin
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-2 p-2 rounded-lg bg-slate-900 text-xs text-slate-300 border border-slate-800">
                <Disc className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>
                  Initial Instrument:{' '}
                  <strong className="text-white">Diamond Bur [1]</strong> (Enamel access)
                </span>
              </div>
            </div>
          </div>

          {/* Anesthesia Dosage Calculator */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-sky-400 shrink-0" /> Lidocaine 2%
                (1:100k Epi) Dosage Selector
              </label>
              <span className="text-xs font-mono text-slate-400">
                Toxic Ceiling: {maxSafeDoseMg.toFixed(1)} mg (7.0 mg/kg)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DOSAGE_OPTIONS.map((dose) => {
                const isSelected = selectedDoseMg === dose;
                const isThisOverdose = dose > maxSafeDoseMg;

                return (
                  <button
                    key={dose}
                    onClick={() => setSelectedDoseMg(dose)}
                    className={`py-2.5 px-3 min-h-[52px] rounded-xl border text-center transition-all cursor-pointer pointer-events-auto active:scale-95 flex flex-col items-center justify-center ${
                      isSelected
                        ? isThisOverdose
                          ? 'bg-rose-950/50 border-rose-500 text-rose-300 shadow-lg'
                          : 'bg-sky-950/50 border-sky-400 text-white shadow-lg'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-mono text-sm font-bold">{dose} mg</div>
                    <div className="text-[10px] text-slate-400">
                      {dose === 0
                        ? 'None (0 mL)'
                        : dose === 18
                        ? '0.5 Cartridge'
                        : dose === 36
                        ? '1.0 Cartridge'
                        : '2.0 Cartridges'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dosage Clinical Feedback Banner */}
            {isOverdose ? (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-950/70 border border-rose-600/70 text-rose-300 text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                <span>
                  <strong>CRITICAL OVERDOSE WARNING:</strong> {selectedDoseMg}mg
                  ({dosePerKg} mg/kg) exceeds ADA toxicity limit of 7.0 mg/kg.
                  Will trigger -15 pt safety deduction.
                </span>
              </div>
            ) : isUnderdose ? (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-950/70 border border-amber-600/70 text-amber-300 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>
                  <strong>UNDER-DOSE WARNING:</strong> {selectedDoseMg}mg is
                  insufficient. Patient anesthesia will wear off prematurely at
                  50% caries cleared.
                </span>
              </div>
            ) : isOptimal ? (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-600/60 text-emerald-300 text-xs">
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  <strong>OPTIMAL DOSAGE:</strong> 36 mg ({dosePerKg} mg/kg)
                  provides profound pulpal anesthesia for operative duration.
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-900 text-slate-400 text-xs border border-slate-800">
                <Info className="w-4 h-4 shrink-0 text-sky-400" />
                <span>Selected Dose: {selectedDoseMg} mg ({dosePerKg} mg/kg).</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <div className="text-xs text-slate-400">
            Press <strong className="text-white">Start Procedure</strong> to
            initialize Web Audio &amp; unlock 3D handpiece.
          </div>

          <button
            onClick={handleStart}
            className="flex items-center gap-2 px-6 py-2.5 min-h-[52px] rounded-xl font-bold text-sm text-white bg-sky-600 hover:bg-sky-500 shadow-lg shadow-sky-600/30 transition-all cursor-pointer pointer-events-auto active:scale-95"
          >
            <Play className="w-4 h-4 fill-white" /> Start Procedure
          </button>
        </div>
      </div>
    </div>
  );
};

export default PreOpBriefing;
