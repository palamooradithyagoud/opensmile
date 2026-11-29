/**
 * DentalSim - Bottom Instrument Dock & Tool Selector
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * 4 tactile instrument cards mapped to keyboard keys 1–4:
 * [1] Diamond Bur, [2] Spoon Excavator, [3] HVE Suction, [4] Lidocaine Syringe.
 */

import React from 'react';
import { Disc, Scissors, Wind, Syringe } from 'lucide-react';
import { useSimStore, ToolType } from '../../store/useSimStore';

interface ToolConfig {
  id: ToolType;
  keyNumber: string;
  name: string;
  role: string;
  speed: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLS: ToolConfig[] = [
  {
    id: 'diamond_bur',
    keyNumber: '1',
    name: 'Diamond Bur',
    role: 'Enamel Entry',
    speed: 'High-Speed (200k RPM)',
    icon: Disc,
  },
  {
    id: 'excavator',
    keyNumber: '2',
    name: 'Spoon Excavator',
    role: 'Dentin Caries',
    speed: 'Low-Speed / Manual',
    icon: Scissors,
  },
  {
    id: 'suction',
    keyNumber: '3',
    name: 'HVE Suction',
    role: 'Clear Blood & Saliva',
    speed: 'High Vacuum Evac',
    icon: Wind,
  },
  {
    id: 'syringe',
    keyNumber: '4',
    name: 'Lidocaine Syringe',
    role: 'Top-Up Block',
    speed: '2% 1:100k Epi',
    icon: Syringe,
  },
];

export const ToolDock: React.FC = () => {
  const activeTool = useSimStore((s) => s.activeTool);
  const isDrilling = useSimStore((s) => s.isDrilling);
  const isAnesthetized = useSimStore((s) => s.isAnesthetized);
  const phase = useSimStore((s) => s.phase);
  const setTool = useSimStore((s) => s.setTool);

  const needsAnesthesiaFirst = phase === 'active' && !isAnesthetized;

  return (
    <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-slate-800 shadow-2xl pointer-events-auto select-none">
      {TOOLS.map((t) => {
        const Icon = t.icon;
        const isActive = activeTool === t.id;
        const isSyringeStep1 = needsAnesthesiaFirst && t.id === 'syringe';

        return (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={`relative flex items-center gap-3 px-3.5 py-2.5 min-h-[52px] rounded-xl border text-left transition-all duration-200 cursor-pointer pointer-events-auto active:scale-95 group ${
              isSyringeStep1
                ? 'bg-cyan-950/70 border-cyan-400 ring-2 ring-cyan-400 animate-pulse shadow-[0_0_20px_rgba(34,211,238,0.7)] text-white'
                : isActive
                ? 'bg-cyan-950/40 border-cyan-400 text-white shadow-lg shadow-cyan-950/60 ring-1 ring-cyan-400/40'
                : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:bg-slate-800/70 hover:border-slate-700'
            }`}
          >
            {/* Shortcut Badge */}
            <span
              className={`flex items-center justify-center w-5 h-5 rounded text-[11px] font-mono font-bold border transition-colors ${
                isActive
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-slate-800 text-slate-400 border-slate-700 group-hover:text-slate-200'
              }`}
            >
              {t.keyNumber}
            </span>

            {/* Instrument Icon */}
            <div
              className={`p-1.5 rounded-lg transition-colors ${
                isActive
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'bg-slate-800/80 text-slate-400 group-hover:text-slate-300'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive && isDrilling ? 'animate-spin' : ''
                }`}
              />
            </div>

            {/* Tool Label & Clinical Subtitle */}
            <div className="flex flex-col leading-tight pr-1">
              <span className="text-xs font-bold tracking-tight">
                {t.name}
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                {t.role}
              </span>
            </div>

            {/* Active Firing Status Dot */}
            {isActive && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    isDrilling ? 'bg-amber-400' : 'bg-cyan-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    isDrilling ? 'bg-amber-500' : 'bg-cyan-400'
                  }`}
                />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ToolDock;
