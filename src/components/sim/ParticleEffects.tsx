import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSimStore, ToothLayer } from '../../store/useSimStore';

interface ParticleEffectsProps {
  targetRef: React.MutableRefObject<THREE.Vector3>;
}

const PARTICLE_COUNT = 72;

function getLayerColor(layer: ToothLayer, hasPus: boolean): THREE.Color {
  if (hasPus && (layer === 'pulp' || layer === 'nerve')) {
    return new THREE.Color('#fde047');
  }
  switch (layer) {
    case 'gum':
      return new THREE.Color('#38bdf8');
    case 'caries':
      return new THREE.Color('#4a2c18');
    case 'dentin':
      return new THREE.Color('#e8c66c');
    case 'cementum':
      return new THREE.Color('#cdd6c2');
    case 'pulp':
    case 'nerve':
      return new THREE.Color('#fb7185');
    case 'enamel':
    default:
      return new THREE.Color('#e2f1ff');
  }
}

export function ParticleEffects({ targetRef }: ParticleEffectsProps) {
  const isDrilling = useSimStore((s) => s.isDrilling);
  const activeTool = useSimStore((s) => s.activeTool);
  const hoveredLayer = useSimStore((s) => s.hoveredLayer);
  const pusOpacity = useSimStore((s) => s.pusOpacity);
  const bleedingOpacity = useSimStore((s) => s.bleedingOpacity);
  const gumBleedingOpacity = useSimStore((s) => s.gumBleedingOpacity);
  const syringeDoseMl = useSimStore((s) => s.syringeDoseMl);

  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);

  const { positions, velocities, lifetimes } = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const vel = new Float32Array(PARTICLE_COUNT * 3);
    const life = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      life[i] = Math.random();
    }
    return { positions: pos, velocities: vel, lifetimes: life };
  }, []);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    const mat = materialRef.current;
    if (!pts || !mat) return;

    const isSuctioning = isDrilling && activeTool === 'suction' && hoveredLayer !== 'none';
    const isInjecting =
      isDrilling && activeTool === 'syringe' && hoveredLayer === 'gum' && syringeDoseMl > 0.01;
    const isGumTrauma =
      isDrilling &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayer === 'gum';
    const isCutting =
      isDrilling &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayer !== 'none' &&
      hoveredLayer !== 'gum';
    const emitting = isSuctioning || isCutting || isInjecting || isGumTrauma;

    const hasBloodToSuck =
      hoveredLayer === 'gum' ? gumBleedingOpacity > 0.05 : bleedingOpacity > 0.05 || gumBleedingOpacity > 0.08;
    const targetColor = isSuctioning
      ? new THREE.Color(
          hasBloodToSuck ? '#b91c1c' : pusOpacity > 0.08 ? '#fde047' : '#bae6fd',
        )
      : isGumTrauma
        ? new THREE.Color('#b91c1c')
        : isCutting && (bleedingOpacity > 0.08 || hoveredLayer === 'pulp' || hoveredLayer === 'nerve')
          ? new THREE.Color('#dc2626')
          : getLayerColor(hoveredLayer, pusOpacity > 0.08);
    mat.color.lerp(targetColor, Math.min(1, delta * 14));
    mat.opacity = emitting ? 0.88 : Math.max(0, mat.opacity - delta * 3);

    const posAttr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const origin = targetRef.current;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      lifetimes[i] -= delta * (isSuctioning ? 2.8 : 2.2);

      if (lifetimes[i] <= 0) {
        if (emitting) {
          lifetimes[i] = 0.35 + Math.random() * 0.55;
          if (isSuctioning) {
            positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.22;
            positions[i * 3 + 1] = origin.y + 0.01;
            positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.22;

            velocities[i * 3] = (origin.x - positions[i * 3]) * 3.5;
            velocities[i * 3 + 1] = 0.85 + Math.random() * 0.7;
            velocities[i * 3 + 2] = (origin.z - positions[i * 3 + 2]) * 3.5;
          } else {
            positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.04;
            positions[i * 3 + 1] = origin.y + 0.02;
            positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.04;

            velocities[i * 3] = (Math.random() - 0.5) * 1.1;
            velocities[i * 3 + 1] = 0.7 + Math.random() * 1.1;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
          }
        } else {
          positions[i * 3 + 1] = -99;
        }
      } else {
        if (!isSuctioning) {
          velocities[i * 3 + 1] -= delta * 3.8;
        }
        positions[i * 3] += velocities[i * 3] * delta;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * delta;
      }
    }

    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={PARTICLE_COUNT}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        size={0.028}
        transparent
        opacity={0}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}
