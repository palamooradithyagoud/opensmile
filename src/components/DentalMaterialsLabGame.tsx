import { useEffect, useMemo, useState } from 'react';
import { MATERIAL_SLIDES, type MaterialId } from './DentalMaterialsAnimation';

type LabMode = 'challenge' | 'sandbox';
type QuestionKind = 'material-pick' | 'mix-ratio' | 'light-cure' | 'options';

interface MixRatioConfig {
  powderLabel: string;
  targetMinMl: number;
  targetMaxMl: number;
  defaultMl: number;
  sliderMin: number;
  sliderMax: number;
  idealSpeed: 'steady' | 'rapid';
  speedLabelA: string;
  speedLabelB: string;
}

interface LightCureConfig {
  idealThickness: '2mm' | '5mm';
  targetMinSec: number;
  targetMaxSec: number;
}

interface MaterialsLabQuestion {
  id: string;
  badge: string;
  prompt: string;
  hint: string;
  kind: QuestionKind;
  targetMaterial?: MaterialId;
  mixConfig?: MixRatioConfig;
  cureConfig?: LightCureConfig;
  options?: string[];
  correctLabel: string;
  explanation: string;
}

interface MaterialBenchSpec {
  id: MaterialId;
  name: string;
  classification: string;
  reaction: string;
  strengthPct: number;
  stabilityPct: number;
  aestheticsPct: number;
  workingTime: string;
  handlingRule: string;
}

const MATERIAL_BENCH_SPECS: Record<MaterialId, MaterialBenchSpec> = {
  gypsum: {
    id: 'gypsum',
    name: 'Gypsum Products',
    classification: 'ADA Spec #25 (Types I–V: Plaster, Dental Stone, Die Stone)',
    reaction: 'Calcium sulfate hemihydrate + H₂O → Dihydrate crystals + Heat (exothermic)',
    strengthPct: 74,
    stabilityPct: 92,
    aestheticsPct: 20,
    workingTime: '3–5 min initial set',
    handlingRule:
      'Lower W:P ratio (Type IV die stone ~22 ml/100g) yields denser orthorhombic crystals and highest compressive strength.',
  },
  impression: {
    id: 'impression',
    name: 'Impression Materials',
    classification: 'Elastomers (PVS, Polyether) & Hydrocolloids (Alginate, Agar)',
    reaction: 'Irreversible chelation gelation (alginate) or addition cross-linking (PVS)',
    strengthPct: 58,
    stabilityPct: 86,
    aestheticsPct: 30,
    workingTime: '2–4 min before snap removal',
    handlingRule:
      'Cast alginate immediately to avoid dimensional distortion from syneresis (water loss) or imbibition (swelling).',
  },
  wax: {
    id: 'wax',
    name: 'Dental Waxes',
    classification: 'Pattern (Inlay/Casting), Processing (Baseplate/Boxing) & Impression Waxes',
    reaction: 'Thermoplastic physical phase melt (hydrocarbon & ester blends) — no chemical set',
    strengthPct: 28,
    stabilityPct: 45,
    aestheticsPct: 40,
    workingTime: 'Softened at 50–55°C',
    handlingRule:
      'Invest wax patterns promptly and store cool to prevent elastic recovery warping from residual internal stress.',
  },
  cement: {
    id: 'cement',
    name: 'Dental Cements',
    classification: 'GIC, Zinc Phosphate, Zinc Oxide Eugenol (ZOE), Resin-Modified GIC',
    reaction: 'Acid-base ionic salt cross-linking releasing fluoride ions (GIC)',
    strengthPct: 72,
    stabilityPct: 84,
    aestheticsPct: 62,
    workingTime: '2–3.5 min working window',
    handlingRule:
      'Mix zinc phosphate incrementally on a chilled glass slab to dissipate exothermic heat and extend working time.',
  },
  composite: {
    id: 'composite',
    name: 'Composite Resins',
    classification: 'Nanohybrid, Microhybrid, Flowable & Bulk-Fill Dimethacrylate Resins',
    reaction: 'Blue LED (460–470 nm) camphorquinone free-radical addition polymerization',
    strengthPct: 90,
    stabilityPct: 88,
    aestheticsPct: 94,
    workingTime: 'Command set on light cure',
    handlingRule:
      'Place conventional composite in ≤2 mm increments to reduce C-factor polymerization shrinkage and guarantee deep curing.',
  },
  ceramic: {
    id: 'ceramic',
    name: 'Dental Ceramics',
    classification: 'Feldspathic Porcelain, Lithium Disilicate (Glass) & Monolithic Zirconia',
    reaction: 'High-temperature firing/sintering forming vitreous crystalline networks',
    strengthPct: 96,
    stabilityPct: 98,
    aestheticsPct: 98,
    workingTime: 'Lab milled / sintered crown',
    handlingRule:
      'Etch glass-ceramic intaglio with hydrofluoric acid + silane primer; air-abrade zirconia with alumina before bonding.',
  },
};

const LAB_QUESTIONS: MaterialsLabQuestion[] = [
  {
    id: 'lab-mix-type4',
    badge: 'PROPORTIONING BENCH',
    prompt: 'Dial the Water : Powder ratio for Type IV High-Strength Die Stone (per 100g powder) before pouring the master crown die:',
    hint: 'Die stone needs dense α-hemihydrate packing — roughly half as much water as plaster (~20–24 ml / 100g).',
    kind: 'mix-ratio',
    mixConfig: {
      powderLabel: '100g Type IV Die Stone Powder',
      targetMinMl: 20,
      targetMaxMl: 24,
      defaultMl: 36,
      sliderMin: 14,
      sliderMax: 54,
      idealSpeed: 'steady',
      speedLabelA: 'Steady Vacuum Mix',
      speedLabelB: 'Over-Whip Fast',
    },
    correctLabel: '20–24 ml water with steady vacuum mix',
    explanation:
      'Type IV die stone requires a low W:P ratio (0.20–0.24) and steady vacuum spatulation to prevent air voids while maximizing compressive strength.',
  },
  {
    id: 'lab-pick-impression',
    badge: 'CASE TRAY PICK',
    prompt: 'A patient needs an accurate full-arch diagnostic cast before crown prep. Pick the material station needed to capture the oral arch:',
    hint: 'Look for the U-shaped perforated tray holding elastic material.',
    kind: 'material-pick',
    targetMaterial: 'impression',
    correctLabel: 'Impression material',
    explanation:
      'Alginate or elastomer impression material seated in a stock or custom tray records hard and soft tissue undercuts accurately for study cast pouring.',
  },
  {
    id: 'lab-cure-composite',
    badge: 'LED CURING STATION',
    prompt: 'Polymerize an occlusal Class I nanohybrid composite increment safely with zero unpolymerized floor:',
    hint: 'Keep layer depth ≤ 2 mm so 460 nm blue light penetrates cleanly for ~18–22 seconds.',
    kind: 'light-cure',
    cureConfig: {
      idealThickness: '2mm',
      targetMinSec: 16,
      targetMaxSec: 22,
    },
    correctLabel: '2 mm increment cured 16–22 seconds',
    explanation:
      'Conventional composites must be placed in ≤2 mm layers and light-cured 16–22 s at ~460 nm so camphorquinone initiates complete cross-linking.',
  },
  {
    id: 'lab-pick-cement',
    badge: 'CASE TRAY PICK',
    prompt: 'Which bench material mixes powder + polyacrylic liquid to release continuous fluoride ions beneath a molar crown or orthodontic band?',
    hint: 'Choose the bottle-and-vial liquid/powder pair.',
    kind: 'material-pick',
    targetMaterial: 'cement',
    correctLabel: 'Dental cement',
    explanation:
      'Glass ionomer dental cement bonds chemically via calcium chelation to enamel/dentin while sustaining anticariogenic fluoride release.',
  },
  {
    id: 'lab-alginate-distortion',
    badge: 'HYDROCOLLOID PHYSICS',
    prompt: 'An alginate impression left uncovered on a dry lab counter shrinks within 30 minutes because water exudes onto its surface. What is this called?',
    hint: 'Loss of gel exudate shrinks hydrocolloid ("syn-"); absorbing extra water swells it ("imbib-").',
    kind: 'options',
    options: [
      'Syneresis',
      'Imbibition',
      'Hygroscopic expansion',
      'Passivation',
    ],
    correctLabel: 'Syneresis',
    explanation:
      'Syneresis is exudation of fluid with gel contraction when alginate dries in air; imbibition is water uptake and swelling when soaked.',
  },
  {
    id: 'lab-mix-plaster',
    badge: 'PROPORTIONING BENCH',
    prompt: 'Adjust the Water : Powder ratio to pour a fast Type II Model Plaster study base (per 100g powder):',
    hint: 'Spongy irregular β-hemihydrate crystals require much more water (~45–50 ml / 100g).',
    kind: 'mix-ratio',
    mixConfig: {
      powderLabel: '100g Type II Model Plaster',
      targetMinMl: 45,
      targetMaxMl: 50,
      defaultMl: 28,
      sliderMin: 18,
      sliderMax: 60,
      idealSpeed: 'steady',
      speedLabelA: 'Smooth Folding Spatulation',
      speedLabelB: 'Violent Air Whip',
    },
    correctLabel: '45–50 ml water with smooth spatulation',
    explanation:
      'Porous β-hemihydrate plaster particles need 45–50 ml water per 100g powder for workable viscosity and uniform pouring.',
  },
  {
    id: 'lab-pick-wax',
    badge: 'CASE TRAY PICK',
    prompt: 'Which thermoplastic sheet material is warmed in lab to build occlusal rims and cast patterns before investing?',
    hint: 'Pick the stacked pink wafer blocks on the tray.',
    kind: 'material-pick',
    targetMaterial: 'wax',
    correctLabel: 'Dental wax',
    explanation:
      'Modelling/baseplate and inlay waxes record jaw relation bite rims and burn out cleanly without residue during lost-wax alloy casting.',
  },
  {
    id: 'lab-zoe-inhibit',
    badge: 'CHEMICAL COMPATIBILITY',
    prompt: 'Why should Zinc Oxide Eugenol (ZOE) temporary cement or liner NOT be placed directly underneath a methacrylate composite restoration?',
    hint: 'Phenolic eugenol scavenges free radicals needed for light curing.',
    kind: 'options',
    options: [
      'Eugenol inhibits free-radical polymerization and softens the resin',
      'Eugenol dissolves enamel prisms instantly on contact',
      'ZOE turns blue when exposed to visible curing light',
      'ZOE causes immediate pulpal necrosis even in shallow cavities',
    ],
    correctLabel: 'Eugenol inhibits free-radical polymerization and softens the resin',
    explanation:
      'Phenolic groups in eugenol quench camphorquinone-generated free radicals, leaving resin uncured and weakening bond strength.',
  },
  {
    id: 'lab-pick-ceramic',
    badge: 'CASE TRAY PICK',
    prompt: 'Select the biocompatible fired restoration material delivering lifelike enamel translucency and high wear resistance for an anterior crown:',
    hint: 'Choose the pearlescent porcelain crown specimen.',
    kind: 'material-pick',
    targetMaterial: 'ceramic',
    correctLabel: 'Dental ceramic',
    explanation:
      'Lithium disilicate and feldspathic dental ceramics match natural enamel optical translucency and stain resistance.',
  },
  {
    id: 'lab-pick-gypsum',
    badge: 'CASE TRAY PICK',
    prompt: 'Which powdered calcium sulfate hemihydrate material is mixed inside a flexible rubber bowl to fabricate hard working casts?',
    hint: 'Look at the conical white powder inside the blue mixing bowl.',
    kind: 'material-pick',
    targetMaterial: 'gypsum',
    correctLabel: 'Gypsum',
    explanation:
      'Gypsum hemihydrate reacts exothermically with water to recrystallize into rigid dihydrate diagnostic and working casts.',
  },
];

export function DentalMaterialsLabGame({ onExit }: { onExit: () => void }) {
  const [mode, setMode] = useState<LabMode>('challenge');
  const [roundSeed, setRoundSeed] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [outcomeOk, setOutcomeOk] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [completed, setCompleted] = useState(false);

  // Proportioning Bench state
  const [waterMl, setWaterMl] = useState(36);
  const [mixSpeed, setMixSpeed] = useState<'steady' | 'rapid'>('steady');

  // Light-Cure Bench state
  const [incrementDepth, setIncrementDepth] = useState<'2mm' | '5mm'>('2mm');
  const [cureTimerSec, setCureTimerSec] = useState(0);
  const [curingActive, setCuringActive] = useState(false);

  // Sandbox inspection state
  const [sandboxMaterial, setSandboxMaterial] = useState<MaterialId>('gypsum');

  const deck = useMemo(() => {
    const list = [...LAB_QUESTIONS];
    let s = roundSeed + 13;
    for (let i = list.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [roundSeed]);

  const currentQuestion = deck[questionIndex] ?? deck[0];

  // Sync Mix bench defaults whenever question switches
  useEffect(() => {
    if (currentQuestion.kind === 'mix-ratio' && currentQuestion.mixConfig) {
      setWaterMl(currentQuestion.mixConfig.defaultMl);
      setMixSpeed('steady');
    }
    if (currentQuestion.kind === 'light-cure') {
      setIncrementDepth('2mm');
      setCureTimerSec(0);
      setCuringActive(false);
    }
  }, [currentQuestion]);

  // Live LED Cure timer tick
  useEffect(() => {
    if (!curingActive) return;
    const id = window.setInterval(() => {
      setCureTimerSec((prev) => {
        if (prev >= 30) {
          setCuringActive(false);
          return 30;
        }
        return prev + 1;
      });
    }, 350); // accelerated smooth lab simulation speed (~0.35s per simulated second)
    return () => window.clearInterval(id);
  }, [curingActive]);

  const resetChallenge = () => {
    setMode('challenge');
    setRoundSeed((r) => r + 1);
    setQuestionIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setSelectedAnswer(null);
    setOutcomeOk(false);
    setShowHint(false);
    setCompleted(false);
  };

  const awardResult = (isCorrect: boolean, label: string, ptsBase: number) => {
    setSelectedAnswer(label);
    setOutcomeOk(isCorrect);
    if (isCorrect) {
      const nextStreak = streak + 1;
      setScore((p) => p + ptsBase + Math.min(20, (nextStreak - 1) * 5));
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
    } else {
      setStreak(0);
    }
  };

  const handleMaterialPick = (id: MaterialId) => {
    if (selectedAnswer !== null || currentQuestion.kind !== 'material-pick') return;
    awardResult(id === currentQuestion.targetMaterial, id, 15);
  };

  const handleMixSubmit = () => {
    if (selectedAnswer !== null || !currentQuestion.mixConfig) return;
    const { targetMinMl, targetMaxMl, idealSpeed } = currentQuestion.mixConfig;
    const ratioOk = waterMl >= targetMinMl && waterMl <= targetMaxMl;
    const speedOk = mixSpeed === idealSpeed;
    const isOk = ratioOk && speedOk;
    awardResult(isOk, `${waterMl}ml (${mixSpeed})`, 20);
  };

  const handleLightCureSubmit = () => {
    if (selectedAnswer !== null || !currentQuestion.cureConfig) return;
    setCuringActive(false);
    const { idealThickness, targetMinSec, targetMaxSec } = currentQuestion.cureConfig;
    const depthOk = incrementDepth === idealThickness;
    const timeOk = cureTimerSec >= targetMinSec && cureTimerSec <= targetMaxSec;
    awardResult(depthOk && timeOk, `${incrementDepth} · ${cureTimerSec}s`, 20);
  };

  const handleOptionPick = (opt: string) => {
    if (selectedAnswer !== null) return;
    awardResult(opt === currentQuestion.correctLabel, opt, 10);
  };

  const handleNext = () => {
    if (questionIndex + 1 >= deck.length) {
      setCompleted(true);
      return;
    }
    setQuestionIndex((i) => i + 1);
    setSelectedAnswer(null);
    setOutcomeOk(false);
    setShowHint(false);
  };

  const activeMixConsistency = (() => {
    if (!currentQuestion.mixConfig) return { label: 'Balanced', color: 'text-blue-700', fill: '#E8E3D5' };
    const { targetMinMl, targetMaxMl } = currentQuestion.mixConfig;
    if (waterMl < targetMinMl) {
      return { label: 'Too Thick / Crumbly Dry', color: 'text-amber-700', fill: '#EFECE3' };
    }
    if (waterMl > targetMaxMl) {
      return { label: 'Too Runny / Weak Porous Mix', color: 'text-red-700', fill: '#FAF9F4' };
    }
    return { label: 'Optimal Smooth Creamy Mix', color: 'text-emerald-700', fill: '#F5F1E4' };
  })();

  const activeSandboxSpec = MATERIAL_BENCH_SPECS[sandboxMaterial];
  const activeSandboxSlide = MATERIAL_SLIDES.find((s) => s.id === sandboxMaterial) ?? MATERIAL_SLIDES[0];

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
        {/* Top Breadcrumb + Mode Tabs */}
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
              <span>Dental Materials Lab</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('challenge')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                mode === 'challenge'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              Bench Challenge
            </button>
            <button
              type="button"
              onClick={() => setMode('sandbox')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                mode === 'sandbox'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              Materials Workbench
            </button>
          </div>
        </div>

        {/* Score HUD Strip */}
        {mode === 'challenge' && (
          <div className="rounded-2xl bg-white border border-neutral-200 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  STATION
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

        {mode === 'sandbox' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 items-start">
            {/* Left: 6 Illustrated Material Tray Cards */}
            <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-5 space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Laboratory Material Trays
                </span>
                <p className="text-xs text-neutral-500">
                  Select any dental material to inspect composition, physical properties &amp; mixing rules
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {MATERIAL_SLIDES.map((item) => {
                  const isActive = sandboxMaterial === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSandboxMaterial(item.id)}
                      className={`rounded-2xl border p-3 flex flex-col items-center justify-center transition-all ${
                        isActive
                          ? 'border-[#0284C7] bg-sky-50/40 ring-2 ring-[#0284C7]/20'
                          : 'border-neutral-200 bg-white hover:border-blue-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="w-full h-[96px] flex items-center justify-center">
                        {item.renderArtwork()}
                      </div>
                      <span className="mt-1.5 text-xs font-bold text-[#1E4368] text-center">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Property Gauges & Lab Rules */}
            <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    Material Specification
                  </span>
                  <h2
                    className="mt-3 text-3xl font-bold text-neutral-950"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    {activeSandboxSpec.name}
                  </h2>
                </div>
                <div className="w-20 h-16 shrink-0">{activeSandboxSlide.renderArtwork()}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
                  <span className="block font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Classification
                  </span>
                  <span className="font-semibold text-neutral-800">{activeSandboxSpec.classification}</span>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
                  <span className="block font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Working Time
                  </span>
                  <span className="font-semibold text-neutral-800">{activeSandboxSpec.workingTime}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-2.5 text-xs">
                <h3 className="font-bold uppercase tracking-wider text-neutral-500">
                  Biomaterial Performance Profile
                </h3>
                {[
                  { label: 'Compressive Strength', val: activeSandboxSpec.strengthPct, color: 'bg-blue-600' },
                  { label: 'Dimensional Stability', val: activeSandboxSpec.stabilityPct, color: 'bg-emerald-600' },
                  { label: 'Natural Aesthetics', val: activeSandboxSpec.aestheticsPct, color: 'bg-amber-500' },
                ].map((metric) => (
                  <div key={metric.label}>
                    <div className="flex justify-between font-semibold text-neutral-700 mb-1">
                      <span>{metric.label}</span>
                      <span className="tabular-nums">{metric.val}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        style={{ width: `${metric.val}%` }}
                        className={`h-full rounded-full ${metric.color} transition-all duration-300`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 text-sm text-neutral-700">
                <div>
                  <span className="font-bold text-neutral-900">Setting Mechanism: </span>
                  {activeSandboxSpec.reaction}
                </div>
                <div className="border-l-4 border-blue-600 bg-blue-50/70 rounded-r-xl px-4 py-3 text-neutral-800">
                  <span className="font-bold text-blue-900">Bench Handling Rule: </span>
                  {activeSandboxSpec.handlingRule}
                </div>
              </div>
            </div>
          </div>
        ) : completed ? (
          <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-8 sm:p-12 text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
              Lab Evaluation Complete
            </span>
            <h2
              className="mt-4 text-3xl sm:text-4xl font-bold text-neutral-950"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Materials Lab Score: {score} pts
            </h2>
            <p className="mt-3 text-sm text-neutral-600">
              You passed {correctCount} of {deck.length} clinical mixing, curing, and material selection stations (best streak {bestStreak}x).
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 max-w-md mx-auto">
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Accuracy</span>
                <span className="text-lg font-bold text-neutral-900 tabular-nums">
                  {Math.round((correctCount / deck.length) * 100)}%
                </span>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <span className="block text-[10px] font-bold uppercase text-neutral-400">Passed</span>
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
                Restart Lab Bench
              </button>
              <button
                type="button"
                onClick={() => setMode('sandbox')}
                className="px-5 py-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-sm font-semibold text-neutral-800 transition-colors"
              >
                Open Materials Workbench
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border border-neutral-200 shadow-sm p-6 sm:p-10 space-y-6 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                {currentQuestion.badge}
              </span>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="text-xs font-semibold text-neutral-500 hover:text-blue-700 transition-colors"
              >
                {showHint ? 'Hide Lab Hint' : 'Show Lab Hint'}
              </button>
            </div>

            <h2
              className="text-2xl sm:text-3xl font-bold text-neutral-950 leading-snug"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              {currentQuestion.prompt}
            </h2>

            {showHint && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
                <span className="font-bold">Lab Hint: </span>
                {currentQuestion.hint}
              </div>
            )}

            {/* STATION TYPE 1: Interactive 6-Tray Material Picker */}
            {currentQuestion.kind === 'material-pick' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pt-1">
                {MATERIAL_SLIDES.map((item) => {
                  const isTarget = currentQuestion.targetMaterial === item.id;
                  const isPicked = selectedAnswer === item.id;
                  let cardCls =
                    'border-neutral-200 bg-white hover:border-blue-400 hover:bg-blue-50/35';

                  if (selectedAnswer !== null) {
                    if (isTarget) cardCls = 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20';
                    else if (isPicked) cardCls = 'border-red-400 bg-red-50/70';
                    else cardCls = 'border-neutral-200 bg-neutral-50/50 opacity-55';
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={selectedAnswer !== null}
                      onClick={() => handleMaterialPick(item.id)}
                      className={`rounded-2xl border p-3.5 flex flex-col items-center justify-center transition-all ${cardCls}`}
                    >
                      <div className="w-full h-[108px] flex items-center justify-center">
                        {item.renderArtwork()}
                      </div>
                      <span className="mt-1.5 text-xs sm:text-sm font-bold text-[#1E4368] text-center">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* STATION TYPE 2: Interactive Water:Powder Proportioning & Mixing Bowl Simulator */}
            {currentQuestion.kind === 'mix-ratio' && currentQuestion.mixConfig && (
              <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-6 items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                {/* Live Mixing Bowl Consistency SVG */}
                <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col items-center text-center">
                  <svg viewBox="0 0 200 135" className="w-full max-w-[180px]" aria-hidden="true">
                    <ellipse cx="100" cy="122" rx="52" ry="7" fill="#DCE9F5" />
                    <path
                      d="M 48 60 C 48 100 69 116 100 116 C 131 116 152 100 152 60 Z"
                      fill="#7D9FC1"
                      stroke="#4F7396"
                      strokeWidth="2.4"
                    />
                    <ellipse
                      cx="100"
                      cy="60"
                      rx="52"
                      ry="14"
                      fill="#E4EEF7"
                      stroke="#4F7396"
                      strokeWidth="2.2"
                    />
                    {/* Slurry Fill reflecting consistency */}
                    <ellipse
                      cx="100"
                      cy="62"
                      rx="44"
                      ry="10"
                      fill={activeMixConsistency.fill}
                      stroke="#D3CBB8"
                      strokeWidth="1.5"
                    />
                    {/* Spatula Blade */}
                    <path
                      d="M 105 62 L 146 20 L 154 27 L 112 66 Z"
                      fill="#94A3B8"
                      stroke="#475569"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span className="mt-2 text-xs font-bold text-neutral-900">
                    {currentQuestion.mixConfig.powderLabel}
                  </span>
                  <span className={`text-[11px] font-semibold mt-0.5 ${activeMixConsistency.color}`}>
                    {activeMixConsistency.label}
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                      <span>Water Volume (ml / 100g powder)</span>
                      <span className="text-sm font-bold text-blue-700 tabular-nums">
                        {waterMl} ml
                      </span>
                    </div>
                    <input
                      type="range"
                      disabled={selectedAnswer !== null}
                      min={currentQuestion.mixConfig.sliderMin}
                      max={currentQuestion.mixConfig.sliderMax}
                      value={waterMl}
                      onChange={(e) => setWaterMl(Number(e.target.value))}
                      aria-label="Adjust water volume in milliliters"
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-neutral-400 tabular-nums">
                      <span>{currentQuestion.mixConfig.sliderMin} ml (Dry)</span>
                      <span>{currentQuestion.mixConfig.sliderMax} ml (Runny)</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-neutral-700">
                      Spatulation Technique
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: 'steady', label: currentQuestion.mixConfig.speedLabelA },
                          { id: 'rapid', label: currentQuestion.mixConfig.speedLabelB },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedAnswer !== null}
                          onClick={() => setMixSpeed(opt.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                            mixSpeed === opt.id
                              ? 'bg-neutral-900 border-neutral-900 text-white'
                              : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedAnswer === null && (
                    <button
                      type="button"
                      onClick={handleMixSubmit}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-colors"
                    >
                      Pour &amp; Test Mix
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STATION TYPE 3: Interactive 460nm LED Light-Curing Bench */}
            {currentQuestion.kind === 'light-cure' && currentQuestion.cureConfig && (
              <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-6 items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                {/* Live Light Curing Chamber SVG */}
                <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col items-center text-center">
                  <svg viewBox="0 0 200 150" className="w-full max-w-[185px]" aria-hidden="true">
                    {/* Curing Wand Handle + Fiber Tip */}
                    <rect x="70" y="6" width="60" height="16" rx="4" fill="#1E293B" />
                    <path d="M 92 22 L 108 22 L 104 38 L 96 38 Z" fill="#64748B" />

                    {/* Blue 460nm Light Beam when Active */}
                    {curingActive && (
                      <polygon
                        points="94,38 106,38 130,86 70,86"
                        fill="#38BDF8"
                        fillOpacity="0.48"
                      />
                    )}

                    {/* Prepared Molar Cross-section Cavity */}
                    <path
                      d="M 52 96 C 48 80 58 70 74 72 L 76 88 L 124 88 L 126 72 C 142 70 152 80 148 96 L 140 132 C 134 140 122 138 116 120 C 110 108 90 108 84 120 C 78 138 66 140 60 132 Z"
                      fill="#FAF7EE"
                      stroke="#6E92B2"
                      strokeWidth="2.2"
                    />
                    {/* Composite Resin Increment Inside Cavity */}
                    <rect
                      x="76"
                      y={incrementDepth === '5mm' ? 76 : 80}
                      width="48"
                      height={incrementDepth === '5mm' ? 22 : 12}
                      rx="3"
                      fill={
                        cureTimerSec >= 16 && incrementDepth === '2mm' ? '#E6D4AA' : '#DFC28C'
                      }
                      stroke="#B89B67"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span className="mt-1 text-xs font-bold text-neutral-900">
                    460 nm Blue LED Curing Bench
                  </span>
                  <span className="text-[11px] font-semibold text-blue-700 tabular-nums mt-0.5">
                    Exposed: {cureTimerSec}s (Target 16–22s)
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-neutral-700">
                      1. Select Layer Increment Thickness
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          { id: '2mm', label: '2 mm Layered Increment' },
                          { id: '5mm', label: '5 mm Single Bulk Fill' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedAnswer !== null}
                          onClick={() => setIncrementDepth(opt.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                            incrementDepth === opt.id
                              ? 'bg-neutral-900 border-neutral-900 text-white'
                              : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-neutral-700">
                      <span>2. Polymerize With LED Wand</span>
                      <span className="tabular-nums text-blue-700">{cureTimerSec}s / 30s</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-neutral-200 overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, (cureTimerSec / 30) * 100)}%` }}
                        className="h-full rounded-full bg-blue-600 transition-all duration-200"
                      />
                    </div>
                  </div>

                  {selectedAnswer === null && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCuringActive((a) => !a)}
                        className={`px-4 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                          curingActive
                            ? 'bg-sky-100 border-sky-400 text-sky-900'
                            : 'bg-white border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                        }`}
                      >
                        {curingActive ? 'Stop LED Light' : 'Shine Blue LED Light'}
                      </button>

                      <button
                        type="button"
                        onClick={handleLightCureSubmit}
                        className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
                      >
                        Check Cure Quality
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STATION TYPE 4: Chemistry & Property Option Cards */}
            {currentQuestion.kind === 'options' && currentQuestion.options && (
              <div className="space-y-2.5 pt-1">
                {currentQuestion.options.map((opt, idx) => {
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
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left text-sm font-semibold transition-colors ${cls}`}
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

            {/* Evaluation Banner & Next Action */}
            {selectedAnswer !== null && (
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  outcomeOk ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/70 border-red-200'
                }`}
              >
                <span
                  className={`block text-xs font-bold uppercase tracking-wider ${
                    outcomeOk ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  {outcomeOk ? 'Lab Pass!' : `Review — Target: ${currentQuestion.correctLabel}`}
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
                      {questionIndex + 1 >= deck.length ? 'View Lab Report' : 'Next Station'}
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DentalMaterialsLabGame;
