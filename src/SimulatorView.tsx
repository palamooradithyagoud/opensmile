/**
 * DentalSim - Interactive 3D Molar Cavity Placeholder & Canvas Host
 * Renders ClinicalHUD over an interactive simulated operative field
 * where mouse position simulates raycast depth, tool contact, and caries excavation.
 */

import React, { useRef, useState, useEffect } from 'react';
import ClinicalHUD from './components/hud/ClinicalHUD';
import { useSimStore } from './store/useSimStore';

export const SimulatorView: React.FC = () => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const isDrilling = useSimStore((s) => s.isDrilling);
  const activeTool = useSimStore((s) => s.activeTool);
  const phase = useSimStore((s) => s.phase);
  const setDrilling = useSimStore((s) => s.setDrilling);
  const updateRaycastMetrics = useSimStore((s) => s.updateRaycastMetrics);
  const erodeCaries = useSimStore((s) => s.erodeCaries);
  const applySuction = useSimStore((s) => s.applySuction);
  const administerTopUpBlock = useSimStore((s) => s.administerTopUpBlock);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const lastMousePos = useRef({ x: 0, y: 0, time: Date.now() });

  // Handle drilling loop
  useEffect(() => {
    if (!isDrilling || phase !== 'active') return;

    const interval = window.setInterval(() => {
      if (activeTool === 'diamond_bur' || activeTool === 'excavator') {
        erodeCaries(0.35);
      } else if (activeTool === 'suction') {
        applySuction(0.05);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [isDrilling, activeTool, phase, erodeCaries, applySuction]);

  // Raycast simulation based on cursor position relative to tooth center
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setMousePos({ x, y });

    // Center of tooth
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const distFromCenter = Math.sqrt(
      Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2)
    );

    // Compute cursor velocity delta
    const now = Date.now();
    const dt = Math.max(1, now - lastMousePos.current.time);
    const dx = x - lastMousePos.current.x;
    const dy = y - lastMousePos.current.y;
    const speed = Math.sqrt(dx * dx + dy * dy) / dt; // px per ms
    const cursorDelta = Number(Math.min(10, speed * 4).toFixed(2));

    lastMousePos.current = { x, y, time: now };

    // Tooth radius ~ 220px
    if (distFromCenter < 220) {
      // Cavity center is at center; depth increases toward center
      // Depth from 0.00mm at outer rim to 5.20mm in deep center
      const depthRatio = Math.max(0, 1 - distFromCenter / 200);
      const depthMm = Number((depthRatio * 5.2).toFixed(2));

      let layer: 'none' | 'caries' | 'enamel' | 'dentin' | 'pulp' = 'none';
      if (depthMm > 4.5) {
        layer = 'pulp';
      } else if (depthMm > 2.0) {
        layer = 'dentin';
      } else if (depthMm > 0.3) {
        layer = 'enamel';
      } else {
        layer = 'caries';
      }

      updateRaycastMetrics(depthMm, layer, cursorDelta);
    } else {
      updateRaycastMetrics(0.0, 'none', cursorDelta);
    }
  };

  const handleMouseDown = () => {
    if (activeTool === 'syringe') {
      administerTopUpBlock();
    } else {
      setDrilling(true);
    }
  };

  const handleMouseUp = () => {
    setDrilling(false);
  };

  return (
    <div
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      className="relative w-full h-screen bg-slate-950 overflow-hidden select-none cursor-crosshair flex items-center justify-center"
    >
      {/* Background 3D Operative Environment */}
      <div className="absolute inset-0 bg-radial from-slate-900 via-slate-950 to-black opacity-95" />

      {/* Grid Floor */}
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.15) 0%, transparent 70%), linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 40px 40px, 40px 40px',
        }}
      />

      {/* 3D Mandibular Molar (#30) Simulated Operative Canvas */}
      <div className="relative flex items-center justify-center">
        {/* Soft Gum Tissue Layer */}
        <div className="absolute w-[560px] h-[520px] rounded-full bg-gradient-to-tr from-rose-950/60 via-red-900/40 to-rose-950/70 border-8 border-rose-900/30 blur-[2px] shadow-2xl" />

        {/* Tooth Crown Outline (Enamel Layer) */}
        <div className="relative w-96 h-96 rounded-[48px] bg-gradient-to-b from-slate-100 via-slate-200 to-amber-100/90 border-4 border-slate-300 shadow-[0_0_50px_rgba(255,255,255,0.2)] flex items-center justify-center overflow-hidden">
          {/* Cusp Contours & Fissure Lines */}
          <div className="absolute inset-4 rounded-[40px] border-2 border-slate-300/60 pointer-events-none" />

          {/* Dentin Layer Ring (2.00mm - 4.50mm) */}
          <div className="w-64 h-64 rounded-[36px] bg-gradient-to-tr from-amber-200 via-amber-300 to-amber-400 border-2 border-amber-500/80 shadow-inner flex items-center justify-center relative">
            <span className="absolute top-2 text-[10px] font-bold text-amber-800 uppercase tracking-widest opacity-60">
              Dentin Core
            </span>

            {/* Pulp Chamber Danger Zone (> 4.50mm) */}
            <div className="w-32 h-32 rounded-full bg-gradient-to-br from-red-600 via-rose-700 to-rose-950 border-2 border-rose-400 shadow-[0_0_20px_rgba(225,29,72,0.8)] flex items-center justify-center animate-pulse">
              <span className="text-[10px] font-mono font-extrabold text-white uppercase tracking-wider text-center leading-none">
                Pulp Horn
                <br />
                <span className="text-[8px] text-rose-200">&gt; 4.50mm</span>
              </span>
            </div>

            {/* Caries Cavity Fissure Center */}
            <div className="absolute w-20 h-20 rounded-full bg-stone-900/90 border border-stone-700 flex items-center justify-center shadow-lg">
              <span className="text-[9px] font-bold text-stone-300 uppercase tracking-tight">
                Caries Prep
              </span>
            </div>
          </div>
        </div>

        {/* Live Interactive Drill Pointer / Bur Tip */}
        <div
          className="absolute pointer-events-none transition-transform duration-75 -translate-x-1/2 -translate-y-1/2 z-30"
          style={{ left: mousePos.x, top: mousePos.y }}
        >
          <div
            className={`w-6 h-6 rounded-full border-2 transition-all ${
              isDrilling
                ? 'border-cyan-400 bg-cyan-400/40 scale-125 shadow-[0_0_15px_rgba(34,211,238,0.9)] animate-spin'
                : 'border-white/80 bg-white/20'
            }`}
          />
          {isDrilling && (
            <div className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
          )}
        </div>
      </div>

      {/* Instructions Overlay Banner */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-900/80 border border-slate-700/60 text-slate-300 text-xs font-medium backdrop-blur-md shadow-lg pointer-events-none z-20 flex items-center gap-3">
        <span>🖱️ <strong>Left-Click &amp; Hold</strong> to activate instrument</span>
        <span>&bull;</span>
        <span>🎯 Move cursor toward center to drill deeper</span>
        <span>&bull;</span>
        <span>⌨️ Keys <strong>1&ndash;4</strong> switch tools</span>
      </div>

      {/* Surgical HUD Overlay */}
      <ClinicalHUD />
    </div>
  );
};

export default SimulatorView;
