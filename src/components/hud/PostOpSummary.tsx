/**
 * DentalSim - Post-Op Debriefing & Competency Scoring Modal
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * Immediate post-procedure performance breakdown:
 * Final Safety Score, elapsed time, itemized clinical infractions audit,
 * 10Hz telemetry frames captured, and retry/reset trigger.
 */

import React from 'react';
import {
  Award,
  Clock,
  Activity,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  FileCheck,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { useSimStore } from '../../store/useSimStore';

export const PostOpSummary: React.FC = () => {
  const safetyScore = useSimStore((s) => s.safetyScore);
  const elapsedMs = useSimStore((s) => s.elapsedMs);
  const alerts = useSimStore((s) => s.alerts);
  const telemetryBuffer = useSimStore((s) => s.telemetryBuffer);
  const selectedCase = useSimStore((s) => s.selectedCase);
  const resetSession = useSimStore((s) => s.resetSession);

  // Time formatting MM:SS
  const totalSec = Math.floor(elapsedMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}`;

  // Clinical Grade tier based on safety score
  const getGrade = (score: number) => {
    if (score >= 90) {
      return {
        label: 'Master Clinician',
        tier: 'A+',
        color: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40',
        summary:
          'Excellent biological preservation. Zero irreversible pulpal or soft-tissue trauma.',
      };
    }
    if (score >= 80) {
      return {
        label: 'Clinically Competent',
        tier: 'B',
        color: 'text-sky-400 border-sky-500/40 bg-sky-950/40',
        summary:
          'Procedure completed safely. Minor thermal or instrumentation alerts noted.',
      };
    }
    if (score >= 70) {
      return {
        label: 'Needs Remediation',
        tier: 'C',
        color: 'text-amber-400 border-amber-500/40 bg-amber-950/40',
        summary:
          'Elevated patient distress or blind drilling hazard identified. Review protocol.',
      };
    }
    return {
      label: 'Critical Procedural Breach',
      tier: 'F',
      color: 'text-rose-400 border-rose-500/40 bg-rose-950/40',
      summary:
        'Pulp breach or severe trauma occurred. Mandatory mentor debrief required.',
    };
  };

  const grade = getGrade(safetyScore);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md pointer-events-auto select-none">
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Post-Operative Debrief &amp; Audit
              </h2>
              <p className="text-xs text-slate-400">
                Evaluation summary for {selectedCase.patientName} &bull;{' '}
                {selectedCase.title}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 text-sm font-mono font-bold rounded-full border ${grade.color}`}
          >
            Grade {grade.tier}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-3 gap-3">
            {/* Safety Score */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400">
                Safety Score
              </span>
              <div className="flex items-baseline gap-1 my-1">
                <span
                  className={`text-3xl font-extrabold font-mono ${
                    safetyScore >= 80
                      ? 'text-emerald-400'
                      : safetyScore >= 70
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {safetyScore}
                </span>
                <span className="text-xs text-slate-400 font-semibold">/100</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-300">
                {grade.label}
              </span>
            </div>

            {/* Elapsed Time */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-sky-400" /> Total Time
              </span>
              <span className="text-2xl font-mono font-extrabold text-white my-1">
                {timeStr}
              </span>
              <span className="text-[10px] text-slate-400">
                Cavity Prepped &le; 5% Caries
              </span>
            </div>

            {/* Telemetry Frames Captured */}
            <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-800 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Activity className="w-3 h-3 text-cyan-400" /> 10Hz Telemetry
              </span>
              <span className="text-2xl font-mono font-extrabold text-cyan-300 my-1">
                {telemetryBuffer.length}
              </span>
              <span className="text-[10px] text-slate-400">
                Frames Synced to API
              </span>
            </div>
          </div>

          {/* Clinical Debrief Assessment */}
          <div className={`p-3.5 rounded-xl border text-xs leading-relaxed ${grade.color}`}>
            <div className="flex items-center gap-2 font-bold mb-1">
              {safetyScore >= 80 ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              <span>{grade.label} Summary</span>
            </div>
            <p>{grade.summary}</p>
          </div>

          {/* Itemized Clinical Error Audit Log */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Itemized Clinical Infractions ({alerts.length})
              </span>
              <span className="text-[10px] text-slate-400">
                Chronological Audit
              </span>
            </div>

            {alerts.length === 0 ? (
              <div className="flex items-center gap-2 p-4 rounded-xl bg-slate-950/40 border border-slate-800 text-emerald-400 text-xs">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  Flawless clinical execution. Zero tissue breaches or pressure
                  missteps recorded.
                </span>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {alerts.map((alert, idx) => {
                  const alertSec = alert.timeSec;
                  const aMins = Math.floor(alertSec / 60);
                  const aSecs = alertSec % 60;
                  const aTime = `${String(aMins).padStart(2, '0')}:${String(
                    aSecs
                  ).padStart(2, '0')}`;
                  const isCritical = alert.severity === 'critical';

                  return (
                    <div
                      key={alert.id || idx}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs ${
                        isCritical
                          ? 'bg-rose-950/30 border-rose-800/60 text-rose-300'
                          : 'bg-amber-950/30 border-amber-800/60 text-amber-300'
                      }`}
                    >
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 shrink-0 text-slate-300">
                        {aTime}
                      </span>
                      <div className="flex-1 leading-snug">
                        {alert.message}
                      </div>
                      <span
                        className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                          isCritical
                            ? 'bg-rose-900/60 border-rose-700 text-rose-200'
                            : 'bg-amber-900/60 border-amber-700 text-amber-200'
                        }`}
                      >
                        {alert.severity}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-sky-400" />
            <span>Complete telemetry packet saved in session memory.</span>
          </div>

          <button
            onClick={() => resetSession()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-sky-600 hover:bg-sky-500 shadow-lg shadow-sky-600/30 transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Start New Session
          </button>
        </div>
      </div>
    </div>
  );
};

export default PostOpSummary;
