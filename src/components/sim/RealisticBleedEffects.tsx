import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BleedSite, useSimStore } from '../../store/useSimStore';

const Z_FORWARD = new THREE.Vector3(0, 0, 1);

function createOrganicBloodPoolTexture(): THREE.CanvasTexture {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - cx) / (size * 0.46);
        const dy = (y - cy) / (size * 0.46);
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);

        const organicRadius =
          0.74 +
          0.13 * Math.sin(angle * 3.0 + 0.5) +
          0.08 * Math.cos(angle * 5.0 - 1.1) +
          0.05 * Math.sin(angle * 8.0 + 2.2);

        const normDist = dist / organicRadius;
        const idx = (y * size + x) * 4;

        if (normDist >= 1.0) {
          img.data[idx] = 0;
          img.data[idx + 1] = 0;
          img.data[idx + 2] = 0;
          img.data[idx + 3] = 0;
          continue;
        }

        const coreMix = Math.max(0, 1 - normDist * 1.45);
        const edgeFade = Math.pow(Math.max(0, 1 - normDist), 0.72);
        const r = Math.round(74 * coreMix + 162 * (1 - coreMix));
        const g = Math.round(7 * coreMix + 18 * (1 - coreMix));
        const b = Math.round(11 * coreMix + 26 * (1 - coreMix));
        const alpha = Math.round(250 * edgeFade);

        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildTaperedDripTube(curve: THREE.CatmullRomCurve3, radius: number, segments: number) {
  const tube = new THREE.TubeGeometry(curve, segments, radius, 8, false);
  const pos = tube.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ringIdx = Math.floor(i / 9);
    const t = Math.min(1, ringIdx / segments);
    const center = curve.getPointAt(t);
    v.fromBufferAttribute(pos, i).sub(center);
    const taper = 0.55 + 0.55 * Math.sin(t * Math.PI * 0.85) + (t > 0.82 ? 0.38 : 0);
    v.multiplyScalar(taper).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  tube.computeVertexNormals();
  return tube;
}

function BleedSiteVisual({
  site,
  opacity,
  poolTex,
  baseScale = 0.042,
  maxSpread = 0.095,
}: {
  site: BleedSite;
  opacity: number;
  poolTex: THREE.CanvasTexture;
  baseScale?: number;
  maxSpread?: number;
}) {
  const poolRef = useRef<THREE.Mesh>(null);
  const dropletRef = useRef<THREE.Mesh>(null);

  const orientationQuat = useMemo(() => {
    const n = new THREE.Vector3(site.normal[0], site.normal[1], site.normal[2]).normalize();
    const spin = new THREE.Quaternion().setFromAxisAngle(n, site.rotation);
    const align = new THREE.Quaternion().setFromUnitVectors(Z_FORWARD, n);
    return spin.multiply(align);
  }, [site.normal, site.rotation]);

  const offsetPos = useMemo<[number, number, number]>(() => {
    return [
      site.position[0] + site.normal[0] * 0.006,
      site.position[1] + site.normal[1] * 0.006,
      site.position[2] + site.normal[2] * 0.006,
    ];
  }, [site.position, site.normal]);

  const dripCurve = useMemo(() => {
    if (site.dripPoints.length < 2) return null;
    const pts = site.dripPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    return new THREE.CatmullRomCurve3(pts);
  }, [site.dripPoints]);

  const dripTubeGeo = useMemo(() => {
    if (!dripCurve) return null;
    return buildTaperedDripTube(dripCurve, 0.0085, 18);
  }, [dripCurve]);

  useEffect(() => {
    return () => {
      dripTubeGeo?.dispose();
    };
  }, [dripTubeGeo]);

  useFrame((state) => {
    const effective = Math.min(1, opacity * (0.55 + site.intensity * 0.65));
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 4.5 + site.rotation * 6.0) * 0.035;

    if (poolRef.current) {
      const s = (baseScale + maxSpread * effective) * pulse;
      poolRef.current.scale.set(s, s * 1.12, 1);
      const mat = poolRef.current.material as THREE.MeshPhysicalMaterial;
      mat.opacity = Math.min(0.96, 0.4 + effective * 0.58);
    }

    if (dropletRef.current && dripCurve) {
      const creepT = Math.min(0.98, 0.25 + ((state.clock.elapsedTime * 0.18 + site.rotation) % 0.72));
      const pt = dripCurve.getPointAt(creepT);
      dropletRef.current.position.copy(pt);
      const dropScale = 0.55 + effective * 0.65;
      dropletRef.current.scale.set(dropScale, dropScale * 1.35, dropScale * 0.72);
    }
  });

  if (opacity <= 0.01) return null;

  return (
    <group>
      <mesh
        ref={poolRef}
        position={offsetPos}
        quaternion={orientationQuat}
        renderOrder={7}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
        <meshPhysicalMaterial
          map={poolTex}
          color="#991b1b"
          roughness={0.04}
          metalness={0.0}
          clearcoat={1.0}
          clearcoatRoughness={0.03}
          ior={1.38}
          transparent
          opacity={0.92}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh
        position={offsetPos}
        quaternion={orientationQuat}
        scale={[0.024 + opacity * 0.018, 0.016 + opacity * 0.014, 1]}
        renderOrder={8}
        raycast={() => null}
      >
        <planeGeometry args={[1, 1]} />
        <meshPhysicalMaterial
          map={poolTex}
          color="#3b0709"
          roughness={0.08}
          clearcoat={0.9}
          transparent
          opacity={Math.min(0.96, 0.52 + opacity * 0.44)}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-3}
          side={THREE.DoubleSide}
        />
      </mesh>

      {dripTubeGeo && (
        <mesh geometry={dripTubeGeo} renderOrder={7} raycast={() => null}>
          <meshPhysicalMaterial
            color="#7f1d1d"
            roughness={0.04}
            metalness={0.0}
            clearcoat={1.0}
            clearcoatRoughness={0.02}
            ior={1.38}
            transparent
            opacity={Math.min(0.94, opacity * (0.48 + site.intensity * 0.52))}
            depthWrite={false}
          />
        </mesh>
      )}

      {dripCurve && (
        <mesh ref={dropletRef} renderOrder={8} raycast={() => null}>
          <sphereGeometry args={[0.014, 12, 12]} />
          <meshPhysicalMaterial
            color="#6b0f14"
            roughness={0.03}
            clearcoat={1.0}
            clearcoatRoughness={0.02}
            ior={1.38}
            transparent
            opacity={Math.min(0.96, 0.4 + opacity * 0.6)}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

export function RealisticBleedEffects() {
  const bleedingOpacity = useSimStore((s) => s.bleedingOpacity);
  const gumBleedingOpacity = useSimStore((s) => s.gumBleedingOpacity);
  const gumBleedSites = useSimStore((s) => s.gumBleedSites);
  const toothBleedSites = useSimStore((s) => s.toothBleedSites);

  const poolTex = useMemo(() => createOrganicBloodPoolTexture(), []);

  const occlusalPoolRef = useRef<THREE.Mesh>(null);
  const occlusalFissureRef = useRef<THREE.Mesh>(null);
  const chamberWellRef = useRef<THREE.Mesh>(null);
  const frontBeadRef = useRef<THREE.Mesh>(null);
  const cavityBeadRef = useRef<THREE.Mesh>(null);

  const streamData = useMemo(() => {
    // Contoured front buccal fissure overflow hugging Enamel_Layer (+Z)
    const frontBuccalCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.015, 0.916, 0.08),
      new THREE.Vector3(0.02, 0.895, 0.225),
      new THREE.Vector3(0.02, 0.85, 0.299),
      new THREE.Vector3(0.02, 0.75, 0.32),
      new THREE.Vector3(0.02, 0.65, 0.32),
      new THREE.Vector3(0.02, 0.55, 0.313),
      new THREE.Vector3(0.02, 0.45, 0.291),
    ]);

    // Posterior (-Z) cutaway cavity & root streams sitting cleanly outside z=-0.05 cut plane
    const leftCutawayCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.045, 0.46, -0.058),
      new THREE.Vector3(-0.068, 0.31, -0.062),
      new THREE.Vector3(-0.105, 0.14, -0.064),
      new THREE.Vector3(-0.145, -0.05, -0.066),
      new THREE.Vector3(-0.172, -0.24, -0.068),
    ]);
    const rightCutawayCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.44, -0.058),
      new THREE.Vector3(0.072, 0.28, -0.062),
      new THREE.Vector3(0.11, 0.1, -0.064),
      new THREE.Vector3(0.138, -0.08, -0.066),
    ]);

    return {
      frontBuccalCurve,
      leftCutawayCurve,
      rightCutawayCurve,
      frontBuccalTube: buildTaperedDripTube(frontBuccalCurve, 0.01, 22),
      leftCutawayTube: buildTaperedDripTube(leftCutawayCurve, 0.009, 20),
      rightCutawayTube: buildTaperedDripTube(rightCutawayCurve, 0.0075, 16),
    };
  }, []);

  useEffect(() => {
    return () => {
      poolTex.dispose();
      streamData.frontBuccalTube.dispose();
      streamData.leftCutawayTube.dispose();
      streamData.rightCutawayTube.dispose();
    };
  }, [poolTex, streamData]);

  useFrame((state) => {
    if (bleedingOpacity <= 0.01) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 4.4) * 0.032;

    if (occlusalPoolRef.current) {
      const s = (0.19 + bleedingOpacity * 0.24) * pulse;
      occlusalPoolRef.current.scale.set(s, s * 0.86, 1);
      const mat = occlusalPoolRef.current.material as THREE.MeshPhysicalMaterial;
      mat.opacity = Math.min(0.96, 0.35 + bleedingOpacity * 0.65);
    }

    if (occlusalFissureRef.current) {
      const s = (0.14 + bleedingOpacity * 0.18) * pulse;
      occlusalFissureRef.current.scale.set(s * 1.15, s * 0.72, 1);
      const mat = occlusalFissureRef.current.material as THREE.MeshPhysicalMaterial;
      mat.opacity = Math.min(0.95, 0.25 + bleedingOpacity * 0.7);
    }

    if (chamberWellRef.current) {
      const s = (0.15 + bleedingOpacity * 0.18) * pulse;
      chamberWellRef.current.scale.set(s, s * 1.15, 1);
      const mat = chamberWellRef.current.material as THREE.MeshPhysicalMaterial;
      mat.opacity = Math.min(0.94, bleedingOpacity * 0.96);
    }

    if (frontBeadRef.current) {
      const creep = 0.2 + ((state.clock.elapsedTime * 0.19) % 0.78);
      const pt = streamData.frontBuccalCurve.getPointAt(creep);
      frontBeadRef.current.position.copy(pt);
      const bs = 0.6 + bleedingOpacity * 0.7;
      frontBeadRef.current.scale.set(bs, bs * 1.38, bs * 0.72);
    }

    if (cavityBeadRef.current) {
      const creep = 0.15 + ((state.clock.elapsedTime * 0.16) % 0.82);
      const pt = streamData.leftCutawayCurve.getPointAt(creep);
      cavityBeadRef.current.position.copy(pt);
      const bs = 0.65 + bleedingOpacity * 0.6;
      cavityBeadRef.current.scale.set(bs, bs * 1.35, bs * 0.75);
    }
  });

  return (
    <group>
      {/* Realistic Tooth Bleeding: occlusal fossa puddles, front buccal trickle, cutaway pulp pool & hit splatters */}
      {bleedingOpacity > 0.01 && (
        <group>
          {/* Top occlusal central groove pool seated right at y=0.916 */}
          <mesh
            ref={occlusalPoolRef}
            position={[0.0, 0.916, 0.01]}
            rotation={[-Math.PI / 2, 0, 0.35]}
            renderOrder={7}
            raycast={() => null}
          >
            <planeGeometry args={[1, 1]} />
            <meshPhysicalMaterial
              map={poolTex}
              color="#7f1d1d"
              roughness={0.04}
              metalness={0.0}
              clearcoat={1.0}
              clearcoatRoughness={0.02}
              ior={1.38}
              transparent
              opacity={0.92}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Secondary fissure lobe across top occlusal groove */}
          <mesh
            ref={occlusalFissureRef}
            position={[-0.035, 0.913, 0.035]}
            rotation={[-Math.PI / 2, 0, -0.55]}
            renderOrder={7}
            raycast={() => null}
          >
            <planeGeometry args={[1, 1]} />
            <meshPhysicalMaterial
              map={poolTex}
              color="#4c090d"
              roughness={0.05}
              clearcoat={1.0}
              transparent
              opacity={0.85}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Front buccal fissure trickle overflowing down front crown when tooth bleeds */}
          {bleedingOpacity > 0.18 && (
            <>
              <mesh geometry={streamData.frontBuccalTube} renderOrder={7} raycast={() => null}>
                <meshPhysicalMaterial
                  color="#881318"
                  roughness={0.04}
                  clearcoat={1.0}
                  clearcoatRoughness={0.02}
                  ior={1.38}
                  transparent
                  opacity={Math.min(0.92, (bleedingOpacity - 0.14) * 1.15)}
                  depthWrite={false}
                />
              </mesh>
              <mesh ref={frontBeadRef} renderOrder={8} raycast={() => null}>
                <sphereGeometry args={[0.015, 12, 12]} />
                <meshPhysicalMaterial
                  color="#6b0f14"
                  roughness={0.03}
                  clearcoat={1.0}
                  clearcoatRoughness={0.02}
                  transparent
                  opacity={Math.min(0.95, (bleedingOpacity - 0.14) * 1.2)}
                  depthWrite={false}
                />
              </mesh>
            </>
          )}

          {/* Exposed posterior (-Z) cutaway pulp chamber pool */}
          <mesh
            ref={chamberWellRef}
            position={[0.0, 0.42, -0.058]}
            rotation={[0, Math.PI, 0.18]}
            renderOrder={7}
            raycast={() => null}
          >
            <planeGeometry args={[1, 1]} />
            <meshPhysicalMaterial
              map={poolTex}
              color="#6b0f14"
              roughness={0.04}
              metalness={0.0}
              clearcoat={1.0}
              clearcoatRoughness={0.02}
              transparent
              opacity={0.88}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Posterior cutaway gravity rivulets weeping down canal/dentin wall */}
          <mesh geometry={streamData.leftCutawayTube} renderOrder={7} raycast={() => null}>
            <meshPhysicalMaterial
              color="#7f1d1d"
              roughness={0.04}
              clearcoat={1.0}
              clearcoatRoughness={0.02}
              ior={1.38}
              transparent
              opacity={Math.min(0.92, bleedingOpacity * 0.96)}
              depthWrite={false}
            />
          </mesh>
          {bleedingOpacity > 0.35 && (
            <mesh geometry={streamData.rightCutawayTube} renderOrder={7} raycast={() => null}>
              <meshPhysicalMaterial
                color="#7f1d1d"
                roughness={0.04}
                clearcoat={1.0}
                clearcoatRoughness={0.02}
                ior={1.38}
                transparent
                opacity={Math.min(0.88, (bleedingOpacity - 0.3) * 1.25)}
                depthWrite={false}
              />
            </mesh>
          )}

          {/* Sliding capillary blood droplet inside posterior cutaway */}
          <mesh ref={cavityBeadRef} renderOrder={8} raycast={() => null}>
            <sphereGeometry args={[0.013, 12, 12]} />
            <meshPhysicalMaterial
              color="#5f0b10"
              roughness={0.03}
              clearcoat={1.0}
              clearcoatRoughness={0.02}
              transparent
              opacity={Math.min(0.95, 0.3 + bleedingOpacity * 0.65)}
              depthWrite={false}
            />
          </mesh>

          {/* Exact per-spot bur / excavator tooth bleed sites + surface-hugging crown trickles */}
          {toothBleedSites.map((site) => (
            <BleedSiteVisual
              key={site.id}
              site={site}
              opacity={bleedingOpacity}
              poolTex={poolTex}
              baseScale={0.055}
              maxSpread={0.11}
            />
          ))}
        </group>
      )}

      {/* Realistic Gingival Bleeding: laceration + contoured pools + curved downward trickles */}
      {gumBleedingOpacity > 0.01 &&
        gumBleedSites.map((site) => (
          <BleedSiteVisual
            key={site.id}
            site={site}
            opacity={gumBleedingOpacity}
            poolTex={poolTex}
            baseScale={0.042}
            maxSpread={0.095}
          />
        ))}
    </group>
  );
}
