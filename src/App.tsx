import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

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

function Navbar() {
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
          className="hidden md:block relative overflow-hidden group px-6 py-2.5 bg-black text-white rounded-full text-sm font-semibold transition-colors duration-300"
        >
          <span className="absolute inset-0 bg-blue-500 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
          <span className="relative z-10">Login</span>
        </button>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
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

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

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
  const [sliderPos, setSliderPos] = useState(57.5);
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
    <div className="bg-white">
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <Navbar />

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
        id="pricing"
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
              src={SECTION3_AFTER}
              alt="Smiling patient after treatment"
              draggable={false}
              className="w-full h-full object-cover object-top pointer-events-none select-none"
            />
            <img
              src={SECTION3_BEFORE}
              alt="Smiling patient before treatment"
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
    </div>
  );
}

export default App;
