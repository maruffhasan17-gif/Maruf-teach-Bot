import React, { createContext, useContext, useEffect, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';

export const SnowfallContext = createContext({ enabled: true, darkMode: false });

// Ultra-realistic, delicately sculpted 3D snowdrift settled along the top crest
// of primary CTA buttons (auto-hides cleanly when user switches Snowfall OFF).
export function ButtonSnowCap({ variant = 'pill', className = '' }) {
  const ctx = useContext(SnowfallContext);
  const enabled = typeof ctx === 'boolean' ? ctx : ctx?.enabled !== false;
  const darkMode = typeof ctx === 'object' ? Boolean(ctx?.darkMode) : false;
  const uid = useId().replace(/:/g, '');
  if (!enabled) return null;

  const isPill = variant === 'pill';
  const posClass = isPill
    ? 'left-[24px] w-[calc(100%-48px)] -top-[4px] h-[13px]'
    : 'left-[12px] w-[calc(100%-24px)] -top-[4px] h-[13px]';

  return (
    <svg
      viewBox="0 0 260 22"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute z-30 ${posClass} ${className}`}
    >
      <defs>
        {/* 3D Sunlit Snow-Top to Soft Glacier-Blue Subsurface Underside (Higher ice contrast in Light Mode!) */}
        <linearGradient id={`tpSnowFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="52%" stopColor={darkMode ? '#F8FAFF' : '#EFF6FF'} stopOpacity="0.98" />
          <stop offset="100%" stopColor={darkMode ? '#D6E0FF' : '#BFDBFE'} stopOpacity="0.95" />
        </linearGradient>
        {/* Secondary Soft Snow Layer for Realistic Drift Depth */}
        <linearGradient id={`tpSnowRidge-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="100%" stopColor={darkMode ? '#EEF2FF' : '#DBEAFE'} stopOpacity="0.88" />
        </linearGradient>
        {/* Soft Ambient Occlusion Contact Shadow Resting on Button Surface */}
        <filter id={`tpSnowShadow-${uid}`} x="-4%" y="-12%" width="108%" height="155%">
          <feDropShadow
            dx="0"
            dy="1.8"
            stdDeviation="1.4"
            floodColor={darkMode ? '#1E1B4B' : '#312E81'}
            floodOpacity={darkMode ? '0.24' : '0.26'}
          />
        </filter>
      </defs>

      <g filter={`url(#tpSnowShadow-${uid})`}>
        {/* Natural Asymmetric Drifted Snow Bank */}
        <path
          d="M 4 11 C 14 2, 34 1, 52 5 C 66 8, 82 9, 98 6 C 114 3, 128 7, 146 8 C 166 9, 182 3, 204 2 C 224 1, 242 3, 256 11 C 246 14, 232 15, 218 13 C 204 11, 192 16, 176 14 C 162 12, 148 11, 132 13 C 118 15, 106 11, 90 12 C 74 13, 62 17, 46 14 C 32 11, 16 15, 4 11 Z"
          fill={`url(#tpSnowFill-${uid})`}
          stroke={darkMode ? 'none' : 'rgba(129, 140, 248, 0.24)'}
          strokeWidth={darkMode ? '0' : '1'}
        />
        {/* Sculpted Sunlit Upper Crest Highlight */}
        <path
          d="M 10 9 C 22 3, 38 3, 52 6 C 64 9, 78 10, 94 7 C 110 4, 126 8, 144 9 C 164 10, 184 4, 204 3.5 C 222 3, 238 5, 250 9 C 236 8, 222 6.5, 204 7 C 184 7.5, 164 12, 144 11 C 126 10, 110 7, 94 9.5 C 78 12, 64 11, 50 8.5 C 36 6, 22 6.5, 10 9 Z"
          fill={`url(#tpSnowRidge-${uid})`}
        />
        {/* Crisp Specular Top Rim Glint */}
        <path
          d="M 16 6.2 C 28 2.8, 42 3.2, 54 6"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.95"
        />
        <path
          d="M 188 4.4 C 204 2.2, 224 2.5, 240 6"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.95"
        />
      </g>

      {/* Delicate Frost Crystal Micro-Sparkles */}
      <circle cx="34" cy="5.5" r="1.2" fill="#FFFFFF" fillOpacity="0.98" />
      <circle cx="208" cy="4.8" r="1.3" fill="#FFFFFF" fillOpacity="0.98" />
      <circle cx="114" cy="6.8" r="0.95" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}

// ============================================================================
// TRUSTPAY WINTER EDITION:
// 1. Ultra-Realistic Slow 60fps Aerodynamic Physics Snowfall (Light + Dark tuned)
// 2. Sculpted 3D-Shaded Santa Hat (Strictly for Profile Avatar Top-Left Corner)
// 3. Crisp 6-Point Vector Snowflake Icon for User ON/OFF Toggle
// ============================================================================

export function SnowflakeIcon({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 2v20M2 12h20" />
      <path d="m4.93 4.93 14.14 14.14M19.07 4.93 4.93 19.07" />
      <path d="m10 4 2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2" />
    </svg>
  );
}

// Sculpted, realistic velvety Santa Hat designed to perch naturally on the
// top-left rounded corner of the Profile Page user avatar card.
export function TrustPaySantaHat({ className = '' }) {
  return (
    <svg
      viewBox="0 0 88 76"
      fill="none"
      aria-hidden="true"
      className={`tp-santa-hat-sway pointer-events-none select-none ${className}`}
      style={{ transformOrigin: '58% 68%' }}
    >
      <defs>
        {/* Velvety Crimson Crown Gradient */}
        <radialGradient id="tpHatVelvet" cx="56%" cy="32%" r="65%" fx="60%" fy="24%">
          <stop offset="0%" stopColor="#FF5B6E" />
          <stop offset="38%" stopColor="#E11D48" />
          <stop offset="76%" stopColor="#B91C1C" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>
        {/* Deep Fold Shadow */}
        <linearGradient id="tpHatCrease" x1="22" y1="22" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5C0B16" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#991B1B" stopOpacity="0" />
        </linearGradient>
        {/* Soft Specular Velvet Sheen */}
        <linearGradient id="tpHatSheen" x1="42" y1="10" x2="64" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE4E6" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#FFE4E6" stopOpacity="0" />
        </linearGradient>
        {/* Fluffy Faux-Fur Trim Gradient */}
        <linearGradient id="tpHatFur" x1="32" y1="30" x2="54" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="58%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        {/* Plush Pom-Pom Gradient */}
        <radialGradient id="tpHatPom" cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </radialGradient>
        {/* Soft Grounding Contact Shadow */}
        <filter id="tpHatShadow" x="-15%" y="-15%" width="135%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#1E1B4B" floodOpacity="0.28" />
        </filter>
      </defs>

      <g filter="url(#tpHatShadow)">
        {/* Main Velvet Crown Draping Naturally to the Top-Left */}
        <path
          d="M27 52 C24 34, 33 15, 51 11 C61 9, 71 14, 75 24 C63 22, 54 27, 48 36 C41 44, 35 49, 27 52 Z"
          fill="url(#tpHatVelvet)"
        />
        {/* Trailing Drooped Hat Tail Flowing Left toward Pom-Pom */}
        <path
          d="M52 11 C36 9, 20 18, 13 33 C12 36, 15 40, 19 38 C24 35, 29 31, 35 31 C40 24, 46 17, 52 11 Z"
          fill="url(#tpHatVelvet)"
        />
        {/* Natural Velvet Fold Shadow */}
        <path
          d="M36 30 C42 22, 48 16, 56 14 C47 21, 41 29, 36 39 C34 36, 34 33, 36 30 Z"
          fill="url(#tpHatCrease)"
        />
        {/* Subtle Specular Velvet Highlight */}
        <path
          d="M46 14 C54 12, 62 15, 67 21 C60 19, 53 20, 47 24 C44 20, 44 16, 46 14 Z"
          fill="url(#tpHatSheen)"
        />

        {/* Sculpted Multi-Puff Lambskin Fur Cuff Band */}
        <path
          d="M24 55 C21 51, 24 45, 29 45 C31 40, 38 38, 43 41 C47 36, 55 34, 60 37 C66 34, 73 36, 76 41 C79 45, 76 51, 71 51 C66 53, 60 54, 54 55 C47 57, 39 59, 32 59 C27 60, 25 58, 24 55 Z"
          fill="url(#tpHatFur)"
          stroke="#E2E8F0"
          strokeWidth="0.9"
        />
        {/* Fur Soft Inner Puff Highlights */}
        <path
          d="M29 49 C34 46, 41 45, 48 44 C56 43, 64 41, 71 42"
          stroke="#FFFFFF"
          strokeOpacity="0.85"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Fluffy Pom-Pom on Left Tip */}
        <circle cx="13.5" cy="36.5" r="8.2" fill="url(#tpHatPom)" stroke="#E2E8F0" strokeWidth="0.9" />
        <circle cx="11.2" cy="33.8" r="2.6" fill="#FFFFFF" fillOpacity="0.9" />
      </g>
    </svg>
  );
}

// Build high-DPI pre-rendered snowflake crystal & bokeh sprites so 60fps canvas
// rendering stays ultra-crisp on retina mobile screens with minimal CPU/battery load.
function buildSnowSprites(darkMode) {
  const makeSprite = (size, drawFn) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, size);
    return c;
  };

  // Palette tuned so flakes look genuinely crystalline & clearly visible
  // on BOTH crisp white/lavender Light Mode (whisper-soft frost) AND deep midnight Dark Mode!
  const strokeMain = darkMode ? 'rgba(255, 255, 255, 0.96)' : 'rgba(116, 152, 232, 0.56)';
  const strokeMid = darkMode ? 'rgba(224, 242, 254, 0.95)' : 'rgba(134, 142, 236, 0.50)';
  const strokeInner = darkMode ? 'rgba(224, 242, 254, 0.95)' : 'rgba(255, 255, 255, 0.96)';
  const haloInner = darkMode ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.88)';
  const haloMid = darkMode ? 'rgba(186, 230, 253, 0.42)' : 'rgba(147, 197, 253, 0.22)';
  const haloEdge = darkMode ? 'rgba(186, 230, 253, 0)' : 'rgba(147, 197, 253, 0)';

  // 1. Detailed 6-Point Dendritic Snowflake Crystal
  const dendrite1 = makeSprite(64, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const r = s * 0.41;

    // Soft atmospheric frost halo
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.15);
    g.addColorStop(0, haloInner);
    g.addColorStop(0.42, haloMid);
    g.addColorStop(1, haloEdge);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';

    // Crisp glacial ice-blue crystal rim + shadow in Light Mode, diamond-white in Dark Mode
    for (let pass = 0; pass < 2; pass++) {
      if (!darkMode && pass === 0) {
        ctx.shadowColor = 'rgba(99, 130, 235, 0.26)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.strokeStyle = pass === 0 ? strokeMain : strokeInner;
      ctx.lineWidth = pass === 0 ? (darkMode ? 2.4 : 2.9) : (darkMode ? 1.35 : 1.2);

      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 3) * i);
        // Main spine
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.stroke();

        // Outer branches
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.68);
        ctx.lineTo(-r * 0.23, -r * 0.87);
        ctx.moveTo(0, -r * 0.68);
        ctx.lineTo(r * 0.23, -r * 0.87);
        ctx.stroke();

        // Mid branches
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.38);
        ctx.lineTo(-r * 0.24, -r * 0.56);
        ctx.moveTo(0, -r * 0.38);
        ctx.lineTo(r * 0.24, -r * 0.56);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Center ice crystal core dot
    ctx.fillStyle = darkMode ? '#FFFFFF' : '#EFF6FF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 2. Stellar 6-Point Star Plate Crystal
  const dendrite2 = makeSprite(64, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const r = s * 0.39;

    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.12);
    g.addColorStop(0, haloInner);
    g.addColorStop(0.45, haloMid);
    g.addColorStop(1, haloEdge);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';

    for (let pass = 0; pass < 2; pass++) {
      if (!darkMode && pass === 0) {
        ctx.shadowColor = 'rgba(115, 118, 235, 0.24)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.strokeStyle = pass === 0 ? strokeMid : strokeInner;
      ctx.lineWidth = pass === 0 ? (darkMode ? 2.2 : 2.75) : (darkMode ? 1.25 : 1.15);

      // Inner hexagonal crystal ring
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * r * 0.34;
        const py = Math.sin(a) * r * 0.34;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 3) * i);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.32);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.62);
        ctx.lineTo(-r * 0.19, -r * 0.78);
        ctx.moveTo(0, -r * 0.62);
        ctx.lineTo(r * 0.19, -r * 0.78);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  });

  // 3. Soft Atmospheric Bokeh / Glacier Frost Droplet (Clearly visible on white Light Mode!)
  const bokehPuff = makeSprite(48, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const r = s * 0.44;
    const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, r);
    if (darkMode) {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      g.addColorStop(0.35, 'rgba(224, 242, 254, 0.62)');
      g.addColorStop(0.7, 'rgba(186, 230, 253, 0.18)');
      g.addColorStop(1, 'rgba(186, 230, 253, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.35, 'rgba(165, 200, 250, 0.44)');
      g.addColorStop(0.68, 'rgba(148, 163, 240, 0.18)');
      g.addColorStop(1, 'rgba(148, 163, 240, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (!darkMode) {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  return [dendrite1, dendrite2, bokehPuff];
}

export function TrustPaySnowfall({ enabled = true, darkMode = false }) {
  const canvasRef = useRef(null);
  const darkModeRef = useRef(darkMode);
  const spritesRef = useRef(null);

  useEffect(() => {
    darkModeRef.current = darkMode;
    if (typeof document !== 'undefined') {
      spritesRef.current = buildSnowSprites(darkMode);
    }
  }, [darkMode]);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    if (!spritesRef.current) {
      spritesRef.current = buildSnowSprites(darkModeRef.current);
    }

    let width = window.innerWidth || 390;
    let height = window.innerHeight || 844;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth || 390;
      height = window.innerHeight || 844;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Serene, slow 3-layer parallax snowflake field
    const isNarrow = width < 520;
    const layerCounts = isNarrow ? [22, 22, 9] : [32, 30, 14];
    const flakes = [];

    const createFlake = (layer, scatterY = false) => {
      const rand = (min, max) => min + Math.random() * (max - min);
      if (layer === 0) {
        // Far background: tiny, ultra-slow atmospheric specks
        return {
          layer: 0,
          spriteIdx: 2,
          x: rand(-20, width + 20),
          y: scatterY ? rand(-20, height) : rand(-36, -6),
          size: rand(4.5, 7.5),
          vy: rand(0.14, 0.25),
          windFactor: rand(0.35, 0.55),
          swayAmp: rand(0.08, 0.18),
          swayFreq: rand(0.45, 0.9),
          phase: rand(0, Math.PI * 2),
          rot: rand(0, Math.PI * 2),
          rotSpeed: rand(-0.004, 0.004),
          tiltPhase: rand(0, Math.PI * 2),
          tiltSpeed: rand(0.008, 0.016),
          alpha: rand(0.48, 0.70),
          vxImp: 0,
          vyImp: 0
        };
      }
      if (layer === 1) {
        // Midground hero: crisp 6-point dendritic crystals tumbling gently
        return {
          layer: 1,
          spriteIdx: Math.random() < 0.58 ? 0 : 1,
          x: rand(-24, width + 24),
          y: scatterY ? rand(-24, height) : rand(-48, -10),
          size: rand(10.5, 16.5),
          vy: rand(0.24, 0.42),
          windFactor: rand(0.75, 1.1),
          swayAmp: rand(0.14, 0.30),
          swayFreq: rand(0.55, 1.15),
          phase: rand(0, Math.PI * 2),
          rot: rand(0, Math.PI * 2),
          rotSpeed: rand(-0.012, 0.012),
          tiltPhase: rand(0, Math.PI * 2),
          tiltSpeed: rand(0.012, 0.025),
          alpha: rand(0.76, 0.95),
          vxImp: 0,
          vyImp: 0
        };
      }
      // Foreground near: soft translucent bokeh flakes
      return {
        layer: 2,
        spriteIdx: Math.random() < 0.35 ? 0 : 2,
        x: rand(-30, width + 30),
        y: scatterY ? rand(-30, height) : rand(-60, -14),
        size: rand(14, 21),
        vy: rand(0.35, 0.54),
        windFactor: rand(1.15, 1.5),
        swayAmp: rand(0.20, 0.36),
        swayFreq: rand(0.45, 0.95),
        phase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.009, 0.009),
        tiltPhase: rand(0, Math.PI * 2),
        tiltSpeed: rand(0.01, 0.02),
        alpha: rand(0.44, 0.64),
        vxImp: 0,
        vyImp: 0
      };
    };

    layerCounts.forEach((count, layer) => {
      for (let i = 0; i < count; i++) {
        flakes.push(createFlake(layer, true));
      }
    });

    // Subtle pointer / touch breeze so flakes gently react to finger movement
    let lastPtr = null;
    const handlePointer = (clientX, clientY) => {
      if (lastPtr) {
        const dx = Math.max(-18, Math.min(18, clientX - lastPtr.x));
        const dy = Math.max(-18, Math.min(18, clientY - lastPtr.y));
        const rSq = 95 * 95;
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          const fx = f.x - clientX;
          const fy = f.y - clientY;
          const distSq = fx * fx + fy * fy;
          if (distSq < rSq) {
            const strength = (1 - Math.sqrt(distSq) / 95) * 0.08;
            f.vxImp += dx * strength;
            f.vyImp += dy * strength * 0.5;
          }
        }
      }
      lastPtr = { x: clientX, y: clientY };
    };

    const onPointerMove = (e) => {
      handlePointer(e.clientX, e.clientY);
    };
    const onTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        handlePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onPointerEnd = () => {
      lastPtr = null;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('touchend', onPointerEnd, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const FIXED_60FPS_MS = 1000 / 60;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      // Strict Fixed 60 FPS cap (prevents 90Hz/120Hz WebView lag spikes on mobile)
      const elapsedMs = now - lastTime;
      if (elapsedMs < FIXED_60FPS_MS - 0.6) return;
      const dt = Math.min(2.0, Math.max(0.5, elapsedMs / FIXED_60FPS_MS));
      lastTime = now;
      elapsed += dt * 0.01667;

      ctx.clearRect(0, 0, width, height);

      const sprites = spritesRef.current;
      if (!sprites) return;

      // Calm organic outdoor winter breeze (multi-harmonic smooth wave)
      const globalWind =
        Math.sin(elapsed * 0.24) * 0.22 +
        Math.sin(elapsed * 0.61 + 1.3) * 0.09 +
        0.05;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];

        // Gentle aerodynamic flutter + vertical terminal velocity
        const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        f.x += (globalWind * f.windFactor + sway + f.vxImp) * dt;
        f.y += (f.vy + f.vyImp) * dt;

        // Smooth air drag damping on touch impulses
        f.vxImp *= Math.pow(0.94, dt);
        f.vyImp *= Math.pow(0.94, dt);

        f.rot += f.rotSpeed * dt;
        f.tiltPhase += f.tiltSpeed * dt;

        // Seamless wrap-around
        if (f.y > height + f.size + 12) {
          const reset = createFlake(f.layer, false);
          flakes[i] = reset;
          continue;
        }
        if (f.x > width + f.size + 24) f.x = -f.size - 16;
        else if (f.x < -f.size - 24) f.x = width + f.size + 16;

        // Draw with subtle 3D perspective tumble squish on crystal layers
        const sprite = sprites[f.spriteIdx];
        const half = f.size * 0.5;
        const tiltSquish = f.layer === 1 ? 0.68 + 0.32 * Math.abs(Math.cos(f.tiltPhase)) : 1;

        ctx.save();
        ctx.globalAlpha = darkModeRef.current ? f.alpha : f.alpha * 0.90;
        ctx.translate(f.x, f.y);
        if (f.layer === 1) {
          ctx.rotate(f.rot);
          ctx.scale(1, tiltSquish);
        }
        ctx.drawImage(sprite, -half, -half, f.size, f.size);
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('touchend', onPointerEnd);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-[45]"
    />
  );
}

// Delicate sculpted frost & snow crest perched along the top edge of Task Cards
export function TaskFrostCap({ completed = false }) {
  const ctx = useContext(SnowfallContext);
  const enabled = typeof ctx === 'boolean' ? ctx : ctx?.enabled !== false;
  const darkMode = typeof ctx === 'object' ? Boolean(ctx?.darkMode) : false;
  const uid = useId().replace(/:/g, '');
  if (!enabled) return null;

  return (
    <>
      <svg
        viewBox="0 0 280 18"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute left-[16px] right-[16px] -top-[3.5px] h-[11px] z-20"
      >
        <defs>
          <linearGradient id={`tpTaskSnow-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="60%" stopColor={darkMode ? '#EEF2FF' : '#F1F5FF'} stopOpacity="0.94" />
            <stop offset="100%" stopColor={completed ? '#A7F3D0' : (darkMode ? '#C7D2FE' : '#C7D8FF')} stopOpacity="0.86" />
          </linearGradient>
          <filter id={`tpTaskSnowSh-${uid}`} x="-4%" y="-10%" width="108%" height="150%">
            <feDropShadow
              dx="0"
              dy="1.4"
              stdDeviation="1.1"
              floodColor={darkMode ? '#1E1B4B' : '#3B82F6'}
              floodOpacity={darkMode ? '0.26' : '0.22'}
            />
          </filter>
        </defs>
        <g filter={`url(#tpTaskSnowSh-${uid})`}>
          <path
            d="M 4 9 C 18 2, 42 1.5, 68 5 C 88 7.5, 112 8, 134 5.5 C 158 3, 178 6.5, 204 5 C 228 3.5, 254 2, 276 9 C 262 12, 244 12.5, 224 10.5 C 204 9, 186 13, 162 11 C 142 9.5, 120 10.5, 98 11.5 C 76 12.5, 58 10, 38 11.5 C 22 12.5, 10 11, 4 9 Z"
            fill={`url(#tpTaskSnow-${uid})`}
            stroke={darkMode ? 'none' : 'rgba(129, 140, 248, 0.22)'}
            strokeWidth={darkMode ? '0' : '0.9'}
          />
        </g>
        <circle cx="48" cy="4.6" r="1.1" fill="#FFFFFF" fillOpacity="0.96" />
        <circle cx="226" cy="4.5" r="1.15" fill="#FFFFFF" fillOpacity="0.96" />
      </svg>
    </>
  );
}

// Magical 60fps Rising Soft Red & Blue Snow Flurry Celebration on Successful Task Claim!
// Launches realistic crystalline snow upward from the bottom edge with dreamy soft rose-red & glacier-blue glow.
export function SnowClaimCelebration({ event, darkMode = false, lang = 'bn' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!event) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const width = window.innerWidth || 390;
    const height = window.innerHeight || 844;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Build crisp light Claim-Button palette snow sprites (Light Violet, Soft Lavender, Light Fuchsia-Orchid, Frost-White)
    const makeCrystalSprite = (glowRgb, strokeRgb, isCrystal) => {
      const s = 56;
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const gctx = c.getContext('2d');
      if (!gctx) return c;
      const cx = s / 2;
      const cy = s / 2;
      const r = s * 0.42;

      const rad = gctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.15);
      rad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      rad.addColorStop(0.36, `rgba(${glowRgb}, ${darkMode ? 0.62 : 0.48})`);
      rad.addColorStop(0.74, `rgba(${glowRgb}, ${darkMode ? 0.20 : 0.16})`);
      rad.addColorStop(1, `rgba(${glowRgb}, 0)`);
      gctx.fillStyle = rad;
      gctx.beginPath();
      gctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      gctx.fill();

      if (isCrystal) {
        gctx.save();
        gctx.translate(cx, cy);
        gctx.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
          gctx.strokeStyle = pass === 0 ? `rgba(${strokeRgb}, ${darkMode ? 0.88 : 0.82})` : 'rgba(255, 255, 255, 0.98)';
          gctx.lineWidth = pass === 0 ? 2.7 : 1.25;
          for (let i = 0; i < 6; i++) {
            gctx.save();
            gctx.rotate((Math.PI / 3) * i);
            gctx.beginPath();
            gctx.moveTo(0, 0);
            gctx.lineTo(0, -r * 0.92);
            gctx.moveTo(0, -r * 0.62);
            gctx.lineTo(-r * 0.22, -r * 0.80);
            gctx.moveTo(0, -r * 0.62);
            gctx.lineTo(r * 0.22, -r * 0.80);
            gctx.moveTo(0, -r * 0.34);
            gctx.lineTo(-r * 0.20, -r * 0.50);
            gctx.moveTo(0, -r * 0.34);
            gctx.lineTo(r * 0.20, -r * 0.50);
            gctx.stroke();
            gctx.restore();
          }
        }
        gctx.restore();
      }
      return c;
    };

    const isGreen = event?.palette === 'green';
    const isPink = event?.palette === 'pink';

    const sprites = isGreen ? [
      makeCrystalSprite('110, 231, 183', '52, 211, 153', true),   // Light Emerald crystal (#6EE7B7 / #34D399)
      makeCrystalSprite('167, 243, 208', '16, 185, 129', true),   // Soft Mint crystal (#A7F3D0 / #10B981)
      makeCrystalSprite('94, 234, 212', '20, 184, 166', true),    // Soft Jade-Teal crystal (#5EEAD4 / #14B8A6)
      makeCrystalSprite('167, 243, 208', '110, 231, 183', false), // Light Emerald glowing snow orb
      makeCrystalSprite('209, 250, 229', '52, 211, 153', false),  // Soft Mint glowing snow orb
      makeCrystalSprite('236, 253, 245', '110, 231, 183', true)   // Pure Frost-White Mint crystal
    ] : isPink ? [
      makeCrystalSprite('244, 114, 182', '236, 72, 153', true),   // Soft Rose-Pink crystal (#F472B6 / #EC4899)
      makeCrystalSprite('240, 171, 252', '217, 70, 239', true),   // Soft Fuchsia-Orchid crystal (#F0ABFC / #D946EF)
      makeCrystalSprite('249, 168, 212', '244, 114, 182', true),  // Pastel Pink crystal (#F9A8D4 / #F472B6)
      makeCrystalSprite('251, 207, 232', '244, 114, 182', false), // Soft Pink glowing snow orb
      makeCrystalSprite('245, 208, 254', '232, 121, 249', false), // Soft Fuchsia glowing snow orb
      makeCrystalSprite('253, 242, 248', '244, 114, 182', true)   // Pure Frost-White Pink crystal
    ] : [
      makeCrystalSprite('196, 181, 253', '167, 139, 250', true),  // Light Royal Violet crystal (#C4B5FD / #A78BFA)
      makeCrystalSprite('240, 171, 252', '232, 121, 249', true),  // Light Fuchsia-Orchid crystal (#F0ABFC / #E879F9)
      makeCrystalSprite('221, 214, 254', '139, 92, 246', true),   // Soft Lavender crystal (#DDD6FE / #8B5CF6)
      makeCrystalSprite('221, 214, 254', '196, 181, 253', false), // Light Lavender glowing snow orb
      makeCrystalSprite('245, 208, 254', '240, 171, 252', false), // Light Fuchsia glowing snow orb
      makeCrystalSprite('243, 232, 255', '196, 181, 253', true)   // Pure Frost-White Lavender crystal
    ];

    const rand = (min, max) => min + Math.random() * (max - min);
    const totalFlakes = 92;
    const particles = [];
    const widthScale = Math.max(0.85, Math.min(1.5, width / 390));

    for (let i = 0; i < totalFlakes; i++) {
      const fromLeft = (i % 2 === 0);
      const spriteIdx = i % sprites.length;
      const isOrb = spriteIdx === 3 || spriteIdx === 4;

      // Real Stokes-drag fluid physics:
      // High-speed twin-side cannon burst -> aerodynamic drag brake at apex -> gentle floating snowfall down!
      const dragX = rand(0.916, 0.942);
      const dragY = rand(0.908, 0.936);
      const terminalVy = rand(0.85, 2.05); // Gentle downward snow drift speed
      const gravity = terminalVy * (1 - dragY); // Exact steady-state terminal velocity

      // Spread launch height cleanly along both sides (lower-mid to mid screen)
      const launchY = rand(height * 0.44, height * 0.82);
      const speedInward = rand(9.5, 26.5) * widthScale;
      const speedUpward = -rand(9.0, 22.5);

      particles.push({
        spriteIdx,
        x: fromLeft ? rand(-6, 6) : rand(width - 6, width + 6),
        y: launchY,
        vx: fromLeft ? speedInward : -speedInward,
        vy: speedUpward,
        dragX,
        dragY,
        gravity,
        swayAmp: rand(0.55, 1.55),
        swayFreq: rand(1.6, 3.1),
        phase: rand(0, Math.PI * 2),
        size: isOrb ? rand(10, 19) : rand(13, 25),
        rot: rand(0, Math.PI * 2),
        rotSpeed: (fromLeft ? 1 : -1) * rand(0.035, 0.11),
        tiltPhase: rand(0, Math.PI * 2),
        tiltSpeed: rand(0.04, 0.085),
        // Zero-to-micro delay so burst slams onto screen IMMEDIATELY!
        delaySec: i < 44 ? 0 : rand(0.01, 0.09),
        lifeSec: rand(2.55, 3.35),
        ageSec: 0,
        maxAlpha: rand(0.82, 0.98)
      });
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const FIXED_60FPS_MS = 1000 / 60;

    const tick = (now) => {
      const elapsedMs = now - lastTime;
      if (elapsedMs < FIXED_60FPS_MS - 0.6) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(2.0, Math.max(0.5, elapsedMs / FIXED_60FPS_MS));
      lastTime = now;
      const dtSec = dt * 0.01667;
      elapsed += dtSec;

      ctx.clearRect(0, 0, width, height);

      // Instant luminous twin-side frost gust shimmer (Emerald-Mint for green mode, Violet-Fuchsia for claim mode)
      const gustEnv = elapsed < 0.09
        ? elapsed / 0.09
        : Math.max(0, 1 - (elapsed - 0.09) / 0.58);

      if (gustEnv > 0.01) {
        const leftRgb1 = isGreen ? '52, 211, 153' : isPink ? '244, 114, 182' : '167, 139, 250';
        const leftRgb2 = isGreen ? '110, 231, 183' : isPink ? '249, 168, 212' : '196, 181, 253';
        const rightRgb1 = isGreen ? '16, 185, 129' : isPink ? '217, 70, 239' : '232, 121, 249';
        const rightRgb2 = isGreen ? '167, 243, 208' : isPink ? '240, 171, 252' : '240, 171, 252';

        const gLeft = ctx.createRadialGradient(0, height * 0.62, 6, 0, height * 0.62, width * 0.58);
        gLeft.addColorStop(0, `rgba(${leftRgb1}, ${(darkMode ? 0.34 : 0.24) * gustEnv})`);
        gLeft.addColorStop(0.55, `rgba(${leftRgb2}, ${(darkMode ? 0.14 : 0.10) * gustEnv})`);
        gLeft.addColorStop(1, `rgba(${leftRgb2}, 0)`);
        ctx.fillStyle = gLeft;
        ctx.fillRect(0, 0, width * 0.65, height);

        const gRight = ctx.createRadialGradient(width, height * 0.62, 6, width, height * 0.62, width * 0.58);
        gRight.addColorStop(0, `rgba(${rightRgb1}, ${(darkMode ? 0.34 : 0.24) * gustEnv})`);
        gRight.addColorStop(0.55, `rgba(${rightRgb2}, ${(darkMode ? 0.14 : 0.10) * gustEnv})`);
        gRight.addColorStop(1, `rgba(${rightRgb2}, 0)`);
        ctx.fillStyle = gRight;
        ctx.fillRect(width * 0.35, 0, width * 0.65, height);
      }

      let aliveCount = 0;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delaySec) {
          aliveCount++;
          continue;
        }
        p.ageSec += dtSec;
        if (p.ageSec >= p.lifeSec || p.y > height + 40) continue;
        aliveCount++;

        const prog = p.ageSec / p.lifeSec;
        // Instant pop-in (first 3%) so twin burst is immediately crisp, then smooth fade near end
        const alpha = prog < 0.03
          ? (prog / 0.03) * p.maxAlpha
          : prog > 0.72
            ? ((1 - prog) / 0.28) * p.maxAlpha
            : p.maxAlpha;

        // Exact aerodynamic physics: exponential drag brakes the high-speed cannon burst,
        // gravity smoothly guides every snowflake into slow downward flutter!
        p.vx *= Math.pow(p.dragX, dt);
        p.vy = p.vy * Math.pow(p.dragY, dt) + p.gravity * dt;

        // Flutter ramps in smoothly once initial launch velocity decelerates
        const flutterWeight = Math.min(1, p.ageSec / 0.52);
        const swirlX = Math.sin(p.ageSec * p.swayFreq + p.phase) * p.swayAmp * flutterWeight;

        p.x += (p.vx + swirlX) * dt;
        p.y += p.vy * dt;

        // Spin gently slows down as snow transitions from cannon burst to soft float
        const spinDamp = 0.45 + 0.55 * Math.max(0, 1 - p.ageSec * 0.9);
        p.rot += p.rotSpeed * spinDamp * dt;
        p.tiltPhase += p.tiltSpeed * dt;

        const sprite = sprites[p.spriteIdx];
        const half = p.size * 0.5;
        const tiltY = 0.68 + 0.32 * Math.abs(Math.cos(p.tiltPhase));

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, tiltY);
        ctx.drawImage(sprite, -half, -half, p.size, p.size);
        ctx.restore();
      }

      if (aliveCount > 0 && elapsed < 3.6) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [event, darkMode]);

  if (!event || typeof document === 'undefined') return null;

  const isGreen = event?.palette === 'green';
  const isPink = event?.palette === 'pink';

  return createPortal(
    <div key={event.key} className="fixed inset-0 z-[999999] pointer-events-none overflow-hidden">
      <style>{`
        @keyframes tpSnowTopPill {
          0% { opacity: 0; transform: translate(-50%, -18px) scale(0.92); }
          10% { opacity: 1; transform: translate(-50%, 0px) scale(1.02); }
          18% { opacity: 1; transform: translate(-50%, 0px) scale(1); }
          84% { opacity: 1; transform: translate(-50%, 0px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -12px) scale(0.95); }
        }
        .tp-snow-top-pill {
          animation: tpSnowTopPill 3.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Full-Screen Twin-Side High-Speed Burst -> Gentle Downward Snowfall Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Featherlight Floating Reward / Success Pill at Top */}
      <div
        className={`tp-snow-top-pill fixed top-[68px] left-1/2 z-10 px-4 py-2 rounded-full border flex items-center gap-2 whitespace-nowrap ${
          isGreen
            ? (darkMode
                ? 'bg-[#081F1A]/94 border-emerald-400/45 text-white shadow-[0_14px_34px_-8px_rgba(16,185,129,0.52)]'
                : 'bg-white/96 border-emerald-200 text-slate-900 shadow-[0_14px_34px_-10px_rgba(16,185,129,0.34)]')
            : isPink
              ? (darkMode
                  ? 'bg-[#220B1A]/94 border-pink-400/45 text-white shadow-[0_14px_34px_-8px_rgba(236,72,153,0.52)]'
                  : 'bg-white/96 border-pink-200/95 text-slate-900 shadow-[0_14px_34px_-10px_rgba(236,72,153,0.34)]')
              : (darkMode
                  ? 'bg-[#120F26]/92 border-violet-400/40 text-white shadow-[0_14px_34px_-8px_rgba(167,139,250,0.50)]'
                  : 'bg-white/95 border-violet-200/95 text-slate-900 shadow-[0_14px_34px_-10px_rgba(139,92,246,0.32)]')
        }`}
        style={{ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}
      >
        <span
          className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm"
          style={{
            background: isGreen
              ? 'linear-gradient(135deg, #10B981 0%, #34D399 55%, #14B8A6 100%)'
              : isPink
                ? 'linear-gradient(135deg, #EC4899 0%, #F472B6 55%, #E879F9 100%)'
                : 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)'
          }}
        >
          <SnowflakeIcon size={13} />
        </span>
        {event.badgeText ? (
          <>
            <span className="text-[12px] font-black tracking-tight">{event.badgeText}</span>
            {event.subText && (
              <span className={`text-[11px] font-bold ${
                isGreen
                  ? (darkMode ? 'text-emerald-300' : 'text-emerald-600')
                  : isPink
                    ? (darkMode ? 'text-pink-300' : 'text-pink-600')
                    : (darkMode ? 'text-fuchsia-300' : 'text-violet-600')
              }`}>
                · {event.subText}
              </span>
            )}
          </>
        ) : (
          <>
            <span className="text-[12px] font-black tracking-tight">
              +৳{Number(event.rewardBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
            </span>
            <span className={`text-[11px] font-bold ${
              isPink
                ? (darkMode ? 'text-pink-300' : 'text-pink-600')
                : (darkMode ? 'text-fuchsia-300' : 'text-violet-600')
            }`}>
              · {event.title || (lang === 'bn' ? 'ক্লেইম সম্পন্ন!' : 'Claimed!')}
            </span>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}


/**
 * TrustPaySnowNavBar
 * Adaptive (60Hz/90Hz/120Hz) Liquid-Glass Floating Navigation Bar + Delicate Small-Snow Trail:
 * - Soft, elastic Hooke's Law liquid droplet pill (velocity stretch, squash, jelly tap bounce, finger slide)
 * - Tiny crystalline snowflakes & frost dust gracefully trail behind the moving liquid bubble on every tab change
 */
export function TrustPaySnowNavBar({
  tabs = [],
  activeTab,
  onSelect,
  darkMode = false,
  hidden = false,
}) {
  const dockRef = useRef(null);
  const carrierRef = useRef(null);
  const bubbleRef = useRef(null);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const snowRafRef = useRef(0);
  const lastSnowFrameRef = useRef(0);
  const prevIdxRef = useRef(-1);
  const darkRef = useRef(darkMode);
  darkRef.current = darkMode;
  const dragStateRef = useRef({ active: false, pointerId: null, startX: 0, moved: false });

  const activeIndex = tabs.findIndex((t) => t.key === activeTab);
  const tabCount = Math.max(1, tabs.length);

  const physicsRef = useRef({
    x: activeIndex !== -1 ? activeIndex * 100 : 0,
    targetX: activeIndex !== -1 ? activeIndex * 100 : 0,
    vx: 0,
    tapPulse: 0,
    tapV: 0,
    rafId: 0,
    lastTs: 0,
  });

  const drawTinyCrystal = (ctx, x, y, r, rot, color, alpha, isStar) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (isStar && r >= 2.2) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI) / 3;
        const dx = Math.cos(ang) * r;
        const dy = Math.sin(ang) * r;
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
      }
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.65, r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const ensureSnowLoop = () => {
    if (snowRafRef.current) return;
    lastSnowFrameRef.current = performance.now();
    const FIXED_60FPS_MS = 1000 / 60;

    const stepSnow = (now) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        snowRafRef.current = 0;
        return;
      }
      const elapsedMs = now - lastSnowFrameRef.current;
      if (elapsedMs < FIXED_60FPS_MS - 0.6) {
        snowRafRef.current = requestAnimationFrame(stepSnow);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        snowRafRef.current = 0;
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cssW = canvas.clientWidth || 360;
      const cssH = canvas.clientHeight || 92;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const dt = Math.min(2.0, Math.max(0.5, elapsedMs / FIXED_60FPS_MS));
      lastSnowFrameRef.current = now;

      const list = particlesRef.current;
      let writeIdx = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.delay > 0) {
          p.delay -= dt * 16.667;
          list[writeIdx++] = p;
          continue;
        }
        p.age += dt * 0.01667;
        if (p.age >= p.life) continue;

        p.vx *= Math.pow(p.dragX, dt);
        p.vy = p.vy * Math.pow(p.dragY, dt) + p.g * dt;
        const sway = Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp;
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed * dt;

        const prog = p.age / p.life;
        const fadeIn = Math.min(1, p.age / 0.08);
        const fadeOut = prog > 0.56 ? Math.max(0, 1 - (prog - 0.56) / 0.44) : 1;
        const twinkle = 0.8 + 0.2 * Math.sin(p.age * 11 + p.phase);
        const alpha = fadeIn * fadeOut * twinkle * p.maxAlpha;

        drawTinyCrystal(ctx, p.x, p.y, p.r, p.rot, p.color, alpha, p.isStar);

        list[writeIdx++] = p;
      }
      list.length = writeIdx;

      if (list.length > 0) {
        snowRafRef.current = requestAnimationFrame(stepSnow);
      } else {
        ctx.clearRect(0, 0, cssW, cssH);
        snowRafRef.current = 0;
      }
    };

    snowRafRef.current = requestAnimationFrame(stepSnow);
  };

  const spawnSnowTrail = (fromIdx, toIdx) => {
    const dock = dockRef.current;
    if (!dock || toIdx < 0) return;
    const w = dock.clientWidth || 360;
    const pad = 6;
    const slotW = (w - pad * 2) / tabCount;
    const startX = pad + (fromIdx >= 0 ? fromIdx : toIdx) * slotW + slotW * 0.5;
    const endX = pad + toIdx * slotW + slotW * 0.5;
    const centerY = 22 + 30;

    const isSame = fromIdx === toIdx || fromIdx < 0;
    const dir = endX >= startX ? 1 : -1;
    const distSlots = Math.max(1, Math.abs(toIdx - (fromIdx >= 0 ? fromIdx : toIdx)));

    const palette = darkRef.current
      ? ['#FFFFFF', '#EDE9FE', '#DDD6FE', '#F5D0FE', '#C4B5FD']
      : ['#8B5CF6', '#A78BFA', '#C084FC', '#D946EF', '#FFFFFF'];

    const count = isSame ? 10 : Math.min(34, 16 + distSlots * 7);
    const list = particlesRef.current;

    for (let i = 0; i < count; i++) {
      const t = isSame ? Math.random() : (i / Math.max(1, count - 1));
      const delay = isSame ? Math.random() * 55 : t * 230 + Math.random() * 45;
      const baseX = isSame
        ? endX + (Math.random() - 0.5) * (slotW * 0.72)
        : startX + (endX - startX) * t - dir * (10 + Math.random() * 14);
      const baseY = centerY + (Math.random() - 0.5) * 28;
      const isStar = i % 3 === 0;
      const color = palette[i % palette.length];

      list.push({
        x: baseX,
        y: baseY,
        vx: isSame
          ? (Math.random() - 0.5) * 1.1
          : -dir * (0.55 + Math.random() * 1.35) + (Math.random() - 0.5) * 0.4,
        vy: -(0.32 + Math.random() * 0.95),
        dragX: 0.93 + Math.random() * 0.025,
        dragY: 0.94 + Math.random() * 0.02,
        g: 0.016 + Math.random() * 0.018,
        r: isStar ? (2.3 + Math.random() * 1.7) : (1.3 + Math.random() * 1.5),
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.075,
        swayFreq: 3.2 + Math.random() * 2.4,
        swayAmp: 0.14 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2,
        color,
        glow: darkRef.current ? '#DDD6FE' : '#A78BFA',
        maxAlpha: darkRef.current ? (0.74 + Math.random() * 0.24) : (0.68 + Math.random() * 0.28),
        isStar,
        delay,
        age: 0,
        life: 0.62 + Math.random() * 0.36,
      });
    }

    if (list.length > 90) {
      list.splice(0, list.length - 90);
    }
    ensureSnowLoop();
  };

  const startLiquidLoop = (nextTargetIdx, isTapBounce = false) => {
    const p = physicsRef.current;
    if (typeof nextTargetIdx === 'number' && nextTargetIdx !== -1) {
      p.targetX = nextTargetIdx * 100;
    }
    if (isTapBounce) {
      p.tapV = -4.2;
    }
    if (p.rafId) return;
    p.lastTs = performance.now();
    const FIXED_60FPS_MS = 1000 / 60;

    const step = (now) => {
      const elapsedMs = now - p.lastTs;
      if (elapsedMs < FIXED_60FPS_MS - 0.6) {
        p.rafId = requestAnimationFrame(step);
        return;
      }
      p.lastTs = now;
      // Strict Fixed 60 FPS step (zero lag on any Android/iOS phone)
      const dt = Math.min(Math.max(elapsedMs / 1000, 0.008), 0.032);

      // Soft under-damped liquid droplet spring
      const k = 285;
      const c = 18.5;
      const displacement = p.x - p.targetX;
      const ax = -k * displacement - c * p.vx;
      p.vx += ax * dt;
      p.x += p.vx * dt;

      // Secondary jelly tap pulse oscillator
      const tapK = 390;
      const tapC = 15.5;
      const tapA = -tapK * p.tapPulse - tapC * p.tapV;
      p.tapV += tapA * dt;
      p.tapPulse += p.tapV * dt;

      // Volume-conserving velocity stretch & squash
      const speedNorm = Math.min(Math.abs(p.vx) / 520, 1.0);
      const stretchX = 1 + speedNorm * 0.52 + p.tapPulse * 0.15;
      const squashY = (1 / Math.sqrt(Math.max(0.64, stretchX))) - Math.abs(p.tapPulse) * 0.05;
      const skewDeg = Math.max(-10, Math.min(10, -(p.vx / 170)));

      if (carrierRef.current) {
        carrierRef.current.style.transform = `translate3d(${p.x.toFixed(3)}%, 0, 0)`;
      }
      if (bubbleRef.current) {
        bubbleRef.current.style.transform = `scale3d(${stretchX.toFixed(4)}, ${squashY.toFixed(4)}, 1) skewX(${skewDeg.toFixed(2)}deg)`;
      }

      const settled =
        Math.abs(displacement) < 0.08 &&
        Math.abs(p.vx) < 0.55 &&
        Math.abs(p.tapPulse) < 0.004 &&
        Math.abs(p.tapV) < 0.04;

      if (!settled) {
        p.rafId = requestAnimationFrame(step);
      } else {
        p.x = p.targetX;
        p.vx = 0;
        p.tapPulse = 0;
        p.tapV = 0;
        p.rafId = 0;
        if (carrierRef.current) {
          carrierRef.current.style.transform = `translate3d(${p.targetX}%, 0, 0)`;
        }
        if (bubbleRef.current) {
          bubbleRef.current.style.transform = 'scale3d(1, 1, 1) skewX(0deg)';
        }
      }
    };

    p.rafId = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (activeIndex !== -1 && !dragStateRef.current.active) {
      if (prevIdxRef.current !== -1 && prevIdxRef.current !== activeIndex) {
        spawnSnowTrail(prevIdxRef.current, activeIndex);
      }
      startLiquidLoop(activeIndex, false);
      prevIdxRef.current = activeIndex;
    }
  }, [activeIndex]);

  useEffect(() => {
    return () => {
      if (physicsRef.current.rafId) {
        cancelAnimationFrame(physicsRef.current.rafId);
        physicsRef.current.rafId = 0;
      }
      if (snowRafRef.current) {
        cancelAnimationFrame(snowRafRef.current);
        snowRafRef.current = 0;
      }
    };
  }, []);

  const handleTap = (tabKey, idx) => {
    if (window.Telegram?.WebApp?.HapticFeedback) {
      try {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      } catch (_) {}
    }
    const fromIdx = activeIndex !== -1 ? activeIndex : idx;
    spawnSnowTrail(fromIdx, idx);
    prevIdxRef.current = idx;
    startLiquidLoop(idx, activeTab === tabKey);
    if (onSelect) onSelect(tabKey, idx);
  };

  const handlePointerDown = (e) => {
    dragStateRef.current = { active: true, pointerId: e.pointerId, startX: e.clientX, moved: false };
  };

  const handlePointerMove = (e) => {
    const ds = dragStateRef.current;
    if (!ds.active || !dockRef.current) return;
    if (Math.abs(e.clientX - ds.startX) < 10 && !ds.moved) return;
    ds.moved = true;
    const rect = dockRef.current.getBoundingClientRect();
    const pad = 6;
    const innerW = Math.max(1, rect.width - pad * 2);
    const slotW = innerW / tabCount;
    const relX = Math.max(0, Math.min(innerW - slotW, e.clientX - rect.left - pad - slotW * 0.5));
    const pct = (relX / slotW) * 100;
    const p = physicsRef.current;
    p.targetX = pct;
    startLiquidLoop(undefined, false);
  };

  const finishDrag = (e) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    const wasMoved = ds.moved;
    ds.active = false;
    ds.moved = false;
    if (!wasMoved || !dockRef.current) return;
    const rect = dockRef.current.getBoundingClientRect();
    const pad = 6;
    const innerW = Math.max(1, rect.width - pad * 2);
    const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left - pad) / innerW));
    const snappedIdx = Math.min(tabCount - 1, Math.max(0, Math.floor(ratio * tabCount)));
    const targetTab = tabs[snappedIdx];
    if (targetTab) {
      handleTap(targetTab.key, snappedIdx);
    }
  };

  return (
    <div
      className={`fixed bottom-0 left-0 w-full z-50 flex justify-center pb-[env(safe-area-inset-bottom,14px)] px-4 mb-3.5 pointer-events-none transition-all duration-300 ease-out will-change-transform ${
        hidden ? 'opacity-0 translate-y-32 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      <div
        ref={dockRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`w-full max-w-[380px] backdrop-blur-xl rounded-full relative flex justify-between items-center p-1.5 pointer-events-auto transition-colors duration-300 touch-pan-y ${
          darkMode
            ? 'bg-slate-900/86 border border-white/[0.1] text-white'
            : 'bg-white/88 border border-slate-200/85 text-slate-900'
        }`}
        style={{
          boxShadow: darkMode
            ? '0 14px 38px -6px rgba(0, 0, 0, 0.68), inset 0 1px 1.5px rgba(255, 255, 255, 0.1)'
            : '0 12px 32px -6px rgba(15, 23, 42, 0.09), 0 2px 8px rgba(15, 23, 42, 0.04), inset 0 1.5px 2px rgba(255, 255, 255, 0.96)',
        }}
      >
        {/* Small-Snow Trail Canvas (Delicate micro-snowflakes flying right behind the moving liquid bubble!) */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute -top-[22px] -bottom-[10px] left-0 right-0 w-full h-[calc(100%+32px)] z-[1]"
        />

        {/* TRANSLUCENT LIQUID GLASS DROPLET BUBBLE (Smooth on every 60Hz/90Hz/120Hz phone) */}
        {activeIndex !== -1 && (
          <div
            ref={carrierRef}
            aria-hidden="true"
            className="absolute top-1.5 bottom-1.5 left-1.5 pointer-events-none will-change-transform z-[2]"
            style={{
              width: `calc((100% - 12px) / ${tabCount})`,
              transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            }}
          >
            <div
              ref={bubbleRef}
              className="w-full h-full rounded-full relative overflow-hidden will-change-transform"
              style={{
                background: darkMode
                  ? 'radial-gradient(circle at 50% 22%, rgba(196, 181, 253, 0.24) 0%, rgba(139, 92, 246, 0.26) 58%, rgba(109, 40, 217, 0.34) 100%)'
                  : 'radial-gradient(circle at 50% 22%, rgba(255, 255, 255, 0.92) 0%, rgba(237, 233, 254, 0.72) 55%, rgba(139, 92, 246, 0.16) 100%)',
                border: darkMode
                  ? '1px solid rgba(196, 181, 253, 0.32)'
                  : '1px solid rgba(139, 92, 246, 0.22)',
                boxShadow: darkMode
                  ? '0 6px 20px -4px rgba(124, 58, 237, 0.38), inset 0 1.5px 2.5px rgba(255, 255, 255, 0.24), inset 0 -2px 6px rgba(109, 40, 217, 0.32)'
                  : '0 6px 18px -5px rgba(124, 58, 237, 0.2), inset 0 2px 3px rgba(255, 255, 255, 0.98), inset 0 -2px 5px rgba(139, 92, 246, 0.12)',
              }}
            >
              {/* Glossy Liquid Glass Top Specular Meniscus */}
              <span
                className="pointer-events-none absolute top-[2px] left-3 right-3 h-[38%] rounded-full"
                style={{
                  background: darkMode
                    ? 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 100%)'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* Navigation Tab Buttons */}
        {tabs.map((tab, idx) => {
          const isAct = activeTab === tab.key;
          const TabIcon = tab.Icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTap(tab.key, idx)}
              className="relative flex-1 flex flex-col items-center justify-center py-2 rounded-full transition-transform duration-150 group active:scale-92 z-10 cursor-pointer select-none touch-manipulation"
            >
              <div className="flex flex-col items-center justify-center">
                <TabIcon
                  size={20}
                  strokeWidth={isAct ? 2.4 : 1.9}
                  className={`mb-0.5 transition-all duration-200 ${
                    isAct
                      ? darkMode
                        ? 'text-violet-200 scale-105'
                        : 'text-violet-600 scale-105'
                      : darkMode
                        ? 'text-slate-400 group-hover:text-slate-200'
                        : 'text-slate-500 group-hover:text-slate-700'
                  }`}
                />
                <span
                  className={`text-[10.5px] tracking-tight transition-all duration-200 whitespace-nowrap ${
                    isAct
                      ? darkMode
                        ? 'text-violet-100 font-bold'
                        : 'text-violet-700 font-bold'
                      : darkMode
                        ? 'text-slate-400 font-medium group-hover:text-slate-200'
                        : 'text-slate-500 font-medium group-hover:text-slate-700'
                  }`}
                >
                  {tab.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
