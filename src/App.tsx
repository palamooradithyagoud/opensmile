import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DentalAnatomyAnimation } from './components/DentalAnatomyAnimation';
import { DentalMaterialsAnimation } from './components/DentalMaterialsAnimation';
import { ToothMorphologyGame } from './components/ToothMorphologyGame';
import { EnamelDentinPulpGame } from './components/EnamelDentinPulpGame';
import { DentalMaterialsLabGame } from './components/DentalMaterialsLabGame';
import {
  ChapterLearningView,
  type LearningSession,
  type LearningUnitEntry,
} from './components/ChapterLearningView';
import { SimPreview } from './pages/SimPreview';
import { DentalCanvas } from './components/sim';
import ClinicalHUD from './components/hud/ClinicalHUD';

const HERO_IMAGE = '/hero-tooth.jpg';

const section2Images = [
  { src: '/section2-card.png', alt: '3D dental education simulator' },
  { src: '/sim-crown.png', alt: 'Dental crown simulation' },
  { src: '/sim-whitening.png', alt: 'Teeth whitening simulation' },
  { src: '/sim-implant.png', alt: 'Dental implant simulation' },
];

const SECTION3_IMG1 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260624_115253_c19ab167-8dd5-48b4-967d-b9f0d9d6e8fb.png&w=1280&q=85';

const SECTION3_IMG2 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260624_115237_fc519057-6e87-4abf-999a-9610b8b085b4.png&w=1280&q=85';

const SECTION3_BEFORE = '/section3-before.jpg';
const SECTION3_AFTER = '/section3-after.jpg';

const featureBars = ['Advanced Dentistry', 'High Quality Resources', 'Best Dental Simulators'];

const services = [
  { name: 'Dental\nVeneers', num: '01', active: true },
  { name: 'Dental\nCrowns', num: '02', active: false },
  { name: 'Teeth\nWhitening', num: '03', active: false },
  { name: 'Dental\nImplants', num: null, active: false },
];

const navLinks = [
  { label: 'Home', targetId: 'home' },
  { label: 'Features', targetId: 'features' },
  { label: 'Pricing', targetId: 'pricing' },
];

interface MaskPosition {
  x: number;
  y: number;
  sw: number;
  sh: number;
}

const DEFAULT_POSITION: MaskPosition = { x: 0, y: 0, sw: 0, sh: 0 };

function getRelativeOffset(el: HTMLElement, container: HTMLElement): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let current: HTMLElement | null = el;

  while (current && current !== container) {
    x += current.offsetLeft;
    y += current.offsetTop;
    const parent = current.offsetParent as HTMLElement | null;
    if (!parent) break;
    if (parent === container) break;
    if (container.contains(parent)) {
      x += parent.clientLeft;
      y += parent.clientTop;
      current = parent;
    } else {
      if (parent === container.offsetParent) {
        x -= container.offsetLeft;
        y -= container.offsetTop;
      }
      break;
    }
  }

  return { x, y };
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

function useMaskPositions(
  sectionRef: React.RefObject<HTMLElement | null>,
  cardRefs: React.MutableRefObject<(HTMLDivElement | null)[]>,
): MaskPosition[] {
  const [positions, setPositions] = useState<MaskPosition[]>([]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const measure = () => {
      const sw = section.clientWidth;
      const sh = section.clientHeight;
      const next = cardRefs.current.map((card) => {
        if (!card) return { x: 0, y: 0, sw, sh };
        const { x, y } = getRelativeOffset(card, section);
        return { x, y, sw, sh };
      });
      setPositions(next);
    };

    measure();

    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(section);

    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [sectionRef, cardRefs]);

  return positions;
}

function useImageAspect(src: string): number {
  const [aspect, setAspect] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    const update = () => {
      if (!cancelled && img.naturalHeight > 0) {
        setAspect(img.naturalWidth / img.naturalHeight);
      }
    };
    img.onload = update;
    img.src = src;
    if (img.complete && img.naturalHeight > 0) {
      update();
    }
    return () => {
      cancelled = true;
    };
  }, [src]);

  return aspect;
}

function useStaggeredReveal(count: number, threshold = 0.15) {
  const containerRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || visible) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, visible]);

  const getAnimStyle = useCallback(
    (index: number): React.CSSProperties => {
      const clampedIndex = count > 0 ? Math.min(index, count - 1) : index;
      const delayMs = clampedIndex * 120;
      return {
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(24px)',
        transition: `opacity 0.6s cubic-bezier(0.16,1,0.3,1) ${delayMs}ms, transform 0.6s cubic-bezier(0.16,1,0.3,1) ${delayMs}ms`,
      };
    },
    [count, visible],
  );

  return { containerRef, getAnimStyle };
}

interface MaskedCardProps {
  bgImage: string;
  position: MaskPosition;
  imageAspect: number;
  focalX: number;
  focalY?: number;
  fitMode?: 'cover' | 'contain-right';
  topInset?: number;
  sideInset?: number;
  bottomInset?: number;
  className?: string;
  children?: React.ReactNode;
  cardRef?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
}

function MaskedCard({
  bgImage,
  position,
  imageAspect,
  focalX,
  focalY = 0.15,
  fitMode = 'cover',
  topInset = 0,
  sideInset = 0,
  bottomInset = 0,
  className = '',
  children,
  cardRef,
  style,
}: MaskedCardProps) {
  let bgWidth = 0;
  let bgHeight = 0;
  let bgPos: string | undefined;

  if (imageAspect > 0 && position.sw > 0 && position.sh > 0) {
    if (fitMode === 'contain-right') {
      const availW = Math.max(0, position.sw - sideInset * 2);
      const availH = Math.max(0, position.sh - topInset - bottomInset);
      bgWidth = Math.min(availW, availH * imageAspect);
      bgHeight = bgWidth / imageAspect;

      if (availW > bgWidth) {
        const originX = sideInset + (availW - bgWidth);
        const originY = topInset + (availH - bgHeight) * 0.5;
        bgPos = `${originX - position.x}px ${originY - position.y}px`;
      } else {
        const originX = sideInset;
        const originY = topInset + (availH - bgHeight) * 0.36;
        bgPos = `${originX - position.x}px ${originY - position.y}px`;
      }
    } else {
      const widthAtHeight = position.sh * imageAspect;
      let focalOffsetX = 0;
      let focalOffsetY = 0;
      if (widthAtHeight >= position.sw) {
        bgWidth = widthAtHeight;
        bgHeight = position.sh;
        focalOffsetX = (bgWidth - position.sw) * focalX;
      } else {
        bgWidth = position.sw;
        bgHeight = position.sw / imageAspect;
        focalOffsetY = (bgHeight - position.sh) * focalY;
      }
      bgPos = `-${position.x + focalOffsetX}px -${position.y + focalOffsetY}px`;
    }
  }

  return (
    <div
      ref={cardRef}
      className={className}
      style={{
        ...style,
        backgroundImage: `url("${bgImage}")`,
        backgroundSize: bgWidth > 0 ? `${bgWidth}px ${bgHeight}px` : fitMode === 'contain-right' ? 'contain' : 'cover',
        backgroundPosition: bgPos,
        backgroundRepeat: 'no-repeat',
      }}
    >
      {children}
    </div>
  );
}

function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [count, setCount] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let current = 0;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;
    let completeTimer: ReturnType<typeof setTimeout> | undefined;

    const interval = setInterval(() => {
      current += 1;
      setCount(current);
      if (current >= 100) {
        clearInterval(interval);
        exitTimer = setTimeout(() => setExiting(true), 200);
        completeTimer = setTimeout(() => onComplete(), 900);
      }
    }, 20);

    return () => {
      clearInterval(interval);
      if (exitTimer) clearTimeout(exitTimer);
      if (completeTimer) clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[100] bg-white flex items-end justify-start transition-opacity duration-700 ${exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
    >
      <span className="text-7xl md:text-9xl font-bold tabular-nums p-6 md:p-10 leading-none text-black">
        {count}
      </span>
    </div>
  );
}

const portalNavLinks = [
  { label: 'Home', targetId: 'home' },
  { label: 'Simulators', targetId: 'simulators' },
  { label: 'Roadmaps', targetId: 'roadmaps' },
  { label: 'Free Courses', targetId: 'free-courses' },
];

type RoadmapColor = 'indigo' | 'pink' | 'red' | 'lime' | 'blue' | 'zinc';

interface RoadmapSubject {
  id: number;
  title: string;
  summary: string;
  topics: string[];
}

interface PracticeItem {
  kind: 'guide' | 'play';
  label: string;
}

interface RoadmapStage {
  num: string;
  title: string;
  unitLabel: string;
  badge: string;
  color: RoadmapColor;
  side: 'left' | 'right';
  subjects: RoadmapSubject[];
  practice?: PracticeItem[];
}

const ROADMAP_THEME: Record<
  RoadmapColor,
  {
    nodeBorder: string;
    badgeBg: string;
    rowBg: string;
    rowBorder: string;
    numBg: string;
    dotBg: string;
  }
> = {
  indigo: {
    nodeBorder: 'border-[#4f46e5]',
    badgeBg: 'bg-[#4f46e5]',
    rowBg: 'bg-[#eef2ff]',
    rowBorder: 'border-[#a5b4fc]',
    numBg: 'bg-[#4f46e5]',
    dotBg: 'bg-[#4f46e5]',
  },
  pink: {
    nodeBorder: 'border-pink-500',
    badgeBg: 'bg-pink-500',
    rowBg: 'bg-pink-50',
    rowBorder: 'border-pink-300',
    numBg: 'bg-pink-500',
    dotBg: 'bg-pink-500',
  },
  red: {
    nodeBorder: 'border-red-500',
    badgeBg: 'bg-red-500',
    rowBg: 'bg-red-50',
    rowBorder: 'border-red-300',
    numBg: 'bg-red-500',
    dotBg: 'bg-red-500',
  },
  lime: {
    nodeBorder: 'border-lime-500',
    badgeBg: 'bg-lime-500',
    rowBg: 'bg-lime-50',
    rowBorder: 'border-lime-300',
    numBg: 'bg-lime-500',
    dotBg: 'bg-lime-500',
  },
  blue: {
    nodeBorder: 'border-blue-600',
    badgeBg: 'bg-blue-600',
    rowBg: 'bg-blue-50',
    rowBorder: 'border-blue-300',
    numBg: 'bg-blue-600',
    dotBg: 'bg-blue-600',
  },
  zinc: {
    nodeBorder: 'border-zinc-900',
    badgeBg: 'bg-zinc-700',
    rowBg: 'bg-zinc-100',
    rowBorder: 'border-zinc-300',
    numBg: 'bg-zinc-900',
    dotBg: 'bg-zinc-800',
  },
};

const roadmapStages: RoadmapStage[] = [
  {
    num: '01',
    title: 'Foundations',
    unitLabel: 'Subjects 1–2',
    badge: 'FREE',
    color: 'indigo',
    side: 'left',
    subjects: [
      {
        id: 1,
        title: 'Dental Anatomy, Embryology & Oral Histology',
        summary: 'Odontogenesis, permanent and deciduous tooth morphology, numbering systems, and oral tissue histology.',
        topics: [
          'Development of teeth (odontogenesis)',
          'Morphology of permanent teeth',
          'Morphology of deciduous teeth',
          'Tooth identification and numbering systems',
          'Structure of enamel, dentin, cementum and pulp',
          'Development of jaws and oral cavity',
          'Salivary glands and oral mucosa',
          'Temporomandibular joint (TMJ)',
        ],
      },
      {
        id: 2,
        title: 'Dental Materials',
        summary: 'Physical and chemical properties of impression materials, restorative resins, ceramics, and casting alloys.',
        topics: [
          'Gypsum products',
          'Impression materials',
          'Dental waxes',
          'Dental cements',
          'Restorative materials',
          'Dental amalgam',
          'Composite resins',
          'Acrylic resins',
          'Dental ceramics',
          'Casting alloys',
          'Materials used in crowns, bridges and dentures',
        ],
      },
    ],
    practice: [
      { kind: 'guide', label: '3D Tooth Morphology & Numbering' },
      { kind: 'play', label: 'Play: Enamel, Dentin & Pulp Explorer' },
      { kind: 'play', label: 'Play: Dental Materials Lab' },
    ],
  },
  {
    num: '02',
    title: 'Preclinical Labs',
    unitLabel: 'Subjects 3–4',
    badge: 'PRO',
    color: 'pink',
    side: 'right',
    subjects: [
      {
        id: 3,
        title: 'Preclinical Conservative Dentistry',
        summary: 'Caries classification, cavity design principles, restorative techniques, and dental hand instrumentation.',
        topics: [
          'Principles of cavity preparation',
          'Classification of dental caries',
          'Amalgam cavity preparation',
          'Composite cavity preparation',
          'Restorative techniques',
          'Instrument identification',
          'Dental hand instruments',
        ],
      },
      {
        id: 4,
        title: 'Preclinical Prosthodontics',
        summary: 'Foundational denture fabrication, casts, jaw relation recording, articulator mounting, and teeth setting.',
        topics: [
          'Complete denture construction',
          'Partial denture basics',
          'Impression techniques',
          'Dental casts',
          'Jaw relations',
          'Articulators',
          'Teeth arrangement',
          'Denture processing and finishing',
        ],
      },
    ],
  },
  {
    num: '03',
    title: 'Pathology & Diagnostics',
    unitLabel: 'Subjects 5–6',
    badge: 'CLINICAL',
    color: 'red',
    side: 'left',
    subjects: [
      {
        id: 5,
        title: 'Oral Pathology & Oral Microbiology',
        summary: 'Histopathology and microbiology of dental caries, pulp/periapical lesions, oral cysts, and tumours.',
        topics: [
          'Dental caries',
          'Pulp diseases',
          'Periapical diseases',
          'Cysts of the oral cavity',
          'Odontogenic tumours',
          'Oral cancer',
          'Oral precancerous lesions',
          'Diseases of salivary glands',
          'Developmental abnormalities of teeth',
          'Oral microorganisms and infections',
        ],
      },
      {
        id: 6,
        title: 'Oral Medicine & Radiology',
        summary: 'Systematic oral diagnosis, potentially malignant disorders, intraoral/extraoral radiography, and CBCT.',
        topics: [
          'Clinical examination of the oral cavity',
          'Oral ulcers and lesions',
          'White and red lesions',
          'Oral potentially malignant disorders',
          'Oral cancer diagnosis',
          'Dental radiographic techniques',
          'Intraoral and extraoral radiographs',
          'Interpretation of dental X-rays',
          'CBCT fundamentals',
        ],
      },
    ],
    practice: [
      { kind: 'play', label: 'Play: X-Ray & CBCT Case Diagnosis' },
    ],
  },
  {
    num: '04',
    title: 'Restorative & Periodontics',
    unitLabel: 'Subjects 7–9',
    badge: 'CLINICAL',
    color: 'lime',
    side: 'right',
    subjects: [
      {
        id: 7,
        title: 'Conservative Dentistry & Endodontics',
        summary: 'Endodontic root canal anatomy, pulp vitality diagnosis, instrumentation, obturation, and tooth restoration.',
        topics: [
          'Diagnosis of dental caries',
          'Cavity preparation',
          'Direct and indirect restorations',
          'Root canal anatomy',
          'Pulp diagnosis',
          'Root canal instrumentation',
          'Root canal irrigation',
          'Obturation techniques',
          'Endodontic complications',
          'Restoration of endodontically treated teeth',
        ],
      },
      {
        id: 8,
        title: 'Prosthodontics',
        summary: 'Removable and fixed prostheses, dental implants, occlusion principles, and maxillofacial rehabilitation.',
        topics: [
          'Complete dentures',
          'Removable partial dentures',
          'Fixed partial dentures',
          'Crowns and bridges',
          'Dental implants',
          'Impression procedures',
          'Occlusion',
          'Jaw relation records',
          'Maxillofacial prosthetics',
        ],
      },
      {
        id: 9,
        title: 'Periodontology',
        summary: 'Gingival and periodontal health, calculus control, scaling and root planing, and periodontal surgery.',
        topics: [
          'Anatomy of periodontium',
          'Gingivitis',
          'Periodontitis',
          'Periodontal examination',
          'Plaque and calculus',
          'Scaling and root planing',
          'Periodontal surgery',
          'Gingival recession',
          'Periodontal maintenance',
        ],
      },
    ],
    practice: [
      { kind: 'guide', label: 'Dental Crown Simulation' },
      { kind: 'guide', label: 'Dental Implant Placement' },
      { kind: 'play', label: 'Play: Root Canal Instrumentation' },
    ],
  },
  {
    num: '05',
    title: 'Surgery & Orthodontics',
    unitLabel: 'Subjects 10–11',
    badge: 'ADVANCED',
    color: 'blue',
    side: 'left',
    subjects: [
      {
        id: 10,
        title: 'Oral & Maxillofacial Surgery',
        summary: 'Local anaesthesia, impacted tooth extractions, facial trauma management, jaw fractures, and surgical care.',
        topics: [
          'Dental extractions',
          'Impacted teeth',
          'Local anaesthesia',
          'Surgical instruments',
          'Management of oral infections',
          'Facial trauma',
          'Fractures of jaws',
          'Oral surgical procedures',
          'Preoperative and postoperative care',
        ],
      },
      {
        id: 11,
        title: 'Orthodontics',
        summary: 'Craniofacial growth, malocclusion classification, cephalometrics, fixed/removable appliances, and retention.',
        topics: [
          'Growth and development of jaws',
          'Classification of malocclusion',
          'Cephalometrics',
          'Dental crowding',
          'Orthodontic appliances',
          'Fixed orthodontic treatment',
          'Removable orthodontic appliances',
          'Growth modification',
          'Retention and relapse',
        ],
      },
    ],
    practice: [
      { kind: 'guide', label: 'Impacted Tooth Extraction Sim' },
      { kind: 'guide', label: 'Teeth Whitening & Alignment' },
      { kind: 'play', label: 'Play: Cephalometric Tracing' },
      { kind: 'play', label: 'Play: Malocclusion Classifier' },
    ],
  },
  {
    num: '06',
    title: 'Paediatric & Public Health',
    unitLabel: 'Subjects 12–13',
    badge: 'MASTERY',
    color: 'zinc',
    side: 'right',
    subjects: [
      {
        id: 12,
        title: 'Paediatric & Preventive Dentistry',
        summary: 'Primary dentition care, childhood caries prevention, pulp therapy, sealants, and behaviour management.',
        topics: [
          'Development of primary teeth',
          'Dental caries in children',
          'Pulp therapy in primary teeth',
          'Fluoride therapy',
          'Pit and fissure sealants',
          'Space maintainers',
          'Behaviour management',
          'Preventive dentistry',
          'Dental trauma in children',
        ],
      },
      {
        id: 13,
        title: 'Public Health Dentistry',
        summary: 'Dental epidemiology, community oral health surveys, fluoridation, dental indices, and school programmes.',
        topics: [
          'Community oral health',
          'Dental epidemiology',
          'Oral health surveys',
          'Dental health education',
          'Fluoridation',
          'Preventive dental programmes',
          'Dental indices',
          'School dental health programmes',
        ],
      },
    ],
  },
];

function DentalRoadmap({
  resetSignal = 0,
  onFullscreenViewChange,
}: {
  resetSignal?: number;
  onFullscreenViewChange?: (active: boolean) => void;
}) {
  const [completedTopics, setCompletedTopics] = useState<string[]>([]);
  const [activeUnit, setActiveUnit] = useState<{ unitId: number; focusedTopic?: string } | null>(null);
  const [learningSession, setLearningSession] = useState<LearningSession | null>(null);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [comingSoonPractice, setComingSoonPractice] = useState<{ label: string; unitId: number } | null>(null);

  useEffect(() => {
    onFullscreenViewChange?.(Boolean(learningSession));
  }, [learningSession, onFullscreenViewChange]);

  useEffect(() => {
    return () => onFullscreenViewChange?.(false);
  }, [onFullscreenViewChange]);

  useEffect(() => {
    if (resetSignal > 0) {
      setLearningSession(null);
      setActiveUnit(null);
      setActiveGame(null);
      setComingSoonPractice(null);
    }
  }, [resetSignal]);

  const flatUnits = roadmapStages.flatMap((st) =>
    st.subjects.map((subj) => ({ stage: st, subject: subj })),
  );
  const learningUnits: LearningUnitEntry[] = flatUnits.map(({ stage, subject }) => ({
    stage,
    subject,
    numBg: ROADMAP_THEME[stage.color].numBg,
    badgeBg: ROADMAP_THEME[stage.color].badgeBg,
  }));

  const totalTopics = roadmapStages.reduce(
    (sum, st) => sum + st.subjects.reduce((s, sub) => s + sub.topics.length, 0),
    0,
  );

  const currentUnitIndex = activeUnit
    ? flatUnits.findIndex((u) => u.subject.id === activeUnit.unitId)
    : -1;
  const currentEntry = currentUnitIndex >= 0 ? flatUnits[currentUnitIndex] : null;

  useEffect(() => {
    if (!activeUnit) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveUnit(null);
      } else if (e.key === 'ArrowLeft' && currentUnitIndex > 0) {
        setActiveUnit({ unitId: flatUnits[currentUnitIndex - 1].subject.id });
      } else if (e.key === 'ArrowRight' && currentUnitIndex < flatUnits.length - 1) {
        setActiveUnit({ unitId: flatUnits[currentUnitIndex + 1].subject.id });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeUnit, currentUnitIndex, flatUnits]);

  const toggleTopic = (key: string) => {
    setCompletedTopics((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  if (activeGame === '3D Tooth Morphology & Numbering') {
    return (
      <ToothMorphologyGame
        onExit={() => {
          setActiveGame(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  if (activeGame === 'Play: Enamel, Dentin & Pulp Explorer') {
    return (
      <EnamelDentinPulpGame
        onExit={() => {
          setActiveGame(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  if (activeGame === 'Play: Dental Materials Lab') {
    return (
      <DentalMaterialsLabGame
        onExit={() => {
          setActiveGame(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  if (learningSession) {
    return (
      <ChapterLearningView
        units={learningUnits}
        session={learningSession}
        completedTopics={completedTopics}
        onSelectSession={(next) => {
          setLearningSession(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onToggleTopic={toggleTopic}
        onExitToRoadmap={() => {
          setLearningSession(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  const renderSubjectsCard = (stage: RoadmapStage) => {
    const theme = ROADMAP_THEME[stage.color];
    return (
      <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
        <div className="bg-[#1e2024] text-white px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold tracking-tight">
            {stage.unitLabel}
          </span>
          <span
            className={`${theme.badgeBg} text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md`}
          >
            {stage.badge}
          </span>
        </div>

        <div className="p-2.5 space-y-2">
          {stage.subjects.map((subj) => {
            const doneCount = subj.topics.filter((t) =>
              completedTopics.includes(`${subj.id}:${t}`),
            ).length;
            const unitDone = doneCount === subj.topics.length;

            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => setActiveUnit({ unitId: subj.id })}
                className={`w-full rounded-xl border ${theme.rowBg} ${theme.rowBorder} px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:brightness-95 transition-all`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 shrink-0 rounded-md ${theme.numBg} text-white text-xs font-bold flex items-center justify-center`}
                  >
                    {subj.id}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-neutral-900 leading-snug">
                    {subj.title}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-neutral-600 tabular-nums shrink-0">
                  {unitDone
                    ? 'Done'
                    : doneCount > 0
                      ? `${doneCount}/${subj.topics.length}`
                      : `${subj.topics.length} lessons`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPracticeCard = (items: PracticeItem[], firstSubjectId: number) => (
    <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <div className="bg-[#1e2024] text-white px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs sm:text-sm font-semibold tracking-tight">Practise free</span>
      </div>
      <div className="p-2.5 space-y-2">
        {items.map((item) => {
          const isMorphologyGame = item.label === '3D Tooth Morphology & Numbering';
          const isExplorerGame = item.label === 'Play: Enamel, Dentin & Pulp Explorer';
          const isMaterialsLabGame = item.label === 'Play: Dental Materials Lab';
          const isLiveGame = isMorphologyGame || isExplorerGame || isMaterialsLabGame;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                if (isLiveGame) {
                  setActiveGame(item.label);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  setComingSoonPractice({ label: item.label, unitId: firstSubjectId });
                }
              }}
              className={`w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2.5 border text-left hover:brightness-95 transition-all ${
                item.kind === 'guide'
                  ? 'bg-slate-50 border-dashed border-slate-300'
                  : 'bg-amber-50 border-amber-300'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {item.kind === 'guide' ? (
                  <span className="w-6 h-6 shrink-0 rounded-md bg-neutral-900 text-white text-[11px] font-bold flex items-center justify-center">
                    S
                  </span>
                ) : (
                  <span className="w-6 h-6 shrink-0 rounded-md bg-amber-400 text-black flex items-center justify-center">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                )}
                <span className="text-xs sm:text-sm font-medium text-neutral-800 truncate">
                  {item.label}
                </span>
              </div>

              {isMorphologyGame && (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                  Play 3D
                </span>
              )}

              {(isExplorerGame || isMaterialsLabGame) && (
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider">
                  Play
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen w-full pt-24 pb-20 px-4 md:px-8"
      style={{
        backgroundColor: '#fafafa',
        backgroundImage: 'radial-gradient(#d4d4d8 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="max-w-6xl mx-auto mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 text-xs font-semibold mb-2">
            BDS · Dental-Only Syllabus
          </span>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-neutral-900 tracking-tight">
            Dental Subjects &amp; Major Topics Roadmap
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 mt-1">
            All 13 core BDS subjects structured from Foundations to Public Health Dentistry.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="px-3.5 py-2 rounded-full bg-white border border-neutral-200 text-xs font-semibold text-neutral-700 tabular-nums shadow-sm">
            {completedTopics.length} / {totalTopics} topics completed
          </span>
        </div>
      </div>

      <div className="relative max-w-6xl mx-auto">
        {/* Vertical dashed spine on desktop */}
        <div className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-4 bottom-4 border-l-2 border-dashed border-neutral-300 pointer-events-none" />

        <div className="space-y-10 lg:space-y-14">
          {roadmapStages.map((stage) => {
            const theme = ROADMAP_THEME[stage.color];
            const leftHasSubjects = stage.side === 'left';
            const rightHasSubjects = stage.side === 'right';
            const leftHasPractice = stage.side === 'right' && Boolean(stage.practice?.length);
            const rightHasPractice = stage.side === 'left' && Boolean(stage.practice?.length);
            const hasLeftCard = leftHasSubjects || leftHasPractice;
            const hasRightCard = rightHasSubjects || rightHasPractice;

            return (
              <div
                key={stage.num}
                className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start lg:items-center gap-4 lg:gap-0"
              >
                {/* Left Slot */}
                <div className="flex items-center w-full order-2 lg:order-1">
                  <div className="flex-1 min-w-0">
                    {leftHasSubjects && renderSubjectsCard(stage)}
                    {leftHasPractice && stage.practice && renderPracticeCard(stage.practice, stage.subjects[0].id)}
                  </div>
                  {hasLeftCard ? (
                    <svg
                      width="48"
                      height="44"
                      viewBox="0 0 48 44"
                      fill="none"
                      className="hidden lg:block shrink-0 text-neutral-300"
                    >
                      <path
                        d="M 0 14 C 24 14, 24 22, 48 22"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    </svg>
                  ) : (
                    <div className="hidden lg:block w-12 shrink-0" />
                  )}
                </div>

                {/* Center Stage Node */}
                <div className="relative z-10 flex justify-start lg:justify-center order-1 lg:order-2">
                  <div
                    className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-2xl bg-white border-2 ${theme.nodeBorder} shadow-sm`}
                  >
                    <span className="text-sm font-semibold text-neutral-400 tabular-nums">
                      {stage.num}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-neutral-900 whitespace-nowrap">
                      {stage.title}
                    </span>
                  </div>
                </div>

                {/* Right Slot */}
                <div className="flex items-center w-full order-3">
                  {hasRightCard ? (
                    <svg
                      width="48"
                      height="44"
                      viewBox="0 0 48 44"
                      fill="none"
                      className="hidden lg:block shrink-0 text-neutral-300"
                    >
                      <path
                        d="M 0 22 C 24 22, 24 14, 48 14"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    </svg>
                  ) : (
                    <div className="hidden lg:block w-12 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    {rightHasSubjects && renderSubjectsCard(stage)}
                    {rightHasPractice && stage.practice && renderPracticeCard(stage.practice, stage.subjects[0].id)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unit / Lesson Detail Modal */}
      {currentEntry && (() => {
        const { stage, subject } = currentEntry;
        const theme = ROADMAP_THEME[stage.color];
        const unitDoneCount = subject.topics.filter((t) =>
          completedTopics.includes(`${subject.id}:${t}`),
        ).length;
        const progressPct = Math.round((unitDoneCount / subject.topics.length) * 100);

        return (
          <div
            onClick={() => setActiveUnit(null)}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unit-modal-title"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden border border-neutral-200 flex flex-col max-h-[90vh]"
            >
              {/* Dark Modal Header */}
              <div className="bg-[#25272d] text-white px-6 pt-5 pb-6 relative shrink-0">
                <span
                  className={`inline-block ${theme.badgeBg} text-white text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md`}
                >
                  PART {Number(stage.num)} · UNIT {subject.id}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveUnit(null)}
                  aria-label="Close modal"
                  className="absolute top-4 right-4 w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center text-neutral-300 hover:text-white transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>

                <h2
                  id="unit-modal-title"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-3 leading-tight pr-8"
                >
                  {subject.title}
                </h2>
              </div>

              {/* Scrollable Body */}
              <div className="p-6 space-y-5 overflow-y-auto">
                <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                  {subject.summary}
                </p>

                {/* Diagram Card matching reference */}
                {subject.id === 1 ? (
                  <div className="rounded-xl border border-[#0284C7] bg-white px-2 py-1.5 overflow-hidden">
                    <DentalAnatomyAnimation />
                  </div>
                ) : subject.id === 2 ? (
                  <div className="rounded-xl border border-[#0284C7] bg-white px-2 py-1.5 overflow-hidden">
                    <DentalMaterialsAnimation />
                  </div>
                ) : (
                  <div className={`rounded-xl border ${theme.nodeBorder} ${theme.rowBg} p-4`}>
                    <div className="flex flex-col items-center gap-3 py-2">
                      <div className="w-full max-w-[260px] flex justify-end">
                        <div className={`${theme.badgeBg} text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl shadow-sm`}>
                          {stage.title}
                        </div>
                      </div>

                      <div className="w-full max-w-[260px] rounded-xl bg-white border-2 border-neutral-900 p-3 shadow-sm">
                        <div className="h-2 w-3/4 rounded-full bg-neutral-900 mb-2" />
                        <div className="h-2 w-1/2 rounded-full bg-neutral-200" />
                      </div>

                      <div className="w-full max-w-[260px] flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2 flex-1">
                          <span className="text-[10px] font-extrabold tracking-wider text-neutral-900 uppercase">
                            MASTERY
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-black/10 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(18, progressPct)}%` }}
                              className={`h-full rounded-full ${theme.badgeBg} transition-all duration-300`}
                            />
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full border border-neutral-300 bg-white text-[10px] font-medium text-neutral-500">
                          {unitDoneCount}/{subject.topics.length} done
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Numbered Lessons List */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-3">
                    {subject.topics.length + 1} LESSONS IN THIS UNIT
                  </h3>

                  <div className="space-y-2">
                    {subject.topics.map((topic, idx) => {
                      const topicKey = `${subject.id}:${topic}`;
                      const isDone = completedTopics.includes(topicKey);
                      const isFocused = activeUnit?.focusedTopic === topic;

                      return (
                        <button
                          key={topicKey}
                          type="button"
                          onClick={() => toggleTopic(topicKey)}
                          className={`w-full flex items-center gap-3 text-left px-2 py-1.5 rounded-lg transition-colors ${isFocused ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                            }`}
                        >
                          <span
                            className={`min-w-[2.4rem] px-1.5 py-0.5 rounded-md border text-xs font-bold text-center tabular-nums transition-colors ${isDone
                                ? `${theme.badgeBg} border-transparent text-white`
                                : 'bg-white border-neutral-300 text-neutral-800'
                              }`}
                          >
                            {subject.id}.{idx + 1}
                          </span>
                          <span
                            className={`text-sm leading-snug ${isDone ? 'line-through text-neutral-400' : 'text-neutral-900'
                              }`}
                          >
                            {topic}
                          </span>
                        </button>
                      );
                    })}

                    <div className="flex items-center gap-3 px-2 py-1.5 rounded-lg">
                      <span className="min-w-[2.4rem] px-1.5 py-0.5 rounded-md border border-neutral-300 bg-white text-xs font-bold text-center text-neutral-800">
                        ★
                      </span>
                      <span className="text-sm text-neutral-900">
                        Clinical Case Review: {subject.title}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-neutral-500 pt-1">
                  Taught in the OpenSmile BDS curriculum.
                </p>
              </div>

              {/* Sticky Modal Footer */}
              <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = activeUnit?.focusedTopic
                      ? subject.topics.indexOf(activeUnit.focusedTopic)
                      : subject.topics.findIndex(
                        (t) => !completedTopics.includes(`${subject.id}:${t}`),
                      );
                    setLearningSession({
                      unitId: subject.id,
                      view: 'lesson',
                      lessonIndex: nextIdx >= 0 ? nextIdx : 0,
                    });
                    setActiveUnit(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-sm font-semibold text-white shadow-sm transition-colors"
                >
                  <span>Start Learning</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14m-7-7 7 7-7 7" />
                  </svg>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentUnitIndex <= 0}
                    onClick={() =>
                      currentUnitIndex > 0 &&
                      setActiveUnit({ unitId: flatUnits[currentUnitIndex - 1].subject.id })
                    }
                    aria-label="Previous unit"
                    className="w-10 h-10 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-neutral-800 transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 12H5m7 7-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    disabled={currentUnitIndex >= flatUnits.length - 1}
                    onClick={() =>
                      currentUnitIndex < flatUnits.length - 1 &&
                      setActiveUnit({ unitId: flatUnits[currentUnitIndex + 1].subject.id })
                    }
                    aria-label="Next unit"
                    className="w-10 h-10 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-neutral-800 transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14m-7-7 7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Upcoming Practice Game Modal */}
      {comingSoonPractice && (
        <div
          onClick={() => setComingSoonPractice(null)}
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-neutral-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                  Interactive Lab
                </span>
                <h3 className="text-lg font-bold text-neutral-950 mt-2">
                  {comingSoonPractice.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setComingSoonPractice(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p className="text-sm text-neutral-600 leading-relaxed">
              This interactive game module is queued next. In the meantime, play{' '}
              <span className="font-semibold text-neutral-900">3D Tooth Morphology &amp; Numbering</span>{' '}
              or open Unit {comingSoonPractice.unitId} study notes.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setComingSoonPractice(null);
                  setActiveGame('3D Tooth Morphology & Numbering');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
              >
                Play 3D Morphology Game
              </button>
              <button
                type="button"
                onClick={() => {
                  const uId = comingSoonPractice.unitId;
                  setComingSoonPractice(null);
                  setActiveUnit({ unitId: uId });
                }}
                className="px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 transition-colors"
              >
                Open Unit {comingSoonPractice.unitId}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OpenSmilePillNavbar({
  activeTab,
  onSelectTab,
  onSignOut,
}: {
  activeTab: string;
  onSelectTab: (label: string) => void;
  onSignOut: () => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (label: string) => {
    onSelectTab(label);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[94%] lg:w-fit max-w-[96%]">
      <header className="flex items-center justify-between lg:justify-start gap-4 md:gap-6 px-5 md:px-6 py-3 rounded-full bg-[#111115]/95 backdrop-blur-md border border-white/10 shadow-[0_12px_36px_rgba(0,0,0,0.28)] text-white">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            onSignOut();
          }}
          className="flex items-center text-white shrink-0"
        >
          <span className="text-sm md:text-base font-bold tracking-tight whitespace-nowrap">
            OpenSmile
          </span>
        </a>

        <span className="hidden lg:block h-5 w-px bg-white/15" />

        <nav className="hidden lg:flex items-center gap-6" aria-label="OpenSmile portal navigation">
          {portalNavLinks.map((item) => (
            <a
              key={item.label}
              href={`#${item.targetId}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.label);
              }}
              className={`text-sm font-medium transition-colors whitespace-nowrap ${activeTab === item.label
                  ? 'text-white'
                  : 'text-neutral-400 hover:text-white'
                }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 text-white"
          aria-label="Toggle portal menu"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {mobileOpen ? (
              <path d="M18 6 6 18M6 6l12 12" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </header>

      {mobileOpen && (
        <div className="lg:hidden mt-2 rounded-2xl bg-[#111115]/95 backdrop-blur-md border border-white/10 shadow-2xl p-3 flex flex-col gap-1">
          {portalNavLinks.map((item) => (
            <a
              key={item.label}
              href={`#${item.targetId}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.label);
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${activeTab === item.label
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                }`}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function Navbar({ onLogin }: { onLogin: () => void }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const scrollToSection = (targetId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 md:px-6 py-2 md:py-3 bg-white/80 backdrop-blur-md">
        <a href="#home" onClick={(e) => { e.preventDefault(); scrollToSection('home'); }} className="flex flex-col text-black">
          <span className="text-xl md:text-2xl font-extrabold uppercase tracking-tight leading-none">
            Open
          </span>
          <span className="text-xl md:text-2xl font-extrabold uppercase tracking-tight leading-none -mt-1.5 md:-mt-2">
            Smile
          </span>
          <span className="text-[8px] md:text-[9px] font-medium leading-none mt-1.5 md:mt-2">
            quality healthcare
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-1 lg:gap-2" aria-label="Main navigation">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={`#${item.targetId}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(item.targetId);
              }}
              className="px-4 py-2 rounded-full text-sm font-semibold text-black hover:bg-black hover:text-white transition-colors duration-200"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={onLogin}
          className="hidden md:block relative overflow-hidden group px-6 py-2.5 bg-black text-white rounded-full text-sm font-semibold transition-colors duration-300"
        >
          <span className="absolute inset-0 bg-blue-500 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
          <span className="relative z-10">Login</span>
        </button>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={onLogin}
            className="relative overflow-hidden group px-4 py-2 bg-black text-white rounded-full text-xs font-semibold transition-colors duration-300"
          >
            <span className="absolute inset-0 bg-blue-500 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
            <span className="relative z-10">Login</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="w-10 h-10 flex items-center justify-center relative"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <span
              className={`absolute h-0.5 w-6 bg-black rounded-full transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? 'rotate-45 translate-y-0' : '-translate-y-2'
                }`}
            />
            <span
              className={`absolute h-0.5 w-6 bg-black rounded-full transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
                }`}
            />
            <span
              className={`absolute h-0.5 w-6 bg-black rounded-full transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? '-rotate-45 translate-y-0' : 'translate-y-2'
                }`}
            />
          </button>
        </div>
      </header>

      <div
        className={`fixed inset-0 z-40 md:hidden ${mobileMenuOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
      >
        <div
          onClick={() => setMobileMenuOpen(false)}
          className={`absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity duration-500 ${mobileMenuOpen ? 'opacity-100' : 'opacity-0'
            }`}
        />

        <div
          className={`absolute top-0 right-0 h-full w-[85%] max-w-sm bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
        >
          <div className="flex flex-col justify-center h-full px-8 gap-1">
            {navLinks.map((item, i) => (
              <a
                key={item.label}
                href={`#${item.targetId}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.targetId);
                }}
                style={{
                  transitionDelay: mobileMenuOpen ? `${100 + i * 60}ms` : '0ms',
                }}
                className={`text-4xl font-bold text-black hover:text-neutral-500 transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
                  }`}
              >
                {item.label}
              </a>
            ))}

            <div
              style={{
                transitionDelay: mobileMenuOpen ? '450ms' : '0ms',
              }}
              className={`mt-8 pt-8 border-t border-neutral-200 transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${mobileMenuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                }`}
            >
              <button
                type="button"
                onClick={() => scrollToSection('contact')}
                className="w-full px-6 py-4 bg-black rounded-full text-white text-sm font-semibold hover:bg-neutral-800 transition-colors duration-200"
              >
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const start = currentRef.current;
    const end = value;
    if (start === end) return;

    const duration = 350;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(start + (end - start) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <>{display}</>;
}

function PricingSwitch({
  button1,
  button2,
  selectedIndex,
  onSwitch,
  className = '',
}: {
  button1: string;
  button2: string;
  selectedIndex: 0 | 1;
  onSwitch: (value: string) => void;
  className?: string;
}) {
  return (
    <div
      className={`relative z-10 w-full grid grid-cols-2 rounded-full bg-neutral-50 border border-gray-200 p-1 ${className}`}
    >
      <span
        style={{
          transform: selectedIndex === 1 ? 'translateX(100%)' : 'translateX(0%)',
        }}
        className="pointer-events-none absolute top-1 left-1 bottom-1 w-[calc(50%-4px)] rounded-full border-4 shadow-sm shadow-black border-black bg-gradient-to-t from-neutral-900 via-neutral-800 to-neutral-900 transition-transform duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
      />
      <button
        type="button"
        onClick={() => onSwitch('0')}
        className={`relative z-10 w-full sm:h-14 h-10 rounded-full sm:px-6 px-3 sm:py-2 py-1 font-medium transition-colors duration-200 ${selectedIndex === 0 ? 'text-white' : 'text-neutral-500 hover:text-black'
          }`}
      >
        {button1}
      </button>
      <button
        type="button"
        onClick={() => onSwitch('1')}
        className={`relative z-10 w-full sm:h-14 h-10 rounded-full sm:px-6 px-3 sm:py-2 py-1 font-medium transition-colors duration-200 ${selectedIndex === 1 ? 'text-white' : 'text-neutral-500 hover:text-black'
          }`}
      >
        {button2}
      </button>
    </div>
  );
}

function PricingSection() {
  const [isPro, setIsPro] = useState(true);
  const [isYearly, setIsYearly] = useState(false);
  const pricingRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = pricingRef.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const getRevealStyle = (index: number, stepMs = 120): React.CSSProperties => ({
    opacity: visible ? 1 : 0,
    filter: visible ? 'blur(0px)' : 'blur(10px)',
    transform: visible ? 'translateY(0)' : 'translateY(-16px)',
    transition: `opacity 0.5s cubic-bezier(0.16,1,0.3,1) ${index * stepMs}ms, filter 0.5s cubic-bezier(0.16,1,0.3,1) ${index * stepMs}ms, transform 0.5s cubic-bezier(0.16,1,0.3,1) ${index * stepMs}ms`,
  });

  const currentPrice = !isPro ? 0 : isYearly ? 2000 : 199;
  const originalPrice = !isPro ? null : isYearly ? 3000 : 250;

  const featuresList = isPro
    ? [
      { label: 'All 3D Dental Simulations (Veneers, Crowns, Whitening, Implants)', included: true },
      { label: 'Gamified Learning Roadmap', included: true },
      { label: 'Full Learning Videos Library', included: true },
      { label: 'Interactive Before & After Smile Preview', included: true },
      { label: 'Step-by-step Clinical Guides', included: true },
      { label: 'Progress Tracking & Priority Support', included: true },
    ]
    : [
      { label: '1–2 Dental Simulations', included: true },
      { label: 'Basic Learning Roadmap', included: true },
      { label: 'No Gamification', included: false },
      { label: 'No Learning Videos', included: false },
    ];

  const headingWords = "Let's get started".split(' ');

  return (
    <section
      id="pricing"
      ref={pricingRef}
      className="w-full min-h-screen flex flex-col pt-1.5 md:pt-2 px-3 md:px-5 pb-1.5 md:pb-2"
    >
      <div className="relative flex-1 rounded-xl md:rounded-2xl overflow-hidden bg-white py-12 md:py-16 px-4 flex flex-col justify-center border border-slate-200/80">
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: 'radial-gradient(125% 125% at 50% 90%, #fff 40%, #2529f8 100%)',
          }}
        />

        <div className="relative z-10 py-10 md:py-14 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <div style={getRevealStyle(0)} className="flex items-center justify-center mb-4">
              <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-white/85 backdrop-blur-sm shadow-sm">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="text-blue-500 mr-2"
                >
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
                <span className="text-blue-600 font-medium text-sm">Time to connect</span>
              </span>
            </div>

            <h2 className="md:text-5xl sm:text-4xl text-3xl font-semibold text-gray-900 mb-4 leading-[120%]">
              <span className="inline-flex flex-wrap justify-center gap-x-3">
                {headingWords.map((word, idx) => (
                  <span key={word} className="inline-block overflow-hidden">
                    <span
                      style={{
                        display: 'inline-block',
                        transform: visible ? 'translateY(0)' : 'translateY(110%)',
                        opacity: visible ? 1 : 0,
                        transition: `transform 0.55s cubic-bezier(0.22,1,0.36,1) ${250 + idx * 120}ms, opacity 0.45s ease ${250 + idx * 120}ms`,
                      }}
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </span>
            </h2>

            <p style={getRevealStyle(1)} className="text-lg md:text-xl text-gray-700">
              Unlock dental simulations, guided roadmaps, and clinical learning videos.
            </p>
          </div>
        </div>

        <div className="relative z-10 px-2 md:px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid sm:grid-cols-2 md:gap-12 gap-8 items-center">
              <div>
                <h3 style={getRevealStyle(2)} className="text-3xl font-medium text-gray-900 mb-5">
                  What&apos;s inside
                </h3>

                <div className="space-y-4">
                  {featuresList.map((feature, index) => (
                    <div
                      key={feature.label}
                      style={getRevealStyle(3 + index, 80)}
                      className="flex items-center"
                    >
                      {feature.included ? (
                        <div className="w-6 h-6 shrink-0 bg-blue-500 shadow-md shadow-blue-500/40 rounded-full flex items-center justify-center mr-3">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-white"
                          >
                            <path d="M18 6 7 17l-5-5" />
                            <path d="m22 10-7.5 7.5L13 16" />
                          </svg>
                        </div>
                      ) : (
                        <div className="w-6 h-6 shrink-0 bg-neutral-200 rounded-full flex items-center justify-center mr-3">
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            className="text-neutral-500"
                          >
                            <path d="M18 6 6 18M6 6l12 12" />
                          </svg>
                        </div>
                      )}
                      <span className={feature.included ? 'text-gray-800 font-medium' : 'text-gray-500 line-through'}>
                        {feature.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-7 bg-white/75 backdrop-blur-xl rounded-2xl border border-white/90 shadow-[0_12px_40px_rgba(15,23,42,0.08)] p-6 md:p-8">
                <div style={getRevealStyle(3)}>
                  <h4 className="font-semibold text-gray-900 mb-1">Choose your plan</h4>
                  <p className="text-sm text-gray-600 mb-2">
                    Start with 1–2 free simulations or unlock full Pro access
                  </p>
                  <PricingSwitch
                    button1="Free"
                    button2="Pro"
                    selectedIndex={isPro ? 1 : 0}
                    onSwitch={(val) => setIsPro(val === '1')}
                  />
                </div>

                <div style={getRevealStyle(4)} className={!isPro ? 'opacity-50 transition-opacity duration-200' : 'transition-opacity duration-200'}>
                  <h4 className="font-semibold text-gray-900 mb-1">Billing duration</h4>
                  <p className="text-sm text-gray-600 mb-2">
                    Save ₹1,000 when choosing the Yearly plan
                  </p>
                  <PricingSwitch
                    button1="1 Month"
                    button2="Yearly"
                    selectedIndex={isYearly ? 1 : 0}
                    onSwitch={(val) => {
                      setIsPro(true);
                      setIsYearly(val === '1');
                    }}
                  />
                </div>

                <div
                  style={getRevealStyle(5)}
                  className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 pt-2"
                >
                  <div className="flex flex-col">
                    <div className="flex items-baseline flex-wrap">
                      <span className="text-4xl md:text-5xl font-semibold text-gray-900">
                        ₹<AnimatedNumber value={currentPrice} />
                      </span>
                      {originalPrice !== null && (
                        <span className="text-xl text-gray-500 line-through ml-2.5 font-semibold">
                          ₹<AnimatedNumber value={originalPrice} />
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-gray-600 mt-1">
                      {!isPro
                        ? 'Free plan · Roadmap without gamification & videos'
                        : isYearly
                          ? 'Rs / year · Full Pro access'
                          : 'Rs / month · Full Pro access'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="text-white text-lg sm:text-xl font-semibold h-12 sm:h-16 w-full rounded-full border-4 shadow-sm shadow-blue-600 border-blue-600 bg-gradient-to-t from-blue-600 via-blue-500 to-blue-600 hover:brightness-105 transition-all"
                  >
                    {isPro ? 'Purchase' : 'Get Started'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="w-full px-3 md:px-5 pt-1.5 md:pt-2 pb-3 md:pb-5">
      <div className="rounded-xl md:rounded-2xl bg-gradient-to-br from-blue-600 via-blue-600 to-blue-700 text-white p-6 md:p-10 flex flex-col gap-8 md:gap-10">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div className="flex flex-col">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('home');
              }}
              className="flex flex-col text-white w-fit"
            >
              <span className="text-2xl md:text-3xl font-extrabold uppercase tracking-tight leading-none">
                Open
              </span>
              <span className="text-2xl md:text-3xl font-extrabold uppercase tracking-tight leading-none -mt-1.5 md:-mt-2">
                Smile
              </span>
              <span className="text-[9px] font-medium text-blue-100 leading-none mt-2">
                quality healthcare
              </span>
            </a>
            <p className="text-xs md:text-sm text-blue-100 mt-4 max-w-xs leading-relaxed">
              Interactive 3D dental simulations, guided clinical roadmaps, and modern restoration tools{' '}
              <span className="text-white font-semibold">by team</span>{' '}
              <span className="text-white font-extrabold underline decoration-blue-200 underline-offset-4">Matrix</span>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div className="flex flex-col gap-2.5">
              <span className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
                Navigation
              </span>
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={`#${item.targetId}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollTo(item.targetId);
                  }}
                  className="text-white/90 hover:text-white transition-colors font-medium"
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
                Simulations
              </span>
              <a
                href="#services"
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo('services');
                }}
                className="text-white/90 hover:text-white transition-colors font-medium"
              >
                Dental Veneers
              </a>
              <a
                href="#services"
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo('services');
                }}
                className="text-white/90 hover:text-white transition-colors font-medium"
              >
                Dental Crowns
              </a>
              <a
                href="#services"
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo('services');
                }}
                className="text-white/90 hover:text-white transition-colors font-medium"
              >
                Teeth Whitening
              </a>
              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo('about');
                }}
                className="text-white/90 hover:text-white transition-colors font-medium"
              >
                Dental Implants
              </a>
            </div>

            <div className="col-span-2 sm:col-span-1 flex flex-col items-start sm:items-end justify-between gap-3">
              <button
                type="button"
                onClick={() => scrollTo('home')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-blue-600 text-xs md:text-sm font-semibold hover:bg-black hover:text-white transition-colors duration-200"
              >
                <span>Back to top</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  className="-rotate-90"
                >
                  <path
                    d="M1 7h12m0 0L8 2m5 5L8 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-white/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-blue-100/80">
          <span>© {new Date().getFullYear()} Open Smile · by team Matrix</span>
          <span>Advanced Dentistry · High Quality Resources · Best Dental Simulators</span>
        </div>
      </div>
    </footer>
  );
}

function LandingPage({
  onLogin,
  onLaunchSimulator,
}: {
  onLogin: () => void;
  onLaunchSimulator?: () => void;
}) {
  const isMobile = useIsMobile();

  const section1Ref = useRef<HTMLElement | null>(null);
  const s1CardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const s1Reveal = useStaggeredReveal(4);
  const s1Positions = useMaskPositions(section1Ref, s1CardRefs);
  const s1ImageAspect = useImageAspect(HERO_IMAGE);

  const s2Reveal = useStaggeredReveal(4);
  const [simSlide, setSimSlide] = useState({ active: 0, prev: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setSimSlide((s) => ({
        prev: s.active,
        active: (s.active + 1) % section2Images.length,
      }));
    }, 1500);
    return () => clearTimeout(timer);
  }, [simSlide.active]);

  const s3Reveal = useStaggeredReveal(4);
  const [sliderPos, setSliderPos] = useState(4);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const overlayCardsRef = useRef<HTMLDivElement | null>(null);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSliderPos(pct);
  }, []);

  return (
    <div className="bg-white relative">
      {onLaunchSimulator && (
        <button
          onClick={onLaunchSimulator}
          className="fixed top-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-2xl transition-all cursor-pointer flex items-center gap-2"
        >
          <span>Launch 3D Surgical HUD &rarr;</span>
        </button>
      )}
      <Navbar onLogin={onLogin} />

      {/* SECTION 1 - HERO */}
      <section
        id="home"
        ref={(el) => {
          section1Ref.current = el;
          s1Reveal.containerRef.current = el;
        }}
        className="h-screen w-full overflow-hidden flex flex-col pt-[84px] md:pt-[clamp(5.25rem,9.5vh,6rem)] px-3 md:px-5 pb-1.5 md:pb-2 gap-1.5 md:gap-2"
      >
        {featureBars.map((label, i) => (
          <MaskedCard
            key={label}
            bgImage={HERO_IMAGE}
            position={s1Positions[i] ?? DEFAULT_POSITION}
            imageAspect={s1ImageAspect}
            focalX={isMobile ? 0.7 : 0.8}
            fitMode="contain-right"
            topInset={s1Positions[0]?.y ?? 84}
            sideInset={isMobile ? 12 : 20}
            bottomInset={isMobile ? 6 : 8}
            cardRef={(el) => {
              s1CardRefs.current[i] = el;
            }}
            style={s1Reveal.getAnimStyle(i)}
            className="w-full h-14 md:h-[clamp(3rem,8.2vh,5rem)] shrink-0 rounded-xl md:rounded-2xl overflow-hidden relative bg-black"
          >
            <span className="flex items-center justify-center h-full text-white text-lg md:text-3xl font-bold text-center relative z-10 [text-shadow:0_2px_14px_rgba(0,0,0,0.95),0_0_6px_rgba(0,0,0,0.9)]">
              {label}
            </span>
          </MaskedCard>
        ))}

        <MaskedCard
          bgImage={HERO_IMAGE}
          position={s1Positions[3] ?? DEFAULT_POSITION}
          imageAspect={s1ImageAspect}
          focalX={isMobile ? 0.7 : 0.8}
          fitMode="contain-right"
          topInset={s1Positions[0]?.y ?? 84}
          sideInset={isMobile ? 12 : 20}
          bottomInset={isMobile ? 6 : 8}
          cardRef={(el) => {
            s1CardRefs.current[3] = el;
          }}
          style={s1Reveal.getAnimStyle(3)}
          className="w-full flex-1 min-h-0 rounded-xl md:rounded-2xl overflow-hidden relative bg-black"
        >
          <p className="absolute top-4 left-4 md:top-7 md:left-7 text-white/90 text-xs md:text-sm font-semibold leading-4 md:leading-5 max-w-[200px] md:max-w-[300px] z-10 [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
            We wish to provide professional dental Resources
            <br />
            that match the current technologies
          </p>

          <div className="absolute bottom-5 left-3 md:bottom-8 md:left-4 z-10 [text-shadow:0_4px_24px_rgba(0,0,0,0.9)]">
            <span className="block text-white text-base md:text-2xl font-semibold mb-1 md:mb-2">
              by team
            </span>
            <h1 className="text-blue-500 text-[clamp(3rem,min(11vw,15.5vh),11rem)] font-bold leading-[0.82] tracking-tight">
              Matrix
            </h1>
          </div>
        </MaskedCard>
      </section>

      {/* SECTION 2 - SMILE GALLERY */}
      <section
        id="features"
        ref={(el) => {
          s2Reveal.containerRef.current = el;
        }}
        className="min-h-screen md:h-screen w-full overflow-hidden flex flex-col pt-1.5 md:pt-2 px-3 md:px-5 pb-1.5 md:pb-2 gap-1.5 md:gap-2"
      >
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 grid-rows-[auto_auto_auto_auto] md:grid-rows-[1fr_1fr_0.8fr] gap-1.5 md:gap-2">
          {/* Card 0 - Top Left */}
          <div
            style={s2Reveal.getAnimStyle(0)}
            className="rounded-xl md:rounded-2xl overflow-hidden relative min-h-[160px] md:min-h-0 bg-stone-100"
          >
            <h2 className="absolute top-4 left-5 md:top-6 md:left-7 text-black text-2xl md:text-3xl font-bold z-10">
              Smile Gallery
            </h2>
          </div>

          {/* Card 1 - Top Right (spans 2 rows on desktop) */}
          <div
            style={s2Reveal.getAnimStyle(1)}
            className="md:row-span-2 rounded-xl md:rounded-2xl overflow-hidden relative min-h-[280px] md:min-h-0 bg-gradient-to-br from-slate-100 via-white to-sky-50 border border-slate-200/80 shadow-[0_8px_32px_rgba(15,23,42,0.06)]"
          >
            <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-200/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-slate-200/60 blur-3xl" />
            <div className="pointer-events-none absolute inset-0 bg-white/60 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.95)]" />
            {section2Images.map((item, idx) => {
              const isActive = idx === simSlide.active;
              const isPrev = idx === simSlide.prev && simSlide.prev !== simSlide.active;
              return (
                <div
                  key={item.src}
                  style={
                    isActive
                      ? {
                        transformOrigin: 'bottom right',
                        animation: 'popFromRightCorner 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                      }
                      : undefined
                  }
                  className={`absolute inset-0 p-4 md:p-6 flex items-center justify-center ${isActive
                    ? 'z-20'
                    : isPrev
                      ? 'z-10 opacity-0 scale-95 transition-all duration-300'
                      : 'z-0 opacity-0 pointer-events-none'
                    }`}
                >
                  <img
                    src={item.src}
                    alt={item.alt}
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </div>

          {/* Card 2 - Bottom Left */}
          <div
            style={s2Reveal.getAnimStyle(2)}
            className="rounded-xl md:rounded-2xl overflow-hidden relative min-h-[160px] md:min-h-0 bg-stone-100"
          >
            <h2 className="absolute top-4 left-5 md:top-6 md:left-7 text-black text-[clamp(2.5rem,min(7vw,11vh),6rem)] font-bold leading-[0.9] z-10">
              Smile
              <br />
              makeover
            </h2>
          </div>

          {/* Card 3 - Bottom Full Width (Services) */}
          <div
            style={s2Reveal.getAnimStyle(3)}
            className="col-span-1 md:col-span-2 rounded-xl md:rounded-2xl overflow-hidden relative min-h-[200px] md:min-h-0 bg-gradient-to-r from-slate-200/80 via-slate-100/90 to-sky-100/80 border border-slate-200/80 shadow-[0_8px_32px_rgba(15,23,42,0.06)]"
          >
            <div className="pointer-events-none absolute -top-16 left-1/4 w-72 h-48 rounded-full bg-sky-200/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 right-1/4 w-72 h-48 rounded-full bg-slate-300/40 blur-3xl" />
            <div className="pointer-events-none absolute inset-0 bg-white/45 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]" />
            <div id="services" className="relative md:absolute md:inset-0 z-10 flex flex-wrap md:flex-nowrap gap-1.5 md:gap-2 p-2 md:p-3 h-full">
              {services.map((svc, idx) => {
                const isActive = idx === simSlide.active;
                return (
                  <button
                    key={svc.name}
                    type="button"
                    onClick={() =>
                      setSimSlide((s) =>
                        s.active === idx ? s : { prev: s.active, active: idx },
                      )
                    }
                    className={`flex-1 min-w-[calc(50%-4px)] md:min-w-0 rounded-xl md:rounded-2xl p-3 md:p-5 flex flex-col justify-between text-left transition-all duration-300 border ${isActive
                      ? 'bg-white border-white shadow-[0_6px_20px_rgba(15,23,42,0.08)]'
                      : 'bg-white/35 backdrop-blur-xl border-white/60 hover:bg-white/55'
                      }`}
                  >
                    <h3
                      className={`text-xl md:text-[clamp(1.25rem,2.4vw,2.25rem)] font-bold leading-[1.05] whitespace-pre-line transition-colors duration-300 ${isActive ? 'text-black' : 'text-neutral-800'
                        }`}
                    >
                      {svc.name}
                    </h3>
                    {svc.num && (
                      <span
                        className={`self-end w-8 h-8 md:w-10 md:h-10 lg:w-12 lg:h-12 rounded-full border flex items-center justify-center text-xs md:text-sm font-semibold transition-colors duration-300 ${isActive ? 'border-black text-black' : 'border-neutral-500 text-neutral-700'
                          }`}
                      >
                        {svc.num}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3 - IMPLANT DENTISTRY */}
      <section
        id="about"
        ref={(el) => {
          s3Reveal.containerRef.current = el;
        }}
        className="min-h-screen md:h-screen w-full overflow-hidden flex flex-col pt-1.5 md:pt-2 px-3 md:px-5 pb-1.5 md:pb-2 gap-1.5 md:gap-2"
      >
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 md:grid-rows-[minmax(0,1fr)] gap-1.5 md:gap-2">
          {/* LEFT COLUMN */}
          <div className="flex flex-col gap-1.5 md:gap-2 min-h-0">
            {/* 1. Heading Card */}
            <div
              style={s3Reveal.getAnimStyle(0)}
              className="rounded-xl md:rounded-2xl bg-stone-50 p-5 md:p-7 flex flex-col justify-between flex-[1.2] min-h-[180px] md:min-h-0"
            >
              <h2 className="text-[clamp(2.5rem,min(7vw,11.5vh),6.5rem)] font-bold leading-[0.95] text-black">
                Implant
                <br />
                Dentistry
              </h2>
              <p className="text-xs md:text-sm font-semibold text-black">
                Restore Missing Teeth
              </p>
            </div>

            {/* 2. Two Image Cards */}
            <div
              style={s3Reveal.getAnimStyle(1)}
              className="flex gap-1.5 md:gap-2 flex-1 min-h-[140px] md:min-h-0"
            >
              <div className="flex-1 rounded-xl md:rounded-2xl overflow-hidden md:min-h-0">
                <img
                  src={SECTION3_IMG1}
                  alt="Dental implant procedure"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 rounded-xl md:rounded-2xl overflow-hidden md:min-h-0">
                <img
                  src={SECTION3_IMG2}
                  alt="Dental restoration"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* 3. Consultation Card */}
            <div
              id="contact"
              style={s3Reveal.getAnimStyle(2)}
              className="rounded-xl md:rounded-2xl bg-zinc-200 p-5 md:p-7 flex items-end justify-end flex-[0.8] min-h-[160px] md:min-h-0"
            >
              <button
                type="button"
                onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-5 py-3 md:px-8 md:py-5 bg-white rounded-full text-black text-base md:text-xl font-bold hover:scale-105 transition-transform"
              >
                OPEN SMILE
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN - Interactive Before/After Comparison */}
          <div
            ref={sliderRef}
            style={s3Reveal.getAnimStyle(3)}
            onPointerDown={(e) => {
              if (overlayCardsRef.current?.contains(e.target as Node)) return;
              setIsDraggingSlider(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSliderFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (
                !isDraggingSlider &&
                (e.pointerType !== 'mouse' || overlayCardsRef.current?.contains(e.target as Node))
              ) {
                return;
              }
              updateSliderFromClientX(e.clientX);
            }}
            onPointerUp={() => setIsDraggingSlider(false)}
            onPointerCancel={() => setIsDraggingSlider(false)}
            className="rounded-xl md:rounded-2xl overflow-hidden relative min-h-[350px] md:min-h-0 cursor-ew-resize touch-pan-y select-none"
          >
            <img
              src={SECTION3_BEFORE}
              alt="Smiling patient before treatment"
              draggable={false}
              className="w-full h-full object-cover object-top pointer-events-none select-none"
            />
            <img
              src={SECTION3_AFTER}
              alt="Smiling patient after treatment"
              draggable={false}
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none"
            />

            {/* Vertical Divider Line + Handle */}
            <div
              style={{ left: `${sliderPos}%` }}
              className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 z-10 flex flex-col items-center"
            >
              <div className="w-0.5 h-full bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
              <div className="absolute top-[46%] md:top-[52%] -translate-y-1/2 w-9 h-9 md:w-10 md:h-10 rounded-full bg-white shadow-[0_4px_14px_rgba(0,0,0,0.3)] flex items-center justify-center text-neutral-800">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            <div
              ref={overlayCardsRef}
              className="absolute bottom-3 left-3 right-3 md:bottom-5 md:left-5 md:right-5 flex gap-1.5 md:gap-2 z-20 cursor-default"
            >
              {/* Overlay Card 1 */}
              <div className="flex-1 bg-white rounded-xl md:rounded-2xl p-3 md:p-5 flex flex-col justify-between h-36 md:h-[clamp(9.5rem,22vh,13rem)]">
                <h4 className="text-lg md:text-2xl font-bold text-black leading-5 md:leading-7">
                  The Process
                  <br />
                  of Installing
                  <br />
                  Implants
                </h4>
                <div className="self-end w-9 h-9 md:w-12 md:h-12 rounded-full border border-black flex items-center justify-center">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                    className="rotate-[-45deg]"
                  >
                    <path
                      d="M1 7h12m0 0L8 2m5 5L8 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Overlay Card 2 */}
              <div className="flex-1 bg-white/20 backdrop-blur-xl rounded-xl md:rounded-2xl p-3 md:p-5 flex flex-col justify-between h-36 md:h-[clamp(9.5rem,22vh,13rem)]">
                <h4 className="text-lg md:text-2xl font-bold text-white leading-5 md:leading-7">
                  Caring
                  <br />
                  for Dental
                  <br />
                  Implants
                </h4>
                <div className="self-end w-9 h-9 md:w-12 md:h-12 rounded-full border border-white flex items-center justify-center">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                    className="rotate-[-45deg] text-white"
                  >
                    <path
                      d="M1 7h12m0 0L8 2m5 5L8 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 - PRICING */}
      <PricingSection />

      {/* FOOTER */}
      <Footer />
    </div>
  );
}

export function App() {
  const [viewMode, setViewMode] = useState<'simulator' | 'landing'>('simulator');
  const [showSplash, setShowSplash] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [portalTab, setPortalTab] = useState('Home');
  const [roadmapResetKey, setRoadmapResetKey] = useState(0);
  const [hidePortalNavbar, setHidePortalNavbar] = useState(false);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  if (viewMode === 'simulator') {
    return (
      <div
        className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none touch-none"
        style={{ touchAction: 'none', overscrollBehavior: 'none' }}
      >
        {/* Navigation Bar Toggle Button to Return to BDS Platform */}
        <button
          onClick={() => setViewMode('landing')}
          className="fixed top-3 right-56 z-50 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 hover:border-sky-400 text-xs font-bold text-slate-300 hover:text-white transition-all shadow-xl pointer-events-auto cursor-pointer"
        >
          View BDS Platform &rarr;
        </button>

        {/* Person A: 3D Dental Simulation Scene */}
        <div className="absolute inset-0 z-0">
          <DentalCanvas />
        </div>

        {/* Person B: Surgical HUD Overlay */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          <ClinicalHUD />
        </div>
      </div>
    );
  }

  return (
    <>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      {isLoggedIn ? (
        <div className="min-h-screen bg-white">
          {!hidePortalNavbar && (
            <OpenSmilePillNavbar
              activeTab={portalTab}
              onSelectTab={(label) => {
                if (label === 'Roadmaps' && portalTab === 'Roadmaps') {
                  setRoadmapResetKey((k) => k + 1);
                }
                if (label === 'Simulators') {
                  setViewMode('simulator');
                  return;
                }
                setPortalTab(label);
              }}
              onSignOut={() => {
                setIsLoggedIn(false);
                setPortalTab('Home');
                setHidePortalNavbar(false);
                window.scrollTo({ top: 0 });
              }}
            />
          )}
          {portalTab === 'Simulators' && (
            <div className="relative w-screen h-[calc(100vh-60px)] overflow-hidden bg-slate-950">
              <div className="absolute inset-0 z-0">
                <DentalCanvas />
              </div>
              <div className="absolute inset-0 z-10 pointer-events-none">
                <ClinicalHUD />
              </div>
            </div>
          )}
          {portalTab === 'Roadmaps' && (
            <DentalRoadmap
              resetSignal={roadmapResetKey}
              onFullscreenViewChange={setHidePortalNavbar}
            />
          )}
        </div>
      ) : (
        <LandingPage
          onLogin={() => {
            setIsLoggedIn(true);
            setPortalTab('Home');
            window.scrollTo({ top: 0 });
          }}
          onLaunchSimulator={() => setViewMode('simulator')}
        />
      )}
    </>
  );
}

export default App;
