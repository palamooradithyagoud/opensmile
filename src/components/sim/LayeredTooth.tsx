import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToothLayer, useSimStore } from '../../store/useSimStore';

interface LayeredToothProps {
  targetRef: React.MutableRefObject<THREE.Vector3>;
  normalRef: React.MutableRefObject<THREE.Vector3>;
}

const TOTAL_CARIES_NODULES = 28;
const MODEL_PATH = '/models/molar_case1.glb';
const OCCLUSAL_TOP_Y = 0.95;

function classifyMeshName(name: string): ToothLayer {
  if (
    name === 'Gingiva_Collar' ||
    name === 'Gingiva_Injection_Zone' ||
    name.startsWith('Gingiva_')
  ) {
    return 'gingiva';
  }
  if (name.startsWith('Caries_')) return 'caries';
  if (name === 'Nerve_Bundle') return 'nerve';
  if (name === 'Pulp_Chamber') return 'pulp';
  if (name === 'Cementum_Layer') return 'cementum';
  if (name === 'Dentin_Layer') return 'dentin';
  if (name === 'Enamel_Layer') return 'enamel';
  return 'none';
}

function createMicroSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      // Subtle horizontal perikymata enamel bands + fine organic micro-grain
      const band = Math.sin(y * 0.45) * 14;
      for (let x = 0; x < 128; x++) {
        const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 28;
        const val = Math.max(0, Math.min(255, Math.round(180 + band + grain)));
        const idx = (y * 128 + x) * 4;
        img.data[idx] = val;
        img.data[idx + 1] = val;
        img.data[idx + 2] = val;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function applyBiologicalVertexShading(
  geom: THREE.BufferGeometry,
  baseHex: string,
  grooveHex: string,
  cejHex: string,
): void {
  const pos = geom.attributes.position;
  if (!pos) return;
  const base = new THREE.Color(baseHex);
  const groove = new THREE.Color(grooveHex);
  const cej = new THREE.Color(cejHex);
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    tmp.copy(base);

    // Subtle occlusal fossa warming on top chewing surface
    if (py > 0.68) {
      const r = Math.hypot(px, pz);
      const fossa = Math.max(0, 1 - r / 0.34);
      tmp.lerp(groove, fossa * 0.45);
    }

    // Warm biological cervical tint near CEJ gumline
    if (py < 0.25 && py > -0.15) {
      const cejBand = Math.max(0, 1 - Math.abs(py - 0.04) / 0.22);
      tmp.lerp(cej, cejBand * 0.42);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function LayeredTooth({ targetRef, normalRef }: LayeredToothProps) {
  const gltf = useGLTF(MODEL_PATH);

  const activeTool = useSimStore((s) => s.activeTool);
  const isDrilling = useSimStore((s) => s.isDrilling);
  const isFlinching = useSimStore((s) => s.isFlinching);
  const isAnesthetized = useSimStore((s) => s.isAnesthetized);
  const bleedingOpacity = useSimStore((s) => s.bleedingOpacity);
  const pusOpacity = useSimStore((s) => s.pusOpacity);
  const errorMarkers = useSimStore((s) => s.errorMarkers);
  const resetCounter = useSimStore((s) => s.resetCounter);

  const setDrilling = useSimStore((s) => s.setDrilling);
  const updateRaycastMetrics = useSimStore((s) => s.updateRaycastMetrics);
  const erodeCaries = useSimStore((s) => s.erodeCaries);
  const applySuction = useSimStore((s) => s.applySuction);
  const injectAnesthesia = useSimStore((s) => s.injectAnesthesia);
  const tickOperationAnesthesia = useSimStore((s) => s.tickOperationAnesthesia);
  const setAnesthesiaNotice = useSimStore((s) => s.setAnesthesiaNotice);
  const triggerFlinch = useSimStore((s) => s.triggerFlinch);
  const logError = useSimStore((s) => s.logError);

  const toothGroupRef = useRef<THREE.Group>(null);
  const bloodPoolRef = useRef<THREE.Mesh | null>(null);
  const bloodPoolBaseYRef = useRef<number>(0.81);
  const pusPoolRef = useRef<THREE.Mesh | null>(null);
  const pusPoolBaseYRef = useRef<number>(0.73);
  const cariesMeshesRef = useRef<THREE.Mesh[]>([]);
  const removedCariesRef = useRef<Set<string>>(new Set());

  const lastCursorRef = useRef<THREE.Vector3 | null>(null);
  const drillPenetrationMmRef = useRef<number>(0);
  const lastNerveErrorTimeRef = useRef<number>(0);
  const rayHasNerveRef = useRef<boolean>(false);
  const isOverFluidRef = useRef<boolean>(false);
  const surfaceDepthMmRef = useRef<number>(0);
  const hoveredLayerRef = useRef<ToothLayer>('none');

  const microTex = useMemo(() => createMicroSurfaceTexture(), []);

  const clonedScene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const cariesList: THREE.Mesh[] = [];

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;

      if (
        child.name === 'Enamel_Layer' ||
        child.name === 'Dentin_Layer' ||
        child.name === 'Cementum_Layer' ||
        child.name === 'Pulp_Chamber' ||
        child.name === 'Gingiva_Collar'
      ) {
        // Keep organic exterior smooth while preserving crisp 90-degree CSG cut edges
        child.geometry = toCreasedNormals(child.geometry, (34 * Math.PI) / 180);
      }

      if (child.name === 'Enamel_Layer') {
        applyBiologicalVertexShading(child.geometry, '#faf7ef', '#d9cbb3', '#e7d9bf');
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#ffffff'),
          vertexColors: true,
          roughness: 0.22,
          roughnessMap: microTex,
          bumpMap: microTex,
          bumpScale: 0.004,
          metalness: 0.0,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
          ior: 1.55,
          side: THREE.DoubleSide,
        });
      } else if (child.name === 'Dentin_Layer') {
        applyBiologicalVertexShading(child.geometry, '#e2c17f', '#cfa85f', '#d5b26b');
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#ffffff'),
          vertexColors: true,
          roughness: 0.42,
          roughnessMap: microTex,
          bumpMap: microTex,
          bumpScale: 0.005,
          metalness: 0.0,
          clearcoat: 0.18,
          side: THREE.DoubleSide,
        });
      } else if (child.name === 'Cementum_Layer') {
        child.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color('#c2ccb4'),
          roughness: 0.52,
          roughnessMap: microTex,
          bumpMap: microTex,
          bumpScale: 0.005,
          metalness: 0.0,
          side: THREE.DoubleSide,
        });
      } else if (child.name === 'Pulp_Chamber') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#9e2336'),
          emissive: new THREE.Color('#3b0712'),
          emissiveIntensity: 0.18,
          roughness: 0.28,
          metalness: 0.0,
          clearcoat: 0.55,
          side: THREE.DoubleSide,
        });
      } else if (child.name === 'Nerve_Bundle') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#f5d076'),
          emissive: new THREE.Color('#78350f'),
          emissiveIntensity: 0.14,
          roughness: 0.32,
          metalness: 0.0,
          clearcoat: 0.35,
        });
      } else if (child.name === 'Pulp_Vessels') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#dc2626'),
          roughness: 0.2,
          metalness: 0.0,
          clearcoat: 0.7,
        });
      } else if (child.name === 'Pulp_Veins') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#2563eb'),
          roughness: 0.22,
          metalness: 0.0,
          clearcoat: 0.65,
        });
      } else if (child.name === 'Gingiva_Collar') {
        applyBiologicalVertexShading(child.geometry, '#de6f86', '#b84962', '#cf5c74');
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#ffffff'),
          vertexColors: true,
          roughness: 0.34,
          roughnessMap: microTex,
          bumpMap: microTex,
          bumpScale: 0.006,
          metalness: 0.0,
          clearcoat: 0.6,
          clearcoatRoughness: 0.22,
          side: THREE.FrontSide,
        });
      } else if (child.name === 'Blood_Pool') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#991b1b'),
          roughness: 0.12,
          metalness: 0.0,
          clearcoat: 0.9,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        child.visible = false;
        child.renderOrder = 6;
        bloodPoolRef.current = child;
        bloodPoolBaseYRef.current = child.position.y;
      } else if (child.name === 'Pus_Pool') {
        child.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#facc15'),
          emissive: new THREE.Color('#ca8a04'),
          emissiveIntensity: 0.28,
          roughness: 0.2,
          metalness: 0.0,
          clearcoat: 0.75,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        child.visible = false;
        child.renderOrder = 6;
        pusPoolRef.current = child;
        pusPoolBaseYRef.current = child.position.y;
      } else if (child.name.startsWith('Caries_')) {
        child.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color('#3e2719'),
          roughness: 0.88,
          metalness: 0.0,
        });
        cariesList.push(child);
      }
    });

    cariesMeshesRef.current = cariesList;
    return root;
  }, [gltf.scene, microTex]);

  useEffect(() => {
    removedCariesRef.current.clear();
    for (const mesh of cariesMeshesRef.current) {
      mesh.visible = true;
    }
    drillPenetrationMmRef.current = 0;
  }, [resetCounter]);

  useEffect(() => {
    const handleGlobalPointerRelease = () => {
      setDrilling(false);
      drillPenetrationMmRef.current = 0;
    };
    window.addEventListener('pointerup', handleGlobalPointerRelease);
    window.addEventListener('pointercancel', handleGlobalPointerRelease);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerRelease);
      window.removeEventListener('pointercancel', handleGlobalPointerRelease);
    };
  }, [setDrilling]);

  useFrame((state, delta) => {
    if (toothGroupRef.current) {
      if (isFlinching) {
        const t = state.clock.elapsedTime;
        toothGroupRef.current.position.x = Math.sin(t * 48) * 0.045;
        toothGroupRef.current.position.y = Math.abs(Math.sin(t * 34)) * 0.035;
        toothGroupRef.current.rotation.z = Math.cos(t * 40) * 0.04;
      } else {
        toothGroupRef.current.position.x = THREE.MathUtils.lerp(
          toothGroupRef.current.position.x,
          0,
          Math.min(1, delta * 14),
        );
        toothGroupRef.current.position.y = THREE.MathUtils.lerp(
          toothGroupRef.current.position.y,
          0,
          Math.min(1, delta * 14),
        );
        toothGroupRef.current.rotation.z = THREE.MathUtils.lerp(
          toothGroupRef.current.rotation.z,
          0,
          Math.min(1, delta * 14),
        );
      }
    }

    const bloodPool = bloodPoolRef.current;
    if (bloodPool) {
      const isVisible = bleedingOpacity > 0.01;
      bloodPool.visible = isVisible;
      if (isVisible) {
        const mat = bloodPool.material as THREE.MeshPhysicalMaterial;
        mat.opacity = bleedingOpacity;
        bloodPool.scale.set(1, 0.25 + bleedingOpacity * 1.15, 1);
        bloodPool.position.y = bloodPoolBaseYRef.current + bleedingOpacity * 0.04;
      }
    }

    const pusPool = pusPoolRef.current;
    if (pusPool) {
      const isVisible = pusOpacity > 0.01;
      pusPool.visible = isVisible;
      if (isVisible) {
        const mat = pusPool.material as THREE.MeshPhysicalMaterial;
        mat.opacity = pusOpacity;
        const swell = 0.65 + pusOpacity * 0.55;
        pusPool.scale.set(swell, 0.4 + pusOpacity * 0.85, swell);
        pusPool.position.y = pusPoolBaseYRef.current + pusOpacity * 0.045;
      }
    }

    if (!activeTool) return;

    if (isDrilling && activeTool === 'syringe' && hoveredLayerRef.current === 'gingiva') {
      injectAnesthesia(delta);
    }

    if (
      isDrilling &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayerRef.current !== 'none' &&
      hoveredLayerRef.current !== 'gingiva'
    ) {
      tickOperationAnesthesia(delta);
    }

    if (
      isDrilling &&
      activeTool === 'suction' &&
      (hoveredLayerRef.current !== 'none' || isOverFluidRef.current)
    ) {
      applySuction(delta * 0.65);
    }

    if (
      isDrilling &&
      activeTool === 'diamond_bur' &&
      hoveredLayerRef.current !== 'none' &&
      hoveredLayerRef.current !== 'gingiva'
    ) {
      drillPenetrationMmRef.current = Math.min(5.2, drillPenetrationMmRef.current + delta * 1.45);
      const totalDepth = Math.min(6.0, surfaceDepthMmRef.current + drillPenetrationMmRef.current);

      let effectiveLayer: ToothLayer = hoveredLayerRef.current;
      if (effectiveLayer !== 'caries') {
        if (totalDepth > 3.6 && rayHasNerveRef.current) {
          effectiveLayer = 'nerve';
        } else if (totalDepth > 2.8) {
          effectiveLayer = 'pulp';
        } else if (totalDepth >= 1.4) {
          effectiveLayer = 'dentin';
        }
      }

      updateRaycastMetrics(totalDepth, effectiveLayer, 0);

      if (effectiveLayer === 'nerve' || effectiveLayer === 'pulp' || totalDepth > 3.6) {
        const now = performance.now();
        if (now - lastNerveErrorTimeRef.current > 1500) {
          lastNerveErrorTimeRef.current = now;
          const p = targetRef.current;
          logError(
            'NERVE_CONTACT',
            'Drill touched nerve/pulp! Automatic flinch and bleeding triggered.',
            25,
            'critical',
            [p.x, p.y, p.z],
          );
        }
      }
    }
  });

  const handleRaycast = (e: ThreeEvent<PointerEvent>, allowErode: boolean) => {
    const visibleHits = e.intersections.filter((hit) => hit.object.visible);
    if (visibleHits.length === 0) return;

    if (e.buttons === 1 || e.pointerType === 'touch' || e.pointerType === 'pen') {
      e.stopPropagation();
    }

    isOverFluidRef.current = visibleHits.some(
      (hit) => hit.object.name === 'Blood_Pool' || hit.object.name === 'Pus_Pool',
    );
    rayHasNerveRef.current = visibleHits.some(
      (hit) => hit.object.name === 'Nerve_Bundle' || hit.object.name === 'Pulp_Chamber',
    );

    const frontDist = visibleHits[0].distance;
    const cariesHit = visibleHits.find(
      (hit) => hit.object.name.startsWith('Caries_') && hit.distance - frontDist < 0.22,
    );
    const nonFluidHit = visibleHits.find(
      (hit) => hit.object.name !== 'Blood_Pool' && hit.object.name !== 'Pus_Pool',
    );
    const primaryHit = cariesHit ?? nonFluidHit ?? visibleHits[0];

    const point = primaryHit.point;
    targetRef.current.copy(point);
    if (primaryHit.face) {
      normalRef.current.copy(primaryHit.face.normal).normalize();
    }

    let cursorDelta = 0;
    if (lastCursorRef.current) {
      cursorDelta = point.distanceTo(lastCursorRef.current);
    } else {
      lastCursorRef.current = new THREE.Vector3();
    }
    lastCursorRef.current.copy(point);

    const baseLayer = classifyMeshName(primaryHit.object.name);
    hoveredLayerRef.current =
      baseLayer === 'none' && isOverFluidRef.current ? 'enamel' : baseLayer;

    if (isDrilling) {
      const surfaceDepth = Math.min(6.0, Math.max(0, (OCCLUSAL_TOP_Y - point.y) * 5.0));
      surfaceDepthMmRef.current = surfaceDepth;
      const totalDepth = Math.min(
        6.0,
        surfaceDepth + (activeTool === 'diamond_bur' ? drillPenetrationMmRef.current : 0),
      );
      updateRaycastMetrics(totalDepth, hoveredLayerRef.current, cursorDelta);
    } else {
      surfaceDepthMmRef.current = 0;
      updateRaycastMetrics(0, hoveredLayerRef.current, cursorDelta);
    }

    if (
      allowErode &&
      isDrilling &&
      isAnesthetized &&
      baseLayer === 'caries' &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      !removedCariesRef.current.has(primaryHit.object.name)
    ) {
      removedCariesRef.current.add(primaryHit.object.name);
      primaryHit.object.visible = false;
      erodeCaries(100 / TOTAL_CARIES_NODULES);
    }
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!activeTool) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const visibleHits = e.intersections.filter((hit) => hit.object.visible);
    if (visibleHits.length === 0) return;

    e.stopPropagation();

    if (activeTool === 'syringe') {
      const hitGum = visibleHits.some(
        (hit) =>
          hit.object.name === 'Gingiva_Collar' ||
          hit.object.name === 'Gingiva_Injection_Zone' ||
          hit.object.name.startsWith('Gingiva'),
      );
      if (hitGum) {
        injectAnesthesia(0.5);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([40, 30, 40]);
        }
      } else {
        setAnesthesiaNotice('Aim and click/tap on the highlighted gum area to inject local anesthesia.');
      }
      return;
    }

    if (activeTool === 'diamond_bur' || activeTool === 'excavator') {
      if (!isAnesthetized) {
        triggerFlinch();
        logError(
          'UNANESTHETIZED_DRILLING',
          'Cannot drill unanesthetized tooth! Patient flinched in severe pain. Select Syringe [4] and inject gum first.',
          10,
          'warn',
          [targetRef.current.x, targetRef.current.y, targetRef.current.z],
        );
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([70, 40, 70]);
        }
        return;
      }
      tickOperationAnesthesia(0.01);
    }

    setDrilling(true);
    handleRaycast(e, true);
  };

  const handlePointerUp = () => {
    setDrilling(false);
    drillPenetrationMmRef.current = 0;
    surfaceDepthMmRef.current = 0;
    updateRaycastMetrics(0, hoveredLayerRef.current, 0);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!activeTool) return;
    handleRaycast(e, isDrilling);
  };

  const handlePointerOut = () => {
    hoveredLayerRef.current = 'none';
    isOverFluidRef.current = false;
    lastCursorRef.current = null;
    drillPenetrationMmRef.current = 0;
    surfaceDepthMmRef.current = 0;
    setDrilling(false);
    updateRaycastMetrics(0, 'none', 0);
  };

  return (
    <group ref={toothGroupRef}>
      <primitive
        object={clonedScene}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      />

      {/* 3D Gum Injection Zone Target Ring when Syringe is equipped */}
      {activeTool === 'syringe' && (
        <group
          position={[0, -0.05, 0.44]}
          onPointerDown={(e) => {
            e.stopPropagation();
            injectAnesthesia(0.5);
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
              navigator.vibrate([40, 30, 40]);
            }
          }}
        >
          {/* Target Ring */}
          <mesh name="Gingiva_Injection_Zone" rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.07, 0.13, 32]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#10b981"
              emissiveIntensity={1.8}
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Inner Target Center */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.065, 32]} />
            <meshStandardMaterial
              color="#06b6d4"
              emissive="#06b6d4"
              emissiveIntensity={1.0}
              transparent
              opacity={0.4}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* 3D Crimson Error Markers */}
      {errorMarkers.map((marker) => (
        <mesh key={marker.id} position={marker.position}>
          <sphereGeometry args={[0.028, 16, 16]} />
          <meshStandardMaterial
            color={marker.severity === 'critical' ? '#ef4444' : '#f59e0b'}
            emissive={marker.severity === 'critical' ? '#dc2626' : '#d97706'}
            emissiveIntensity={1.2}
          />
        </mesh>
      ))}
    </group>
  );
}

useGLTF.preload(MODEL_PATH);
