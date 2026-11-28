/**
 * DentalSim - 10Hz Telemetry Recorder & Backend Sync Hook
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * Runs a 100ms (10Hz) sampling loop via useSimStore.getState() to capture
 * granular clinical behavior (hesitation, tremor, depth, stress events)
 * without triggering 60fps React re-renders. Batches data to FastAPI every 3s.
 */

import { useEffect, useRef, useState } from 'react';
import { useSimStore, TelemetryPoint } from '../store/useSimStore';

export interface UseTelemetryRecorderReturn {
  isHesitating: boolean;
}

export function useTelemetryRecorder(): UseTelemetryRecorderReturn {
  const [isHesitating, setIsHesitating] = useState<boolean>(false);

  // References to preserve state across 10Hz ticks without re-rendering
  const lastActiveTimestampRef = useRef<number>(Date.now());
  const lastToolRef = useRef<string>(useSimStore.getState().activeTool);
  const tickCountRef = useRef<number>(0);
  const unpostedPointsRef = useRef<TelemetryPoint[]>([]);

  useEffect(() => {
    // Check initial active phase
    const initialPhase = useSimStore.getState().phase;
    if (initialPhase !== 'active') {
      // Subscribe to phase changes so the loop starts as soon as procedure starts
      const unsubscribe = useSimStore.subscribe((state, prevState) => {
        if (state.phase === 'active' && prevState.phase !== 'active') {
          lastActiveTimestampRef.current = Date.now();
        }
      });
      return () => unsubscribe();
    }

    lastActiveTimestampRef.current = Date.now();
    return undefined;
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(async () => {
      const state = useSimStore.getState();

      // Only sample during active procedure
      if (state.phase !== 'active') {
        if (isHesitating) {
          setIsHesitating(false);
        }
        return;
      }

      const now = Date.now();

      // Update lastActiveTimestamp if tool changed or drill is firing
      if (state.isDrilling || state.activeTool !== lastToolRef.current) {
        lastActiveTimestampRef.current = now;
        lastToolRef.current = state.activeTool;
      }

      // Hesitation: idle over tooth surface for > 2500ms
      const isIdleOverTooth =
        state.hoveredLayer !== 'none' && !state.isDrilling;
      const hesitating =
        isIdleOverTooth && now - lastActiveTimestampRef.current > 2500;

      setIsHesitating(hesitating);

      // Latest alert error flag if logged in recent tick
      const recentAlert = state.alerts[state.alerts.length - 1];
      let errorFlag: string | undefined = undefined;
      if (recentAlert && Math.abs(now - recentAlert.timeSec * 1000) < 500) {
        const match = recentAlert.message.match(/\[([A-Z_]+)\]/);
        errorFlag = match ? match[1] : undefined;
      }

      // Construct 10Hz Telemetry Frame
      const point: TelemetryPoint = {
        timestamp_ms: now,
        active_tool: state.activeTool,
        depth_mm: state.currentDepthMm,
        target_layer: state.hoveredLayer,
        tremor_index: state.tremorIndex,
        is_hesitating: hesitating,
        active_stress_event: state.activeStressEvent,
        ...(errorFlag ? { error_flag: errorFlag } : {}),
      };

      // Push to unposted queue and store buffer
      unpostedPointsRef.current.push(point);
      useSimStore.setState((s) => ({
        telemetryBuffer: [...s.telemetryBuffer, point],
      }));

      // Batch network sync every 30 ticks (3.0 seconds)
      tickCountRef.current += 1;
      if (tickCountRef.current >= 30) {
        tickCountRef.current = 0;
        const batchToSync = [...unpostedPointsRef.current];

        if (batchToSync.length > 0) {
          try {
            const apiUrl =
              (import.meta as any).env?.VITE_API_URL ||
              (import.meta as any).env?.NEXT_PUBLIC_API_URL ||
              'http://localhost:8000';

            const response = await fetch(`${apiUrl}/api/telemetry/batch`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                session_id: state.sessionId,
                points: batchToSync,
              }),
            });

            if (response.ok) {
              // Successfully sent; flush synced points from retry buffer
              unpostedPointsRef.current = unpostedPointsRef.current.slice(
                batchToSync.length
              );
            } else {
              console.warn(
                `[TelemetryBatch] Offline cached ${batchToSync.length} points`
              );
            }
          } catch (err) {
            // Backend offline: keep points safely cached in unpostedPointsRef without throwing
            console.warn(
              `[TelemetryBatch] Offline cached ${batchToSync.length} points`
            );
          }
        }
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isHesitating]);

  return { isHesitating };
}

export default useTelemetryRecorder;
