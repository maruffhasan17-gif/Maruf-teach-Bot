import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';

// ============================================================================
// TRUSTPAY · HAPPY NEW YEAR 2027 OVERLAY (Exact Figma 2:2 Match • 60 FPS)
// Schedule (Bangladesh Time / Asia/Dhaka / UTC+6):
//   Start : 2027-01-01 00:00:00+06:00 (Dec 31, 2026 midnight)
//   End   : 2027-01-06 00:00:00+06:00 (Jan 5, 2027 midnight — 5 full days)
// Visibility:
//   - Regular users (old & new): ONE TIME ONLY inside the active window.
//     Once expired, users who never opened the app will NEVER see it.
//   - Boss Maruf (8799135330): Live repeat-preview ON until Boss asks to turn off.
// ============================================================================
const NY2027_START_MS = Date.parse('2027-01-01T00:00:00+06:00');
const NY2027_END_MS = Date.parse('2027-01-06T00:00:00+06:00');
const NY2027_SEEN_PREFIX = 'tp_ny2027_seen_v1_';

// Flip to false when Boss says "off kore daw"
const BOSS_PREVIEW_ENABLED = true;
const BOSS_PREVIEW_IDS = new Set(['8799135330']);

const WISH_COPY = {
  en: 'Thank you for staying with TrustPay.\nHere’s to a brighter, stronger 2027 together.',
  bn: 'TrustPay-এর সাথে থাকার জন্য আন্তরিক ধন্যবাদ।\nনতুন বছর ২০২৭ হোক আরও উজ্জ্বল ও সফল।'
};

// Exact Figma 2:4 color palette (Crimson, Gold, Emerald, Blue)
const ROCKET_DEFS = [
  // Wave 1 (exact Figma choreography positions)
  { startSec: 0.06, burstSec: 0.56, startX: 0.44, targetX: 0.24, targetY: 0.27, color: [255, 59, 92], size: 1.0 },   // Crimson
  { startSec: 0.22, burstSec: 0.72, startX: 0.51, targetX: 0.50, targetY: 0.17, color: [255, 209, 102], size: 1.15 }, // Gold
  { startSec: 0.36, burstSec: 0.86, startX: 0.59, targetX: 0.77, targetY: 0.27, color: [16, 224, 148], size: 1.0 },   // Emerald
  { startSec: 0.52, burstSec: 1.02, startX: 0.49, targetX: 0.58, targetY: 0.36, color: [56, 189, 248], size: 0.96 },  // Blue
  // Wave 2 (soft celebratory bursts while message types & holds)
  { startSec: 2.05, burstSec: 2.55, startX: 0.30, targetX: 0.20, targetY: 0.22, color: [255, 209, 102], size: 0.9 },  // Gold
  { startSec: 2.95, burstSec: 3.45, startX: 0.72, targetX: 0.82, targetY: 0.21, color: [255, 59, 92], size: 0.92 },   // Crimson
  { startSec: 4.05, burstSec: 4.55, startX: 0.38, targetX: 0.30, targetY: 0.16, color: [16, 224, 148], size: 0.86 },  // Emerald
  { startSec: 4.85, burstSec: 5.35, startX: 0.65, targetX: 0.70, targetY: 0.18, color: [56, 189, 248], size: 0.88 },  // Blue
];

// 16 Champagne sparkle glint coordinates relative to stage
const CHAMPAGNE_GLINTS = [
  { x: 13, y: 26, s: 6, d: 1.4 },
  { x: 84, y: 31, s: 7, d: 1.7 },
  { x: 8, y: 51, s: 3.5, d: 2.1 },
  { x: 89, y: 62, s: 4.5, d: 2.4 },
  { x: 21, y: 70, s: 5, d: 1.9 },
  { x: 78, y: 79, s: 4, d: 2.6 },
  { x: 44, y: 82, s: 4, d: 2.2 },
  { x: 55, y: 14, s: 3.5, d: 2.8 },
  { x: 31, y: 18, s: 3.5, d: 2.9 },
  { x: 74, y: 20, s: 2.8, d: 3.1 },
  { x: 17, y: 46, s: 3, d: 3.3 },
  { x: 81, y: 52, s: 3, d: 3.4 },
  { x: 34, y: 77, s: 2.8, d: 3.6 },
  { x: 69, y: 70, s: 3.5, d: 3.7 },
  { x: 10, y: 72, s: 2.8, d: 3.0 },
  { x: 92, y: 47, s: 2.8, d: 3.2 },
];

function createEmbersForRocket(rIndex, count = 36) {
  const embers = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + ((Math.sin(rIndex * 31.7 + i * 17.3) * 0.14));
    const speedVar = 0.62 + (((i * 37 + rIndex * 13) % 100) / 100) * 0.56;
    embers.push({
      angle,
      speed: 78 * speedVar,
      life: 1.15 + (((i * 19 + rIndex * 7) % 100) / 100) * 0.58,
      twinklePhase: i * 1.3 + rIndex * 2.1,
      size: 1.35 + ((i % 3) * 0.45),
    });
  }
  return embers;
}

const ROCKET_EMBERS = ROCKET_DEFS.map((_, idx) => createEmbersForRocket(idx, 36));

function hasUserSeen(uid) {
  if (!uid) return false;
  try {
    return Boolean(localStorage.getItem(NY2027_SEEN_PREFIX + uid));
  } catch (_) {
    return false;
  }
}

function markUserSeen(uid) {
  if (!uid) return;
  try {
    localStorage.setItem(NY2027_SEEN_PREFIX + uid, String(Date.now()));
  } catch (_) {}
}

export default function NewYear2027Overlay({ userId, lang = 'en' }) {
  const uid = String(userId || '').trim();
  const isBossPreview = BOSS_PREVIEW_ENABLED && BOSS_PREVIEW_IDS.has(uid);

  const [shouldShow, setShouldShow] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const [typingStarted, setTypingStarted] = useState(false);
  const [typingDone, setTypingDone] = useState(false);
  const [titleReady, setTitleReady] = useState(false);

  const canvasRef = useRef(null);
  const startedRef = useRef(false);

  const fullText = useMemo(() => (lang === 'bn' ? WISH_COPY.bn : WISH_COPY.en), [lang]);
  const fullChars = useMemo(() => Array.from(fullText), [fullText]); // Safe Unicode/Bengali grapheme-ish split

  // Check exact schedule (BD time synced against server Date header) + one-time gate
  useEffect(() => {
    if (!uid || startedRef.current) return;

    let cancelled = false;
    let midnightTimer = null;
    let splashObserver = null;
    let splashPoll = null;

    const launchOverlay = () => {
      if (cancelled || startedRef.current) return;
      startedRef.current = true;
      if (!isBossPreview) {
        markUserSeen(uid);
      }
      setShouldShow(true);
    };

    const waitForSplashThenLaunch = () => {
      if (cancelled || startedRef.current) return;
      if (!document.getElementById('splash-loader')) {
        // Tiny breath so Home paints cleanly behind the celebration overlay
        setTimeout(() => { if (!cancelled) launchOverlay(); }, 180);
        return;
      }
      splashObserver = new MutationObserver(() => {
        if (!document.getElementById('splash-loader')) {
          splashObserver?.disconnect();
          if (splashPoll) clearInterval(splashPoll);
          setTimeout(() => { if (!cancelled) launchOverlay(); }, 120);
        }
      });
      splashObserver.observe(document.body, { childList: true });
      splashPoll = setInterval(() => {
        if (!document.getElementById('splash-loader')) {
          clearInterval(splashPoll);
          splashObserver?.disconnect();
          setTimeout(() => { if (!cancelled) launchOverlay(); }, 120);
        }
      }, 150);
    };

    const evaluateSchedule = async () => {
      if (isBossPreview) {
        waitForSplashThenLaunch();
        return;
      }
      // Regular users: strict one-time gate first
      if (hasUserSeen(uid)) return;

      let nowMs = Date.now();
      try {
        const res = await fetch('/api/market-rates', { method: 'GET', cache: 'no-store' });
        const dateHdr = res.headers.get('date');
        if (dateHdr) {
          const parsed = Date.parse(dateHdr);
          if (Number.isFinite(parsed) && parsed > 0) nowMs = parsed;
        }
      } catch (_) {}

      if (cancelled) return;

      // Expired permanently at Jan 6 2027 00:00 BD (end of Jan 5 midnight)
      if (nowMs >= NY2027_END_MS) return;

      // Inside active window [Jan 1 00:00 BD, Jan 6 00:00 BD)
      if (nowMs >= NY2027_START_MS) {
        waitForSplashThenLaunch();
        return;
      }

      // Real-time trigger if user already has TrustPay open as Dec 31 midnight hits!
      const msUntilStart = NY2027_START_MS - nowMs;
      if (msUntilStart > 0 && msUntilStart <= 24 * 60 * 60 * 1000) {
        midnightTimer = setTimeout(() => {
          if (!cancelled && !hasUserSeen(uid)) {
            waitForSplashThenLaunch();
          }
        }, msUntilStart);
      }
    };

    evaluateSchedule();

    return () => {
      cancelled = true;
      if (midnightTimer) clearTimeout(midnightTimer);
      if (splashObserver) splashObserver.disconnect();
      if (splashPoll) clearInterval(splashPoll);
    };
  }, [uid, isBossPreview]);

  // Orchestrate Timeline: Title -> Typewriter -> FULL 2.0s HOLD -> Smooth Upward Fade-Out
  useEffect(() => {
    if (!shouldShow) return;

    const totalChars = fullChars.length;
    const typeStartDelayMs = 1750;
    const charIntervalMs = lang === 'bn' ? 42 : 34;
    const holdAfterTypingMs = 2000;
    const exitDurationMs = 900;

    let typeTimer = null;
    let holdTimer = null;
    let unmountTimer = null;

    const titleTimer = setTimeout(() => setTitleReady(true), 920);

    const startTypingTimer = setTimeout(() => {
      setTypingStarted(true);
      let idx = 0;
      typeTimer = setInterval(() => {
        idx += 1;
        setTypedCount(idx);
        if (idx >= totalChars) {
          clearInterval(typeTimer);
          typeTimer = null;
          setTypingDone(true);
          // Hold full message visibly for exactly 2.0 seconds, then smoothly glide UP & fade out
          holdTimer = setTimeout(() => {
            setExiting(true);
            unmountTimer = setTimeout(() => {
              setShouldShow(false);
            }, exitDurationMs);
          }, holdAfterTypingMs);
        }
      }, charIntervalMs);
    }, typeStartDelayMs);

    return () => {
      clearTimeout(titleTimer);
      clearTimeout(startTypingTimer);
      if (typeTimer) clearInterval(typeTimer);
      if (holdTimer) clearTimeout(holdTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [shouldShow, fullChars.length, lang]);

  // 60 FPS GPU-friendly Canvas Fireworks Engine (exact Figma colors & bursts)
  useEffect(() => {
    if (!shouldShow || !canvasRef.current) return;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let rafId = 0;

    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
    const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

    const drawFrame = (now) => {
      const elapsed = (now - startTime) / 1000;
      ctx.clearRect(0, 0, w, h);

      for (let r = 0; r < ROCKET_DEFS.length; r++) {
        const def = ROCKET_DEFS[r];
        const [cr, cg, cb] = def.color;
        const bx = w * def.targetX;
        const by = h * def.targetY;
        const sx = w * def.startX;
        const sy = h * 0.96;

        // 1. Rising launch trail
        if (elapsed >= def.startSec && elapsed < def.burstSec) {
          const p = (elapsed - def.startSec) / (def.burstSec - def.startSec);
          const ep = easeOutQuad(p);
          const cx = sx + (bx - sx) * ep;
          const cy = sy + (by - sy) * ep;
          const tailP = Math.max(0, p - 0.24);
          const etp = easeOutQuad(tailP);
          const tx = sx + (bx - sx) * etp;
          const ty = sy + (by - sy) * etp;

          const grad = ctx.createLinearGradient(tx, ty, cx, cy);
          grad.addColorStop(0, `rgba(${cr},${cg},${cb},0)`);
          grad.addColorStop(0.65, `rgba(${cr},${cg},${cb},0.65)`);
          grad.addColorStop(1, `rgba(255,255,255,0.95)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(cx, cy);
          ctx.stroke();

          ctx.fillStyle = `rgba(255,255,255,0.96)`;
          ctx.beginPath();
          ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Burst phase
        const bt = elapsed - def.burstSec;
        if (bt >= 0 && bt <= 2.15) {
          const sc = def.size;

          // Diffuse color bloom
          if (bt < 1.15) {
            const bp = bt / 1.15;
            const radius = (22 + 95 * easeOutCubic(bp)) * sc;
            const alpha = (1 - bp) * 0.34;
            const bloom = ctx.createRadialGradient(bx, by, 0, bx, by, radius);
            bloom.addColorStop(0, `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`);
            bloom.addColorStop(0.42, `rgba(${cr},${cg},${cb},${(alpha * 0.45).toFixed(3)})`);
            bloom.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
            ctx.fillStyle = bloom;
            ctx.beginPath();
            ctx.arc(bx, by, radius, 0, Math.PI * 2);
            ctx.fill();
          }

          // Expanding shockwave ring
          if (bt < 0.42) {
            const sp = bt / 0.42;
            const sr = (8 + 56 * easeOutCubic(sp)) * sc;
            ctx.strokeStyle = `rgba(${cr},${cg},${cb},${((1 - sp) * 0.52).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.8, 2.6 * (1 - sp));
            ctx.beginPath();
            ctx.arc(bx, by, sr, 0, Math.PI * 2);
            ctx.stroke();
          }

          // White-hot core flash
          if (bt < 0.22) {
            const fp = bt / 0.22;
            const fr = (22 * (1 - fp * 0.55)) * sc;
            const flash = ctx.createRadialGradient(bx, by, 0, bx, by, fr);
            flash.addColorStop(0, `rgba(255,255,255,${((1 - fp) * 0.96).toFixed(3)})`);
            flash.addColorStop(0.5, `rgba(${cr},${cg},${cb},${((1 - fp) * 0.65).toFixed(3)})`);
            flash.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
            ctx.fillStyle = flash;
            ctx.beginPath();
            ctx.arc(bx, by, fr, 0, Math.PI * 2);
            ctx.fill();
          }

          // 36 gravity-arcing shimmering embers
          const embers = ROCKET_EMBERS[r];
          for (let i = 0; i < embers.length; i++) {
            const e = embers[i];
            if (bt > e.life) continue;
            const ep = bt / e.life;
            const drag = 1 - Math.pow(1 - ep, 2.4);
            const dist = e.speed * sc * drag;
            const gravity = 46 * bt * bt;
            const ex = bx + Math.cos(e.angle) * dist;
            const ey = by + Math.sin(e.angle) * dist + gravity;

            const prevT = Math.max(0, bt - 0.085);
            const prevEp = prevT / e.life;
            const prevDrag = 1 - Math.pow(1 - prevEp, 2.4);
            const prevDist = e.speed * sc * prevDrag;
            const prevGrav = 46 * prevT * prevT;
            const px = bx + Math.cos(e.angle) * prevDist;
            const py = by + Math.sin(e.angle) * prevDist + prevGrav;

            const twinkle = ep > 0.52 ? 0.55 + 0.45 * Math.sin(elapsed * 26 + e.twinklePhase) : 1;
            const alpha = Math.max(0, (1 - Math.pow(ep, 1.45)) * twinkle);

            ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(alpha * 0.92).toFixed(3)})`;
            ctx.lineWidth = e.size * (1 - ep * 0.45);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.fillStyle = `rgba(255,250,232,${(alpha * 0.95).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(ex, ey, Math.max(0.7, e.size * 0.58 * (1 - ep * 0.4)), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (elapsed < 8.4) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [shouldShow]);

  if (!shouldShow || typeof document === 'undefined') return null;

  const visibleText = fullChars.slice(0, typedCount).join('');

  return createPortal(
    <div
      id="tp-ny2027-overlay"
      role="dialog"
      aria-label="Happy New Year 2027"
      className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden select-none pointer-events-none"
      style={{
        zIndex: 2147483640,
        background: 'radial-gradient(circle at 50% 34%, rgba(30, 20, 56, 0.72) 0%, rgba(7, 10, 24, 0.88) 58%, rgba(3, 5, 12, 0.94) 100%)',
        backdropFilter: 'blur(7px)',
        WebkitBackdropFilter: 'blur(7px)',
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'translate3d(0, -48px, 0) scale(0.975)' : 'translate3d(0, 0, 0) scale(1)',
        transition: 'opacity 0.88s cubic-bezier(0.4, 0, 0.2, 1), transform 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
        willChange: 'opacity, transform',
      }}
    >
      <style>{`
        @keyframes tpNyGoldSheen {
          0% { transform: translateX(-135%) skewX(-18deg); opacity: 0; }
          18% { opacity: 0.92; }
          75% { opacity: 0.78; }
          100% { transform: translateX(260%) skewX(-18deg); opacity: 0; }
        }
        @keyframes tpNyGlint {
          0%, 100% { opacity: 0; transform: scale(0.35) translateY(5px); }
          45% { opacity: 0.92; transform: scale(1.08) translateY(-4px); }
          70% { opacity: 0.35; transform: scale(0.65) translateY(-8px); }
        }
        @keyframes tpNyCaret {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        @keyframes tpNyTitlePop {
          0% { opacity: 0; transform: translate3d(0, 38px, 0) scale(0.84); }
          62% { opacity: 1; transform: translate3d(0, -4px, 0) scale(1.045); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        .tp-ny2027-title-enter {
          animation: tpNyTitlePop 0.78s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tp-ny2027-sheen {
          animation: tpNyGoldSheen 1.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) 0.55s infinite;
        }
        .tp-ny2027-caret {
          animation: tpNyCaret 0.78s step-end infinite;
        }
      `}</style>

      {/* Live 60 FPS Fireworks Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* 16 Subtle Champagne Sparkle Glints */}
      <div className="absolute inset-x-0 top-[26%] h-[280px] pointer-events-none overflow-visible">
        {CHAMPAGNE_GLINTS.map((g, idx) => (
          <span
            key={idx}
            className="absolute rounded-full"
            style={{
              left: `${g.x}%`,
              top: `${g.y}%`,
              width: `${g.s}px`,
              height: `${g.s}px`,
              background: 'radial-gradient(circle, #fffdf2 0%, #fde68a 42%, rgba(245,197,66,0) 75%)',
              boxShadow: '0 0 10px rgba(253, 230, 138, 0.75)',
              opacity: 0,
              animation: `tpNyGlint 2.6s ease-in-out ${g.d}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Centerpiece Content (Glides cleanly upward on exit) */}
      <div className="relative z-10 w-full max-w-[360px] px-5 flex flex-col items-center text-center -mt-4">
        {/* Exact Figma 3D Liquid Gold "HAPPY NEW YEAR" + "2027" */}
        <div
          className={`relative flex flex-col items-center ${titleReady ? 'tp-ny2027-title-enter' : 'opacity-0'}`}
        >
          {/* Ambient golden radiance behind numeral */}
          <div
            className="absolute -inset-x-10 -inset-y-6 rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(245, 197, 66, 0.26) 0%, rgba(217, 145, 22, 0.08) 48%, transparent 72%)',
              filter: 'blur(18px)',
            }}
          />

          {/* Top Line: HAPPY NEW YEAR (3-layer liquid gold extrusion) */}
          <div className="relative overflow-hidden px-2">
            <span
              className="block font-extrabold uppercase whitespace-nowrap"
              style={{
                fontFamily: "'Montserrat', sans-serif",
                fontSize: '17px',
                letterSpacing: '0.16em',
                lineHeight: '22px',
                backgroundImage: 'linear-gradient(180deg, #fff6cc 0%, #fff6cc 34%, #f5c542 53%, #b8860b 63%, #f5c542 80%, #fff0b5 95%, #f5c542 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                filter: 'drop-shadow(0px 2px 3px rgba(29,13,4,0.8)) drop-shadow(0px 0px 10px rgba(239,175,57,0.38))',
              }}
            >
              HAPPY NEW YEAR
            </span>
          </div>

          {/* 2027 Hero Numeral (multi-layer antique bronze 3D extrusion + liquid gold face + sheen) */}
          <div className="relative mt-0.5 overflow-hidden px-3 py-1">
            {/* Stacked 3D bronze extrusion backing */}
            {[4.2, 3.3, 2.4, 1.5, 0.7].map((off, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="absolute inset-x-0 top-1 font-black block pointer-events-none"
                style={{
                  fontFamily: "'Tomorrow', sans-serif",
                  fontSize: 'clamp(56px, 16.5vw, 70px)',
                  lineHeight: 0.96,
                  letterSpacing: '0.02em',
                  transform: `translate3d(${off * 0.38}px, ${off}px, 0)`,
                  color: i === 0 ? '#5c3a04' : i === 1 ? '#734704' : '#8a5a08',
                  textShadow: i === 0 ? '0 8px 18px rgba(33,16,5,0.72)' : 'none',
                }}
              >
                2027
              </span>
            ))}

            {/* Primary Liquid Gold Front Face */}
            <span
              className="relative z-10 block font-black"
              style={{
                fontFamily: "'Tomorrow', sans-serif",
                fontSize: 'clamp(56px, 16.5vw, 70px)',
                lineHeight: 0.96,
                letterSpacing: '0.02em',
                backgroundImage: 'linear-gradient(179deg, #fffbeb 0%, #fffbeb 25%, #ffe691 41%, #ffd54f 50%, #d99116 56%, #efb638 65%, #ffe89c 80%, #d99116 95%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                filter: 'drop-shadow(0 0 18px rgba(233,162,43,0.32))',
              }}
            >
              2027
            </span>

            {/* Traveling diagonal specular highlight */}
            {titleReady && (
              <span
                aria-hidden="true"
                className="tp-ny2027-sheen pointer-events-none absolute inset-y-0 left-0 w-16 z-20"
                style={{
                  background: 'linear-gradient(112deg, rgba(255,244,202,0) 0%, rgba(255,249,228,0.45) 45%, rgba(255,255,255,0.92) 52%, rgba(255,248,220,0.22) 60%, rgba(255,200,104,0) 100%)',
                  mixBlendMode: 'screen',
                }}
              />
            )}
          </div>
        </div>

        {/* Bottom Heartfelt Typewriter Message (Types letter-by-letter -> holds 2.0s -> glides UP & fades out!) */}
        <div className="mt-6 min-h-[64px] w-full max-w-[320px] flex items-start justify-center px-1">
          <p
            className="text-center whitespace-pre-line"
            style={{
              fontFamily: lang === 'bn'
                ? "'Hind Siliguri', sans-serif"
                : "'Cormorant Garamond', Georgia, serif",
              fontStyle: lang === 'bn' ? 'normal' : 'italic',
              fontWeight: 600,
              fontSize: lang === 'bn' ? '16.5px' : '20.5px',
              lineHeight: lang === 'bn' ? '26px' : '27px',
              letterSpacing: lang === 'bn' ? '0.01em' : '0.025em',
              color: '#FEF3C7',
              textShadow: '0 2px 10px rgba(28, 14, 4, 0.9), 0 0 18px rgba(245, 197, 66, 0.28)',
            }}
          >
            {visibleText}
            {typingStarted && (
              <span
                aria-hidden="true"
                className={`inline-block align-middle ml-0.5 rounded-full ${typingDone ? 'opacity-0 transition-opacity duration-500' : 'tp-ny2027-caret'}`}
                style={{
                  width: '2px',
                  height: lang === 'bn' ? '17px' : '19px',
                  backgroundColor: '#FDE68A',
                  boxShadow: '0 0 8px rgba(253, 230, 138, 0.9)',
                }}
              />
            )}
          </p>
        </div>

        {/* Subtle golden hairline accent */}
        <div
          className="mt-4 h-[1.5px] rounded-full transition-all duration-700"
          style={{
            width: typingStarted ? '88px' : '0px',
            opacity: typingStarted ? 0.72 : 0,
            background: 'linear-gradient(90deg, rgba(253,230,138,0) 0%, rgba(253,230,138,0.9) 50%, rgba(253,230,138,0) 100%)',
          }}
        />
      </div>
    </div>,
    document.body
  );
}
