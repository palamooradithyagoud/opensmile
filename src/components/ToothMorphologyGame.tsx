import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

type ToothArchetype =
  | 'max-central-incisor'
  | 'max-canine'
  | 'max-first-premolar'
  | 'max-first-molar'
  | 'mand-first-molar'
  | 'primary-molar';

type GameMode = 'mixed' | 'morphology' | 'numbering' | 'landmarks';

type CameraPreset = 'three-quarter' | 'occlusal' | 'facial' | 'lingual' | 'proximal';

interface ToothPresetSpec {
  id: ToothArchetype;
  name: string;
  fdiExamples: string[];
  universalExamples: string[];
  cusps: string;
  roots: string;
  hallmark: string;
}

interface LandmarkMarker {
  id: string;
  label: string;
  position: [number, number, number];
}

interface QuizQuestion {
  id: string;
  category: 'morphology' | 'numbering' | 'landmarks';
  badge: string;
  prompt: string;
  hint: string;
  tooth: ToothArchetype;
  landmark?: LandmarkMarker;
  kind: 'options' | 'arch-pick';
  options?: string[];
  archSystem?: 'fdi' | 'universal';
  targetToothFdi?: string;
  correctLabel: string;
  explanation: string;
}

const TOOTH_SPECS: Record<ToothArchetype, ToothPresetSpec> = {
  'max-central-incisor': {
    id: 'max-central-incisor',
    name: 'Maxillary Central Incisor',
    fdiExamples: ['11', '21'],
    universalExamples: ['8', '9'],
    cusps: 'Incisal edge (0 cusps)',
    roots: '1 conical root',
    hallmark: 'Sharp mesioincisal angle, lingual cingulum, concave palatal fossa',
  },
  'max-canine': {
    id: 'max-canine',
    name: 'Maxillary Canine',
    fdiExamples: ['13', '23'],
    universalExamples: ['6', '11'],
    cusps: '1 prominent pointed cusp',
    roots: '1 longest single root',
    hallmark: 'Shorter mesial cusp slope than distal slope, pronounced labial ridge',
  },
  'max-first-premolar': {
    id: 'max-first-premolar',
    name: 'Maxillary First Premolar',
    fdiExamples: ['14', '24'],
    universalExamples: ['5', '12'],
    cusps: '2 cusps (buccal + palatal)',
    roots: '2 bifurcated roots (buccal & palatal)',
    hallmark: 'Mesial crown developmental concavity, central groove crossing mesial marginal ridge',
  },
  'max-first-molar': {
    id: 'max-first-molar',
    name: 'Maxillary First Molar',
    fdiExamples: ['16', '26'],
    universalExamples: ['3', '14'],
    cusps: '4 major cusps + Cusp of Carabelli',
    roots: '3 trifurcated roots (MB, DB, Palatal)',
    hallmark: 'Rhomboidal crown with Oblique Ridge connecting MP & DB cusps',
  },
  'mand-first-molar': {
    id: 'mand-first-molar',
    name: 'Mandibular First Molar',
    fdiExamples: ['36', '46'],
    universalExamples: ['19', '30'],
    cusps: '5 cusps (3 buccal, 2 lingual)',
    roots: '2 broad roots (mesial & distal)',
    hallmark: 'Widest mesiodistal crown, pentagon occlusal outline with Y-groove feel',
  },
  'primary-molar': {
    id: 'primary-molar',
    name: 'Primary Mandibular Molar',
    fdiExamples: ['74', '84', '75', '85'],
    universalExamples: ['L', 'S', 'K', 'T'],
    cusps: '4–5 narrow occlusal cusps',
    roots: '2 widely flaring slender roots',
    hallmark: 'Pronounced mesiobuccal cervical ridge & pinched root trunk for premolar crypt',
  },
};

const ARCH_ROWS: {
  label: string;
  teeth: { fdi: string; universal: string; name: string }[];
}[] = [
  {
    label: 'Upper Right (Q1) ← Midline → Upper Left (Q2)',
    teeth: [
      { fdi: '18', universal: '1', name: 'UR 3rd Molar' },
      { fdi: '17', universal: '2', name: 'UR 2nd Molar' },
      { fdi: '16', universal: '3', name: 'UR 1st Molar' },
      { fdi: '15', universal: '4', name: 'UR 2nd Premolar' },
      { fdi: '14', universal: '5', name: 'UR 1st Premolar' },
      { fdi: '13', universal: '6', name: 'UR Canine' },
      { fdi: '12', universal: '7', name: 'UR Lateral Incisor' },
      { fdi: '11', universal: '8', name: 'UR Central Incisor' },
      { fdi: '21', universal: '9', name: 'UL Central Incisor' },
      { fdi: '22', universal: '10', name: 'UL Lateral Incisor' },
      { fdi: '23', universal: '11', name: 'UL Canine' },
      { fdi: '24', universal: '12', name: 'UL 1st Premolar' },
      { fdi: '25', universal: '13', name: 'UL 2nd Premolar' },
      { fdi: '26', universal: '14', name: 'UL 1st Molar' },
      { fdi: '27', universal: '15', name: 'UL 2nd Molar' },
      { fdi: '28', universal: '16', name: 'UL 3rd Molar' },
    ],
  },
  {
    label: 'Lower Right (Q4) ← Midline → Lower Left (Q3)',
    teeth: [
      { fdi: '48', universal: '32', name: 'LR 3rd Molar' },
      { fdi: '47', universal: '31', name: 'LR 2nd Molar' },
      { fdi: '46', universal: '30', name: 'LR 1st Molar' },
      { fdi: '45', universal: '29', name: 'LR 2nd Premolar' },
      { fdi: '44', universal: '28', name: 'LR 1st Premolar' },
      { fdi: '43', universal: '27', name: 'LR Canine' },
      { fdi: '42', universal: '26', name: 'LR Lateral Incisor' },
      { fdi: '41', universal: '25', name: 'LR Central Incisor' },
      { fdi: '31', universal: '24', name: 'LL Central Incisor' },
      { fdi: '32', universal: '23', name: 'LL Lateral Incisor' },
      { fdi: '33', universal: '22', name: 'LL Canine' },
      { fdi: '34', universal: '21', name: 'LL 1st Premolar' },
      { fdi: '35', universal: '20', name: 'LL 2nd Premolar' },
      { fdi: '36', universal: '19', name: 'LL 1st Molar' },
      { fdi: '37', universal: '18', name: 'LL 2nd Molar' },
      { fdi: '38', universal: '17', name: 'LL 3rd Molar' },
    ],
  },
];

const QUESTION_BANK: QuizQuestion[] = [
  {
    id: 'q1-molar-max',
    category: 'morphology',
    badge: '3D MORPHOLOGY ID',
    prompt: 'Rotate this 3D specimen to inspect both its occlusal table and root count. Which tooth is this?',
    hint: 'Count the divergent roots (3) and check the palatal fifth tubercle.',
    tooth: 'max-first-molar',
    kind: 'options',
    options: [
      'Maxillary First Molar',
      'Mandibular First Molar',
      'Maxillary First Premolar',
      'Primary Mandibular Molar',
    ],
    correctLabel: 'Maxillary First Molar',
    explanation:
      'Maxillary first molars (#16 / #26) feature 3 trifurcated roots (mesiobuccal, distobuccal, palatal), an oblique ridge, and often a Cusp of Carabelli.',
  },
  {
    id: 'q2-fdi-ur6',
    category: 'numbering',
    badge: 'FDI ARCH LOCATOR',
    prompt: 'Tap Tooth #16 (Maxillary Right First Permanent Molar) directly on the FDI dental arch.',
    hint: 'Quadrant 1 = Upper Right; Tooth 6 = First Molar counting from midline.',
    tooth: 'max-first-molar',
    kind: 'arch-pick',
    archSystem: 'fdi',
    targetToothFdi: '16',
    correctLabel: 'FDI #16',
    explanation:
      'In FDI Two-Digit notation, digit 1 is the upper-right quadrant (patient perspective) and digit 6 is the first molar.',
  },
  {
    id: 'q3-molar-mand',
    category: 'morphology',
    badge: '3D MORPHOLOGY ID',
    prompt: 'Look at the occlusal view from above and laterally at the roots. Identify this tooth.',
    hint: 'Look for 5 cusps (3 buccal + 2 lingual) supported by 2 broad roots.',
    tooth: 'mand-first-molar',
    kind: 'options',
    options: [
      'Mandibular First Molar',
      'Maxillary First Molar',
      'Maxillary Canine',
      'Maxillary Central Incisor',
    ],
    correctLabel: 'Mandibular First Molar',
    explanation:
      'The mandibular first molar (#36 / #46) typically displays 5 cusps (three buccal, two lingual) over mesial and distal roots.',
  },
  {
    id: 'q4-premolar-bi',
    category: 'morphology',
    badge: 'ROOT & CUSP ID',
    prompt: 'Which premolar classically displays 2 distinct cusps and 2 bifurcated roots (buccal & palatal)?',
    hint: 'Tilt toward the root apex—note two separated root trunks.',
    tooth: 'max-first-premolar',
    kind: 'options',
    options: [
      'Maxillary First Premolar',
      'Mandibular Second Premolar',
      'Maxillary Canine',
      'Maxillary Central Incisor',
    ],
    correctLabel: 'Maxillary First Premolar',
    explanation:
      'Maxillary first premolars (#14 / #24) are the only premolars that commonly present a bifurcated buccal and palatal root anatomy.',
  },
  {
    id: 'q5-univ-19',
    category: 'numbering',
    badge: 'UNIVERSAL SYSTEM',
    prompt: 'Tap Universal Tooth #19 (Mandibular Left First Molar) on the dental arch chart.',
    hint: 'Universal #16 ends the upper left arch; #17 begins the lower left third molar moving mesially (#18, #19).',
    tooth: 'mand-first-molar',
    kind: 'arch-pick',
    archSystem: 'universal',
    targetToothFdi: '36',
    correctLabel: 'Universal #19 (FDI #36)',
    explanation:
      'Universal #17 is lower-left 3rd molar, #18 is 2nd molar, and #19 is the lower-left 1st molar (FDI #36).',
  },
  {
    id: 'q6-landmark-carabelli',
    category: 'landmarks',
    badge: 'LANDMARK SPOTTER',
    prompt: 'Orbit around the 3D molar to locate the blue pin. Which anatomical landmark is highlighted?',
    hint: 'Check the mesiopalatal surface just cervical to the largest palatal cusp.',
    tooth: 'max-first-molar',
    landmark: {
      id: 'carabelli',
      label: 'Accessory Palatal Tubercle',
      position: [-0.88, 0.56, 0.42],
    },
    kind: 'options',
    options: [
      'Cusp of Carabelli',
      'Lingual Cingulum',
      'Apical Foramen',
      'Incisal Edge',
    ],
    correctLabel: 'Cusp of Carabelli',
    explanation:
      'The Cusp of Carabelli is an accessory fifth tubercle located on the mesiopalatal surface of maxillary first permanent molars.',
  },
  {
    id: 'q7-incisor-id',
    category: 'morphology',
    badge: '3D MORPHOLOGY ID',
    prompt: 'Rotate to examine both the thin horizontal edge and palatal concavity. Which tooth is shown?',
    hint: 'Notice 0 cusps, a convex cervical lingual bulge (cingulum), and a single straight root.',
    tooth: 'max-central-incisor',
    kind: 'options',
    options: [
      'Maxillary Central Incisor',
      'Maxillary First Premolar',
      'Mandibular First Molar',
      'Primary Mandibular Molar',
    ],
    correctLabel: 'Maxillary Central Incisor',
    explanation:
      'Maxillary central incisors (#11 / #21) feature a broad labial surface, incisal ridge, lingual cingulum, marginal ridges, and single conical root.',
  },
  {
    id: 'q8-fdi-23',
    category: 'numbering',
    badge: 'FDI ARCH LOCATOR',
    prompt: 'Convert Universal #11 (Maxillary Left Canine) and select it on the FDI arch chart.',
    hint: 'Upper Left quadrant = Q2; Canine is position 3 from the midline.',
    tooth: 'max-canine',
    kind: 'arch-pick',
    archSystem: 'fdi',
    targetToothFdi: '23',
    correctLabel: 'FDI #23',
    explanation:
      'Maxillary left canine is Universal #11 and corresponds to Quadrant 2, Tooth 3 (#23) in FDI notation.',
  },
  {
    id: 'q9-primary-flare',
    category: 'morphology',
    badge: 'DECIDUOUS TRAIT',
    prompt: 'Inspect the root divergence close to the cervical crown neck. What identifies this specimen?',
    hint: 'Notice widely flaring slender roots with minimal root trunk and bulbous cervical ridge.',
    tooth: 'primary-molar',
    kind: 'options',
    options: [
      'Primary Mandibular Molar',
      'Maxillary Canine',
      'Maxillary First Premolar',
      'Maxillary Central Incisor',
    ],
    correctLabel: 'Primary Mandibular Molar',
    explanation:
      'Deciduous molars have markedly flaring roots beginning close to the CEJ to house the developing permanent premolar follicle beneath.',
  },
  {
    id: 'q10-landmark-cej',
    category: 'landmarks',
    badge: 'LANDMARK SPOTTER',
    prompt: 'Look at the blue anatomical pin on this canine specimen. What junction or eminence does it mark?',
    hint: 'This convex bulge forms the cervical third on the palatal/lingual surface of anterior teeth.',
    tooth: 'max-canine',
    landmark: {
      id: 'cingulum',
      label: 'Lingual Eminence',
      position: [0, 0.36, -0.58],
    },
    kind: 'options',
    options: [
      'Lingual Cingulum',
      'Oblique Ridge',
      'Distobuccal Cusp',
      'Root Trifurcation',
    ],
    correctLabel: 'Lingual Cingulum',
    explanation:
      'The cingulum is the prominent rounded lingual lobe located in the cervical third of incisors and canines.',
  },
];

function gaussian2D(x: number, z: number, cx: number, cz: number, sx: number, sz: number): number {
  const dx = (x - cx) / sx;
  const dz = (z - cz) / sz;
  return Math.exp(-(dx * dx + dz * dz));
}

function createSculptedCrownGeometry(archetype: ToothArchetype): THREE.BufferGeometry {
  const radialSegs = 56;
  const heightSegs = 32;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 = CEJ neck, 1 = occlusal / incisal crest
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let rx = 0.62;
      let rz = 0.56;
      let crownHeight = 1.08;
      let bulge = 1.0;

      if (archetype === 'max-central-incisor') {
        crownHeight = 1.24;
        rx = 0.64;
        rz = 0.44;
        bulge = 0.78 + 0.28 * Math.sin(Math.pow(v, 0.65) * Math.PI * 0.86);
      } else if (archetype === 'max-canine') {
        crownHeight = 1.28;
        rx = 0.56;
        rz = 0.54;
        bulge = 0.78 + 0.25 * Math.sin(Math.pow(v, 0.7) * Math.PI * 0.85);
      } else if (archetype === 'max-first-premolar') {
        crownHeight = 1.06;
        rx = 0.56;
        rz = 0.68;
        bulge = 0.78 + 0.26 * Math.sin(Math.pow(v, 0.65) * Math.PI * 0.88);
      } else if (archetype === 'max-first-molar') {
        crownHeight = 1.04;
        rx = 0.78;
        rz = 0.76;
        bulge = 0.82 + 0.23 * Math.sin(Math.pow(v, 0.65) * Math.PI * 0.88);
      } else if (archetype === 'mand-first-molar') {
        crownHeight = 1.04;
        rx = 0.88;
        rz = 0.72;
        bulge = 0.8 + 0.24 * Math.sin(Math.pow(v, 0.65) * Math.PI * 0.88);
      } else {
        // primary-molar: bulbous cervical ridge & constricted occlusal table
        crownHeight = 0.86;
        rx = 0.74;
        rz = 0.64;
        const cervicalFlare = v < 0.38 ? 0.24 * Math.sin((v / 0.38) * Math.PI) : 0;
        const occlusalTaper = v > 0.45 ? 0.24 * ((v - 0.45) / 0.55) : 0;
        bulge = 0.84 + cervicalFlare - occlusalTaper;
      }

      // Flatten slightly on proximal aspects & gently close top cap into occlusal table
      const topClose = v > 0.88 ? Math.cos(((v - 0.88) / 0.12) * (Math.PI * 0.495)) : 1;
      const superExp = archetype === 'max-first-molar' || archetype === 'mand-first-molar' ? 0.78 : 0.88;
      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), superExp);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), superExp);

      let x = sx * rx * bulge * topClose;
      let z = sz * rz * bulge * topClose;

      if (archetype === 'max-central-incisor') {
        // Compress thickness at incisal edge while keeping cervical cingulum bulge
        const edgePinch = 1 - 0.84 * Math.pow(v, 1.35);
        z *= Math.max(0.14, edgePinch);
        if (sinT < 0 && v < 0.52) {
          z -= 0.14 * (-sinT) * Math.sin((v / 0.52) * Math.PI);
        }
        if (sinT < 0 && v >= 0.52) {
          z += 0.08 * (-sinT) * Math.sin(((v - 0.52) / 0.48) * Math.PI);
        }
      }

      if (archetype === 'max-first-premolar' && cosT < 0 && v < 0.42) {
        // Mesial developmental depression
        x += 0.07 * (-cosT) * (1 - v / 0.42);
      }

      // Compute occlusal / cusp relief height y
      let y = v * crownHeight;
      // Subtle wavy CEJ collar near v=0
      y += 0.05 * Math.sin(theta * 2) * (1 - v);

      const capWeight = Math.pow(v, 2.2);
      const nx = x / Math.max(0.01, rx);
      const nz = z / Math.max(0.01, rz);

      if (archetype === 'max-central-incisor') {
        y -= 0.08 * capWeight * nx * nx;
      } else if (archetype === 'max-canine') {
        const peak = 0.24 * Math.exp(-(nx * nx * 2.1 + nz * nz * 2.1));
        y += capWeight * (peak - 0.08 * nx * nx);
      } else if (archetype === 'max-first-premolar') {
        const buccalCusp = 0.26 * gaussian2D(nx, nz, 0, 0.52, 0.48, 0.36);
        const palatalCusp = 0.21 * gaussian2D(nx, nz, 0, -0.5, 0.48, 0.36);
        const groove = -0.1 * gaussian2D(nx, nz, 0, 0, 0.9, 0.2);
        y += capWeight * (buccalCusp + palatalCusp + groove);
      } else if (archetype === 'max-first-molar') {
        const mb = 0.24 * gaussian2D(nx, nz, -0.45, 0.48, 0.36, 0.36);
        const db = 0.21 * gaussian2D(nx, nz, 0.45, 0.48, 0.35, 0.35);
        const mp = 0.25 * gaussian2D(nx, nz, -0.42, -0.46, 0.38, 0.38);
        const dp = 0.19 * gaussian2D(nx, nz, 0.46, -0.46, 0.34, 0.34);
        // Diagonal oblique ridge (MP -> DB)
        const oblique = 0.1 * Math.exp(-Math.pow((nz + nx * 0.9) / 0.26, 2));
        const fossa = -0.1 * gaussian2D(nx, nz, 0, 0, 0.45, 0.45);
        y += capWeight * (mb + db + mp + dp + oblique + fossa);
        // Cusp of Carabelli 5th tubercle on MP surface
        const carabelli = gaussian2D(nx, nz, -0.78, -0.62, 0.28, 0.28);
        if (v > 0.35 && v < 0.85) {
          z -= 0.12 * carabelli * Math.sin(((v - 0.35) / 0.5) * Math.PI);
          x -= 0.08 * carabelli * Math.sin(((v - 0.35) / 0.5) * Math.PI);
        }
      } else if (archetype === 'mand-first-molar' || archetype === 'primary-molar') {
        const mb = 0.22 * gaussian2D(nx, nz, -0.54, 0.48, 0.34, 0.36);
        const db = 0.21 * gaussian2D(nx, nz, 0.04, 0.52, 0.32, 0.34);
        const dist = 0.17 * gaussian2D(nx, nz, 0.58, 0.34, 0.3, 0.32);
        const ml = 0.24 * gaussian2D(nx, nz, -0.46, -0.48, 0.38, 0.36);
        const dl = 0.22 * gaussian2D(nx, nz, 0.46, -0.48, 0.38, 0.36);
        const fossa = -0.11 * gaussian2D(nx, nz, 0, 0, 0.58, 0.36);
        y += capWeight * (mb + db + dist + ml + dl + fossa);
      }

      positions.push(x, y, z);
    }
  }

  // Smooth closed top apex vertex
  let topAvgY = 0;
  const lastRowOffset = heightSegs * (radialSegs + 1);
  for (let ix = 0; ix <= radialSegs; ix++) {
    topAvgY += positions[(lastRowOffset + ix) * 3 + 1];
  }
  topAvgY /= radialSegs + 1;
  const centerTopIdx = positions.length / 3;
  positions.push(0, topAvgY - 0.02, 0);

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (radialSegs + 1) + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  for (let ix = 0; ix < radialSegs; ix++) {
    const c = lastRowOffset + ix;
    const d = c + 1;
    indices.push(c, centerTopIdx, d);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createTaperedRootGeometry(
  curvePoints: THREE.Vector3[],
  baseRadius: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const tubularSegs = 28;
  const radialSegs = 20;
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const radius = baseRadius * Math.pow(1 - t * 0.9, 0.72);

    for (let j = 0; j <= radialSegs; j++) {
      const angle = (j / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const px = center.x + radius * (cosA * normal.x + sinA * binormal.x);
      const py = center.y + radius * (cosA * normal.y + sinA * binormal.y);
      const pz = center.z + radius * (cosA * normal.z + sinA * binormal.z);
      positions.push(px, py, pz);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (radialSegs + 1) + j;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createToothGroup(
  archetype: ToothArchetype,
  landmark?: LandmarkMarker,
): { group: THREE.Group; disposables: { dispose: () => void }[]; pinMesh: THREE.Mesh | null } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const enamelMaterial = new THREE.MeshPhysicalMaterial({
    color: archetype === 'primary-molar' ? 0xfcfbf7 : 0xf6f3ea,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.38,
    clearcoatRoughness: 0.25,
    side: THREE.DoubleSide,
  });
  const rootMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6d6b3,
    roughness: 0.58,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(enamelMaterial, rootMaterial);

  const crownGeom = createSculptedCrownGeometry(archetype);
  disposables.push(crownGeom);
  const crownMesh = new THREE.Mesh(crownGeom, enamelMaterial);
  group.add(crownMesh);

  // Sculpt roots matching dental anatomy
  const rootPaths: { pts: THREE.Vector3[]; radius: number }[] = [];
  if (archetype === 'max-central-incisor') {
    rootPaths.push({
      radius: 0.4,
      pts: [
        new THREE.Vector3(0, 0.06, 0),
        new THREE.Vector3(0.02, -0.6, 0),
        new THREE.Vector3(0.06, -1.25, -0.02),
      ],
    });
  } else if (archetype === 'max-canine') {
    rootPaths.push({
      radius: 0.42,
      pts: [
        new THREE.Vector3(0, 0.06, 0),
        new THREE.Vector3(0.03, -0.82, 0),
        new THREE.Vector3(0.11, -1.58, -0.03),
      ],
    });
  } else if (archetype === 'max-first-premolar') {
    rootPaths.push(
      {
        radius: 0.27,
        pts: [
          new THREE.Vector3(0, 0.06, 0.16),
          new THREE.Vector3(0.02, -0.58, 0.26),
          new THREE.Vector3(0.05, -1.22, 0.34),
        ],
      },
      {
        radius: 0.25,
        pts: [
          new THREE.Vector3(0, 0.06, -0.16),
          new THREE.Vector3(0.02, -0.58, -0.25),
          new THREE.Vector3(0.05, -1.18, -0.32),
        ],
      },
    );
  } else if (archetype === 'max-first-molar') {
    rootPaths.push(
      {
        radius: 0.27,
        pts: [
          new THREE.Vector3(-0.26, 0.08, 0.24),
          new THREE.Vector3(-0.34, -0.62, 0.36),
          new THREE.Vector3(-0.24, -1.26, 0.42),
        ],
      },
      {
        radius: 0.25,
        pts: [
          new THREE.Vector3(0.28, 0.08, 0.24),
          new THREE.Vector3(0.38, -0.6, 0.34),
          new THREE.Vector3(0.42, -1.2, 0.4),
        ],
      },
      {
        radius: 0.31,
        pts: [
          new THREE.Vector3(0, 0.08, -0.26),
          new THREE.Vector3(-0.02, -0.65, -0.44),
          new THREE.Vector3(-0.04, -1.34, -0.56),
        ],
      },
    );
  } else if (archetype === 'mand-first-molar') {
    rootPaths.push(
      {
        radius: 0.34,
        pts: [
          new THREE.Vector3(-0.32, 0.08, 0),
          new THREE.Vector3(-0.42, -0.62, 0),
          new THREE.Vector3(-0.34, -1.28, 0),
        ],
      },
      {
        radius: 0.32,
        pts: [
          new THREE.Vector3(0.32, 0.08, 0),
          new THREE.Vector3(0.45, -0.62, 0),
          new THREE.Vector3(0.54, -1.26, 0),
        ],
      },
    );
  } else {
    // primary-molar widely flaring slender roots
    rootPaths.push(
      {
        radius: 0.22,
        pts: [
          new THREE.Vector3(-0.24, 0.04, 0),
          new THREE.Vector3(-0.56, -0.48, 0),
          new THREE.Vector3(-0.68, -1.04, 0),
        ],
      },
      {
        radius: 0.21,
        pts: [
          new THREE.Vector3(0.24, 0.04, 0),
          new THREE.Vector3(0.58, -0.48, 0),
          new THREE.Vector3(0.7, -1.04, 0),
        ],
      },
    );
  }

  rootPaths.forEach(({ pts, radius }) => {
    const geom = createTaperedRootGeometry(pts, radius);
    disposables.push(geom);
    const mesh = new THREE.Mesh(geom, rootMaterial);
    group.add(mesh);
  });

  // Subtle cervical collar transition ring
  const cejGeom = new THREE.TorusGeometry(
    archetype === 'max-central-incisor' ? 0.44 : archetype === 'max-canine' ? 0.44 : 0.52,
    0.03,
    12,
    40,
  );
  cejGeom.rotateX(Math.PI / 2);
  cejGeom.scale(
    archetype === 'mand-first-molar' ? 1.25 : 1,
    1,
    archetype === 'max-central-incisor' ? 0.72 : 0.95,
  );
  const cejMat = new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.7 });
  disposables.push(cejGeom, cejMat);
  const cejMesh = new THREE.Mesh(cejGeom, cejMat);
  cejMesh.position.y = 0.02;
  group.add(cejMesh);

  let pinMesh: THREE.Mesh | null = null;
  if (landmark) {
    const pinGeom = new THREE.SphereGeometry(0.11, 20, 20);
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const ringGeom = new THREE.TorusGeometry(0.16, 0.022, 10, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    disposables.push(pinGeom, pinMat, ringGeom, ringMat);

    pinMesh = new THREE.Mesh(pinGeom, pinMat);
    pinMesh.position.set(...landmark.position);
    const halo = new THREE.Mesh(ringGeom, ringMat);
    pinMesh.add(halo);
    group.add(pinMesh);
  }

  // Center vertically so tooth rotates smoothly around midpoint
  group.position.y = 0.14;
  return { group, disposables, pinMesh };
}

function ToothCanvasViewer({
  archetype,
  landmark,
  preset,
  autoSpin,
}: {
  archetype: ToothArchetype;
  landmark?: LandmarkMarker;
  preset: CameraPreset;
  autoSpin: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rotationRef = useRef({ rotX: 0.26, rotY: -0.45 });
  const targetRotationRef = useRef({ rotX: 0.26, rotY: -0.45 });
  const autoSpinRef = useRef(autoSpin);
  const draggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    if (preset === 'three-quarter') {
      targetRotationRef.current = { rotX: 0.28, rotY: -0.52 };
    } else if (preset === 'occlusal') {
      targetRotationRef.current = { rotX: 1.48, rotY: 0 };
    } else if (preset === 'facial') {
      targetRotationRef.current = { rotX: 0.05, rotY: 0 };
    } else if (preset === 'lingual') {
      targetRotationRef.current = { rotX: 0.08, rotY: Math.PI };
    } else if (preset === 'proximal') {
      targetRotationRef.current = { rotX: 0.08, rotY: -Math.PI / 2 };
    }
  }, [preset, archetype]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.05, 5.0);

    // Clean studio dental lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.78);
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.35);
    keyLight.position.set(3.2, 4.5, 4.0);
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.72);
    fillLight.position.set(-4.0, 1.5, 2.5);
    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.65);
    rimLight.position.set(0, -2.5, -4.0);
    scene.add(ambientLight, keyLight, fillLight, rimLight);

    const pivot = new THREE.Group();
    const { group: toothGroup, disposables, pinMesh } = createToothGroup(archetype, landmark);
    pivot.add(toothGroup);
    scene.add(pivot);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const renderLoop = () => {
      const elapsed = clock.getElapsedTime();
      if (!draggingRef.current.active && autoSpinRef.current) {
        targetRotationRef.current.rotY += 0.008;
      }

      rotationRef.current.rotX += (targetRotationRef.current.rotX - rotationRef.current.rotX) * 0.14;
      rotationRef.current.rotY += (targetRotationRef.current.rotY - rotationRef.current.rotY) * 0.14;

      pivot.rotation.x = rotationRef.current.rotX;
      pivot.rotation.y = rotationRef.current.rotY;

      if (pinMesh) {
        const s = 1 + 0.14 * Math.sin(elapsed * 4.2);
        pinMesh.scale.set(s, s, s);
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [archetype, landmark]);

  if (webglUnsupported) {
    const spec = TOOTH_SPECS[archetype];
    return (
      <div className="w-full h-[300px] sm:h-[340px] rounded-2xl border border-neutral-200 bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-bold text-neutral-900">Morphology Trait Card</p>
        <p className="text-xs text-neutral-600 mt-1">
          {spec.cusps} · {spec.roots}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      onPointerDown={(e) => {
        draggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current.active) return;
        const dx = e.clientX - draggingRef.current.lastX;
        const dy = e.clientY - draggingRef.current.lastY;
        draggingRef.current.lastX = e.clientX;
        draggingRef.current.lastY = e.clientY;
        targetRotationRef.current.rotY += dx * 0.012;
        targetRotationRef.current.rotX = Math.max(
          -1.55,
          Math.min(1.55, targetRotationRef.current.rotX + dy * 0.012),
        );
      }}
      onPointerUp={(e) => {
        draggingRef.current.active = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        draggingRef.current.active = false;
      }}
      className="w-full h-[300px] sm:h-[345px] rounded-2xl border border-slate-200 bg-slate-50 cursor-grab active:cursor-grabbing touch-none overflow-hidden"
      aria-label="Interactive 3D tooth specimen viewer"
    />
  );
}

export function ToothMorphologyGame({ onExit }: { onExit: () => void }) {
  const [mode, setMode] = useState<GameMode>('mixed');
  const [roundSeed, setRoundSeed] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('three-quarter');
  const [autoSpin, setAutoSpin] = useState(() =>
    typeof window !== 'undefined'
      ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : true,
  );
  const [completed, setCompleted] = useState(false);

  const deck = useMemo(() => {
    const filtered =
      mode === 'mixed'
        ? QUESTION_BANK
        : QUESTION_BANK.filter((q) => q.category === mode);
    const list = [...filtered];
    // Deterministic Fisher-Yates shuffle keyed by roundSeed
    let s = roundSeed + 1;
    for (let i = list.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [mode, roundSeed]);

  const currentQuestion = deck[questionIndex] ?? deck[0];
  const toothSpec = TOOTH_SPECS[currentQuestion.tooth];

  const resetRound = (nextMode: GameMode = mode) => {
    setMode(nextMode);
    setRoundSeed((r) => r + 1);
    setQuestionIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setSelectedAnswer(null);
    setShowHint(false);
    setCameraPreset('three-quarter');
    setCompleted(false);
  };

  const handleOptionAnswer = (option: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(option);
    if (option === currentQuestion.correctLabel) {
      const nextStreak = streak + 1;
      const gained = 10 + Math.min(20, (nextStreak - 1) * 5);
      setScore((prev) => prev + gained);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
  };

  const handleArchPick = (fdi: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(fdi);
    if (fdi === currentQuestion.targetToothFdi) {
      const nextStreak = streak + 1;
      const gained = 15 + Math.min(20, (nextStreak - 1) * 5);
      setScore((prev) => prev + gained);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (questionIndex + 1 >= deck.length) {
      setCompleted(true);
      return;
    }
    setQuestionIndex((i) => i + 1);
    setSelectedAnswer(null);
    setShowHint(false);
    setCameraPreset('three-quarter');
  };

  const isAnswerCorrect =
    currentQuestion.kind === 'arch-pick'
      ? selectedAnswer === currentQuestion.targetToothFdi
      : selectedAnswer === currentQuestion.correctLabel;

  return (
    <div
      className="min-h-screen w-full pt-24 pb-20 px-4 md:px-8"
      style={{
        backgroundColor: '#fafafa',
        backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Breadcrumb + Mode Tabs + Scoreboard HUD */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200 shadow-sm text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Roadmaps</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-neutral-500 font-medium">
              <span className="text-neutral-800 font-semibold">Practice Game</span>
              <span className="text-neutral-300">/</span>
              <span>3D Tooth Morphology &amp; Numbering</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'mixed', label: 'All Rounds' },
                { id: 'morphology', label: '3D Morphology' },
                { id: 'numbering', label: 'Numbering' },
                { id: 'landmarks', label: 'Landmarks' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => resetRound(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  mode === tab.id
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Score HUD Strip */}
        <div className="rounded-2xl bg-white border border-neutral-200 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                ROUND
              </span>
              <span className="text-sm font-bold text-neutral-900 tabular-nums">
                {completed ? deck.length : questionIndex + 1} / {deck.length}
              </span>
            </div>
            <div className="h-7 w-px bg-neutral-200" />
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                SCORE
              </span>
              <span className="text-sm font-bold text-blue-700 tabular-nums">{score} pts</span>
            </div>
            <div className="h-7 w-px bg-neutral-200" />
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                STREAK
              </span>
              <span className="text-sm font-bold text-amber-600 tabular-nums">
                {streak}x
              </span>
            </div>
          </div>

          <div className="w-full sm:w-48 h-2 rounded-full bg-neutral-100 overflow-hidden">
            <div
              style={{
                width: `${((completed ? deck.length : questionIndex + (selectedAnswer ? 1 : 0)) / deck.length) * 100}%`,
              }}
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
            />
          </div>
        </div>

        {completed ? (
          <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-8 sm:p-12 text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
              Round Complete
            </span>
            <h2
              className="mt-4 text-3xl sm:text-4xl font-bold text-neutral-950"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Morphology &amp; Numbering Score: {score} pts
            </h2>
            <p className="mt-3 text-sm text-neutral-600">
              You identified {correctCount} of {deck.length} dental specimens and notation challenges accurately (best streak {bestStreak}x).
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 max-w-md mx-auto">
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Accuracy</span>
                <span className="text-lg font-bold text-neutral-900 tabular-nums">
                  {Math.round((correctCount / deck.length) * 100)}%
                </span>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Correct</span>
                <span className="text-lg font-bold text-blue-700 tabular-nums">
                  {correctCount}/{deck.length}
                </span>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Best Streak</span>
                <span className="text-lg font-bold text-amber-600 tabular-nums">{bestStreak}x</span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => resetRound(mode)}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-5 py-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-sm font-semibold text-neutral-800 transition-colors"
              >
                Back to Roadmap
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] gap-6 items-start">
            {/* Left Panel: Interactive 3D Specimen Viewport */}
            <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Interactive 3D Specimen
                  </span>
                  <p className="text-xs text-neutral-500">
                    Drag to rotate 360° · Inspect cusps, ridges, and roots
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    autoSpin
                      ? 'bg-blue-50 border-blue-200 text-blue-700'
                      : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {autoSpin ? 'Auto-Spin On' : 'Auto-Spin Off'}
                </button>
              </div>

              <ToothCanvasViewer
                archetype={currentQuestion.tooth}
                landmark={currentQuestion.landmark}
                preset={cameraPreset}
                autoSpin={autoSpin}
              />

              {/* Camera Angle Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'three-quarter', label: '3D Angle' },
                    { id: 'occlusal', label: 'Occlusal (Top)' },
                    { id: 'facial', label: 'Facial' },
                    { id: 'lingual', label: 'Lingual / Palatal' },
                    { id: 'proximal', label: 'Proximal' },
                  ] as const
                ).map((view) => (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => {
                      setAutoSpin(false);
                      setCameraPreset(view.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      cameraPreset === view.id
                        ? 'bg-neutral-900 border-neutral-900 text-white'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {view.label}
                  </button>
                ))}
              </div>

              {selectedAnswer !== null && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-neutral-700 space-y-1">
                  <div className="font-bold text-neutral-900">{toothSpec.name}</div>
                  <div>
                    <span className="font-semibold">Cusps:</span> {toothSpec.cusps} ·{' '}
                    <span className="font-semibold">Roots:</span> {toothSpec.roots}
                  </div>
                </div>
              )}
            </div>

            {/* Right Panel: Question Prompt + Choices or Arch Chart */}
            <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  {currentQuestion.badge}
                </span>

                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="text-xs font-semibold text-neutral-500 hover:text-blue-700 transition-colors"
                >
                  {showHint ? 'Hide Hint' : 'Show Hint'}
                </button>
              </div>

              <h2
                className="text-2xl sm:text-[26px] font-bold text-neutral-950 leading-snug"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                {currentQuestion.prompt}
              </h2>

              {showHint && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  <span className="font-bold">Hint: </span>
                  {currentQuestion.hint}
                </div>
              )}

              {/* Option Choices OR Interactive Arch Board */}
              {currentQuestion.kind === 'options' && currentQuestion.options && (
                <div className="space-y-2.5 pt-1">
                  {currentQuestion.options.map((opt, idx) => {
                    const isPicked = selectedAnswer === opt;
                    const isRight = opt === currentQuestion.correctLabel;
                    let cardStyle =
                      'border-neutral-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-neutral-900';

                    if (selectedAnswer !== null) {
                      if (isRight) {
                        cardStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                      } else if (isPicked) {
                        cardStyle = 'border-red-400 bg-red-50 text-red-900';
                      } else {
                        cardStyle = 'border-neutral-200 bg-neutral-50/50 text-neutral-400';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={selectedAnswer !== null}
                        onClick={() => handleOptionAnswer(opt)}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left text-sm font-semibold transition-colors ${cardStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-md border border-current/25 flex items-center justify-center text-xs font-bold">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {selectedAnswer !== null && isRight && (
                          <span className="text-xs font-bold text-emerald-700">Correct</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.kind === 'arch-pick' && (
                <div className="space-y-4 pt-1">
                  {ARCH_ROWS.map((row) => (
                    <div key={row.label} className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        {row.label}
                      </p>
                      <div className="grid grid-cols-8 sm:grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
                        {row.teeth.map((tooth) => {
                          const isTarget = tooth.fdi === currentQuestion.targetToothFdi;
                          const isPicked = selectedAnswer === tooth.fdi;
                          let tileClass =
                            'bg-white border-neutral-200 text-neutral-800 hover:border-blue-500 hover:bg-blue-50';

                          if (selectedAnswer !== null) {
                            if (isTarget) {
                              tileClass = 'bg-emerald-600 border-emerald-600 text-white';
                            } else if (isPicked) {
                              tileClass = 'bg-red-500 border-red-500 text-white';
                            } else {
                              tileClass = 'bg-neutral-50 border-neutral-200 text-neutral-400';
                            }
                          }

                          const primaryNum =
                            currentQuestion.archSystem === 'universal' ? tooth.universal : tooth.fdi;

                          return (
                            <button
                              key={tooth.fdi}
                              type="button"
                              disabled={selectedAnswer !== null}
                              onClick={() => handleArchPick(tooth.fdi)}
                              title={tooth.name}
                              className={`py-2 px-0.5 rounded-lg border text-center transition-colors ${tileClass}`}
                            >
                              <span className="block text-[11px] font-bold tabular-nums leading-none">
                                {primaryNum}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-neutral-400">
                    Showing {currentQuestion.archSystem === 'universal' ? 'Universal (1–32)' : 'FDI Two-Digit (11–48)'} dental chart — tap the matching tooth.
                  </p>
                </div>
              )}

              {/* Answer Explanation & Next Step */}
              {selectedAnswer !== null && (
                <div
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isAnswerCorrect
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-red-50/70 border-red-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isAnswerCorrect ? 'text-emerald-800' : 'text-red-800'
                      }`}
                    >
                      {isAnswerCorrect
                        ? 'Correct!'
                        : `Not quite — Answer: ${currentQuestion.correctLabel}`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      <span>
                        {questionIndex + 1 >= deck.length ? 'View Results' : 'Next Question'}
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ToothMorphologyGame;
