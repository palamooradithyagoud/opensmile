import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_SYRINGE_ML, useSimStore } from '../../store/useSimStore';

interface HandpieceProps {
  targetRef: React.MutableRefObject<THREE.Vector3>;
  normalRef: React.MutableRefObject<THREE.Vector3>;
}

const DEFAULT_UP = new THREE.Vector3(0, 1, 0);

export function Handpiece({ targetRef, normalRef }: HandpieceProps) {
  const activeTool = useSimStore((s) => s.activeTool);
  const isDrilling = useSimStore((s) => s.isDrilling);
  const syringeDoseMl = useSimStore((s) => s.syringeDoseMl);

  const groupRef = useRef<THREE.Group>(null);
  const burRef = useRef<THREE.Mesh>(null);
  const desiredQuat = useRef(new THREE.Quaternion());
  const desiredPos = useRef(new THREE.Vector3());
  const ledTarget = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (!activeTool) return;
    const group = groupRef.current;
    if (!group) return;

    const target = targetRef.current;
    const normal = normalRef.current.clone().normalize();

    const vibX =
      isDrilling && activeTool === 'diamond_bur'
        ? Math.sin(state.clock.elapsedTime * 95) * 0.006
        : 0;
    const vibZ =
      isDrilling && activeTool === 'diamond_bur'
        ? Math.cos(state.clock.elapsedTime * 88) * 0.006
        : 0;

    desiredPos.current.set(target.x + vibX, target.y + (isDrilling ? 0.01 : 0.06), target.z + vibZ);
    group.position.lerp(desiredPos.current, Math.min(1, delta * 22));

    const tiltedNormal = normal
      .lerp(new THREE.Vector3(0.18, 0.94, 0.28).normalize(), 0.55)
      .normalize();
    desiredQuat.current.setFromUnitVectors(DEFAULT_UP, tiltedNormal);
    group.quaternion.slerp(desiredQuat.current, Math.min(1, delta * 18));

    if (burRef.current && activeTool === 'diamond_bur') {
      const spinSpeed = isDrilling ? 48 : 6;
      burRef.current.rotation.y += delta * spinSpeed;
    }
  });

  if (!activeTool) return null;

  const fillRatio = Math.max(0, Math.min(1, syringeDoseMl / MAX_SYRINGE_ML));
  const liquidHeight = 0.44 * fillRatio;

  return (
    <group ref={groupRef} position={[0, 0.72, 0]} scale={0.78}>
      <primitive object={ledTarget} position={[0, 0, 0]} />
      <spotLight
        position={[0.12, 0.36, 0.06]}
        target={ledTarget}
        angle={0.42}
        penumbra={0.5}
        distance={2.2}
        intensity={isDrilling ? 3.0 : 1.0}
        color="#e0f2fe"
      />

      {activeTool === 'diamond_bur' && (
        <group>
          <mesh ref={burRef} position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.008, 0.28, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.064, 0.062, 0.15, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.38, 0.44, 0]} rotation={[0, 0, -Math.PI / 2.25]} castShadow>
            <cylinderGeometry args={[0.044, 0.064, 0.84, 20]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      )}

      {activeTool === 'excavator' && (
        <group>
          <mesh position={[0, 0.04, 0]} castShadow>
            <sphereGeometry args={[0.028, 16, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.05, 0.18, 0]} rotation={[0, 0, -0.32]} castShadow>
            <cylinderGeometry args={[0.014, 0.018, 0.3, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.32, 0.54, 0]} rotation={[0, 0, -0.68]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 0.72, 18]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.4} roughness={0.35} />
          </mesh>
        </group>
      )}

      {activeTool === 'suction' && (
        <group>
          <mesh position={[0.06, 0.22, 0]} rotation={[0, 0, -0.25]} castShadow>
            <cylinderGeometry args={[0.032, 0.028, 0.44, 18]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              metalness={0.1}
              roughness={0.18}
              clearcoat={0.8}
              transparent
              opacity={0.85}
            />
          </mesh>
          <mesh position={[0.32, 0.56, 0]} rotation={[0, 0, -0.75]} castShadow>
            <cylinderGeometry args={[0.046, 0.042, 0.6, 18]} />
            <meshStandardMaterial color="#0284c7" metalness={0.35} roughness={0.3} />
          </mesh>
        </group>
      )}

      {activeTool === 'syringe' && (
        <group>
          {/* Fine anesthetic needle */}
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.007, 0.004, 0.32, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Transparent carpule barrel */}
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.056, 0.056, 0.52, 20]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              metalness={0.05}
              roughness={0.1}
              clearcoat={0.9}
              transparent
              opacity={0.36}
              depthWrite={false}
            />
          </mesh>
          {/* Dynamic anesthesia liquid inside syringe barrel */}
          {fillRatio > 0.005 && (
            <mesh position={[0, 0.33 + liquidHeight / 2, 0]}>
              <cylinderGeometry args={[0.044, 0.044, liquidHeight, 18]} />
              <meshPhysicalMaterial
                color="#38bdf8"
                emissive="#0284c7"
                emissiveIntensity={0.25}
                transparent
                opacity={0.85}
                roughness={0.14}
              />
            </mesh>
          )}
          {/* Moving plunger stopper & rod */}
          <mesh position={[0, 0.34 + liquidHeight, 0]}>
            <cylinderGeometry args={[0.046, 0.046, 0.03, 18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.58 + liquidHeight, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.44, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.81 + liquidHeight, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.052, 0.024, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      )}
    </group>
  );
}
