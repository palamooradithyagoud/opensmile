import { useEffect, useRef, useState } from 'react';

export type MaterialId =
  | 'gypsum'
  | 'impression'
  | 'wax'
  | 'cement'
  | 'composite'
  | 'ceramic';

export interface MaterialSlide {
  id: MaterialId;
  label: string;
  renderArtwork: () => JSX.Element;
}

export const MATERIAL_SLIDES: MaterialSlide[] = [
  {
    id: 'gypsum',
    label: 'Gypsum',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="54" ry="7.5" fill="#DCE9F5" />
        {/* Gypsum powder mound */}
        <path
          d="M 80 72 C 92 52 108 34 120 34 C 132 34 148 52 160 72 Z"
          fill="#F6F3EA"
          stroke="#CFC9B8"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M 101 58 L 118 46 L 128 54"
          fill="none"
          stroke="#DDD7C5"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Mixing bowl */}
        <path
          d="M 70 72 C 70 112 91 129 120 129 C 149 129 170 112 170 72 Z"
          fill="#7D9FC1"
          stroke="#4F7396"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <ellipse
          cx="120"
          cy="72"
          rx="50"
          ry="13"
          fill="#E4EEF7"
          stroke="#4F7396"
          strokeWidth="2.2"
        />
        {/* Inner gypsum surface in rim */}
        <path
          d="M 80 71 C 94 53 108 35 120 35 C 132 35 146 53 160 71 C 146 79 94 79 80 71 Z"
          fill="#F6F3EA"
          stroke="#CFC9B8"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M 100 58 L 117 45 L 126 52"
          fill="none"
          stroke="#DED8C6"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'impression',
    label: 'Impression material',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="54" ry="7.5" fill="#DCE9F5" />
        {/* Bottom tray handle */}
        <rect
          x="108"
          y="96"
          width="24"
          height="34"
          rx="7"
          fill="#7D9FC1"
          stroke="#4F7396"
          strokeWidth="2.4"
        />
        {/* U-shaped impression tray */}
        <path
          d="M 78 96 C 64 78 66 44 88 28 C 107 14 133 14 152 28 C 174 44 176 78 162 96 L 147 84 C 154 72 153 51 140 42 C 128 33 112 33 100 42 C 87 51 86 72 93 84 Z"
          fill="#7D9FC1"
          stroke="#4F7396"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Impression material fill */}
        <path
          d="M 83 88 C 72 72 74 46 92 34 C 109 22 131 22 148 34 C 166 46 168 72 157 88 L 148 80 C 154 68 153 50 140 41 C 128 32 112 32 100 41 C 87 50 86 68 92 80 Z"
          fill="#DDA3AA"
          stroke="#B47680"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Dental arch indentation wells */}
        <circle cx="92" cy="56" r="5" fill="#BE7D87" />
        <circle cx="104" cy="39" r="5.5" fill="#BE7D87" />
        <circle cx="120" cy="33" r="6" fill="#BE7D87" />
        <circle cx="136" cy="39" r="5.5" fill="#BE7D87" />
        <circle cx="148" cy="56" r="5" fill="#BE7D87" />
      </svg>
    ),
  },
  {
    id: 'wax',
    label: 'Dental wax',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="54" ry="7.5" fill="#DCE9F5" />
        {/* Front-left face */}
        <polygon
          points="74,54 106,68 106,122 74,108"
          fill="#D3929D"
          stroke="#B3707B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Front-right face */}
        <polygon
          points="106,68 166,52 166,106 106,122"
          fill="#DF9FA9"
          stroke="#B3707B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Layered sheet lines */}
        <path
          d="M 74 68 L 106 82 L 166 66 M 74 82 L 106 96 L 166 80 M 74 95 L 106 109 L 166 93"
          fill="none"
          stroke="#B3707B"
          strokeWidth="1.5"
        />
        {/* Top block face */}
        <polygon
          points="74,54 134,38 166,52 106,68"
          fill="#EBB6BF"
          stroke="#B3707B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Slightly shifted top loose wax sheet */}
        <polygon
          points="88,43 138,30 160,39 110,52"
          fill="#F2C7CE"
          stroke="#B3707B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'cement',
    label: 'Dental cement',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="58" ry="7.5" fill="#DCE9F5" />
        {/* Left Powder Bottle */}
        <rect
          x="74"
          y="40"
          width="44"
          height="84"
          rx="9"
          fill="#FFFFFF"
          stroke="#5F82A2"
          strokeWidth="2.2"
        />
        <rect
          x="78"
          y="25"
          width="36"
          height="16"
          rx="4"
          fill="#7699BC"
          stroke="#547696"
          strokeWidth="2"
        />
        <rect x="75" y="61" width="42" height="33" fill="#BDD4E8" />
        <path
          d="M 96 71 V 84 M 89.5 77.5 H 102.5"
          stroke="#4A7196"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Right Liquid Vial / Cup */}
        <path
          d="M 134 50 L 170 50 L 164 123 L 140 123 Z"
          fill="#ECF2F7"
          stroke="#6C8AA6"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect
          x="130"
          y="40"
          width="44"
          height="10"
          rx="2.5"
          fill="#7699BC"
          stroke="#547696"
          strokeWidth="2"
        />
        <rect x="142" y="68" width="20" height="22" rx="1.5" fill="#BDD4E8" />
      </svg>
    ),
  },
  {
    id: 'composite',
    label: 'Composite resin',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="54" ry="7.5" fill="#DCE9F5" />
        {/* Extruded composite globule */}
        <path
          d="M 148 112 C 154 102 170 105 174 114 C 178 123 166 129 156 126 C 149 124 145 117 148 112 Z"
          fill="#E1C798"
          stroke="#BE9F6B"
          strokeWidth="2"
        />
        {/* Angled Syringe Dispenser */}
        <g transform="rotate(-40 116 78)">
          {/* Plunger thumb pad */}
          <rect x="100" y="16" width="32" height="8" rx="3" fill="#5D748B" />
          {/* Plunger stem */}
          <rect x="110" y="24" width="12" height="20" fill="#9EB2C5" />
          {/* Dark charcoal barrel */}
          <rect
            x="100"
            y="43"
            width="32"
            height="62"
            rx="6"
            fill="#3B4B5E"
            stroke="#273444"
            strokeWidth="1.8"
          />
          {/* Light blue label band */}
          <rect x="101" y="59" width="30" height="26" fill="#C5DAEC" />
          {/* Nozzle tip */}
          <path
            d="M 111 105 L 121 105 L 119 122 L 113 122 Z"
            fill="#E2E9F0"
            stroke="#5D748B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    ),
  },
  {
    id: 'ceramic',
    label: 'Dental ceramic',
    renderArtwork: () => (
      <svg viewBox="0 0 240 150" className="w-full h-full max-h-[140px]" aria-hidden="true">
        <ellipse cx="120" cy="136" rx="54" ry="7.5" fill="#DCE9F5" />
        {/* Ceramic Crown Shell */}
        <path
          d="M 78 66 C 72 41 90 29 108 36 C 115 39 118 42 120 44 C 122 42 125 39 132 36 C 150 29 168 41 162 66 C 160 88 156 105 151 118 C 138 128 102 128 89 118 C 84 105 80 88 78 66 Z"
          fill="#FAF7EE"
          stroke="#91ABC2"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Smooth occlusal groove contour lines */}
        <path
          d="M 88 53 C 94 44 105 44 112 49 M 152 53 C 146 44 135 44 128 49"
          fill="none"
          stroke="#DAE6F2"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 110 61 C 116 66 124 66 130 61"
          fill="none"
          stroke="#BDD0E2"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Crown cervical margin opening rim */}
        <path
          d="M 89 118 C 102 112 138 112 151 118"
          fill="none"
          stroke="#B4C6D6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

export function DentalMaterialsAnimation() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [slide, setSlide] = useState({ active: 0, prev: 0 });
  const [inView, setInView] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setPrefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.1 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || prefersReducedMotion) return;

    const timer = window.setTimeout(() => {
      setSlide((s) => ({
        prev: s.active,
        active: (s.active + 1) % MATERIAL_SLIDES.length,
      }));
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [slide.active, inView, prefersReducedMotion]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[196px] bg-white overflow-hidden select-none"
      role="img"
      aria-label={`Dental material illustration: ${MATERIAL_SLIDES[slide.active].label}`}
    >
      {MATERIAL_SLIDES.map((item, idx) => {
        const isActive = idx === slide.active;
        const isPrev = idx === slide.prev && slide.prev !== slide.active;

        return (
          <div
            key={item.id}
            style={
              isActive && !prefersReducedMotion
                ? {
                    transformOrigin: 'bottom right',
                    animation: 'popFromRightCorner 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                  }
                : undefined
            }
            className={`absolute inset-0 flex flex-col items-center justify-center px-4 py-2 ${
              isActive
                ? 'z-20'
                : isPrev
                  ? 'z-10 opacity-0 scale-95 transition-all duration-300'
                  : 'z-0 opacity-0 pointer-events-none'
            }`}
          >
            <div className="w-full max-w-[230px] h-[142px] flex items-center justify-center">
              {item.renderArtwork()}
            </div>
            <span className="mt-1 text-sm sm:text-[15px] font-bold text-[#1E4368] tracking-tight">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default DentalMaterialsAnimation;
