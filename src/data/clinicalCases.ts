/**
 * DentalSim - Clinical Case Presets and ADA Depth Constants
 * Module Owner: Person B (Clinical State Engine)
 */

export interface ClinicalCase {
  id: string;
  title: string;
  patientName: string;
  age: number;
  weightKg: number;
  chiefComplaint: string;
  xrayImageUrl: string;
  maxSafeDepthMm: number;      // e.g., 4.5mm for Case 1, 3.6mm for Deep Caries
  optimalLidocaineMg: number;  // e.g., 36mg (1 cartridge of 2% Lidocaine 1.8mL)
  flinchSensitivity: number;   // 1.0 normal, 1.8 high-anxiety patient
}

// ADA Clinical Depth and Pharmacology Constants
export const ENAMEL_MAX_MM = 2.0;
export const TOXIC_LIDOCAINE_MG_PER_KG = 7.0;

export const CLINICAL_CASES: ClinicalCase[] = [
  {
    id: 'case-1',
    title: 'Class I Occlusal Caries — Standard Preparation',
    patientName: 'Alex Morgan',
    age: 28,
    weightKg: 70,
    chiefComplaint: 'Mild sensitivity to cold beverages on lower right first molar (#30).',
    xrayImageUrl: '/xrays/case1_standard.png',
    maxSafeDepthMm: 4.5,
    optimalLidocaineMg: 36,
    flinchSensitivity: 1.0,
  },
  {
    id: 'case-2',
    title: 'Deep Dentinal Caries — Proximity to Pulp Horn',
    patientName: 'David Chen',
    age: 45,
    weightKg: 82,
    chiefComplaint: 'Intermittent lingering throbbing pain on lower left molar (#19) after sweet foods.',
    xrayImageUrl: '/xrays/case2_deep.png',
    maxSafeDepthMm: 3.6,
    optimalLidocaineMg: 36,
    flinchSensitivity: 1.2,
  },
  {
    id: 'case-3',
    title: 'High-Anxiety Patient — Low Pain Threshold',
    patientName: 'Emma Watson',
    age: 22,
    weightKg: 54,
    chiefComplaint: 'Severe dental phobia; sharp pinch when biting on upper right premolar (#4).',
    xrayImageUrl: '/xrays/case3_anxious.png',
    maxSafeDepthMm: 4.0,
    optimalLidocaineMg: 36,
    flinchSensitivity: 1.8,
  },
];
