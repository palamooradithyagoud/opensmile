import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToothLayer, useSimStore } from '../../store/useSimStore';
import { RealisticBleedEffects } from './RealisticBleedEffects';

interface LayeredToothProps {
  targetRef: React.MutableRefObject<THREE.Vector3>;
  normalRef: React.MutableRefObject<THREE.Vector3>;
}

const TOTAL_CARIES_NODULES = 28;
const MODEL_PATH = '/models/molar_case1.glb';
const OCCLUSAL_TOP_Y = 0.95;

function classifyMeshName(name: string): ToothLayer {
  if (name === 'Gingiva_Collar') return 'gum';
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
  const pusOpacity = useSimStore((s) => s.pusOpacity);
  const errorMarkers = useSimStore((s) => s.errorMarkers);
  const resetCounter = useSimStore((s) => s.resetCounter);

  const setDrilling = useSimStore((s) => s.setDrilling);
  const updateRaycastMetrics = useSimStore((s) => s.updateRaycastMetrics);
  const erodeCaries = useSimStore((s) => s.erodeCaries);
  const applySuction = useSimStore((s) => s.applySuction);
  const triggerGumTrauma = useSimStore((s) => s.triggerGumTrauma);
  const triggerToothTrauma = useSimStore((s) => s.triggerToothTrauma);
  const addToothBleedSite = useSimStore((s) => s.addToothBleedSite);
  const injectAnesthesia = useSimStore((s) => s.injectAnesthesia);
  const tickOperationAnesthesia = useSimStore((s) => s.tickOperationAnesthesia);
  const setAnesthesiaNotice = useSimStore((s) => s.setAnesthesiaNotice);
  const logError = useSimStore((s) => s.logError);

  const toothGroupRef = useRef<THREE.Group>(null);
  const gingivaMeshRef = useRef<THREE.Mesh | null>(null);
  const toothMeshesRef = useRef<THREE.Object3D[]>([]);
  const pusPoolRef = useRef<THREE.Mesh | null>(null);
  const pusPoolBaseYRef = useRef<number>(0.73);
  const cariesMeshesRef = useRef<THREE.Mesh[]>([]);
  const removedCariesRef = useRef<Set<string>>(new Set());

  const lastCursorRef = useRef<THREE.Vector3 | null>(null);
  const lastGumBleedSampleRef = useRef<THREE.Vector3 | null>(null);
  const lastToothBleedSampleRef = useRef<THREE.Vector3 | null>(null);
  const excavateHoldSecRef = useRef<number>(0);
  const dripRaycaster = useMemo(() => new THREE.Raycaster(), []);
  const drillPenetrationMmRef = useRef<number>(0);
  const lastNerveErrorTimeRef = useRef<number>(0);
  const rayHasNerveRef = useRef<boolean>(false);
  const isOverFluidRef = useRef<boolean>(false);
  const surfaceDepthMmRef = useRef<number>(0);
  const hoveredLayerRef = useRef<ToothLayer>('none');

  const toLocalPointNormal = (worldPt: THREE.Vector3, localFaceN: THREE.Vector3) => {
    const grp = toothGroupRef.current;
    const nVec = localFaceN.clone().normalize();
    if (!grp) {
      return {
        pt: [worldPt.x, worldPt.y, worldPt.z] as [number, number, number],
        norm: [nVec.x, nVec.y, nVec.z] as [number, number, number],
        ptVec: worldPt.clone(),
        nVec,
      };
    }
    const ptVec = grp.worldToLocal(worldPt.clone());
    return {
      pt: [ptVec.x, ptVec.y, ptVec.z] as [number, number, number],
      norm: [nVec.x, nVec.y, nVec.z] as [number, number, number],
      ptVec,
      nVec,
    };
  };

  const traceSurfaceDripPoints = (
    targets: THREE.Object3D[],
    worldPt: THREE.Vector3,
    localFaceN: THREE.Vector3,
  ): [number, number, number][] => {
    const grp = toothGroupRef.current;
    if (targets.length === 0 || !grp) return [];

    const { ptVec, nVec } = toLocalPointNormal(worldPt, localFaceN);
    const outX = nVec.x;
    const outZ = Math.abs(nVec.z) >= 0.2 ? nVec.z : ptVec.z >= 0 ? 0.45 : -0.45;
    const dirLocal = new THREE.Vector3(-outX, -0.04, -outZ).normalize();
    const dirWorld = dirLocal.clone().transformDirection(grp.matrixWorld).normalize();
    const dripPts: [number, number, number][] = [
      [
        ptVec.x + nVec.x * 0.006,
        ptVec.y + nVec.y * 0.006,
        ptVec.z + nVec.z * 0.006,
      ],
    ];

    for (let step = 1; step < 6; step++) {
      const stepY = ptVec.y - step * 0.044;
      const originLocal = new THREE.Vector3(
        ptVec.x + outX * 0.44,
        stepY,
        ptVec.z + outZ * 0.44,
      );
      const originWorld = originLocal.clone().applyMatrix4(grp.matrixWorld);
      dripRaycaster.set(originWorld, dirWorld);
      const hits = dripRaycaster.intersectObjects(targets, false);
      if (hits.length === 0) break;

      const hit = hits[0];
      const hitLocal = grp.worldToLocal(hit.point.clone());
      if (hit.face) {
        const hitNLocal = hit.face.normal.clone().normalize();
        hitLocal.addScaledVector(hitNLocal, 0.006);
      } else {
        hitLocal.z += 0.006;
      }
      dripPts.push([hitLocal.x, hitLocal.y, hitLocal.z]);
    }
    return dripPts;
  };

  const microTex = useMemo(() => createMicroSurfaceTexture(), []);

  const clonedScene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const cariesList: THREE.Mesh[] = [];
    const toothMeshes: THREE.Object3D[] = [];

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;

      if (
        child.name === 'Enamel_Layer' ||
        child.name === 'Cementum_Layer' ||
        child.name === 'Dentin_Layer' ||
        child.name === 'Pulp_Chamber'
      ) {
        toothMeshes.push(child);
      }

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
        gingivaMeshRef.current = child;
      } else if (child.name === 'Blood_Pool') {
        // Replaced by RealisticBleedEffects (contoured occlusal, pulp cutaway & surface drip bleeds)
        child.visible = false;
        child.raycast = () => {};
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
    toothMeshesRef.current = toothMeshes;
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

    if (isDrilling && activeTool === 'syringe' && hoveredLayerRef.current === 'gum') {
      injectAnesthesia(delta);
    }

    if (
      isDrilling &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayerRef.current === 'gum'
    ) {
      const localData = toLocalPointNormal(targetRef.current, normalRef.current);
      const movedFar =
        !lastGumBleedSampleRef.current ||
        localData.ptVec.distanceTo(lastGumBleedSampleRef.current) >= 0.045;
      const gumTargets = gingivaMeshRef.current ? [gingivaMeshRef.current] : [];
      let dripPts: [number, number, number][] = [];
      if (movedFar && gumTargets.length > 0) {
        dripPts = traceSurfaceDripPoints(gumTargets, targetRef.current, normalRef.current);
        lastGumBleedSampleRef.current = localData.ptVec.clone();
      }
      triggerGumTrauma(delta, activeTool, localData.pt, localData.norm, dripPts);
    }

    if (
      isDrilling &&
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayerRef.current !== 'none' &&
      hoveredLayerRef.current !== 'gum'
    ) {
      tickOperationAnesthesia(delta);
    }

    if (
      isDrilling &&
      activeTool === 'suction' &&
      (hoveredLayerRef.current !== 'none' || isOverFluidRef.current)
    ) {
      applySuction(delta * 0.65, hoveredLayerRef.current === 'gum' ? 'gum' : 'tooth');
    }

    if (
      isDrilling &&
      activeTool === 'excavator' &&
      hoveredLayerRef.current !== 'none' &&
      hoveredLayerRef.current !== 'gum'
    ) {
      excavateHoldSecRef.current += delta;
      const isPulpOrNerve =
        hoveredLayerRef.current === 'pulp' || hoveredLayerRef.current === 'nerve';
      const isExposedTissueTrauma =
        isPulpOrNerve ||
        (hoveredLayerRef.current !== 'caries' && excavateHoldSecRef.current >= 0.42);

      if (isExposedTissueTrauma) {
        const localData = toLocalPointNormal(targetRef.current, normalRef.current);
        const movedFar =
          !lastToothBleedSampleRef.current ||
          localData.ptVec.distanceTo(lastToothBleedSampleRef.current) >= 0.045;
        let dripPts: [number, number, number][] = [];
        if (movedFar) {
          dripPts = traceSurfaceDripPoints(
            toothMeshesRef.current,
            targetRef.current,
            normalRef.current,
          );
          lastToothBleedSampleRef.current = localData.ptVec.clone();
        }
        triggerToothTrauma(delta, 'excavator', localData.pt, localData.norm, dripPts);
      }

      if (isPulpOrNerve) {
        const now = performance.now();
        if (now - lastNerveErrorTimeRef.current > 1500) {
          lastNerveErrorTimeRef.current = now;
          const p = targetRef.current;
          logError(
            'NERVE_CONTACT',
            'Excavator scraped exposed nerve/pulp! Automatic flinch and bleeding triggered.',
            25,
            'critical',
            [p.x, p.y, p.z],
          );
        }
      }
    }

    if (
      isDrilling &&
      activeTool === 'diamond_bur' &&
      hoveredLayerRef.current !== 'none' &&
      hoveredLayerRef.current !== 'gum'
    ) {
      drillPenetrationMmRef.current = Math.min(5.2, drillPenetrationMmRef.current + delta * 1.65);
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

      const reachesVascularZone =
        totalDepth >= 1.55 ||
        effectiveLayer === 'dentin' ||
        effectiveLayer === 'cementum' ||
        effectiveLayer === 'pulp' ||
        effectiveLayer === 'nerve';

      if (reachesVascularZone) {
        const localData = toLocalPointNormal(targetRef.current, normalRef.current);
        const movedFar =
          !lastToothBleedSampleRef.current ||
          localData.ptVec.distanceTo(lastToothBleedSampleRef.current) >= 0.045;
        let dripPts: [number, number, number][] = [];
        if (movedFar) {
          dripPts = traceSurfaceDripPoints(
            toothMeshesRef.current,
            targetRef.current,
            normalRef.current,
          );
          lastToothBleedSampleRef.current = localData.ptVec.clone();
        }
        triggerToothTrauma(delta, 'diamond_bur', localData.pt, localData.norm, dripPts);
      }

      if (effectiveLayer === 'nerve' || effectiveLayer === 'pulp' || totalDepth > 3.6) {
        const now = performance.now();
        if (now - lastNerveErrorTimeRef.current > 1500) {
          lastNerveErrorTimeRef.current = now;
          const p = targetRef.current;
          const localData = toLocalPointNormal(p, normalRef.current);
          const dripPts = traceSurfaceDripPoints(
            toothMeshesRef.current,
            p,
            normalRef.current,
          );
          addToothBleedSite(localData.pt, localData.norm, dripPts);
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

    if (e.buttons === 1) {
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

    const surfaceDepth = Math.min(6.0, Math.max(0, (OCCLUSAL_TOP_Y - point.y) * 5.0));
    surfaceDepthMmRef.current = surfaceDepth;

    const baseLayer = classifyMeshName(primaryHit.object.name);
    hoveredLayerRef.current =
      baseLayer === 'none' && isOverFluidRef.current ? 'enamel' : baseLayer;

    const totalDepth = Math.min(
      6.0,
      surfaceDepth +
        (isDrilling && activeTool === 'diamond_bur' ? drillPenetrationMmRef.current : 0),
    );
    updateRaycastMetrics(totalDepth, hoveredLayerRef.current, cursorDelta);

    if (
      allowErode &&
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
    if (e.button !== 0) return;

    const visibleHits = e.intersections.filter((hit) => hit.object.visible);
    if (visibleHits.length === 0) return;

    e.stopPropagation();
    setDrilling(true);
    excavateHoldSecRef.current = 0;
    handleRaycast(e, true);

    if (activeTool === 'syringe') {
      const hitGum = visibleHits.some((hit) => hit.object.name === 'Gingiva_Collar');
      if (!hitGum) {
        setAnesthesiaNotice('Aim and hold on the pink front gum to inject anesthesia.');
      } else {
        injectAnesthesia(0.01);
      }
    } else if (
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayerRef.current === 'gum'
    ) {
      const localData = toLocalPointNormal(targetRef.current, normalRef.current);
      const gumTargets = gingivaMeshRef.current ? [gingivaMeshRef.current] : [];
      const dripPts =
        gumTargets.length > 0
          ? traceSurfaceDripPoints(gumTargets, targetRef.current, normalRef.current)
          : [];
      lastGumBleedSampleRef.current = localData.ptVec.clone();
      triggerGumTrauma(0.14, activeTool, localData.pt, localData.norm, dripPts);
    } else if (
      (activeTool === 'diamond_bur' || activeTool === 'excavator') &&
      hoveredLayerRef.current !== 'none'
    ) {
      tickOperationAnesthesia(0.01);
      if (hoveredLayerRef.current === 'pulp' || hoveredLayerRef.current === 'nerve') {
        const localData = toLocalPointNormal(targetRef.current, normalRef.current);
        const dripPts = traceSurfaceDripPoints(
          toothMeshesRef.current,
          targetRef.current,
          normalRef.current,
        );
        lastToothBleedSampleRef.current = localData.ptVec.clone();
        triggerToothTrauma(0.22, activeTool, localData.pt, localData.norm, dripPts);
      }
    }
  };

  const handlePointerUp = () => {
    setDrilling(false);
    drillPenetrationMmRef.current = 0;
    excavateHoldSecRef.current = 0;
    lastGumBleedSampleRef.current = null;
    lastToothBleedSampleRef.current = null;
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
    excavateHoldSecRef.current = 0;
    lastGumBleedSampleRef.current = null;
    lastToothBleedSampleRef.current = null;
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

      <RealisticBleedEffects />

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
