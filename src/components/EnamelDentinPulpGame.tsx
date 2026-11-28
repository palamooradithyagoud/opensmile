import { useMemo, useState } from 'react';

type TissueId = 'enamel' | 'dej' | 'dentin' | 'pulp' | 'canal' | 'cementum' | 'gingiva' | 'apex';
type ExplorerViewMode = 'challenge' | 'sandbox';

interface TissueProfile {
  id: TissueId;
  name: string;
  badge: string;
  origin: string;
  cellType: string;
  inorganicPct: number;
  organicPct: number;
  waterPct: number;
  summary: string;
  microFeature: string;
  clinicalNote: string;
}

interface ExplorerQuestion {
  id: string;
  badge: string;
  prompt: string;
  hint: string;
  kind: 'layer-pick' | 'options';
  targetLayer?: TissueId;
  highlightOverlay?: 'caries-dentin' | 'sensitivity-cervical' | 'pulp-flare';
  options?: string[];
  correctLabel: string;
  explanation: string;
}

const TISSUE_PROFILES: Record<TissueId, TissueProfile> = {
  enamel: {
    id: 'enamel',
    name: 'Enamel',
    badge: 'Coronal Armor',
    origin: 'Oral ectoderm (Enamel organ)',
    cellType: 'Secretory ameloblasts (lost upon eruption)',
    inorganicPct: 96,
    organicPct: 1,
    waterPct: 3,
    summary: 'The hardest mineralized biological tissue in the human body, built from tightly packed hydroxyapatite prisms.',
    microFeature: 'Keyhole-shaped rods arranged perpendicular to the DEJ; Lines of Retzius & Hunter-Schreger bands.',
    clinicalNote: 'Cannot regenerate biologically after eruption; early white-spot lesions rely on topical fluoride remineralization.',
  },
  dej: {
    id: 'dej',
    name: 'Dentinoenamel Junction (DEJ)',
    badge: 'Stress Interface',
    origin: 'Ectodermal–mesenchymal boundary',
    cellType: 'Scalloped collagen-crystal interface',
    inorganicPct: 82,
    organicPct: 12,
    waterPct: 6,
    summary: 'Scalloped junction bonding brittle enamel mechanically and chemically onto flexible underlying dentin.',
    microFeature: 'Convexities directed toward dentin increase surface bonding area and arrest propagating enamel cracks.',
    clinicalNote: 'Dental caries spreads rapidly laterally along the less-mineralized DEJ once breaching enamel.',
  },
  dentin: {
    id: 'dentin',
    name: 'Dentin',
    badge: 'Tubular Core',
    origin: 'Dental papilla (Ectomesenchyme)',
    cellType: 'Living odontoblasts lining pulp periphery',
    inorganicPct: 70,
    organicPct: 20,
    waterPct: 10,
    summary: 'Resilient mineralized bulk of crown and root traversed by thousands of fluid-filled S-shaped dentinal tubules.',
    microFeature: 'Peritubular & intertubular dentin rich in Type I collagen; primary, secondary, and tertiary (reparative) subtypes.',
    clinicalNote: 'Fluid shift inside exposed tubules stimulates A-delta fibers (Brännström hydrodynamic sensitivity).',
  },
  pulp: {
    id: 'pulp',
    name: 'Pulp Chamber',
    badge: 'Vital Neurovascular Hub',
    origin: 'Central dental papilla',
    cellType: 'Odontoblasts, fibroblasts & undifferentiated stem cells',
    inorganicPct: 0,
    organicPct: 25,
    waterPct: 75,
    summary: 'Soft unmineralized connective tissue housing sensory nerves, arterioles, lymphatics, and defensive macrophages.',
    microFeature: 'Layered from periphery inward: Odontoblastic zone → Cell-free zone of Weil → Cell-rich zone → Central core.',
    clinicalNote: 'Rigid dentin walls prevent swelling during pulpitis, accelerating painful intrapulpal pressure rise.',
  },
  canal: {
    id: 'canal',
    name: 'Root Canal',
    badge: 'Radicular Conduit',
    origin: 'Dental papilla (Radicular)',
    cellType: 'Fibroblasts, Schwann cells & capillary endothelium',
    inorganicPct: 0,
    organicPct: 25,
    waterPct: 75,
    summary: 'Tapered radicular extension of pulpal tissue descending through each root to the apical foramen.',
    microFeature: 'Often narrows near the cementodentinal junction and may branch into accessory or lateral canals.',
    clinicalNote: 'Thorough chemomechanical shaping and 3D obturation eliminate bacterial biofilms from the canal system.',
  },
  cementum: {
    id: 'cementum',
    name: 'Cementum',
    badge: 'Root Anchor',
    origin: 'Dental follicle (Ectomesenchyme)',
    cellType: 'Cementoblasts & embedded cementocytes',
    inorganicPct: 45,
    organicPct: 33,
    waterPct: 22,
    summary: 'Avascular bone-like tissue covering the root exterior, anchoring periodontal ligament collagen fibers.',
    microFeature: 'Acellular (primary) cementum dominates cervical two-thirds; thicker cellular cementum builds apically.',
    clinicalNote: 'Over-aggressive root planing removes thin cervical cementum, exposing underlying dentin tubules.',
  },
  gingiva: {
    id: 'gingiva',
    name: 'Gingiva',
    badge: 'Mucosal Seal',
    origin: 'Oral mucosa & ectomesenchyme',
    cellType: 'Keratinized stratified squamous epithelium',
    inorganicPct: 0,
    organicPct: 28,
    waterPct: 72,
    summary: 'Coral-pink masticatory soft tissue collar forming a biological epithelial seal around the cervical neck.',
    microFeature: 'Stippled attached gingiva transitioning into non-keratinized sulcular and junctional epithelium.',
    clinicalNote: 'Loss of junctional epithelial integrity marks transition from reversible gingivitis to periodontitis.',
  },
  apex: {
    id: 'apex',
    name: 'Apical Vessels & Foramen',
    badge: 'Vascular Portal',
    origin: 'Neurovascular mesenchyme',
    cellType: 'Arterioles, venules & sensory nerve trunks',
    inorganicPct: 0,
    organicPct: 26,
    waterPct: 74,
    summary: 'Apical opening allowing blood vessels, lymphatics, and sensory axons to sustain tooth vitality.',
    microFeature: 'Minor constriction at cementodentinal junction (~0.5–1.0 mm short of radiographic apex).',
    clinicalNote: 'Working length determination stops endodontic files accurately at the apical constriction.',
  },
};

const EXPLORER_QUESTIONS: ExplorerQuestion[] = [
  {
    id: 'edp-1',
    badge: 'TAP THE LAYER',
    prompt: 'Tap the outermost coronal layer made of ~96% inorganic hydroxyapatite prisms that cannot regenerate once erupted.',
    hint: 'Look at the white glossy outer cap above the gingival neck.',
    kind: 'layer-pick',
    targetLayer: 'enamel',
    correctLabel: 'Enamel',
    explanation:
      'Enamel is ~96% mineral by weight and acellular after eruption because ameloblasts degenerate once crown formation finishes.',
  },
  {
    id: 'edp-2',
    badge: 'HYDRODYNAMIC THEORY',
    prompt: 'When cold air hits exposed cervical tubules, fluid movement triggers sharp pain. Which layer houses those fluid-filled tubules?',
    hint: 'It sits directly beneath enamel/cementum and makes up ~70% mineral bulk.',
    kind: 'layer-pick',
    targetLayer: 'dentin',
    highlightOverlay: 'sensitivity-cervical',
    correctLabel: 'Dentin',
    explanation:
      'Brännström hydrodynamic theory states thermal/osmotic stimuli shift fluid inside dentinal tubules, depolarizing pulpal A-delta nerve endings.',
  },
  {
    id: 'edp-3',
    badge: 'CARIES SPREAD',
    prompt: 'Which scalloped structural boundary allows early dental caries to spread rapidly laterally underneath brittle enamel?',
    hint: 'Tap or select the jagged boundary line separating white enamel from yellow dentin.',
    kind: 'layer-pick',
    targetLayer: 'dej',
    highlightOverlay: 'caries-dentin',
    correctLabel: 'Dentinoenamel Junction (DEJ)',
    explanation:
      'The DEJ acts as a crack-arresting buffer under occlusion, yet its lower mineralization permits wide lateral bacterial undermining.',
  },
  {
    id: 'edp-4',
    badge: 'MINERAL COMPOSITION',
    prompt: 'Rank dental hard tissues from HIGHEST to LOWEST inorganic mineral content by weight:',
    hint: 'Compare ~96% vs ~70% vs ~45–50%.',
    kind: 'options',
    options: [
      'Enamel (96%) > Dentin (70%) > Cementum (45–50%)',
      'Dentin (90%) > Enamel (75%) > Cementum (60%)',
      'Enamel (96%) > Cementum (72%) > Dentin (45%)',
      'Cementum (85%) > Enamel (70%) > Dentin (55%)',
    ],
    correctLabel: 'Enamel (96%) > Dentin (70%) > Cementum (45–50%)',
    explanation:
      'Enamel is the most mineralized (96%), followed by dentin (70%, similar to compact bone hardness or slightly higher) and cementum (45–50%).',
  },
  {
    id: 'edp-5',
    badge: 'TAP THE LAYER',
    prompt: 'Tap the vital coronal chamber where odontoblasts, fibroblasts, and the Plexus of Raschkow reside.',
    hint: 'It is the central pink coronal cavity enclosed entirely by dentin walls.',
    kind: 'layer-pick',
    targetLayer: 'pulp',
    highlightOverlay: 'pulp-flare',
    correctLabel: 'Pulp Chamber',
    explanation:
      'The coronal pulp chamber sustains dentin throughout life via peripheral odontoblasts and delivers sensory feedback via the subodontoblastic Plexus of Raschkow.',
  },
  {
    id: 'edp-6',
    badge: 'HISTOLOGY ZONES',
    prompt: 'Moving inward from dentin toward the center of the pulp chamber, which zone contains the sensory Plexus of Raschkow?',
    hint: 'It sits immediately beneath the odontoblastic cell bodies and appears sparsely populated on H&E stain.',
    kind: 'options',
    options: [
      'Cell-free zone of Weil',
      'Tomes granular layer',
      'Striae of Retzius',
      'Gingival sulcus',
    ],
    correctLabel: 'Cell-free zone of Weil',
    explanation:
      'The cell-free zone of Weil lies just beneath the odontoblastic layer and houses an extensive capillary network plus the sensory Plexus of Raschkow.',
  },
  {
    id: 'edp-7',
    badge: 'TAP THE LAYER',
    prompt: 'Tap the thin mineralized outer root coat that anchors periodontal ligament Sharpey collagen fibers.',
    hint: 'Look along the green-tinted outer shell covering the root portion below the neck.',
    kind: 'layer-pick',
    targetLayer: 'cementum',
    correctLabel: 'Cementum',
    explanation:
      'Cementum covers the anatomical root surface—acellular in the cervical two-thirds and cellular near the apex—to anchor PDL Sharpey fibers.',
  },
  {
    id: 'edp-8',
    badge: 'ENDODONTIC ANATOMY',
    prompt: 'Tap the radicular neurovascular conduit that endodontic files shape and gutta-percha seals.',
    hint: 'Follow the narrow vertical pink pathway descending down each root.',
    kind: 'layer-pick',
    targetLayer: 'canal',
    correctLabel: 'Root Canal',
    explanation:
      'Root canals extend from the pulp chamber floor to the apical foramen, carrying vessels and nerves through each root.',
  },
  {
    id: 'edp-9',
    badge: 'DENTIN TYPES',
    prompt: 'Which type of dentin is secreted quickly by odontoblasts locally beneath deep caries or cavity preparation to protect the pulp?',
    hint: 'Primary = before eruption; Secondary = physiological with age; what forms in response to injury?',
    kind: 'options',
    options: [
      'Tertiary (reactionary / reparative) dentin',
      'Mantle enameloid',
      'Acellular afibrillar cementum',
      'Interglobular prism core',
    ],
    correctLabel: 'Tertiary (reactionary / reparative) dentin',
    explanation:
      'Tertiary dentin forms locally underneath areas of irritation (attrition, caries, trauma) to wall off bacterial toxins from the pulp.',
  },
  {
    id: 'edp-10',
    badge: 'TAP THE PORTAL',
    prompt: 'Tap the apical neurovascular entry point where arterioles and sensory nerves enter the tooth.',
    hint: 'Look at the red/blue vessels emerging at the very tips of the tooth roots.',
    kind: 'layer-pick',
    targetLayer: 'apex',
    correctLabel: 'Apical Vessels & Foramen',
    explanation:
      'Blood vessels and nerves enter through the apical foramen; preserving this region or stopping files cleanly at the apical constriction is essential.',
  },
];

export function EnamelDentinPulpGame({ onExit }: { onExit: () => void }) {
  const [viewMode, setViewMode] = useState<ExplorerViewMode>('challenge');
  const [roundSeed, setRoundSeed] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [enamelPeelOpacity, setEnamelPeelOpacity] = useState(100);
  const [hoveredLayer, setHoveredLayer] = useState<TissueId | null>(null);
  const [sandboxLayer, setSandboxLayer] = useState<TissueId>('enamel');

  const deck = useMemo(() => {
    const list = [...EXPLORER_QUESTIONS];
    let s = roundSeed + 7;
    for (let i = list.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [roundSeed]);

  const currentQuestion = deck[questionIndex] ?? deck[0];

  const activeInspectorLayer: TissueId =
    viewMode === 'sandbox'
      ? hoveredLayer ?? sandboxLayer
      : hoveredLayer ??
        (selectedAnswer !== null && currentQuestion.targetLayer
          ? currentQuestion.targetLayer
          : 'dentin');

  const activeProfile = TISSUE_PROFILES[activeInspectorLayer];

  const resetChallenge = () => {
    setViewMode('challenge');
    setRoundSeed((r) => r + 1);
    setQuestionIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setSelectedAnswer(null);
    setShowHint(false);
    setCompleted(false);
    setEnamelPeelOpacity(100);
  };

  const handleLayerClick = (layerId: TissueId) => {
    if (viewMode === 'sandbox') {
      setSandboxLayer(layerId);
      return;
    }

    if (selectedAnswer !== null || currentQuestion.kind !== 'layer-pick') {
      return;
    }

    const pickedName = TISSUE_PROFILES[layerId].name;
    setSelectedAnswer(layerId);
    if (layerId === currentQuestion.targetLayer) {
      const nextStreak = streak + 1;
      setScore((p) => p + 15 + Math.min(20, (nextStreak - 1) * 5));
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
    void pickedName;
  };

  const handleOptionPick = (opt: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(opt);
    if (opt === currentQuestion.correctLabel) {
      const nextStreak = streak + 1;
      setScore((p) => p + 10 + Math.min(20, (nextStreak - 1) * 5));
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
  };

  const isAnswerCorrect =
    currentQuestion.kind === 'layer-pick'
      ? selectedAnswer === currentQuestion.targetLayer
      : selectedAnswer === currentQuestion.correctLabel;

  const getLayerVisualProps = (layerId: TissueId) => {
    const isHovered = hoveredLayer === layerId;
    const isTarget =
      viewMode === 'challenge' &&
      selectedAnswer !== null &&
      currentQuestion.targetLayer === layerId;
    const isWrongPick =
      viewMode === 'challenge' &&
      selectedAnswer === layerId &&
      currentQuestion.targetLayer !== layerId;
    const isSandboxSelected = viewMode === 'sandbox' && sandboxLayer === layerId;

    if (isTarget) return { ringStroke: '#059669', ringWidth: 3.4, opacity: 1 };
    if (isWrongPick) return { ringStroke: '#DC2626', ringWidth: 3.4, opacity: 1 };
    if (isSandboxSelected) return { ringStroke: '#0284C7', ringWidth: 3.2, opacity: 1 };
    if (isHovered) return { ringStroke: '#0284C7', ringWidth: 2.8, opacity: 1 };
    return { ringStroke: undefined, ringWidth: undefined, opacity: 1 };
  };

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
        {/* Header Bar */}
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
              <span>Enamel, Dentin &amp; Pulp Explorer</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('challenge')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                viewMode === 'challenge'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              10-Round Challenge
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sandbox')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                viewMode === 'sandbox'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              Histology Sandbox
            </button>
          </div>
        </div>

        {/* HUD Bar */}
        {viewMode === 'challenge' && (
          <div className="rounded-2xl bg-white border border-neutral-200 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5">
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
                <span className="text-sm font-bold text-amber-600 tabular-nums">{streak}x</span>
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
        )}

        {viewMode === 'challenge' && completed ? (
          <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-8 sm:p-12 text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
              Explorer Challenge Complete
            </span>
            <h2
              className="mt-4 text-3xl sm:text-4xl font-bold text-neutral-950"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Histology Score: {score} pts
            </h2>
            <p className="mt-3 text-sm text-neutral-600">
              You mastered {correctCount} of {deck.length} tissue identification and oral histology challenges (best streak {bestStreak}x).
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
                onClick={resetChallenge}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sandbox')}
                className="px-5 py-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-sm font-semibold text-neutral-800 transition-colors"
              >
                Explore Tissues
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 items-start">
            {/* Left Stage: Interactive Layered Molar Cross-Section */}
            <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Interactive Tissue Cross-Section
                  </span>
                  <p className="text-xs text-neutral-500">
                    {viewMode === 'sandbox'
                      ? 'Click any tissue layer to inspect histology & mineral ratio'
                      : currentQuestion.kind === 'layer-pick'
                        ? 'Click directly on the matching tissue layer inside the tooth'
                        : 'Inspect the molar cross-section layers below'}
                  </p>
                </div>

                {hoveredLayer && (
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-800">
                    {viewMode === 'challenge' && currentQuestion.kind === 'layer-pick' && selectedAnswer === null
                      ? 'Clickable Layer'
                      : TISSUE_PROFILES[hoveredLayer].name}
                  </span>
                )}
              </div>

              {/* Interactive Stratified Tooth SVG */}
              <div className="rounded-2xl border border-[#0284C7]/35 bg-white p-2 flex items-center justify-center">
                <svg
                  viewBox="180 40 320 355"
                  className="w-full h-auto max-h-[340px] select-none"
                  role="img"
                  aria-label="Interactive Enamel, Dentin, Cementum and Pulp cross-section diagram"
                >
                  {/* Reference Rings */}
                  <circle cx="340" cy="206" r="144" fill="none" stroke="#EAF2FA" strokeWidth="1.5" />
                  <circle cx="340" cy="206" r="128" fill="none" stroke="#EAF2FA" strokeWidth="1.2" strokeDasharray="4 6" />

                  {/* 1. Gingiva Collar */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('gingiva')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('gingiva')}
                  >
                    <path
                      d="M 240 202 C 266 208 286 210 340 210 C 394 210 414 208 440 202 L 438 234 C 412 240 390 238 340 238 C 290 238 268 240 242 234 Z"
                      fill="#EFC7CC"
                      stroke={getLayerVisualProps('gingiva').ringStroke ?? '#D69CA3'}
                      strokeWidth={getLayerVisualProps('gingiva').ringWidth ?? 1.6}
                    />
                  </g>

                  {/* 2. Cementum Outer Root Coat */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('cementum')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('cementum')}
                  >
                    <path
                      d="M 272 204 C 276 238 280 286 290 332 C 296 355 305 362 313 356 C 322 348 326 306 330 276 C 334 254 337 250 340 250 C 343 250 346 254 350 276 C 354 306 358 348 367 356 C 375 362 384 355 390 332 C 400 286 404 238 408 204 L 400 206 C 396 240 392 284 383 326 C 378 345 373 349 369 345 C 362 337 357 294 352 268 C 347 246 344 242 340 242 C 336 242 333 246 328 268 C 323 294 318 337 311 345 C 307 349 302 345 297 326 C 288 284 284 240 280 206 Z"
                      fill="#D2DDD0"
                      stroke={getLayerVisualProps('cementum').ringStroke ?? '#859C82'}
                      strokeWidth={getLayerVisualProps('cementum').ringWidth ?? 2}
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* 3. Enamel Crown Shell (responds to peel opacity slider) */}
                  <g
                    className="cursor-pointer transition-opacity duration-200"
                    style={{ opacity: enamelPeelOpacity / 100 }}
                    onMouseEnter={() => setHoveredLayer('enamel')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('enamel')}
                  >
                    <path
                      d="M 272 204 C 254 176 248 134 252 102 C 256 72 278 58 304 60 C 321 62 332 70 340 74 C 348 70 359 62 376 60 C 402 58 424 72 428 102 C 432 134 426 176 408 204 L 402 206 C 416 176 420 136 416 104 C 413 80 395 69 374 71 C 358 72 347 80 340 84 C 333 80 322 72 306 71 C 285 69 267 80 264 104 C 260 136 264 176 278 206 Z"
                      fill="#FFFFFF"
                      stroke={getLayerVisualProps('enamel').ringStroke ?? '#6E92B2'}
                      strokeWidth={getLayerVisualProps('enamel').ringWidth ?? 2.4}
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* 4. Dentin Body */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('dentin')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('dentin')}
                  >
                    <path
                      d="M 278 205 C 264 175 260 136 264 104 C 267 80 285 69 306 71 C 322 72 333 80 340 84 C 347 80 358 72 374 71 C 395 69 413 80 416 104 C 420 136 416 175 402 205 C 397 238 392 284 383 326 C 378 345 373 349 369 345 C 362 337 357 294 352 268 C 347 246 344 242 340 242 C 336 242 333 246 328 268 C 323 294 318 337 311 345 C 307 349 302 345 297 326 C 288 284 283 238 278 205 Z"
                      fill="#E8CE96"
                      stroke={getLayerVisualProps('dentin').ringStroke ?? '#C5A66C'}
                      strokeWidth={getLayerVisualProps('dentin').ringWidth ?? 1.8}
                      strokeLinejoin="round"
                    />
                  </g>

                  {/* 5. Dentinoenamel Junction (DEJ clickable wavy border band) */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('dej')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('dej')}
                  >
                    <path
                      d="M 278 205 C 264 175 260 136 264 104 C 267 80 285 69 306 71 C 322 72 333 80 340 84 C 347 80 358 72 374 71 C 395 69 413 80 416 104 C 420 136 416 175 402 205"
                      fill="none"
                      stroke={getLayerVisualProps('dej').ringStroke ?? 'transparent'}
                      strokeWidth={getLayerVisualProps('dej').ringWidth ? 4.5 : 10}
                      strokeDasharray={getLayerVisualProps('dej').ringStroke ? '5 4' : undefined}
                      strokeLinecap="round"
                    />
                  </g>

                  {/* 6. Coronal Pulp Chamber */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('pulp')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('pulp')}
                  >
                    <path
                      d="M 340 124 C 331 112 314 106 303 114 C 292 122 293 144 303 166 C 312 186 318 204 322 222 L 358 222 C 362 204 368 186 377 166 C 387 144 388 122 377 114 C 366 106 349 112 340 124 Z"
                      fill="#CA6E77"
                      stroke={getLayerVisualProps('pulp').ringStroke ?? '#A84E57'}
                      strokeWidth={getLayerVisualProps('pulp').ringWidth ?? 1.4}
                    />
                  </g>

                  {/* 7. Root Canals */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('canal')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('canal')}
                  >
                    <path
                      d="M 322 214 C 320 240 310 292 303 342 C 302 347 306 348 308 343 C 316 296 326 248 335 224 C 338 218 342 218 345 224 C 354 248 364 296 372 343 C 374 348 378 347 377 342 C 370 292 360 240 358 214 Z"
                      fill="#CA6E77"
                      stroke={getLayerVisualProps('canal').ringStroke ?? 'none'}
                      strokeWidth={getLayerVisualProps('canal').ringWidth ?? 0}
                    />
                    <path
                      d="M 340 142 L 340 208 M 340 208 C 329 224 317 278 306 344 M 340 208 C 351 224 363 278 374 344"
                      fill="none"
                      stroke="#8F3C46"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* 8. Apical Vessels & Foramen */}
                  <g
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredLayer('apex')}
                    onMouseLeave={() => setHoveredLayer(null)}
                    onClick={() => handleLayerClick('apex')}
                  >
                    <circle
                      cx="306"
                      cy="362"
                      r="20"
                      fill="transparent"
                      stroke={getLayerVisualProps('apex').ringStroke ?? 'none'}
                      strokeWidth={getLayerVisualProps('apex').ringWidth ?? 0}
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx="374"
                      cy="362"
                      r="20"
                      fill="transparent"
                      stroke={getLayerVisualProps('apex').ringStroke ?? 'none'}
                      strokeWidth={getLayerVisualProps('apex').ringWidth ?? 0}
                      strokeDasharray="3 3"
                    />
                    <path d="M 304 346 C 300 364 292 376 280 384" fill="none" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M 307 346 C 305 365 299 378 292 387" fill="none" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M 310 345 C 311 364 308 378 304 388" fill="none" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M 372 346 C 374 364 380 377 390 385" fill="none" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M 375 346 C 378 364 385 376 398 384" fill="none" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M 378 344 C 383 360 392 372 405 380" fill="none" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
                  </g>

                  {/* Visual Clinical Lesion Overlays when relevant */}
                  {viewMode === 'challenge' && currentQuestion.highlightOverlay === 'caries-dentin' && (
                    <path
                      d="M 340 74 C 334 86 320 96 312 100 C 325 104 355 104 368 100 C 360 96 346 86 340 74 Z"
                      fill="#78350F"
                      fillOpacity="0.65"
                      className="pointer-events-none"
                    />
                  )}

                  {viewMode === 'challenge' && currentQuestion.highlightOverlay === 'sensitivity-cervical' && (
                    <g className="pointer-events-none">
                      <path
                        d="M 262 190 Q 272 184 276 196 Q 270 206 260 200 Z"
                        fill="#0284C7"
                        fillOpacity="0.55"
                      />
                      <path
                        d="M 244 195 L 258 195"
                        stroke="#0284C7"
                        strokeWidth="2.2"
                        strokeDasharray="3 2"
                      />
                    </g>
                  )}

                  {viewMode === 'challenge' && currentQuestion.highlightOverlay === 'pulp-flare' && (
                    <circle
                      cx="340"
                      cy="154"
                      r="16"
                      fill="#EF4444"
                      fillOpacity="0.28"
                      stroke="#DC2626"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                      className="pointer-events-none"
                    />
                  )}
                </svg>
              </div>

              {/* Layer Cutaway Slider */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-4">
                <span className="text-xs font-semibold text-neutral-700 shrink-0">
                  Outer Enamel Opacity
                </span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={enamelPeelOpacity}
                  onChange={(e) => setEnamelPeelOpacity(Number(e.target.value))}
                  aria-label="Adjust enamel layer opacity"
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <span className="text-xs font-bold text-blue-700 tabular-nums w-9 text-right">
                  {enamelPeelOpacity}%
                </span>
              </div>
            </div>

            {/* Right Panel: Active Challenge Question OR Histology Sandbox Inspector */}
            {viewMode === 'sandbox' ? (
              <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    {activeProfile.badge}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(TISSUE_PROFILES) as TissueId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSandboxLayer(id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                          sandboxLayer === id
                            ? 'bg-neutral-900 border-neutral-900 text-white'
                            : 'bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        {id === 'dej' ? 'DEJ' : TISSUE_PROFILES[id].name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h2
                    className="text-3xl font-bold text-neutral-950"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    {activeProfile.name}
                  </h2>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    {activeProfile.summary}
                  </p>
                </div>

                {/* Composition Bar Chart */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Tissue Composition (% by weight)
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div>
                      <div className="flex justify-between font-semibold text-neutral-700 mb-1">
                        <span>Inorganic Mineral (Hydroxyapatite)</span>
                        <span className="tabular-nums">{activeProfile.inorganicPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
                        <div
                          style={{ width: `${activeProfile.inorganicPct}%` }}
                          className="h-full bg-blue-600 rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between font-semibold text-neutral-700 mb-1">
                        <span>Organic Matrix &amp; Cells</span>
                        <span className="tabular-nums">{activeProfile.organicPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
                        <div
                          style={{ width: `${activeProfile.organicPct}%` }}
                          className="h-full bg-amber-500 rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between font-semibold text-neutral-700 mb-1">
                        <span>Water</span>
                        <span className="tabular-nums">{activeProfile.waterPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
                        <div
                          style={{ width: `${activeProfile.waterPct}%` }}
                          className="h-full bg-sky-400 rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-neutral-200 p-3.5">
                    <span className="block font-bold uppercase tracking-wider text-neutral-400 mb-1">
                      Embryonic Origin
                    </span>
                    <span className="font-semibold text-neutral-800">{activeProfile.origin}</span>
                  </div>
                  <div className="rounded-xl border border-neutral-200 p-3.5">
                    <span className="block font-bold uppercase tracking-wider text-neutral-400 mb-1">
                      Key Cells
                    </span>
                    <span className="font-semibold text-neutral-800">{activeProfile.cellType}</span>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-neutral-700">
                  <div>
                    <span className="font-bold text-neutral-900">Microstructure: </span>
                    {activeProfile.microFeature}
                  </div>
                  <div className="border-l-4 border-blue-600 bg-blue-50/60 rounded-r-xl px-4 py-3 text-neutral-800">
                    <span className="font-bold text-blue-900">Clinical Relevance: </span>
                    {activeProfile.clinicalNote}
                  </div>
                </div>
              </div>
            ) : (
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

                {currentQuestion.kind === 'layer-pick' ? (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-dashed border-blue-300 bg-blue-50/40 p-4 text-xs sm:text-sm text-blue-900">
                      Click the target layer directly on the tooth diagram on the left—or tap a tissue chip below:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(TISSUE_PROFILES) as TissueId[]).map((id) => {
                        const isPicked = selectedAnswer === id;
                        const isTarget = currentQuestion.targetLayer === id;
                        let cls =
                          'border-neutral-200 bg-white hover:border-blue-400 hover:bg-blue-50 text-neutral-800';
                        if (selectedAnswer !== null) {
                          if (isTarget) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                          else if (isPicked) cls = 'border-red-400 bg-red-50 text-red-900';
                          else cls = 'border-neutral-200 bg-neutral-50 text-neutral-400';
                        }
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={selectedAnswer !== null}
                            onClick={() => handleLayerClick(id)}
                            className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${cls}`}
                          >
                            {TISSUE_PROFILES[id].name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    {currentQuestion.options?.map((opt, idx) => {
                      const isPicked = selectedAnswer === opt;
                      const isRight = opt === currentQuestion.correctLabel;
                      let cls =
                        'border-neutral-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-neutral-900';
                      if (selectedAnswer !== null) {
                        if (isRight) cls = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                        else if (isPicked) cls = 'border-red-400 bg-red-50 text-red-900';
                        else cls = 'border-neutral-200 bg-neutral-50/50 text-neutral-400';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={selectedAnswer !== null}
                          onClick={() => handleOptionPick(opt)}
                          className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-colors ${cls}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-md border border-current/25 flex items-center justify-center text-xs font-bold shrink-0">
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

                {selectedAnswer !== null && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isAnswerCorrect
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-red-50/70 border-red-200'
                    }`}
                  >
                    <span
                      className={`block text-xs font-bold uppercase tracking-wider ${
                        isAnswerCorrect ? 'text-emerald-800' : 'text-red-800'
                      }`}
                    >
                      {isAnswerCorrect
                        ? 'Correct!'
                        : `Not quite — Answer: ${currentQuestion.correctLabel}`}
                    </span>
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default EnamelDentinPulpGame;
