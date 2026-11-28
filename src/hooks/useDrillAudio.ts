/**
 * DentalSim - Web Audio API Drill & Vitals Synthesizer Hook
 * Module Owner: Person B (Clinical State Engine, Pressure Events & HUD)
 *
 * Native browser audio synthesis (zero external .mp3 dependencies):
 * - High-speed turbine drill (920Hz Enamel / 740Hz Dentin sawtooth + bandpass filter)
 * - Low-speed spoon excavator (240Hz triangle with amplitude modulation)
 * - HVE suction (white-noise buffer with 600Hz low-pass filter)
 * - Synchronized ECG telemetry beeps (880Hz sine blips dynamically timed to heartRateBpm)
 */

import { useEffect, useRef } from 'react';
import { useSimStore } from '../store/useSimStore';

export function useDrillAudio(): { resumeAudio: () => Promise<void> } {
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Turbine Nodes
  const turbineOscRef = useRef<OscillatorNode | null>(null);
  const turbineGainRef = useRef<GainNode | null>(null);
  const turbineFilterRef = useRef<BiquadFilterNode | null>(null);

  // Excavator Nodes
  const excavatorOscRef = useRef<OscillatorNode | null>(null);
  const excavatorGainRef = useRef<GainNode | null>(null);
  const excavatorLfoRef = useRef<OscillatorNode | null>(null);
  const excavatorLfoGainRef = useRef<GainNode | null>(null);

  // Suction Nodes
  const suctionSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const suctionGainRef = useRef<GainNode | null>(null);
  const suctionFilterRef = useRef<BiquadFilterNode | null>(null);
  const whiteNoiseBufferRef = useRef<AudioBuffer | null>(null);

  // ECG Timer
  const ecgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to get or initialize AudioContext
  const getAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;

    if (!audioCtxRef.current) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtxClass) {
        audioCtxRef.current = new AudioCtxClass();
      }
    }
    return audioCtxRef.current;
  };

  const resumeAudio = async (): Promise<void> => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // User gesture may still be required
      }
    }
  };

  // Generate 2 seconds of looping white noise for suction
  const createWhiteNoiseBuffer = (ctx: AudioContext): AudioBuffer => {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  };

  // Play a single 80ms sine blip for ECG telemetry beat
  const playEcgBeep = (ctx: AudioContext) => {
    if (ctx.state !== 'running') return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);

      // 80ms audio envelope
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Audio node scheduling guard
    }
  };

  // Ensure AudioContext resumes upon first user gesture anywhere on window
  useEffect(() => {
    const handleGesture = () => {
      resumeAudio();
    };

    window.addEventListener('pointerdown', handleGesture, { once: true });
    window.addEventListener('keydown', handleGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, []);

  // Main Audio Synthesis & Reactivity Loop
  useEffect(() => {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (!whiteNoiseBufferRef.current) {
      whiteNoiseBufferRef.current = createWhiteNoiseBuffer(ctx);
    }

    // Subscribe to store state changes
    const unsubscribe = useSimStore.subscribe((state) => {
      if (ctx.state !== 'running') return;

      const { activeTool, isDrilling, currentDepthMm, phase } = state;
      const isProcedureActive = phase === 'active';

      // 1. High-Speed Turbine Drill (diamond_bur + isDrilling)
      const shouldPlayTurbine =
        isProcedureActive && isDrilling && activeTool === 'diamond_bur';
      const targetFreq = currentDepthMm <= 2.0 ? 920 : 740;

      if (shouldPlayTurbine) {
        if (!turbineOscRef.current) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(targetFreq, ctx.currentTime);

          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(850, ctx.currentTime);
          filter.Q.setValueAtTime(2.5, ctx.currentTime);

          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.05);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          osc.start();
          turbineOscRef.current = osc;
          turbineFilterRef.current = filter;
          turbineGainRef.current = gain;
        } else {
          // Smoothly ramp frequency between enamel (920Hz) and dentin (740Hz)
          turbineOscRef.current.frequency.setTargetAtTime(
            targetFreq,
            ctx.currentTime,
            0.04
          );
        }
      } else if (turbineOscRef.current && turbineGainRef.current) {
        // Stop turbine
        const osc = turbineOscRef.current;
        const gain = turbineGainRef.current;
        gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
        setTimeout(() => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Already stopped
          }
        }, 50);
        turbineOscRef.current = null;
        turbineGainRef.current = null;
        turbineFilterRef.current = null;
      }

      // 2. Slow Excavator (excavator + isDrilling)
      const shouldPlayExcavator =
        isProcedureActive && isDrilling && activeTool === 'excavator';

      if (shouldPlayExcavator) {
        if (!excavatorOscRef.current) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(240, ctx.currentTime);

          // 8Hz subtle amplitude modulation
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(8, ctx.currentTime);
          lfoGain.gain.setValueAtTime(0.02, ctx.currentTime);

          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.05);

          lfo.connect(lfoGain);
          lfoGain.connect(gain.gain);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start();
          lfo.start();

          excavatorOscRef.current = osc;
          excavatorGainRef.current = gain;
          excavatorLfoRef.current = lfo;
          excavatorLfoGainRef.current = lfoGain;
        }
      } else if (excavatorOscRef.current && excavatorGainRef.current) {
        const osc = excavatorOscRef.current;
        const lfo = excavatorLfoRef.current;
        const gain = excavatorGainRef.current;

        gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
        setTimeout(() => {
          try {
            osc.stop();
            osc.disconnect();
            lfo?.stop();
            lfo?.disconnect();
          } catch {
            // Cleanup guard
          }
        }, 50);
        excavatorOscRef.current = null;
        excavatorGainRef.current = null;
        excavatorLfoRef.current = null;
        excavatorLfoGainRef.current = null;
      }

      // 3. Suction (suction + isDrilling)
      const shouldPlaySuction =
        isProcedureActive && isDrilling && activeTool === 'suction';

      if (shouldPlaySuction) {
        if (!suctionSourceRef.current && whiteNoiseBufferRef.current) {
          const source = ctx.createBufferSource();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          source.buffer = whiteNoiseBufferRef.current;
          source.loop = true;

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(600, ctx.currentTime);

          gain.gain.setValueAtTime(0.0001, ctx.currentTime);
          gain.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.05);

          source.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);

          source.start();
          suctionSourceRef.current = source;
          suctionFilterRef.current = filter;
          suctionGainRef.current = gain;
        }
      } else if (suctionSourceRef.current && suctionGainRef.current) {
        const source = suctionSourceRef.current;
        const gain = suctionGainRef.current;

        gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
        setTimeout(() => {
          try {
            source.stop();
            source.disconnect();
          } catch {
            // Cleanup guard
          }
        }, 50);
        suctionSourceRef.current = null;
        suctionFilterRef.current = null;
        suctionGainRef.current = null;
      }
    });

    // 4. Dynamic ECG Telemetry Interval Loop
    const scheduleNextEcgBeep = () => {
      const state = useSimStore.getState();
      if (state.phase === 'active' && ctx && ctx.state === 'running') {
        playEcgBeep(ctx);
      }

      const bpm = Math.max(40, Math.min(220, state.heartRateBpm || 76));
      const intervalMs = (60 * 1000) / bpm;

      ecgTimerRef.current = setTimeout(scheduleNextEcgBeep, intervalMs);
    };

    scheduleNextEcgBeep();

    return () => {
      unsubscribe();
      if (ecgTimerRef.current) {
        clearTimeout(ecgTimerRef.current);
      }

      // Teardown any running oscillators
      try {
        turbineOscRef.current?.stop();
        excavatorOscRef.current?.stop();
        excavatorLfoRef.current?.stop();
        suctionSourceRef.current?.stop();
      } catch {
        // Teardown guard
      }
    };
  }, []);

  return { resumeAudio };
}

export default useDrillAudio;
