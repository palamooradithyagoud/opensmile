import { useEffect, useRef, useState } from 'react';
import MuxPlayer from '@mux/mux-player-react';
import {
  MUX_ENV_KEY,
  getLessonPlaybackId,
  saveLessonPlaybackId,
} from '../config/mux';
import { DentalAnatomyAnimation } from './DentalAnatomyAnimation';
import { DentalMaterialsAnimation } from './DentalMaterialsAnimation';

export interface LearningStageSummary {
  num: string;
  title: string;
  badge: string;
}

export interface LearningSubjectItem {
  id: number;
  title: string;
  summary: string;
  topics: string[];
}

export interface LearningUnitEntry {
  stage: LearningStageSummary;
  subject: LearningSubjectItem;
  numBg: string;
  badgeBg: string;
}

export interface LearningSession {
  unitId: number;
  view: 'overview' | 'lesson' | 'case';
  lessonIndex: number;
}

interface ReadingSection {
  heading: string;
  body: string;
}

interface TopicDetail {
  goal: string;
  durationMin: number;
  overviewPoints: string[];
  clinicalFocus: string;
  studyFocus: string;
  keyTerms: string[];
  readingSections: ReadingSection[];
  clinicalPearl: string;
}

const SUBJECT_DISCIPLINE_NOTES: Record<number, { discipline: string; clinicalFocus: string }> = {
  1: {
    discipline: 'Tooth morphology, embryological development, and oral histology',
    clinicalFocus:
      'Accurate tooth identification, pulp chamber boundaries, and histological tissue layers during restorative and endodontic care.',
  },
  2: {
    discipline: 'Biomaterial composition, setting reactions, and mechanical properties',
    clinicalFocus:
      'Selecting dimensionally stable impression materials, cements, and restorative resins for clinical longevity.',
  },
  3: {
    discipline: 'Preclinical caries removal and cavity geometry design',
    clinicalFocus:
      'Applying GV Black principles, resistance/retention forms, and atraumatic tooth preparation.',
  },
  4: {
    discipline: 'Laboratory denture workflow, jaw records, and occlusion',
    clinicalFocus:
      'Verifying accurate casts, vertical dimension, articulator mounting, and balanced teeth arrangement.',
  },
  5: {
    discipline: 'Microscopic and clinical pathology of oral hard and soft tissues',
    clinicalFocus:
      'Differentiating odontogenic cysts, tumours, premalignant disorders, and infectious oral lesions.',
  },
  6: {
    discipline: 'Oral diagnostic protocols, imaging interpretation, and CBCT',
    clinicalFocus:
      'Correlating intraoral mucosal findings with periapical, panoramic, and 3D radiographic anatomy.',
  },
  7: {
    discipline: 'Caries management, endodontic instrumentation, and obturation',
    clinicalFocus:
      'Diagnosing pulpal status, locating root canals, achieving chemical-mechanical disinfection, and sealing apices.',
  },
  8: {
    discipline: 'Fixed, removable, and implant-supported prosthodontic care',
    clinicalFocus:
      'Restoring masticatory function, harmonious occlusion, aesthetics, and phonetic support.',
  },
  9: {
    discipline: 'Periodontal diagnostics, plaque control, and regenerative therapy',
    clinicalFocus:
      'Halting attachment loss through scaling, root planing, surgical pocket access, and maintenance.',
  },
  10: {
    discipline: 'Exodontia, local anaesthesia, trauma care, and infection control',
    clinicalFocus:
      'Delivering safe nerve blocks, atraumatic extractions, and emergency maxillofacial management.',
  },
  11: {
    discipline: 'Craniofacial growth analysis and orthodontic biomechanics',
    clinicalFocus:
      'Using cephalometric landmarks and appliance mechanics to align arches and guide skeletal growth.',
  },
  12: {
    discipline: 'Child behaviour guidance, preventive sealants, and primary pulp care',
    clinicalFocus:
      'Preserving primary arch length and fostering anxiety-free paediatric dental visits.',
  },
  13: {
    discipline: 'Epidemiology, community prevention, and oral health indices',
    clinicalFocus:
      'Designing population fluoridation strategies, school screening camps, and caries surveillance.',
  },
};

const TOPIC_SPECIFIC_GUIDES: Record<string, Partial<TopicDetail>> = {
  'Development of teeth (odontogenesis)': {
    goal: 'Trace tooth development from dental lamina initiation through bud, cap, bell, and root formation.',
    durationMin: 8,
    overviewPoints: [
      'Understand epithelial-mesenchymal interactions between oral ectoderm and neural crest ectomesenchyme.',
      'Differentiate the histological hallmarks of bud, cap, early bell, and late bell (apposition) stages.',
      'Correlate amelogenesis and dentinogenesis anomalies with their embryonic developmental timing.',
    ],
    keyTerms: [
      'Dental Lamina',
      'Enamel Organ',
      'Dental Papilla',
      'Dental Follicle',
      'Hertwig Epithelial Root Sheath',
      'Stellate Reticulum',
    ],
    readingSections: [
      {
        heading: '1. Initiation and Morphogenetic Stages',
        body: 'Human tooth development begins around the sixth week of intrauterine life when thickened bands of oral ectoderm—the primary epithelial band—divide into the vestibular lamina and dental lamina. Localized epithelial proliferation gives rise to tooth buds (bud stage), followed by unequal growth that forms an invaginated concavity enclosing condensed ectomesenchyme (cap stage). Together, the enamel organ (ectoderm), dental papilla (future dentin and pulp), and dental follicle (future cementum, PDL, and alveolar bone) compose the complete tooth germ.',
      },
      {
        heading: '2. Histodifferentiation and Hard Tissue Apposition',
        body: 'During the early bell stage, the enamel organ differentiates into four distinct layers: inner enamel epithelium (IEP), stratum intermedium, stellate reticulum, and outer enamel epithelium (OEE). Inductive signalling across the basement membrane prompts peripheral dental papilla cells to differentiate into odontoblasts that lay down predentin first. Once dentin mineralizes, IEP cells elongate into secretory ameloblasts and deposit enamel matrix in an outward-to-inward vs. inward-to-outward reciprocal wave.',
      },
      {
        heading: '3. Root Sheath Architecture and Remnants',
        body: 'After crown outline completion, the cervical loop—where OEE meets IEP without intervening stellate reticulum—proliferates apically as Hertwig epithelial root sheath (HERS). HERS maps the size, curvature, and number of roots before fragmenting into epithelial cell rests of Malassez inside the periodontal ligament. Disturbance at initiation causes anodontia or supernumerary teeth, whereas insults during histodifferentiation yield amelogenesis or dentinogenesis imperfecta.',
      },
    ],
    clinicalPearl:
      'Dentin always forms slightly ahead of enamel; without initial predentin deposition, inner enamel epithelium cannot trigger secretory amelogenesis.',
  },
  'Morphology of permanent teeth': {
    goal: 'Identify crown contours, cusp ridges, developmental grooves, and root anatomy across all 32 permanent teeth.',
    durationMin: 10,
    overviewPoints: [
      'Compare incisor, canine, premolar, and molar geometric outlines from facial, lingual, and occlusal aspects.',
      'Distinguish maxillary vs. mandibular molars by cusp count, oblique ridge presence, and root furcation.',
      'Recognize anatomical traits critical for matrix placement, carving, and occlusal equilibration.',
    ],
    keyTerms: [
      'Cusp of Carabelli',
      'Oblique Ridge',
      'Marginal Ridges',
      'Fossa & Sulcus',
      'Trifurcation vs Bifurcation',
    ],
    readingSections: [
      {
        heading: '1. Anterior Dentition Geometry',
        body: 'Permanent incisors present trapezoidal or triangular proximal contours engineered for shearing food, with convex lingual cingula and concave lingual fossae bordered by mesial and distal marginal ridges. Canines reinforce the dental arch corners with prominent labial ridges, a single robust cusp tip, and the longest roots in their respective jaws.',
      },
      {
        heading: '2. Premolars and Transitional Morphology',
        body: 'Maxillary first premolars characteristically exhibit two cusps, a pronounced mesial developmental depression on the crown and root, and two roots (buccal and palatal) in most specimens. Mandibular first premolars show a steep lingual tilt of the occlusal table with a non-functional tiny lingual cusp, while mandibular second premolars frequently feature a Y-shaped three-cusp occlusal pattern.',
      },
      {
        heading: '3. Molar Anatomical Landmarks',
        body: 'Maxillary first molars carry a rhomboidal occlusal outline traversed by an oblique ridge connecting the mesiopalatal and distobuccal cusps, often displaying a fifth accessory tubercle (cusp of Carabelli) and three divergent roots. Mandibular first molars are wider mesiodistally with five cusps (three buccal, two lingual) and two broad roots (mesial and distal) angled distally.',
      },
    ],
    clinicalPearl:
      'Locate the mesiopalatal canal orifice of maxillary molars along an imaginary line connecting the palatal canal with the mesiobuccal canal.',
  },
  'Morphology of deciduous teeth': {
    goal: 'Recognize key anatomical differences between primary dentition and their permanent successors.',
    durationMin: 7,
    overviewPoints: [
      'Identify bulbous cervical ridges, constricted occlusal tables, and thin uniform enamel walls.',
      'Examine flared, slender primary molar roots designed to accommodate developing premolar buds.',
      'Appreciate high pulp horns and broad flat contact areas during primary cavity preparation.',
    ],
    keyTerms: [
      'Cervical Ridge',
      'Primate Spaces',
      'Pinched Root Trunk',
      'Mesiobuccal Pulp Horn',
    ],
    readingSections: [
      {
        heading: '1. Crown Proportions and Enamel Thickness',
        body: 'Primary crowns appear whiter and more bulbous because enamel is thinner (~0.5–1 mm) and comparatively uniform, creating prominent buccocervical ridges especially on maxillary and mandibular first molars. Contact areas between deciduous molars are broad and flat rather than point-like, accelerating hidden interproximal caries spread.',
      },
      {
        heading: '2. Pulp Chamber and Root Divergence',
        body: 'Proportionally large pulp chambers sit closer to the outer surface, with prominent mesiobuccal pulp horns requiring conservative axial depth during Class I and II preparations. Primary molar roots lack a tall root trunk and flare widely close to the cementoenamel junction so the succedaneous premolar crypt can erupt safely underneath.',
      },
    ],
    clinicalPearl:
      'Excessive proximal box over-extension or deep gingival floors in primary molars risks iatrogenic exposure of the high mesiobuccal pulp horn.',
  },
  'Tooth identification and numbering systems': {
    goal: 'Convert fluently between FDI Two-Digit, Universal, and Zsigmondy-Palmer dental notation.',
    durationMin: 6,
    overviewPoints: [
      'Master quadrant codes for permanent (1–4) and primary (5–8) arches under the FDI system.',
      'Map sequential tooth codes (1–32 and A–T) used in the Universal numbering standard.',
      'Prevent wrong-tooth charting errors in clinical notes, referrals, and radiographic audits.',
    ],
    keyTerms: [
      'FDI Two-Digit System',
      'Universal Numbering',
      'Zsigmondy-Palmer Grid',
      'Midline Notation',
    ],
    readingSections: [
      {
        heading: '1. FDI Two-Digit Notation (ISO Standard)',
        body: 'Under the FDI system, the first digit identifies the quadrant clockwise from the patient perspective (1 = upper right, 2 = upper left, 3 = lower left, 4 = lower right for permanent; 5–8 for primary), and the second digit runs 1 through 8 from central incisor to third molar. Thus #16 denotes the maxillary right first permanent molar.',
      },
      {
        heading: '2. Universal and Palmer Conventions',
        body: 'The Universal system counts sequentially clockwise from #1 (upper right third molar) through #16 (upper left third molar), drops down to #17 (lower left third molar), and ends at #32 (lower right third molar); primary teeth use letters A through T. Zsigmondy-Palmer uses quadrant bracket symbols combined with digits 1–8 (or letters A–E) radiating out from the midline.',
      },
    ],
    clinicalPearl:
      'Always verify both quadrant orientation (patient right vs. left) and tooth code aloud before surgical extraction or endodontic access.',
  },
  'Structure of enamel, dentin, cementum and pulp': {
    goal: 'Compare mineral composition, microscopic tubules/prisms, and vitality across all four dental tissues.',
    durationMin: 9,
    overviewPoints: [
      'Contrast 96% inorganic hydroxyapatite enamel rods with resilient collagen-rich tubular dentin.',
      'Distinguish acellular cervical cementum from cellular apical cementum along the periodontal ligament.',
      'Follow the odontoblastic zone, cell-free zone of Weil, and neurovascular core inside the pulp.',
    ],
    keyTerms: [
      'Hydroxyapatite Prisms',
      'Dentinal Tubules',
      'Sharpey Fibers',
      'Zone of Weil',
      'Plexus of Raschkow',
    ],
    readingSections: [
      {
        heading: '1. Enamel and the Dentinoenamel Junction',
        body: 'Mature enamel is acellular, avascular, and ~96% inorganic carbonated hydroxyapatite arranged into keyhole-shaped rods separated by interrod enamel. Because ameloblasts degenerate after eruption, enamel relies solely on salivary mineral ion exchange for surface remineralization. Beneath it, the scalloped dentinoenamel junction resists crack propagation by dampening occlusal shock.',
      },
      {
        heading: '2. Vital Dentin-Pulp Complex and Cementum',
        body: 'Dentin (~70% inorganic, ~20% organic Type I collagen, ~10% water) is traversed by S-shaped dentinal tubules housing odontoblastic processes and tissue fluid—explaining Brännström hydrodynamic pain sensitivity. Cementum (~45–50% inorganic) anchors Sharpey collagen bundles from the periodontal ligament onto the root, transitioning from primary acellular cementum cervically to adaptive cellular cementum near the root apex.',
      },
    ],
    clinicalPearl:
      'Tubule density doubles and widens markedly near the pulp chamber, meaning deep preparations increase pulpal permeability and bonding sensitivity.',
  },
  'Development of jaws and oral cavity': {
    goal: 'Follow branchial arch derivatives through palate fusion, mandibular ossification, and facial morphogenesis.',
    durationMin: 8,
    overviewPoints: [
      'Trace maxillary and mandibular prominences from the first pharyngeal arch and Meckel cartilage.',
      'Explain primary and secondary palatal shelf elevation and fusion milestones.',
      'Connect incomplete fusion events to cleft lip, cleft palate, and developmental facial cysts.',
    ],
    keyTerms: [
      'First Pharyngeal Arch',
      'Meckel Cartilage',
      'Intermaxillary Segment',
      'Palatal Shelves',
    ],
    readingSections: [
      {
        heading: '1. Pharyngeal Arches and Facial Prominences',
        body: 'Between weeks 4 and 8 in utero, five prominences surround the primitive stomodeum: one frontonasal process and paired maxillary and mandibular prominences derived from the first pharyngeal arch. Mandibular bone ossifies intramembranously lateral to Meckel cartilage, which acts as a structural template rather than directly converting into the adult mandible.',
      },
      {
        heading: '2. Palatogenesis and Clinical Cleft Defects',
        body: 'The primary palate forms when medial nasal prominences merge into the intermaxillary segment (philtrum and premaxilla carrying the four incisors). Meanwhile, lateral palatal shelves initially grow vertically beside the tongue before elevating into horizontal contact and fusing with each other and the nasal septum. Disruption yields anterior cleft lip or posterior palatal clefts.',
      },
    ],
    clinicalPearl:
      'Palatal shelf elevation occurs slightly later in female embryos, explaining the higher incidence of isolated cleft palate in females.',
  },
  'Salivary glands and oral mucosa': {
    goal: 'Classify parotid, submandibular, and sublingual acini alongside masticatory, lining, and specialized mucosa.',
    durationMin: 7,
    overviewPoints: [
      'Compare serous, mucous, and mixed salivary secretory units and major duct openings.',
      'Differentiate keratinized gingiva/hard palate epithelium from flexible non-keratinized alveolar mucosa.',
      'Locate lingual papillae and taste buds on the dorsal surface of the tongue.',
    ],
    keyTerms: [
      'Stensen Duct',
      'Wharton Duct',
      'Serous Demilunes',
      'Masticatory Mucosa',
      'Vallate Papillae',
    ],
    readingSections: [
      {
        heading: '1. Major Salivary Glands and Ducts',
        body: 'The parotid gland consists almost exclusively of watery serous acini draining opposite the maxillary second molar through Stensen duct. The mixed submandibular gland produces most unstimulated resting saliva and drains via Wharton duct at the sublingual caruncle, whereas the predominantly mucous sublingual gland empties along the sublingual fold.',
      },
      {
        heading: '2. Functional Subtypes of Oral Mucosa',
        body: 'Oral mucosa adapts strictly to mechanical load: thick ortho- or parakeratinized masticatory mucosa covers attached gingiva and the hard palate, elastic non-keratinized lining mucosa lines buccal, labial, and floor-of-mouth surfaces, and specialized mucosa populates the dorsal tongue with filiform, fungiform, foliate, and circumvallate papillae.',
      },
    ],
    clinicalPearl:
      'Long tortuous upward flow and high calcium mucin viscosity make Wharton duct the most common site for sialolithiasis (salivary stones).',
  },
  'Temporomandibular joint (TMJ)': {
    goal: 'Map articular disc biomechanics, synovial compartments, ligaments, and mandibular movement axes.',
    durationMin: 8,
    overviewPoints: [
      'Examine the fibrocartilaginous articular disc dividing superior translational and inferior hinge spaces.',
      'Trace actions of the lateral pterygoid, temporalis, masseter, and medial pterygoid muscles.',
      'Identify clinical signs of internal derangement, disc displacement, and myofascial TMJ pain.',
    ],
    keyTerms: [
      'Articular Disc',
      'Ginglymoarthrodial Joint',
      'Retrodiscal Pad',
      'Lateral Pterygoid',
    ],
    readingSections: [
      {
        heading: '1. Compartmentalized Joint Anatomy',
        body: 'Unlike typical synovial joints lined by hyaline cartilage, TMJ load-bearing surfaces (mandibular condyle, articular eminence, and biconcave disc) are lined by dense avascular fibrous connective tissue. The disc divides the joint capsule into an upper compartment governing anteroinferior translation along the eminence and a lower compartment performing initial hinge rotation.',
      },
      {
        heading: '2. Muscular Dynamics and Clinical Derangement',
        body: 'Mandibular elevation is driven by the masseter, temporalis, and medial pterygoid, whereas opening and protrusion rely primarily on the inferior head of the lateral pterygoid acting with suprahyoid depressors. Anterior disc displacement commonly presents as an audible reciprocal click during opening and closing pathways.',
      },
    ],
    clinicalPearl:
      'Initial 20–25 mm of mouth opening happens predominantly via condylar rotation in the lower joint compartment before forward translation begins.',
  },
};

function buildTopicDetail(subject: LearningSubjectItem, topic: string): TopicDetail {
  const disciplineInfo = SUBJECT_DISCIPLINE_NOTES[subject.id] ?? {
    discipline: subject.summary,
    clinicalFocus:
      'Applying core diagnostic and procedural dental principles accurately in patient care.',
  };
  const custom = TOPIC_SPECIFIC_GUIDES[topic];

  return {
    goal:
      custom?.goal ??
      `Master core concepts, anatomical landmarks, and clinical workflows in ${topic.toLowerCase()}.`,
    durationMin: custom?.durationMin ?? 7,
    overviewPoints: custom?.overviewPoints ?? [
      `Review foundational definitions and classification frameworks for ${topic.toLowerCase()}.`,
      `Connect microscopic/anatomical structure with real chairside steps in ${subject.title}.`,
      'Recognize common diagnostic pitfalls, clinical indicators, and BDS viva checkpoints.',
    ],
    clinicalFocus: disciplineInfo.clinicalFocus,
    studyFocus: disciplineInfo.discipline,
    keyTerms: custom?.keyTerms ?? [
      topic,
      subject.title,
      'Clinical Protocol',
      'Diagnostic Checkpoints',
    ],
    readingSections: custom?.readingSections ?? [
      {
        heading: `1. Core Concepts of ${topic}`,
        body: `In ${subject.title}, ${topic.toLowerCase()} forms an essential pillar connecting basic dental science with clinical decision-making. Start by reviewing the primary classification criteria, structural boundaries, and biological behaviour underlying ${topic.toLowerCase()}, paying close attention to normal anatomical baselines versus early pathological deviations.`,
      },
      {
        heading: '2. Systematic Technique & Diagnostic Evaluation',
        body: `${disciplineInfo.discipline}. When approaching ${topic.toLowerCase()} in pre-clinical or clinical practice, organize your workflow sequentially: baseline inspection, anatomical/material verification, standardized step-by-step execution, and post-procedure evaluation to minimize biological trauma and technical error.`,
      },
      {
        heading: '3. Clinical Application & Exam Summary',
        body: `${disciplineInfo.clinicalFocus} During university practicals and patient rounds involving ${topic.toLowerCase()}, document relevant patient history, confirm radiographic or diagnostic benchmarks, and justify your material or procedural choice using evidence-based BDS guidelines.`,
      },
    ],
    clinicalPearl:
      custom?.clinicalPearl ??
      `Always correlate ${topic.toLowerCase()} findings with full-arch occlusion, tissue vitality, and adjacent anatomical structures before intervention.`,
  };
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function LessonVideoPlayer({
  unitNumber,
  lessonNumber,
  title,
  durationMin,
  videoUrl,
}: {
  unitNumber: number;
  lessonNumber: number;
  title: string;
  durationMin: number;
  videoUrl?: string;
}) {
  const playerRef = useRef<HTMLDivElement | null>(null);
  const totalSec = durationMin * 60;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentSec, setCurrentSec] = useState<number>(0);

  const [playbackId, setPlaybackId] = useState<string | undefined>(() =>
    getLessonPlaybackId(unitNumber, lessonNumber),
  );
  const [showMuxForm, setShowMuxForm] = useState(false);
  const [muxInput, setMuxInput] = useState('');

  // Reset player & resolve Mux Playback ID cleanly when switching lessons
  useEffect(() => {
    setIsPlaying(false);
    setCurrentSec(0);
    const resolved = getLessonPlaybackId(unitNumber, lessonNumber);
    setPlaybackId(resolved);
    setMuxInput(resolved ?? '');
    setShowMuxForm(false);
  }, [unitNumber, lessonNumber, title]);

  // Simulate lecture timeline playback when preview shell is active
  useEffect(() => {
    if (!isPlaying || videoUrl || playbackId) return;
    const interval = window.setInterval(() => {
      setCurrentSec((prev) => {
        const next = prev + playbackRate;
        if (next >= totalSec) {
          setIsPlaying(false);
          return totalSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPlaying, playbackRate, totalSec, videoUrl, playbackId]);

  const progressPct = totalSec > 0 ? Math.min(100, (currentSec / totalSec) * 100) : 0;

  const cycleRate = () => {
    const rates = [1, 1.25, 1.5, 2];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    setPlaybackRate(rates[nextIdx]);
  };

  const toggleFullscreen = async () => {
    const el = playerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const handleSaveMuxId = (rawVal: string) => {
    const clean = saveLessonPlaybackId(unitNumber, lessonNumber, rawVal);
    setPlaybackId(clean || undefined);
    setMuxInput(clean);
    setShowMuxForm(false);
  };

  if (playbackId) {
    return (
      <div className="mt-6 space-y-2">
        <div
          ref={playerRef}
          className="rounded-2xl overflow-hidden bg-[#12151c] border border-neutral-800 shadow-[0_14px_36px_rgba(15,23,42,0.14)]"
        >
          <MuxPlayer
            playbackId={playbackId}
            {...(MUX_ENV_KEY ? { envKey: MUX_ENV_KEY } : {})}
            streamType="on-demand"
            accentColor="#2563EB"
            primaryColor="#FFFFFF"
            secondaryColor="#12151c"
            metadata={{
              video_id: `unit-${unitNumber}-lesson-${lessonNumber}`,
              video_title: `${unitNumber}.${lessonNumber} ${title}`,
              viewer_user_id: 'opensmile-learner',
            }}
            style={{ aspectRatio: '16 / 9', width: '100%', display: 'block' }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-neutral-500">
          <span>
            Mux Stream · Playback ID <code className="text-neutral-700 font-semibold">{playbackId}</code>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMuxForm((s) => !s)}
              className="font-semibold text-blue-700 hover:underline"
            >
              {showMuxForm ? 'Cancel' : 'Change Playback ID'}
            </button>
            <button
              type="button"
              onClick={() => handleSaveMuxId('')}
              className="font-semibold text-neutral-500 hover:text-red-600"
            >
              Remove
            </button>
          </div>
        </div>

        {showMuxForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveMuxId(muxInput);
            }}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5"
          >
            <input
              type="text"
              value={muxInput}
              onChange={(e) => setMuxInput(e.target.value)}
              placeholder="Paste Mux Playback ID or stream.mux.com URL..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-900 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
            >
              Update Mux Stream
            </button>
          </form>
        )}
      </div>
    );
  }

  if (videoUrl) {
    return (
      <div
        ref={playerRef}
        className="mt-6 rounded-2xl overflow-hidden bg-[#12151c] border border-neutral-800 shadow-[0_14px_36px_rgba(15,23,42,0.14)]"
      >
        <video controls className="w-full aspect-video bg-black" src={videoUrl}>
          Your browser does not support video playback.
        </video>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-2.5">
      <div
        ref={playerRef}
        className="rounded-2xl overflow-hidden bg-[#12151c] border border-neutral-800 shadow-[0_14px_36px_rgba(15,23,42,0.14)] select-none"
      >
        {/* 16:9 Stage */}
        <div
          onClick={() => setIsPlaying((p) => !p)}
          className="relative aspect-video w-full flex flex-col justify-between p-4 sm:p-6 text-white cursor-pointer"
        >
          {/* Top Metadata Strip */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium tracking-wider text-neutral-400">
            <span className="uppercase">
              UNIT {unitNumber} · LESSON {unitNumber}.{lessonNumber}
            </span>
            <span className="inline-flex items-center gap-1.5 text-neutral-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Mux Connected
            </span>
          </div>

          {/* Center Play Trigger */}
          <div className="flex flex-col items-center justify-center text-center px-4 my-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause video lecture' : 'Play video lecture'}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white text-neutral-950 flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            >
              {isPlaying ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              )}
            </button>

            <p className="mt-3.5 text-sm sm:text-base font-semibold text-white tracking-tight max-w-md">
              {title}
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              {isPlaying
                ? 'Playing preview timeline — attach your Mux Playback ID below'
                : 'Mux Player ready · Attach uploaded video Playback ID'}
            </p>
          </div>

          {/* Bottom Caption Placeholder Bar (shown if CC active) */}
          <div className="min-h-[24px] flex items-center justify-center">
            {showCaptions && (
              <span className="px-3 py-1 rounded-md bg-black/75 border border-white/15 text-[11px] text-neutral-200">
                CC: {title} — OpenSmile BDS Curriculum Notes
              </span>
            )}
          </div>
        </div>

        {/* Interactive Player Controls */}
        <div className="px-4 py-3 bg-[#0b0d12] border-t border-white/10 space-y-2">
          {/* Progress Scrubber */}
          <div className="relative flex items-center h-3 group">
            <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-blue-600 transition-all duration-200"
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalSec}
              value={Math.floor(currentSec)}
              onChange={(e) => setCurrentSec(Number(e.target.value))}
              aria-label="Seek video timeline"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          {/* Transport & Options Row */}
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-300">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="p-1 rounded hover:bg-white/10 text-white transition-colors"
              >
                {isPlaying ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5.5v13l11-6.5z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="p-1 rounded hover:bg-white/10 text-neutral-300 hover:text-white transition-colors"
              >
                {isMuted ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <line x1="22" y1="9" x2="16" y2="15" />
                    <line x1="16" y1="9" x2="22" y2="15" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </button>

              <span className="tabular-nums text-[11px] text-neutral-400">
                {formatSeconds(currentSec)} / {formatSeconds(totalSec)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMuxForm((s) => !s)}
                className="px-2.5 py-0.5 rounded border border-blue-500/40 bg-blue-600/20 hover:bg-blue-600/35 text-[11px] font-semibold text-blue-300 transition-colors"
              >
                + Mux Video ID
              </button>

              <button
                type="button"
                onClick={cycleRate}
                className="px-2 py-0.5 rounded border border-white/15 bg-white/5 hover:bg-white/15 text-[11px] font-semibold text-neutral-200 tabular-nums transition-colors"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={() => setShowCaptions((c) => !c)}
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors ${
                  showCaptions
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-white/15 bg-white/5 hover:bg-white/15 text-neutral-300'
                }`}
              >
                CC
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Toggle fullscreen"
                className="p-1 rounded hover:bg-white/10 text-neutral-300 hover:text-white transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {showMuxForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveMuxId(muxInput);
          }}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3"
        >
          <input
            type="text"
            value={muxInput}
            onChange={(e) => setMuxInput(e.target.value)}
            placeholder={`Paste Mux Playback ID for Lesson ${unitNumber}.${lessonNumber} (or stream.mux.com URL)`}
            className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-900 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
          >
            Load Mux Player
          </button>
        </form>
      )}
    </div>
  );
}

export function ChapterLearningView({
  units,
  session,
  completedTopics,
  onSelectSession,
  onToggleTopic,
  onExitToRoadmap,
}: {
  units: LearningUnitEntry[];
  session: LearningSession;
  completedTopics: string[];
  onSelectSession: (next: LearningSession) => void;
  onToggleTopic: (topicKey: string) => void;
  onExitToRoadmap: () => void;
}) {
  const currentIdx = units.findIndex((u) => u.subject.id === session.unitId);
  const currentEntry = currentIdx >= 0 ? units[currentIdx] : units[0];
  const { stage, subject, numBg, badgeBg } = currentEntry;

  const prevUnit = currentIdx > 0 ? units[currentIdx - 1] : null;
  const nextUnit = currentIdx < units.length - 1 ? units[currentIdx + 1] : null;

  const clampedLessonIndex = Math.max(
    0,
    Math.min(session.lessonIndex, Math.max(0, subject.topics.length - 1)),
  );
  const currentTopic = subject.topics[clampedLessonIndex] ?? subject.title;
  const topicDetail = buildTopicDetail(subject, currentTopic);

  const unitDoneCount = subject.topics.filter((t) =>
    completedTopics.includes(`${subject.id}:${t}`),
  ).length;
  const isCurrentTopicDone = completedTopics.includes(`${subject.id}:${currentTopic}`);

  const breadcrumbSuffix =
    session.view === 'overview'
      ? 'Overview'
      : session.view === 'case'
        ? 'Case Review'
        : `Lesson ${clampedLessonIndex + 1}`;

  const handleGoNextLesson = () => {
    if (session.view === 'overview') {
      onSelectSession({ unitId: subject.id, view: 'lesson', lessonIndex: 0 });
      return;
    }
    if (session.view === 'lesson') {
      if (clampedLessonIndex < subject.topics.length - 1) {
        onSelectSession({
          unitId: subject.id,
          view: 'lesson',
          lessonIndex: clampedLessonIndex + 1,
        });
      } else {
        onSelectSession({
          unitId: subject.id,
          view: 'case',
          lessonIndex: clampedLessonIndex,
        });
      }
      return;
    }
    if (nextUnit) {
      onSelectSession({ unitId: nextUnit.subject.id, view: 'overview', lessonIndex: 0 });
    }
  };

  return (
    <div
      className="min-h-screen w-full pt-8 sm:pt-10 pb-20 px-4 md:px-8"
      style={{
        backgroundColor: '#fafafa',
        backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[252px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        {/* Left Sidebar: Chapter Overview + Numbered Lessons */}
        <aside className="rounded-2xl bg-white border border-neutral-200/90 shadow-[0_8px_30px_rgba(15,23,42,0.06)] p-4 lg:sticky lg:top-8">
          <div className="flex items-start gap-2.5 pb-3.5">
            <span
              className={`w-6 h-6 shrink-0 rounded-full ${numBg} text-white text-xs font-bold flex items-center justify-center mt-0.5`}
            >
              {subject.id}
            </span>
            <h2 className="text-sm font-bold text-neutral-900 leading-snug">
              {subject.title}
            </h2>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() =>
                onSelectSession({ unitId: subject.id, view: 'overview', lessonIndex: 0 })
              }
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                session.view === 'overview'
                  ? 'bg-blue-50 text-blue-800 font-semibold'
                  : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 font-medium'
              }`}
            >
              Unit overview
            </button>

            <div className="border-l border-neutral-200 ml-2.5 pl-2.5 space-y-0.5 pt-1">
              {subject.topics.map((topic, idx) => {
                const isActive = session.view === 'lesson' && clampedLessonIndex === idx;
                const isDone = completedTopics.includes(`${subject.id}:${topic}`);

                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() =>
                      onSelectSession({ unitId: subject.id, view: 'lesson', lessonIndex: idx })
                    }
                    className={`w-full flex items-start gap-2 text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-neutral-950 font-semibold'
                        : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className={`tabular-nums shrink-0 font-medium ${
                        isActive ? 'text-blue-700 font-semibold' : 'text-neutral-400'
                      }`}
                    >
                      {subject.id}.{idx + 1}
                    </span>
                    <span className={`flex-1 leading-snug ${isDone && !isActive ? 'text-neutral-400' : ''}`}>
                      {topic}
                    </span>
                    {isDone && (
                      <span className="shrink-0 text-blue-600 mt-0.5" aria-label="Completed">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  onSelectSession({
                    unitId: subject.id,
                    view: 'case',
                    lessonIndex: clampedLessonIndex,
                  })
                }
                className={`w-full flex items-start gap-2 text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                  session.view === 'case'
                    ? 'bg-blue-50 text-neutral-950 font-semibold'
                    : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50'
                }`}
              >
                <span className={`shrink-0 ${session.view === 'case' ? 'text-blue-700' : 'text-neutral-400'}`}>
                  ★
                </span>
                <span className="leading-snug">Clinical Case Review</span>
              </button>
            </div>
          </div>

          {/* Sidebar Prev / Next Unit Navigation matching reference */}
          <div className="mt-4 pt-3.5 border-t border-neutral-100 flex items-center justify-between gap-2">
            {prevUnit ? (
              <button
                type="button"
                onClick={() =>
                  onSelectSession({ unitId: prevUnit.subject.id, view: 'overview', lessonIndex: 0 })
                }
                className="px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-left transition-colors"
              >
                <span className="block text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                  PREV
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-800">
                  ‹ Unit {prevUnit.subject.id}
                </span>
              </button>
            ) : (
              <span />
            )}

            {nextUnit && (
              <button
                type="button"
                onClick={() =>
                  onSelectSession({ unitId: nextUnit.subject.id, view: 'overview', lessonIndex: 0 })
                }
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-right transition-colors ml-auto"
              >
                <span className="block text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                  NEXT
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900">
                  Unit {nextUnit.subject.id} ›
                </span>
              </button>
            )}
          </div>
        </aside>

        {/* Right Column: Breadcrumb + Main Lesson Card with Video Player UI & Reading Notes */}
        <div className="min-w-0 space-y-4">
          {/* Top Breadcrumb Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExitToRoadmap}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200 shadow-sm text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>Roadmaps</span>
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-neutral-500 font-medium">
              <span className="text-neutral-700 font-semibold">Unit {subject.id}</span>
              <span className="text-neutral-300">/</span>
              <span>{breadcrumbSuffix}</span>
            </nav>
          </div>

          {/* Main Content Sheet */}
          <article className="rounded-3xl bg-white border border-neutral-200/80 shadow-[0_10px_36px_rgba(15,23,42,0.05)] p-6 sm:p-10">
            {session.view === 'overview' && (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center px-3 py-1 rounded-full border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                    Unit {subject.id} Overview · {subject.topics.length} lessons
                  </span>
                  <span
                    className={`${badgeBg} text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full`}
                  >
                    {stage.title}
                  </span>
                </div>

                <h1
                  className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950 leading-[1.15]"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  {subject.title}
                </h1>

                <div className="mt-4 inline-block rounded-lg bg-slate-100 px-3.5 py-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  <span className="font-semibold text-neutral-900">Chapter Overview: </span>
                  {subject.summary}
                </div>

                {subject.id === 1 && (
                  <div className="mt-6 rounded-2xl border border-[#0284C7] bg-white px-3 py-2 overflow-hidden max-w-xl">
                    <DentalAnatomyAnimation />
                  </div>
                )}

                {subject.id === 2 && (
                  <div className="mt-6 rounded-2xl border border-[#0284C7] bg-white px-3 py-2 overflow-hidden max-w-xl">
                    <DentalMaterialsAnimation />
                  </div>
                )}

                <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Core Discipline Scope
                    </h3>
                    <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                      {topicDetail.studyFocus}.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Clinical Application
                    </h3>
                    <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                      {topicDetail.clinicalFocus}
                    </p>
                  </div>
                </div>

                <div className="mt-7">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Syllabus Topics ({unitDoneCount}/{subject.topics.length} completed)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {subject.topics.map((topic, idx) => {
                      const isDone = completedTopics.includes(`${subject.id}:${topic}`);
                      return (
                        <button
                          key={topic}
                          type="button"
                          onClick={() =>
                            onSelectSession({
                              unitId: subject.id,
                              view: 'lesson',
                              lessonIndex: idx,
                            })
                          }
                          className="flex items-center gap-3 text-left p-3 rounded-xl border border-neutral-200 bg-white hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                        >
                          <span
                            className={`min-w-[2.4rem] px-1.5 py-0.5 rounded-md text-xs font-bold text-center tabular-nums ${
                              isDone
                                ? 'bg-blue-600 text-white'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}
                          >
                            {subject.id}.{idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-medium text-neutral-800 leading-snug">
                            {topic}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-neutral-500">
                    Open any topic or start sequentially from Lesson {subject.id}.1.
                  </span>
                  <button
                    type="button"
                    onClick={handleGoNextLesson}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors shrink-0"
                  >
                    <span>Start Lesson {subject.id}.1</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </>
            )}

            {session.view === 'lesson' && (
              <>
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                  Lesson {clampedLessonIndex + 1} of {subject.topics.length} · {topicDetail.durationMin} min
                </span>

                <h1
                  className="mt-4 text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-neutral-950 leading-[1.15]"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  {currentTopic}
                </h1>

                <div className="mt-4 inline-block rounded-lg bg-slate-100 px-3.5 py-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  <span className="font-semibold text-neutral-900">Goal: </span>
                  {topicDetail.goal}
                </div>

                {/* Video Player UI Container */}
                <LessonVideoPlayer
                  unitNumber={subject.id}
                  lessonNumber={clampedLessonIndex + 1}
                  title={currentTopic}
                  durationMin={topicDetail.durationMin}
                />

                {/* Overview & Context Summary Below Video */}
                <div className="mt-7 space-y-5">
                  <section className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Chapter Overview &amp; Learning Objectives
                      </h2>
                      <span className="text-[11px] font-semibold text-blue-700">
                        {subject.id}.{clampedLessonIndex + 1} · {subject.title}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {topicDetail.overviewPoints.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 text-sm text-neutral-700 leading-relaxed"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 mt-2" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Unit Context
                      </h3>
                      <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                        {subject.summary}
                      </p>
                    </section>

                    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Clinical &amp; Exam Correlation
                      </h3>
                      <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                        {topicDetail.clinicalFocus}
                      </p>
                    </section>
                  </div>
                </div>

                {/* Detailed Reading Material Below Video */}
                <div className="mt-8 pt-7 border-t border-neutral-200 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Reading Notes · Detailed Guide
                    </span>
                    <span className="text-xs font-medium text-neutral-400">
                      ~{topicDetail.durationMin} min read
                    </span>
                  </div>

                  {/* Key Terms */}
                  <div className="flex flex-wrap items-center gap-2">
                    {topicDetail.keyTerms.map((term) => (
                      <span
                        key={term}
                        className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs font-medium text-neutral-700"
                      >
                        {term}
                      </span>
                    ))}
                  </div>

                  {/* Textbook Reading Sections */}
                  <div className="space-y-5">
                    {topicDetail.readingSections.map((sec) => (
                      <section key={sec.heading} className="space-y-1.5">
                        <h3 className="text-base sm:text-lg font-bold text-neutral-950 tracking-tight">
                          {sec.heading}
                        </h3>
                        <p className="text-sm sm:text-[15px] text-neutral-700 leading-[1.75]">
                          {sec.body}
                        </p>
                      </section>
                    ))}
                  </div>

                  {/* Clinical Pearl Callout */}
                  <div className="border-l-4 border-blue-600 bg-blue-50/70 rounded-r-xl px-4 py-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-1">
                      Clinical Takeaway
                    </p>
                    <p className="text-sm text-neutral-800 leading-relaxed">
                      {topicDetail.clinicalPearl}
                    </p>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="mt-8 pt-6 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTopic(`${subject.id}:${currentTopic}`)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                      isCurrentTopicDone
                        ? 'border-blue-200 bg-blue-50 text-blue-800'
                        : 'border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800'
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    <span>{isCurrentTopicDone ? 'Completed Lesson' : 'Mark Lesson Complete'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        clampedLessonIndex > 0
                          ? onSelectSession({
                              unitId: subject.id,
                              view: 'lesson',
                              lessonIndex: clampedLessonIndex - 1,
                            })
                          : onSelectSession({
                              unitId: subject.id,
                              view: 'overview',
                              lessonIndex: 0,
                            })
                      }
                      className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs sm:text-sm font-semibold text-neutral-700 transition-colors"
                    >
                      ← Previous
                    </button>
                    <button
                      type="button"
                      onClick={handleGoNextLesson}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      <span>
                        {clampedLessonIndex < subject.topics.length - 1
                          ? `Next: ${subject.id}.${clampedLessonIndex + 2}`
                          : 'Case Review'}
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {session.view === 'case' && (
              <>
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                  ★ Clinical Case Review · Unit {subject.id}
                </span>

                <h1
                  className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950 leading-[1.15]"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  Clinical Case Review: {subject.title}
                </h1>

                <div className="mt-4 inline-block rounded-lg bg-slate-100 px-3.5 py-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                  <span className="font-semibold text-neutral-900">Goal: </span>
                  Synthesize diagnostic, anatomical, and treatment concepts across all {subject.topics.length} lessons of {subject.title}.
                </div>

                <div className="mt-8 space-y-4">
                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Case Synthesis Checklist
                    </h3>
                    <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                      {topicDetail.clinicalFocus}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {subject.topics.map((topic, idx) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() =>
                            onSelectSession({
                              unitId: subject.id,
                              view: 'lesson',
                              lessonIndex: idx,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:border-blue-300 text-xs font-medium text-neutral-700 transition-colors"
                        >
                          {subject.id}.{idx + 1} {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSession({
                        unitId: subject.id,
                        view: 'lesson',
                        lessonIndex: Math.max(0, subject.topics.length - 1),
                      })
                    }
                    className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs sm:text-sm font-semibold text-neutral-700 transition-colors"
                  >
                    ← Back to Lesson {subject.id}.{subject.topics.length}
                  </button>

                  {nextUnit ? (
                    <button
                      type="button"
                      onClick={handleGoNextLesson}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      <span>Continue to Unit {nextUnit.subject.id}</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onExitToRoadmap}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      <span>Back to Roadmap</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

export default ChapterLearningView;
