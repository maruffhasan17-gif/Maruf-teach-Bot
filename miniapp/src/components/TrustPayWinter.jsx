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
    ? 'left-[22px] right-[22px] -top-[4.5px] h-[14px]'
    : 'left-[10px] right-[10px] -top-[4.5px] h-[14px]';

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

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      // Frame-rate independent delta normalized to 60fps
      const dt = Math.min(2.2, Math.max(0.25, (now - lastTime) / 16.667));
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

// Magical Winter Snow-Crystal Celebration Overlay on Successful Channel Task Claim!
export function SnowClaimCelebration({ event, darkMode = false, lang = 'bn' }) {
  const flakes = useMemo(() => {
    if (!event) return [];
    const arr = [];
    for (let i = 0; i < 30; i++) {
      const angle = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.24;
      const dist = 75 + Math.random() * 145;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 28;
      const fallY = ty + 115 + Math.random() * 95;
      arr.push({
        id: i,
        tx: tx.toFixed(1),
        ty: ty.toFixed(1),
        fallY: fallY.toFixed(1),
        size: Math.round(11 + Math.random() * 12),
        delay: (Math.random() * 0.16).toFixed(2),
        dur: (1.55 + Math.random() * 0.75).toFixed(2),
        rot: Math.round(120 + Math.random() * 240) * (i % 2 === 0 ? 1 : -1),
        isCrystal: i % 3 !== 0
      });
    }
    return arr;
  }, [event]);

  if (!event || typeof document === 'undefined') return null;

  return createPortal(
    <div
      key={event.key}
      className="fixed inset-0 z-[99992] pointer-events-none flex items-center justify-center overflow-hidden"
    >
      <style>{`
        @keyframes tpSnowBurstParticle {
          0% {
            opacity: 0;
            transform: translate(0px, 0px) scale(0.25) rotate(0deg);
          }
          16% {
            opacity: 1;
            transform: translate(calc(var(--tx) * 0.65), calc(var(--ty) * 0.65)) scale(1.08) rotate(calc(var(--rot) * 0.35));
          }
          48% {
            opacity: 0.95;
            transform: translate(var(--tx), var(--ty)) scale(1) rotate(calc(var(--rot) * 0.68));
          }
          100% {
            opacity: 0;
            transform: translate(calc(var(--tx) * 1.15), var(--fy)) scale(0.55) rotate(var(--rot));
          }
        }
        @keyframes tpSnowClaimCard {
          0% { opacity: 0; transform: translateY(18px) scale(0.84); }
          16% { opacity: 1; transform: translateY(-2px) scale(1.03); }
          26% { opacity: 1; transform: translateY(0px) scale(1); }
          82% { opacity: 1; transform: translateY(0px) scale(1); }
          100% { opacity: 0; transform: translateY(-14px) scale(0.95); }
        }
        @keyframes tpSnowClaimRing {
          0% { transform: scale(0.7); opacity: 0.85; }
          100% { transform: scale(1.85); opacity: 0; }
        }
        @keyframes tpSnowCheckStroke {
          0% { stroke-dashoffset: 24; }
          100% { stroke-dashoffset: 0; }
        }
        .tp-snow-burst-p {
          animation: tpSnowBurstParticle var(--dur) cubic-bezier(0.16, 1, 0.3, 1) var(--delay) forwards;
        }
        .tp-snow-claim-card {
          animation: tpSnowClaimCard 2.35s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tp-snow-claim-ring {
          animation: tpSnowClaimRing 0.95s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .tp-snow-check {
          stroke-dasharray: 24;
          stroke-dashoffset: 24;
          animation: tpSnowCheckStroke 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.14s forwards;
        }
      `}</style>

      {/* Radiating 6-Point Snow Crystals & Glacial Ice Sparkles */}
      <div className="relative flex items-center justify-center">
        {flakes.map((f) => (
          <span
            key={f.id}
            className="tp-snow-burst-p absolute flex items-center justify-center"
            style={{
              '--tx': `${f.tx}px`,
              '--ty': `${f.ty}px`,
              '--fy': `${f.fallY}px`,
              '--rot': `${f.rot}deg`,
              '--dur': `${f.dur}s`,
              '--delay': `${f.delay}s`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              color: darkMode ? '#E0F2FE' : '#7C3AED',
              filter: darkMode
                ? 'drop-shadow(0 0 6px rgba(186,230,253,0.9))'
                : 'drop-shadow(0 2px 5px rgba(139,92,246,0.45))'
            }}
          >
            {f.isCrystal ? (
              <SnowflakeIcon size={f.size} />
            ) : (
              <span
                className="block rounded-full"
                style={{
                  width: `${Math.max(5, Math.round(f.size * 0.48))}px`,
                  height: `${Math.max(5, Math.round(f.size * 0.48))}px`,
                  background: darkMode
                    ? 'radial-gradient(circle, #FFFFFF 0%, #BAE6FD 65%, transparent 100%)'
                    : 'radial-gradient(circle, #FFFFFF 0%, #C4B5FD 60%, #93C5FD 100%)'
                }}
              />
            )}
          </span>
        ))}

        {/* Frosted-Ice Royal Violet -> Fuchsia Claim Toast Card */}
        <div
          className={`tp-snow-claim-card relative px-5 py-4 rounded-[28px] border text-center min-w-[235px] max-w-[290px] overflow-hidden ${
            darkMode
              ? 'bg-[#0F162B]/94 border-violet-400/40 text-white shadow-[0_24px_60px_-12px_rgba(109,40,217,0.65)]'
              : 'bg-white/95 border-violet-200 text-slate-900 shadow-[0_24px_56px_-14px_rgba(109,40,217,0.34)]'
          }`}
          style={{ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' }}
        >
          {/* Delicate Frost Shimmer Top Rim */}
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
            style={{ background: 'linear-gradient(90deg, #93C5FD, #8B5CF6, #D946EF, #93C5FD)' }}
          />

          <div className="relative w-12 h-12 mx-auto mb-2.5 flex items-center justify-center">
            <span className="tp-snow-claim-ring pointer-events-none absolute inset-0 rounded-full border-2 border-violet-400/75" />
            <div
              className="relative z-10 w-12 h-12 rounded-full text-white flex items-center justify-center shadow-lg border border-white/40"
              style={{ background: 'linear-gradient(115deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
            >
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none">
                <path
                  d="M4.2 10.5L8.2 14.4L15.8 6.2"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="tp-snow-check"
                />
              </svg>
            </div>
            <span className="absolute -top-1 -right-1 text-sky-400 dark:text-sky-300">
              <SnowflakeIcon size={14} />
            </span>
          </div>

          <div
            className="text-[24px] font-black font-mono leading-none bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
          >
            +৳{Number(event.rewardBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
          </div>

          <p className={`mt-1 text-[12px] font-black tracking-tight truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            {event.title || (lang === 'bn' ? 'টাস্ক সম্পন্ন!' : 'Task Claimed!')}
          </p>
          <p className={`mt-0.5 text-[10.5px] font-semibold ${darkMode ? 'text-sky-300/90' : 'text-violet-600/85'}`}>
            {lang === 'bn' ? 'আপনার ব্যালেন্সে সফলভাবে যুক্ত হয়েছে' : 'Credited to your TrustPay balance'}
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
