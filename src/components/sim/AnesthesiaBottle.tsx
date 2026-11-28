import { useEffect, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_SYRINGE_ML, useSimStore } from '../../store/useSimStore';

interface AnesthesiaBottleProps {
  targetRef: React.MutableRefObject<THREE.Vector3>;
  normalRef: React.MutableRefObject<THREE.Vector3>;
}

const BOTTLE_POS: [number, number, number] = [-1.08, -0.35, 0.24];

export function AnesthesiaBottle({ targetRef, normalRef }: AnesthesiaBottleProps) {
  const hasAnesthesiaBottle = useSimStore((s) => s.hasAnesthesiaBottle);
  const activeTool = useSimStore((s) => s.activeTool);
  const bottleRemainingMl = useSimStore((s) => s.bottleRemainingMl);
  const syringeDoseMl = useSimStore((s) => s.syringeDoseMl);
  const drawAnesthesia = useSimStore((s) => s.drawAnesthesia);
  const setDrilling = useSimStore((s) => s.setDrilling);
  const updateRaycastMetrics = useSimStore((s) => s.updateRaycastMetrics);
  const setAnesthesiaNotice = useSimStore((s) => s.setAnesthesiaNotice);

  const [isDrawing, setIsDrawing] = useState(false);
  const ringRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const release = () => {
      setIsDrawing(false);
      setDrilling(false);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [setDrilling]);

  useFrame((state, delta) => {
    if (!hasAnesthesiaBottle) return;

    if (ringRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.06;
      ringRef.current.scale.set(pulse, pulse, 1);
    }

    if (isDrawing && activeTool === 'syringe') {
      drawAnesthesia(delta);
    }
  });

  if (!hasAnesthesiaBottle) return null;

  const liquidRatio = Math.max(0.05, Math.min(1, bottleRemainingMl / 10.0));
  const liquidHeight = 0.44 * liquidRatio;
  const syringeFull = syringeDoseMl >= MAX_SYRINGE_ML;

  const updateBottleTarget = (e: ThreeEvent<PointerEvent>) => {
    targetRef.current.set(BOTTLE_POS[0], BOTTLE_POS[1] + 0.34, BOTTLE_POS[2]);
    normalRef.current.set(0, 1, 0);
    updateRaycastMetrics(0, 'none', 0);
    if (e.buttons === 1) e.stopPropagation();
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    updateBottleTarget(e);

    if (activeTool !== 'syringe') {
      setAnesthesiaNotice('Select the Syringe tool to draw anesthesia from the bottle.');
      return;
    }

    setIsDrawing(true);
    setDrilling(true);
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
    setDrilling(false);
  };

  return (
    <group
      position={BOTTLE_POS}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onPointerMove={updateBottleTarget}
    >
      {/* Sterile anodized tray base beneath vial */}
      <mesh position={[0, -0.29, 0]} receiveShadow>
        <cylinderGeometry args={[0.23, 0.25, 0.035, 32]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Glass vial outer cylinder */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.54, 28]} />
        <meshPhysicalMaterial
          color="#e0f2fe"
          transparent
          opacity={0.34}
          roughness={0.08}
          metalness={0.0}
          clearcoat={1.0}
          ior={1.5}
          depthWrite={false}
        />
      </mesh>

      {/* Anesthetic liquid inside vial */}
      <mesh position={[0, -0.22 + liquidHeight / 2, 0]}>
        <cylinderGeometry args={[0.145, 0.145, liquidHeight, 24]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          emissive="#0284c7"
          emissiveIntensity={0.22}
          transparent
          opacity={0.78}
          roughness={0.14}
          clearcoat={0.8}
        />
      </mesh>

      {/* Clinical label wrap leaving a clear front dosage sight window */}
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.173, 0.173, 0.24, 28, 1, true, 0.72, Math.PI * 2 - 1.44]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.174, 0.174, 0.05, 28, 1, true, 0.72, Math.PI * 2 - 1.44]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Bottle neck */}
      <mesh position={[0, 0.30, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.14, 0.08, 24]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.45} roughness={0.1} />
      </mesh>

      {/* Brushed aluminum crimp cap */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.115, 0.115, 0.06, 24]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
      </mesh>

      {/* Rubber septum stopper (target for needle) */}
      <mesh position={[0, 0.395, 0]}>
        <cylinderGeometry args={[0.078, 0.078, 0.02, 24]} />
        <meshStandardMaterial color="#334155" roughness={0.75} metalness={0.05} />
      </mesh>

      {/* Subtle guide ring when Syringe is selected */}
      {activeTool === 'syringe' && !syringeFull && (
        <mesh ref={ringRef} position={[0, 0.415, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.09, 0.12, 28]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}
