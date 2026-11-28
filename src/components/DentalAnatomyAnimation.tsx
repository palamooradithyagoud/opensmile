import { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface LabelConfig {
  id: string;
  text: string;
  anchorX: number;
  anchorY: number;
  elbowX: number;
  endX: number;
  labelX: number;
  y: number;
  align: 'left' | 'right';
}

const LABELS: LabelConfig[] = [
  // Left column (point to separated outer tooth & left apical vessels without crossing tooth)
  {
    id: 'crown',
    text: 'Dental crown',
    anchorX: 144,
    anchorY: 108,
    elbowX: 98,
    endX: 74,
    labelX: -60,
    y: 94,
    align: 'left',
  },
  {
    id: 'root',
    text: 'Tooth root',
    anchorX: 164,
    anchorY: 292,
    elbowX: 98,
    endX: 74,
    labelX: -60,
    y: 288,
    align: 'left',
  },
  {
    id: 'vessels',
    text: 'Blood vessels and nerves',
    anchorX: 314,
    anchorY: 376,
    elbowX: 204,
    endX: 178,
    labelX: -60,
    y: 376,
    align: 'left',
  },

  // Right column (6 clean spaced textbook layers on shifted cross-section x+18)
  {
    id: 'enamel',
    text: 'Enamel',
    anchorX: 412,
    anchorY: 66,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 66,
    align: 'right',
  },
  {
    id: 'dentin',
    text: 'Dentin',
    anchorX: 416,
    anchorY: 120,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 120,
    align: 'right',
  },
  {
    id: 'pulp',
    text: 'Pulp chamber',
    anchorX: 368,
    anchorY: 166,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 176,
    align: 'right',
  },
  {
    id: 'gingiva',
    text: 'Gingiva',
    anchorX: 440,
    anchorY: 220,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 232,
    align: 'right',
  },
  {
    id: 'cementum',
    text: 'Cementum',
    anchorX: 414,
    anchorY: 284,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 286,
    align: 'right',
  },
  {
    id: 'canal',
    text: 'Root canal',
    anchorX: 391,
    anchorY: 320,
    elbowX: 468,
    endX: 490,
    labelX: 500,
    y: 342,
    align: 'right',
  },
];

export function DentalAnatomyAnimation() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wholeGroupRef = useRef<SVGGElement | null>(null);
  const outerShellRef = useRef<SVGGElement | null>(null);
  const crossSectionRef = useRef<SVGGElement | null>(null);
  const internalGroupRef = useRef<SVGGElement | null>(null);
  const vesselsRef = useRef<SVGGElement | null>(null);
  const gingivaRef = useRef<SVGGElement | null>(null);
  const cuspShiftRef = useRef<SVGGElement | null>(null);
  const labelLineRefs = useRef<(SVGPathElement | null)[]>([]);
  const labelDotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const labelTextRefs = useRef<(SVGTextElement | null)[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timeline: gsap.core.Timeline | null = null;

    const ctx = gsap.context(() => {
      // Measure & prep SVG line dash lengths for smooth draw-in
      labelLineRefs.current.forEach((pathEl) => {
        if (!pathEl) return;
        const len = pathEl.getTotalLength();
        gsap.set(pathEl, { strokeDasharray: len, strokeDashoffset: len, opacity: 0 });
      });
      gsap.set(labelDotRefs.current, { opacity: 0, scale: 0, transformOrigin: 'center center' });
      gsap.set(labelTextRefs.current, { opacity: 0 });

      // Initial assembled state (intact tooth centered at x=0)
      gsap.set(wholeGroupRef.current, { x: 0, scaleX: 1, transformOrigin: '340px 210px' });
      gsap.set(outerShellRef.current, { x: 0, scaleX: 1, transformOrigin: '340px 210px' });
      gsap.set(crossSectionRef.current, { x: 0, opacity: 0, scaleX: 1, transformOrigin: '340px 210px' });
      gsap.set(internalGroupRef.current, { opacity: 0, scale: 0.96, transformOrigin: '340px 210px' });
      gsap.set(vesselsRef.current, { opacity: 0, y: 6 });
      gsap.set(gingivaRef.current, { opacity: 0.9 });
      gsap.set(cuspShiftRef.current, { x: 0 });

      const tl = gsap.timeline({
        repeat: -1,
        paused: true,
        defaults: { ease: 'power2.inOut' },
      });

      // 0–2s: Gently rotate complete intact tooth for 3D depth
      tl.to(outerShellRef.current, { scaleX: 0.91, duration: 0.9, ease: 'sine.inOut' }, 0)
        .to(cuspShiftRef.current, { x: -12, duration: 0.9, ease: 'sine.inOut' }, 0)
        .to(outerShellRef.current, { scaleX: 0.94, duration: 1.1, ease: 'sine.inOut' }, 0.9)
        .to(cuspShiftRef.current, { x: 10, duration: 1.1, ease: 'sine.inOut' }, 0.9)

        // 2–4s: Settle angle and smoothly separate outer shell to the left
        .to(outerShellRef.current, { scaleX: 1, x: -128, duration: 1.9, ease: 'power3.inOut' }, 2.0)
        .to(cuspShiftRef.current, { x: 0, duration: 1.2, ease: 'power2.out' }, 2.0)
        .to(crossSectionRef.current, { opacity: 1, x: 18, duration: 1.4, ease: 'power2.out' }, 2.3)

        // 4–6s: Reveal internal anatomical structures cleanly
        .to(internalGroupRef.current, { opacity: 1, scale: 1, duration: 1.4, ease: 'power2.out' }, 4.0)
        .to(gingivaRef.current, { opacity: 1, duration: 0.9 }, 4.2)
        .to(vesselsRef.current, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 4.6)

        // 6–8s: Sequentially reveal all 9 anatomical labels and connecting lines
        .to(
          labelDotRefs.current,
          { opacity: 1, scale: 1, duration: 0.25, stagger: 0.19, ease: 'back.out(2)' },
          6.0,
        )
        .to(
          labelLineRefs.current,
          { strokeDashoffset: 0, opacity: 1, duration: 0.38, stagger: 0.19, ease: 'power2.out' },
          6.05,
        )
        .to(
          labelTextRefs.current,
          { opacity: 1, duration: 0.3, stagger: 0.19, ease: 'power1.out' },
          6.15,
        )

        // 8–12s: Hold complete anatomical view
        .to(wholeGroupRef.current, { duration: 4.0 }, 8.0)

        // 12–14s: Hide labels and smoothly reassemble the tooth
        .to(
          [labelTextRefs.current, labelDotRefs.current, labelLineRefs.current],
          { opacity: 0, duration: 0.45, ease: 'power2.in' },
          12.0,
        )
        .set(labelLineRefs.current, {
          strokeDashoffset: (_i: number, el: SVGPathElement) => el.getTotalLength(),
        }, 12.5)
        .set(labelDotRefs.current, { scale: 0 }, 12.5)
        .to(vesselsRef.current, { opacity: 0, y: 6, duration: 0.7 }, 12.2)
        .to(internalGroupRef.current, { opacity: 0, scale: 0.96, duration: 0.8 }, 12.3)
        .to(crossSectionRef.current, { opacity: 0, x: 0, duration: 1.0 }, 12.6)
        .to(outerShellRef.current, { x: 0, scaleX: 1, duration: 1.4, ease: 'power3.inOut' }, 12.55);

      timeline = tl;

      if (prefersReducedMotion) {
        tl.seek(9.5).pause();
        return;
      }
    }, container);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!timeline || prefersReducedMotion) return;
        if (entries.some((entry) => entry.isIntersecting)) {
          timeline.play();
        } else {
          timeline.pause();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      timeline?.kill();
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full bg-white flex items-center justify-center overflow-hidden"
    >
      <svg
        viewBox="-78 44 714 354"
        className="w-full h-auto max-h-[205px] block select-none"
        role="img"
        aria-label="Anatomical diagram of a human molar tooth"
      >
        <rect x="-78" y="44" width="714" height="354" fill="#FFFFFF" />

        {/* Subtle textbook reference rings */}
        <circle cx="340" cy="206" r="144" fill="none" stroke="#E5EFF7" strokeWidth="1.5" />
        <circle
          cx="340"
          cy="206"
          r="130"
          fill="none"
          stroke="#E5EFF7"
          strokeWidth="1.25"
          strokeDasharray="4 6"
        />

        <g ref={wholeGroupRef}>
          {/* Cross-section Internal Molar (positioned centered at x=340, nudged +18 when open) */}
          <g ref={crossSectionRef}>
            {/* Gingiva collar behind cervical neck */}
            <g ref={gingivaRef}>
              <path
                d="M 244 202 C 266 208 286 210 340 210 C 394 210 414 208 436 202 L 434 232 C 412 238 390 236 340 236 C 290 236 268 238 246 232 Z"
                fill="#EFC7CC"
              />
            </g>

            {/* Enamel + Cementum Outer Silhouette */}
            {/* Enamel upper crown */}
            <path
              d="M 272 204 C 254 176 248 134 252 102 C 256 72 278 58 304 60 C 321 62 332 70 340 74 C 348 70 359 62 376 60 C 402 58 424 72 428 102 C 432 134 426 176 408 204 L 402 206 C 416 176 420 136 416 104 C 413 80 395 69 374 71 C 358 72 347 80 340 84 C 333 80 322 72 306 71 C 285 69 267 80 264 104 C 260 136 264 176 278 206 Z"
              fill="#FFFFFF"
              stroke="#6E92B2"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Cementum lower root outer sheath */}
            <path
              d="M 272 204 C 276 238 280 286 290 332 C 296 355 305 362 313 356 C 322 348 326 306 330 276 C 334 254 337 250 340 250 C 343 250 346 254 350 276 C 354 306 358 348 367 356 C 375 362 384 355 390 332 C 400 286 404 238 408 204 L 400 206 C 396 240 392 284 383 326 C 378 345 373 349 369 345 C 362 337 357 294 352 268 C 347 246 344 242 340 242 C 336 242 333 246 328 268 C 323 294 318 337 311 345 C 307 349 302 345 297 326 C 288 284 284 240 280 206 Z"
              fill="#D2DDD0"
              stroke="#8DA38A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Internal Anatomical Layers */}
            <g ref={internalGroupRef}>
              {/* Dentin body */}
              <path
                d="M 278 205 C 264 175 260 136 264 104 C 267 80 285 69 306 71 C 322 72 333 80 340 84 C 347 80 358 72 374 71 C 395 69 413 80 416 104 C 420 136 416 175 402 205 C 397 238 392 284 383 326 C 378 345 373 349 369 345 C 362 337 357 294 352 268 C 347 246 344 242 340 242 C 336 242 333 246 328 268 C 323 294 318 337 311 345 C 307 349 302 345 297 326 C 288 284 283 238 278 205 Z"
                fill="#E8CE96"
                stroke="#C5A66C"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />

              {/* Pulp Chamber */}
              <path
                d="M 340 124 C 331 112 314 106 303 114 C 292 122 293 144 303 166 C 312 186 318 204 322 224 L 358 224 C 362 204 368 186 377 166 C 387 144 388 122 377 114 C 366 106 349 112 340 124 Z"
                fill="#CA6E77"
              />

              {/* Root Canals */}
              <path
                d="M 322 214 C 320 240 310 292 303 342 C 302 347 306 348 308 343 C 316 296 326 248 335 224 C 338 218 342 218 345 224 C 354 248 364 296 372 343 C 374 348 378 347 377 342 C 370 292 360 240 358 214 Z"
                fill="#CA6E77"
              />

              {/* Central Vascular Pulp Line */}
              <path
                d="M 340 142 L 340 208 M 340 208 C 329 224 317 278 306 344 M 340 208 C 351 224 363 278 374 344"
                fill="none"
                stroke="#8F3C46"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>

            {/* Apical Blood Vessels and Nerves */}
            <g ref={vesselsRef}>
              {/* Left root neurovascular bundle */}
              <path
                d="M 304 346 C 300 364 292 376 280 384"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 307 346 C 305 365 299 378 292 387"
                fill="none"
                stroke="#0284C7"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 310 345 C 311 364 308 378 304 388"
                fill="none"
                stroke="#D97706"
                strokeWidth="1.8"
                strokeLinecap="round"
              />

              {/* Right root neurovascular bundle */}
              <path
                d="M 372 346 C 374 364 380 377 390 385"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 375 346 C 378 364 385 376 398 384"
                fill="none"
                stroke="#0284C7"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M 378 344 C 383 360 392 372 405 380"
                fill="none"
                stroke="#D97706"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Outer Complete Molar Shell (covers cross-section at 0-2s, slides left at 2-4s) */}
          <g ref={outerShellRef}>
            <path
              d="M 272 204 C 254 176 248 134 252 102 C 256 72 278 58 304 60 C 321 62 332 70 340 74 C 348 70 359 62 376 60 C 402 58 424 72 428 102 C 432 134 426 176 408 204 C 404 238 400 286 390 332 C 384 355 375 362 367 356 C 358 348 354 306 350 276 C 346 254 343 250 340 250 C 337 250 334 254 330 276 C 326 306 322 348 313 356 C 305 362 296 355 290 332 C 280 286 276 238 272 204 Z"
              fill="#FFFFFF"
              stroke="#6E92B2"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />

            {/* Occlusal cusp contour lines shifting subtly during 0-2s rotation */}
            <g ref={cuspShiftRef}>
              <path
                d="M 275 104 C 284 82 308 80 324 88"
                fill="none"
                stroke="#CBE0F2"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 405 104 C 396 82 372 80 356 88"
                fill="none"
                stroke="#CBE0F2"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M 318 106 C 331 114 349 114 362 106"
                fill="none"
                stroke="#A5C4DE"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>

        {/* Sequential Medical Blue Connecting Lines & Anatomical Labels */}
        <g>
          {LABELS.map((item, idx) => (
            <g key={item.id}>
              <path
                ref={(el) => {
                  labelLineRefs.current[idx] = el;
                }}
                d={`M ${item.anchorX} ${item.anchorY} L ${item.elbowX} ${item.anchorY} L ${item.endX} ${item.y} L ${
                  item.align === 'right' ? item.endX + 4 : item.endX - 4
                } ${item.y}`}
                fill="none"
                stroke="#1E5C94"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                ref={(el) => {
                  labelDotRefs.current[idx] = el;
                }}
                cx={item.anchorX}
                cy={item.anchorY}
                r="3.5"
                fill="#1E5C94"
              />
              <text
                ref={(el) => {
                  labelTextRefs.current[idx] = el;
                }}
                x={item.labelX}
                y={item.y + 4.5}
                textAnchor="start"
                fill="#0F3A60"
                fontSize={item.id === 'vessels' ? '15.5' : '17'}
                fontWeight="600"
                fontFamily="Open Sauce One, -apple-system, BlinkMacSystemFont, sans-serif"
              >
                {item.text}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

export default DentalAnatomyAnimation;
