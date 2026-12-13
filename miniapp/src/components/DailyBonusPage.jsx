import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Flame,
  Check,
  Lock,
  Sparkles,
  Crown,
  Clock,
  Loader2,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  X,
  RotateCcw
} from 'lucide-react';
import lottie from 'lottie-web/build/player/lottie_light';
import { fetchDailyBonusStatus, claimDailyBonus } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import { isSoundEnabled } from '../utils/appPreferences';
import googleFireLottie from '../assets/google-fire-lottie.json';

function playSound(type) {
  try {
    if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
      window.playAppSound(type);
    }
  } catch (_) {}
}

// Synthesize a warm, crisp TikTok-style Fire Whoosh + Harmonic Ignition Chime (0ms Web Audio!)
function playStreakFireSound() {
  try {
    if (typeof window === 'undefined') return;
    if (!isSoundEnabled()) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      playSound('success');
      return;
    }
    const ctx = window.__tpStreakAudioCtx || new AudioCtx();
    window.__tpStreakAudioCtx = ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    // 1. Warm Soft Fire Whoosh (Bandpass-swept noise burst, 340ms)
    const dur = 0.36;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const noiseBuf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      // Warm pink-ish smoothing so it sounds like soft flame, never harsh static
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 3.2;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(380, now + dur);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.001, now);
    whooshGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noiseSrc.connect(filter);
    filter.connect(whooshGain);
    whooshGain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + dur + 0.02);

    // 2. Luminous Rising Harmonic Chime (C5 -> E5 -> G5 -> C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + 0.09 + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 3 ? 0.11 : 0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (idx === 3 ? 0.55 : 0.32));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch (_) {
    playSound('success');
  }
}

function formatHMS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

/**
 * Continuous Smooth Fire Color Evolution Engine (Google 60fps Lottie Fire)
 * -------------------------------------------------------------------------
 *  - Day 1 -> Day 7   (7d)  : Pure Classic Orange -> smoothly shifts daily -> Pure Emerald Green (Day 7)
 *  - Day 7 -> Day 14  (+7d) : Emerald Green       -> smoothly shifts daily -> Pure Electric Blue (Day 14)
 *  - Day 14 -> Day 28 (+14d): Electric Blue       -> smoothly shifts daily -> Pure Royal Purple / Beguni (Day 28)
 *  - Day 28 -> Day 48 (+20d): Royal Purple        -> smoothly shifts daily -> Pure Crimson Red (Day 48)
 *  - Day 48 -> Day 99       : Blazing Crimson Red -> intensifies toward Mythic
 *  - Day 100+ (MAX)         : MYTHIC (All Colors Mixed Rainbow Prismatic Eternal Fire!)
 *  - Missing a day resets the streak cleanly back to Day 1 Classic Orange!
 */
export function getStreakFireTheme(streakCount = 0) {
  const n = Math.max(0, Math.floor(Number(streakCount) || 0));
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

  if (n <= 0) {
    return {
      tier: 0,
      style: 'dormant',
      isMythic: false,
      nameEn: 'Ready to Ignite',
      nameBn: 'জ্বলার অপেক্ষায়',
      halo: 'radial-gradient(circle, rgba(139,92,246,0.34) 0%, rgba(168,85,247,0.16) 55%, transparent 75%)',
      overlayGlow: 'radial-gradient(circle, rgba(139,92,246,0.45) 0%, rgba(76,29,149,0.22) 45%, rgba(6,9,20,0.92) 78%)',
      shadow: 'rgba(139,92,246,0.38)',
      embers: ['#DDD6FE', '#C084FC', '#A78BFA'],
      ringColor: 'rgba(167,139,250,0.65)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)',
      badgeText: '#C4B5FD',
      badgeLightText: '#6D28D9',
      accentHex: '#8B5CF6',
      fireFilter: 'hue-rotate(245deg) saturate(0.65) brightness(0.95) opacity(0.75) drop-shadow(0 14px 22px rgba(139,92,246,0.38))'
    };
  }

  if (n >= 100) {
    // MAX TIER: Day 100+ Mythic All-Color Mixed Prismatic Fire
    return {
      tier: 100,
      style: 'mythic',
      isMythic: true,
      nameEn: 'Mythic · MAX',
      nameBn: 'মিথিক ফায়ার · MAX',
      halo: 'radial-gradient(circle, rgba(103,232,249,0.62) 0%, rgba(192,132,252,0.42) 38%, rgba(250,204,21,0.3) 62%, rgba(244,63,94,0.2) 76%, transparent 86%)',
      overlayGlow: 'radial-gradient(circle, rgba(168,85,247,0.5) 0%, rgba(14,165,233,0.3) 42%, rgba(7,8,20,0.95) 76%)',
      shadow: 'rgba(192,132,252,0.72)',
      embers: ['#67E8F9', '#FDE047', '#F472B6'],
      ringColor: 'rgba(103,232,249,0.88)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #10B981 26%, #06B6D4 52%, #8B5CF6 76%, #EF4444 100%)',
      badgeText: '#67E8F9',
      badgeLightText: '#7C3AED',
      accentHex: '#A855F7',
      fireFilter: undefined
    };
  }

  // Smooth daily hue interpolation along the exact 7d -> +7d -> +14d -> +20d -> 100d roadmap!
  let hueShift = 0;
  let sat = 1.15;
  let bright = 1.04;
  let sepiaAmt = 0;
  let contrastAmt = 1;
  let tier = 1;
  let nameEn = 'Classic Flame';
  let nameBn = 'ক্লাসিক ফায়ার';

  if (n < 7) {
    // Day 1 -> Day 6: Gradually transforming from Pure Orange (0°) toward Emerald Green (108°)
    const t = (n - 1) / 6;
    hueShift = lerp(0, 108, t);
    sat = lerp(1.06, 1.32, t);
    bright = lerp(1.0, 1.04, t);
    tier = 1;
    nameEn = n === 1 ? 'Classic Flame' : `Rising Green · ${n}/7`;
    nameBn = n === 1 ? 'ক্লাসিক ফায়ার' : `গ্রিন ইভলুশন · ${n}/৭`;
  } else if (n < 14) {
    // Day 7 (Pure Green) -> Day 13: Gradually transforming toward Electric Blue (188°)
    const t = (n - 7) / 7;
    hueShift = lerp(108, 188, t);
    sat = lerp(1.36, 1.44, t);
    bright = lerp(1.04, 1.08, t);
    tier = 7;
    nameEn = n === 7 ? 'Green Fire' : `Green → Blue · ${n}/14`;
    nameBn = n === 7 ? 'গ্রিন ফায়ার' : `ব্লু ইভলুশন · ${n}/১৪`;
  } else if (n < 28) {
    // Day 14 (Pure Blue) -> Day 27: Gradually transforming toward Royal Purple / Beguni (258°)
    const t = (n - 14) / 14;
    hueShift = lerp(188, 258, t);
    sat = lerp(1.44, 1.46, t);
    bright = lerp(1.08, 1.06, t);
    tier = 14;
    nameEn = n === 14 ? 'Blue Fire' : `Blue → Purple · ${n}/28`;
    nameBn = n === 14 ? 'ব্লু ফায়ার' : `বেগুনি ইভলুশন · ${n}/২৮`;
  } else if (n < 48) {
    // Day 28 (Pure Purple/Beguni) -> Day 47: Smoothly morphing into Pure Ruby-Crimson Red!
    const t = (n - 28) / 20;
    sepiaAmt = lerp(0, 1, t);
    hueShift = lerp(258, 306, t);
    sat = lerp(1.46, 6.5, t);
    bright = lerp(1.06, 0.62, t);
    contrastAmt = lerp(1, 1.45, t);
    tier = 28;
    nameEn = n === 28 ? 'Purple Fire' : `Purple → Red · ${n}/48`;
    nameBn = n === 28 ? 'বেগুনি ফায়ার' : `রেড ইভলুশন · ${n}/৪৮`;
  } else {
    // Day 48 (PURE RUBY-CRIMSON RED, zero orange/yellow!) -> Day 99 intensifying toward Mythic!
    const t = (n - 48) / 52;
    const redSat = lerp(6.5, 7.4, t);
    const redBright = lerp(0.62, 0.58, t);
    const redContrast = lerp(1.45, 1.54, t);
    const redHue = lerp(306, 308, t);
    const shadow = 'rgba(225, 10, 46, 0.78)';
    return {
      tier: 48,
      style: 'evolving',
      isMythic: false,
      nameEn: n === 48 ? 'Crimson Red Fire' : `Crimson → Mythic · ${n}/100`,
      nameBn: n === 48 ? 'ক্রিমসন রেড ফায়ার' : `মিথিক ইভলুশন · ${n}/১০০`,
      halo: 'radial-gradient(circle, rgba(255,15,52,0.62) 0%, rgba(190,18,60,0.34) 48%, transparent 78%)',
      overlayGlow: 'radial-gradient(circle, rgba(225,10,46,0.58) 0%, rgba(136,19,55,0.34) 44%, rgba(7,6,14,0.95) 76%)',
      shadow,
      embers: ['#FF4D6D', '#FF0A3C', '#FB7185'],
      ringColor: 'rgba(255, 45, 85, 0.85)',
      ctaGrad: 'linear-gradient(100deg, #9F1239 0%, #E11D48 50%, #FF0A3C 100%)',
      badgeText: '#FDA4AF',
      badgeLightText: '#BE123C',
      accentHex: '#E11D48',
      fireFilter: `sepia(1) hue-rotate(${redHue.toFixed(1)}deg) saturate(${redSat.toFixed(2)}) brightness(${redBright.toFixed(2)}) contrast(${redContrast.toFixed(2)}) drop-shadow(0 14px 26px ${shadow})`
    };
  }

  // Natural Google Fire Lottie orange sits at ~26° on HSL wheel
  const hslHue = Math.round((26 + hueShift) % 360);
  const hslHue2 = Math.round((hslHue + 22) % 360);
  const hslHue3 = Math.round((hslHue + 340) % 360);
  const shadow = `hsla(${hslHue}, 92%, 52%, 0.56)`;
  const sepiaPart = sepiaAmt > 0.01 ? `sepia(${sepiaAmt.toFixed(2)}) ` : '';
  const contrastPart = contrastAmt > 1.01 ? ` contrast(${contrastAmt.toFixed(2)})` : '';

  return {
    tier,
    style: 'evolving',
    isMythic: false,
    nameEn,
    nameBn,
    halo: `radial-gradient(circle, hsla(${hslHue}, 95%, 56%, 0.56) 0%, hsla(${hslHue2}, 88%, 48%, 0.28) 52%, transparent 78%)`,
    overlayGlow: `radial-gradient(circle, hsla(${hslHue}, 92%, 52%, 0.52) 0%, hsla(${hslHue3}, 80%, 28%, 0.28) 44%, rgba(7,9,18,0.94) 76%)`,
    shadow,
    embers: [
      `hsl(${hslHue}, 98%, 74%)`,
      `hsl(${hslHue2}, 95%, 64%)`,
      `hsl(${hslHue3}, 95%, 70%)`
    ],
    ringColor: `hsla(${hslHue}, 95%, 66%, 0.78)`,
    ctaGrad: `linear-gradient(100deg, hsl(${hslHue3}, 92%, 54%) 0%, hsl(${hslHue}, 92%, 52%) 52%, hsl(${hslHue2}, 88%, 46%) 100%)`,
    badgeText: `hsl(${hslHue}, 95%, 76%)`,
    badgeLightText: `hsl(${hslHue}, 82%, 38%)`,
    accentHex: `hsl(${hslHue}, 90%, 52%)`,
    fireFilter: `${sepiaPart}hue-rotate(${hueShift.toFixed(1)}deg) saturate(${sat.toFixed(2)}) brightness(${bright.toFixed(2)})${contrastPart} drop-shadow(0 14px 22px ${shadow})`
  };
}

function StreakFlameEmblem({ streakCount = 0, darkMode = false, size = 'normal' }) {
  const theme = getStreakFireTheme(streakCount);
  const isLit = streakCount > 0;
  const isLarge = size === 'large';
  const boxCls = isLarge ? 'w-[186px] h-[186px]' : 'w-[134px] h-[134px]';
  const lottieCls = isLarge ? 'w-[172px] h-[172px]' : 'w-[124px] h-[124px]';
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    let anim = null;
    try {
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: JSON.parse(JSON.stringify(googleFireLottie)),
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: false
        }
      });
      anim.setSpeed(isLit ? (theme.isMythic ? 1.15 : 1.0) : 0.65);
    } catch (_) {}
    return () => {
      try {
        if (anim) anim.destroy();
      } catch (_) {}
    };
  }, [isLit, theme.isMythic]);

  return (
    <div className={`relative ${boxCls} mx-auto flex items-center justify-center select-none`}>
      {/* Dynamic Colored Ambient Aura Halo */}
      <div
        className="pointer-events-none absolute inset-1 rounded-full blur-2xl transition-all duration-700"
        style={{
          background: theme.halo,
          opacity: darkMode || isLarge ? 0.96 : 0.78
        }}
      />

      {/* Rising Colored Ember Sparks */}
      {isLit && (
        <>
          <span
            className="tp-ember-1 pointer-events-none absolute top-4 left-6 w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: theme.embers[0], boxShadow: `0 0 8px ${theme.embers[0]}` }}
          />
          <span
            className="tp-ember-2 pointer-events-none absolute top-5 right-7 w-2 h-2 rounded-full"
            style={{ backgroundColor: theme.embers[1], boxShadow: `0 0 10px ${theme.embers[1]}` }}
          />
          <span
            className="tp-ember-3 pointer-events-none absolute top-2 left-1/2 w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: theme.embers[2], boxShadow: `0 0 8px ${theme.embers[2]}` }}
          />
        </>
      )}

      {/* Official Google Inc. 60fps Fluid-Physics Lottie Fire */}
      <div
        ref={containerRef}
        className={`relative z-10 ${lottieCls} ${theme.isMythic ? 'tp-mythic-fire-hue' : ''}`}
        style={{
          filter: theme.isMythic ? undefined : theme.fireFilter,
          willChange: 'transform, filter'
        }}
      />
    </div>
  );
}

/**
 * Compact Live 60fps Google Fire Badge for Leaderboard Striker Tab & Profile
 * Displays the EXACT same evolving color (or Mythic Rainbow) as the user's Streak Page!
 */
export const MiniStreakFire = React.memo(function MiniStreakFire({ streakCount = 0, size = 18 }) {
  const theme = getStreakFireTheme(streakCount);
  const isLit = Number(streakCount || 0) > 0;
  const elRef = useRef(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return undefined;
    let anim = null;
    try {
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: JSON.parse(JSON.stringify(googleFireLottie)),
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: false
        }
      });
      anim.setSpeed(isLit ? (theme.isMythic ? 1.15 : 1.0) : 0.6);
    } catch (_) {}
    return () => {
      try {
        if (anim) anim.destroy();
      } catch (_) {}
    };
  }, [isLit, theme.isMythic]);

  return (
    <span
      ref={elRef}
      className={`inline-block shrink-0 align-middle ${theme.isMythic ? 'tp-mythic-fire-hue' : ''}`}
      style={{
        width: size,
        height: size,
        filter: theme.isMythic ? undefined : theme.fireFilter,
        willChange: 'transform, filter'
      }}
    />
  );
});

/**
 * TikTok-Style Once-Per-Day Full-Screen Streak Fire Ignition Overlay
 * Runs STRICTLY ONCE on mount (immune to 1s timer re-renders!), plays custom Fire Whoosh + Chime sound,
 * and triggers only ONE light haptic tap with zero vibration loop or glitch!
 */
const StreakIgnitionOverlay = React.memo(function StreakIgnitionOverlay({ streakCount, lang = 'en', onDone }) {
  const theme = getStreakFireTheme(streakCount);
  const [exiting, setExiting] = useState(false);
  const onDoneRef = useRef(onDone);
  const dismissedRef = useRef(false);
  onDoneRef.current = onDone;

  useEffect(() => {
    // Play custom warm Fire Whoosh + Harmonic Chime sound & ONE single crisp haptic tap on mount ONLY
    playStreakFireSound();
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    } catch (_) {}

    const exitTimer = setTimeout(() => setExiting(true), 2200);
    const doneTimer = setTimeout(() => {
      if (!dismissedRef.current) {
        dismissedRef.current = true;
        if (typeof onDoneRef.current === 'function') onDoneRef.current();
      }
    }, 2620);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  const handleDismiss = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setExiting(true);
    setTimeout(() => {
      if (typeof onDoneRef.current === 'function') onDoneRef.current();
    }, 260);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-tp-no-roller="1"
      onClick={handleDismiss}
      className={`fixed inset-0 z-[99998] flex flex-col items-center justify-center px-6 select-none transition-opacity duration-400 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: theme.overlayGlow,
        willChange: 'opacity'
      }}
    >
      <style>{`
        @keyframes tpIgnitePop {
          0% { transform: translateY(44px) scale(0.32); opacity: 0; }
          52% { transform: translateY(-10px) scale(1.12); opacity: 1; }
          74% { transform: translateY(3px) scale(0.97); opacity: 1; }
          100% { transform: translateY(0px) scale(1); opacity: 1; }
        }
        @keyframes tpIgniteRing {
          0% { transform: scale(0.45); opacity: 0.9; }
          100% { transform: scale(2.35); opacity: 0; }
        }
        @keyframes tpIgniteCount {
          0% { transform: translateY(22px) scale(0.75); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes tpSparkBurst {
          0% { transform: translate(0, 12px) scale(0.4); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(var(--tx), var(--ty)) scale(1.1); opacity: 0; }
        }
        .tp-ignite-pop { animation: tpIgnitePop 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-ignite-ring-1 { animation: tpIgniteRing 1.35s cubic-bezier(0.16, 1, 0.3, 1) 0.12s forwards; }
        .tp-ignite-ring-2 { animation: tpIgniteRing 1.55s cubic-bezier(0.16, 1, 0.3, 1) 0.32s forwards; }
        .tp-ignite-count { animation: tpIgniteCount 0.58s cubic-bezier(0.22, 1, 0.36, 1) 0.28s both; }
        .tp-spark-shot { animation: tpSparkBurst 1.45s ease-out var(--delay) infinite; }
      `}</style>

      <div className="relative flex flex-col items-center">
        {/* Rising Colored Fire Sparks */}
        {[
          { tx: '-62px', ty: '-110px', delay: '0.1s', c: theme.embers[0], s: 7 },
          { tx: '68px', ty: '-102px', delay: '0.25s', c: theme.embers[1], s: 8 },
          { tx: '-34px', ty: '-136px', delay: '0.4s', c: theme.embers[2], s: 6 },
          { tx: '42px', ty: '-130px', delay: '0.18s', c: theme.embers[0], s: 6 },
          { tx: '-84px', ty: '-66px', delay: '0.35s', c: theme.embers[1], s: 5 },
          { tx: '86px', ty: '-72px', delay: '0.48s', c: theme.embers[2], s: 5 }
        ].map((sp, i) => (
          <span
            key={i}
            className="tp-spark-shot pointer-events-none absolute top-1/2 left-1/2 rounded-full"
            style={{
              width: sp.s,
              height: sp.s,
              backgroundColor: sp.c,
              boxShadow: `0 0 12px ${sp.c}`,
              '--tx': sp.tx,
              '--ty': sp.ty,
              '--delay': sp.delay
            }}
          />
        ))}

        {/* Big Igniting Evolving Fire */}
        <div className="tp-ignite-pop">
          <StreakFlameEmblem streakCount={streakCount} darkMode={true} size="large" idPrefix="tpIgn" />
        </div>

        {/* Day Count Directly Below the Fire (TikTok Streak Style) */}
        <div className="tp-ignite-count mt-2 text-center flex flex-col items-center">
          <span
            className="text-[64px] font-black font-mono leading-none tracking-tight text-white"
            style={{ textShadow: `0 8px 30px ${theme.shadow}` }}
          >
            {streakCount}
          </span>
          <span className="mt-1 text-[17px] font-black uppercase tracking-[0.2em] text-white/95">
            {lang === 'bn'
              ? 'দিনের স্ট্রিক'
              : (streakCount === 1 ? 'Day Streak' : 'Days Streak')}
          </span>
          <span
            className="mt-3 px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-[0.16em] border border-white/20 bg-white/10"
            style={{ color: theme.badgeText }}
          >
            {lang === 'bn' ? theme.nameBn : theme.nameEn}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
});

export default function DailyBonusPage({
  user,
  lang = 'en',
  darkMode = false,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';

  const [loading, setLoading] = useState(true);
  const [statusData, setStatusData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimNotice, setClaimNotice] = useState(null);
  const [nextDaySec, setNextDaySec] = useState(0);
  const [selectedDayNum, setSelectedDayNum] = useState(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [snowEvent, setSnowEvent] = useState(null);
  const [ignitionStreak, setIgnitionStreak] = useState(null);
  const checkedIntroRef = useRef(false);

  const triggerOncePerDayIgnition = useCallback((todayKey, streakVal) => {
    const s = Number(streakVal || 0);
    if (!todayKey || s <= 0) return;
    const storageKey = `tp_streak_fire_intro_${uid}`;
    const token = `${todayKey}:${s}`;
    try {
      const seen = localStorage.getItem(storageKey);
      if (seen === token) return;
      localStorage.setItem(storageKey, token);
    } catch (_) {}
    setIgnitionStreak(s);
  }, [uid]);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchDailyBonusStatus(uid);
      if (res?.success) {
        setStatusData(res);
        setNextDaySec(Number(res.secondsUntilNextDay || 0));
        setSelectedDayNum(res.canClaimToday ? res.nextDay : Math.max(1, Math.min(7, Number(res.weekStreak || res.currentStreak || 1))));
        if (!checkedIntroRef.current) {
          checkedIntroRef.current = true;
          // Only play once-per-day ignition on entry if user ALREADY claimed today;
          // otherwise wait until they tap Claim so the fire ignites with their NEW streak!
          if (res.claimedToday && Number(res.currentStreak || 0) > 0 && res.todayKey) {
            triggerOncePerDayIgnition(res.todayKey, res.currentStreak);
          }
        }
      } else {
        setLoadError(res?.error || (lang === 'bn' ? 'লোড করা যায়নি।' : 'Could not load daily bonus.'));
      }
    } catch (err) {
      setLoadError(err.message || (lang === 'bn' ? 'লোড করা যায়নি।' : 'Could not load daily bonus.'));
    } finally {
      setLoading(false);
    }
  }, [uid, lang, triggerOncePerDayIgnition]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (nextDaySec <= 0) return;
    const iv = setInterval(() => {
      setNextDaySec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(iv);
  }, [nextDaySec > 0]);

  const handleClaim = async () => {
    if (claiming || !statusData?.canClaimToday) return;
    setClaiming(true);
    setClaimError('');
    setClaimNotice(null);
    try {
      const res = await claimDailyBonus(uid);
      if (res?.success) {
        const paid = Number(res.paidBdt || 0);
        const dayNum = Number(res.awardedDay || statusData.nextDay || 1);
        const nextSt = res.state || {};
        const willPlayIgnition = Boolean(nextSt.todayKey && Number(nextSt.currentStreak || dayNum) > 0);
        if (!willPlayIgnition) {
          playSound('success');
        }
        setClaimNotice({
          type: paid > 0 ? 'success' : 'rebuild',
          text: res.message || (paid > 0
            ? (lang === 'bn' ? `অভিনন্দন! দিন ${dayNum}-এর +৳${paid.toFixed(2)} ব্যালেন্সে যোগ হয়েছে!` : `Awesome! Day ${dayNum} bonus +৳${paid.toFixed(2)} credited!`)
            : (lang === 'bn' ? `দিন ${dayNum} চেক-ইন সম্পন্ন! স্ট্রিক চালু আছে।` : `Day ${dayNum} check-in saved! Keep your streak going.`))
        });
        if (res.state) {
          setStatusData(res.state);
          setNextDaySec(Number(res.state.secondsUntilNextDay || 0));
          setSelectedDayNum(dayNum);
          // Ignite the newly evolved fire color once for this new streak day!
          if (willPlayIgnition) {
            triggerOncePerDayIgnition(nextSt.todayKey, Number(nextSt.currentStreak || dayNum));
          }
        }
        // Trigger soft pink snow celebration cleanly right after ignition or immediately if no ignition
        if (paid > 0) {
          const delayMs = willPlayIgnition ? 2550 : 0;
          setTimeout(() => {
            const k = Date.now();
            setSnowEvent({
              key: k,
              palette: 'green',
              rewardBdt: paid,
              title: dayNum === 7
                ? (lang === 'bn' ? '৭ম দিনের মেগা জ্যাকপট!' : 'Day 7 Jackpot!')
                : (lang === 'bn' ? `দিন ${dayNum} বোনাস সম্পন্ন!` : `Day ${dayNum} Claimed!`)
            });
            setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), 3650);
          }, delayMs);
        }
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      setClaimError(err.message || (lang === 'bn' ? 'ক্লেইম ব্যর্থ হয়েছে।' : 'Claim failed.'));
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="relative max-w-md mx-auto pb-4 space-y-5 pt-2" aria-busy="true">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-[104px] h-[104px] rounded-full tp-skel" />
          <div className="h-6 w-36 rounded-full tp-skel" />
          <div className="h-3.5 w-48 rounded-full tp-skel" />
          <div className="flex items-center gap-6 pt-1">
            <div className="h-8 w-16 rounded-xl tp-skel" />
            <div className="h-8 w-16 rounded-xl tp-skel" />
            <div className="h-8 w-16 rounded-xl tp-skel" />
          </div>
        </div>

        <div className={`rounded-[24px] p-2 border grid grid-cols-7 gap-1 ${
          darkMode ? 'bg-[#0D1322]/90 border-white/[0.07]' : 'bg-white border-violet-100'
        }`}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[78px] rounded-2xl tp-skel" />
          ))}
        </div>

        <div className="h-[52px] w-full rounded-full tp-skel" />
        <div className="h-12 w-full rounded-2xl tp-skel" />
      </div>
    );
  }

  if (loadError || !statusData) {
    return (
      <div className="max-w-md mx-auto pt-8 text-center space-y-3">
        <AlertCircle size={28} className="mx-auto text-rose-500" />
        <p className="text-[13px] font-bold text-rose-500">{loadError || 'Error loading Daily Bonus'}</p>
        <button
          type="button"
          onClick={loadStatus}
          style={{ background: brandGrad }}
          className="px-5 h-9.5 rounded-full text-white text-[12px] font-black cursor-pointer active:scale-95"
        >
          {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }

  const days = Array.isArray(statusData.days) ? statusData.days : [];
  const streakCount = Number(statusData.currentStreak || 0);
  const weekStreakCount = Number(statusData.weekStreak ?? Math.min(7, streakCount));
  const fireTheme = getStreakFireTheme(streakCount);
  const weekEarned = Number(statusData.weekEarnedBdt || 0);
  const day7Reward = Number(days[6]?.rewardBdt ?? 5);
  const daysLeftForJackpot = Math.max(0, 7 - weekStreakCount);
  const jackpotPct = Math.min(100, Math.round((weekStreakCount / 7) * 100));
  const inspectedDay = days.find((d) => d.day === selectedDayNum) || days[0];

  return (
    <div className="relative max-w-md mx-auto pb-4 space-y-4 animate-in fade-in duration-200">
      <style>{`
        @keyframes tpMythicFireHue {
          0%   { filter: hue-rotate(0deg) saturate(1.48) brightness(1.12) drop-shadow(0 14px 24px rgba(249,115,22,0.72)); }
          20%  { filter: hue-rotate(108deg) saturate(1.52) brightness(1.12) drop-shadow(0 14px 24px rgba(16,185,129,0.72)); }
          40%  { filter: hue-rotate(188deg) saturate(1.52) brightness(1.14) drop-shadow(0 14px 24px rgba(14,165,233,0.72)); }
          60%  { filter: hue-rotate(258deg) saturate(1.54) brightness(1.14) drop-shadow(0 14px 24px rgba(168,85,247,0.72)); }
          80%  { filter: hue-rotate(336deg) saturate(1.58) brightness(1.12) drop-shadow(0 14px 24px rgba(244,63,94,0.72)); }
          100% { filter: hue-rotate(360deg) saturate(1.48) brightness(1.12) drop-shadow(0 14px 24px rgba(249,115,22,0.72)); }
        }
        @keyframes tpEmberRise {
          0%   { transform: translate(0px, 10px) scale(0.4); opacity: 0; }
          30%  { transform: translate(-5px, -4px) scale(0.9); opacity: 0.95; }
          65%  { transform: translate(6px, -16px) scale(1.05); opacity: 0.7; }
          100% { transform: translate(-3px, -28px) scale(0.8); opacity: 0; }
        }
        .tp-mythic-fire-hue { animation: tpMythicFireHue 5.5s linear infinite; }
        .tp-ember-1 { animation: tpEmberRise 2.1s ease-out infinite; }
        .tp-ember-2 { animation: tpEmberRise 2.6s ease-out 0.6s infinite; }
        .tp-ember-3 { animation: tpEmberRise 1.9s ease-out 1.1s infinite; }
      `}</style>

      {/* Once-Per-Day TikTok-Style Evolving Fire Ignition Intro */}
      {ignitionStreak !== null && (
        <StreakIgnitionOverlay
          streakCount={ignitionStreak}
          lang={lang}
          onDone={() => setIgnitionStreak(null)}
        />
      )}

      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* =====================================================================
          1. CENTERED EVOLVING 3D STREAK FLAME STAGE (Changes Every Day!)
         ===================================================================== */}
      <section className="relative pt-1 text-center flex flex-col items-center">
        {/* Top-Right Subtle Rules (?) Pill */}
        <button
          type="button"
          onClick={() => { playSound('tap'); setShowRulesModal(true); }}
          aria-label="Streak Rules"
          className={`absolute right-0 top-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer active:scale-95 transition ${
            darkMode
              ? 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              : 'bg-white border-violet-200 text-slate-600 shadow-2xs'
          }`}
        >
          <HelpCircle size={11.5} style={{ color: fireTheme.accentHex }} />
          <span>{lang === 'bn' ? 'নিয়ম' : 'Rules'}</span>
        </button>

        {/* Evolving 3D Floating Flame Emblem (No Number Inside!) */}
        <StreakFlameEmblem streakCount={streakCount} darkMode={darkMode} idPrefix="tpHero" />

        {/* Big Centered Day Count Right Underneath the Fire */}
        <h2 className={`text-[25px] font-black tracking-tight leading-tight mt-0.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
          {streakCount} {lang === 'bn' ? 'দিনের স্ট্রিক' : (streakCount === 1 ? 'Day Streak' : 'Days Streak')}
        </h2>

        {/* Dynamic Fire Evolution Tier Tag */}
        <span
          className={`mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-[0.14em] border ${
            darkMode ? 'bg-white/[0.04] border-white/[0.09]' : 'bg-white/90 border-slate-200/90'
          }`}
          style={{ color: darkMode ? fireTheme.badgeText : fireTheme.badgeLightText }}
        >
          <Flame size={10.5} />
          <span>{lang === 'bn' ? fireTheme.nameBn : fireTheme.nameEn}</span>
        </span>

        <p className={`text-[11.5px] font-semibold mt-1.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          {statusData.weekCompleted
            ? (lang === 'bn' ? 'সাপ্তাহিক ৭ দিনের জ্যাকপট সম্পন্ন!' : 'Weekly 7-day jackpot completed!')
            : statusData.claimedToday
              ? (lang === 'bn' ? `পরবর্তী চেক-ইন বাকি ${formatHMS(nextDaySec)}` : `Next check-in unlocks in ${formatHMS(nextDaySec)}`)
              : (lang === 'bn' ? 'আজকের চেক-ইন করে আপনার স্ট্রিক জ্বালিয়ে রাখুন!' : 'Tap below to keep your flame alive today!')}
        </p>

        {/* Clean 3 Inline Metrics (No Heavy Boxes!) */}
        <div className={`mt-3.5 w-full grid grid-cols-3 divide-x ${
          darkMode ? 'divide-white/[0.08]' : 'divide-violet-200/70'
        }`}>
          <div className="px-2">
            <span className="text-[15px] font-black font-mono text-emerald-500 block leading-none">
              ৳{weekEarned.toFixed(2)}
            </span>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mt-1 block">
              {lang === 'bn' ? 'এই সপ্তাহে' : 'This Week'}
            </span>
          </div>
          <div className="px-2">
            <span className={`text-[15px] font-black font-mono block leading-none ${darkMode ? 'text-amber-300' : 'text-amber-600'}`}>
              {statusData.longestStreak || 0}d
            </span>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mt-1 block">
              {lang === 'bn' ? 'সেরা স্ট্রিক' : 'Best Run'}
            </span>
          </div>
          <div className="px-2">
            <span className="text-[15px] font-black font-mono text-fuchsia-400 block leading-none">
              ৳{day7Reward.toFixed(0)}
            </span>
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mt-1 block">
              {lang === 'bn' ? 'দিন ৭ বোনাস' : 'Day 7 Prize'}
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. INTERACTIVE 1-LINE 7-DAY CAPSULE STRIP (Day 1 -> Day 7 in ONE LINE!)
         ===================================================================== */}
      <div className={`rounded-[26px] p-2 border ${
        darkMode
          ? 'bg-[#0D1322]/92 border-white/[0.08] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.7)]'
          : 'bg-white/95 border-violet-200/75 shadow-[0_12px_28px_-14px_rgba(109,40,217,0.16)]'
      }`}>
        <div className="grid grid-cols-7 gap-1">
          {days.map((item) => {
            const isClaimed = item.status === 'claimed';
            const isAvail = item.status === 'available';
            const isRebuild = item.status === 'rebuild';
            const isJackpot = item.day === 7;
            const isSelected = selectedDayNum === item.day;
            const amtShort = Number(item.rewardBdt || 0) >= 1
              ? `৳${Number(item.rewardBdt).toFixed(Number(item.rewardBdt) % 1 === 0 ? 0 : 1)}`
              : `.${String(Math.round(Number(item.rewardBdt) * 100)).padStart(2, '0')}`;
            const dayTheme = getStreakFireTheme(item.day);

            return (
              <button
                key={item.day}
                type="button"
                onClick={() => {
                  playSound('tap');
                  setSelectedDayNum(item.day);
                }}
                style={
                  isAvail
                    ? { background: dayTheme.ctaGrad, boxShadow: `0 8px 18px -6px ${dayTheme.shadow}` }
                    : isJackpot && !isClaimed
                      ? (darkMode
                          ? { background: 'linear-gradient(180deg, rgba(245,158,11,0.18), rgba(217,70,239,0.14))' }
                          : { background: 'linear-gradient(180deg, #FEF3C7, #FAE8FF)' })
                      : undefined
                }
                className={`py-2 px-0.5 rounded-[18px] flex flex-col items-center justify-between gap-1.5 transition-all cursor-pointer active:scale-92 border ${
                  isAvail
                    ? 'border-white/35 text-white scale-[1.03]'
                    : isClaimed
                      ? (darkMode
                          ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                      : isRebuild
                        ? (darkMode
                            ? 'bg-amber-500/14 border-amber-400/40 text-amber-300'
                            : 'bg-amber-50 border-amber-300 text-amber-700')
                        : isJackpot
                          ? (darkMode ? 'border-amber-400/45 text-amber-300' : 'border-amber-300 text-amber-700')
                          : isSelected
                            ? (darkMode ? 'bg-white/[0.08] border-violet-400/45 text-white' : 'bg-violet-50 border-violet-300 text-[#1E1B4B]')
                            : (darkMode ? 'bg-white/[0.02] border-transparent text-slate-400' : 'bg-slate-50/70 border-transparent text-slate-500')
                }`}
              >
                <span className={`text-[9px] font-black uppercase leading-none ${
                  isAvail ? 'text-white/90' : ''
                }`}>
                  D{item.day}
                </span>

                <span className={`w-7 h-7 rounded-full flex items-center justify-center ${
                  isClaimed
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : isAvail
                      ? 'bg-white/22 text-white'
                      : isJackpot
                        ? (darkMode ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-100 text-amber-600')
                        : isRebuild
                          ? 'bg-amber-500/20 text-amber-400'
                          : (darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-white text-slate-400 shadow-2xs')
                }`}>
                  {isClaimed ? (
                    <Check size={13} strokeWidth={3} />
                  ) : isJackpot ? (
                    <Crown size={13.5} strokeWidth={2.4} />
                  ) : isAvail ? (
                    <Flame size={14} strokeWidth={2.4} />
                  ) : isRebuild ? (
                    <RotateCcw size={12} />
                  ) : (
                    <Lock size={11} />
                  )}
                </span>

                <span className={`text-[9.5px] font-black font-mono leading-none ${
                  isAvail ? 'text-white' : (isClaimed ? (darkMode ? 'text-emerald-300' : 'text-emerald-600') : '')
                }`}>
                  {amtShort}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Micro Detail Bar */}
        {inspectedDay && (
          <div className={`mt-2 pt-2 px-2 border-t flex items-center justify-between text-[11px] ${
            darkMode ? 'border-white/[0.06]' : 'border-violet-100/80'
          }`}>
            <span className={`font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {inspectedDay.day === 7 ? <Crown size={12.5} className="text-amber-400" /> : <Sparkles size={12} style={{ color: getStreakFireTheme(inspectedDay.day).accentHex }} />}
              <span>
                {lang === 'bn' ? `দিন ${inspectedDay.day}` : `Day ${inspectedDay.day}`}
                {inspectedDay.day === 7 ? (lang === 'bn' ? ' (মেগা জ্যাকপট)' : ' (Jackpot)') : ''}
              </span>
            </span>
            <span className={`font-mono font-black ${
              inspectedDay.status === 'claimed'
                ? 'text-emerald-500'
                : inspectedDay.day === 7
                  ? 'text-amber-400'
                  : (darkMode ? 'text-violet-300' : 'text-[#6D28D9]')
            }`}>
              +৳{Number(inspectedDay.rewardBdt || 0).toFixed(2)} •{' '}
              {inspectedDay.status === 'claimed'
                ? (lang === 'bn' ? 'নেওয়া হয়েছে' : 'Claimed')
                : inspectedDay.status === 'available'
                  ? (lang === 'bn' ? 'রেডি' : 'Ready')
                  : inspectedDay.status === 'rebuild'
                    ? (lang === 'bn' ? 'রিবিল্ড' : 'Rebuild')
                    : (lang === 'bn' ? 'লকড' : 'Locked')}
            </span>
          </div>
        )}
      </div>

      {/* Inline Feedback / Streak Broken Notice */}
      {statusData.streakBroken && !statusData.claimedToday && (
        <div className={`px-3.5 py-2 rounded-2xl border text-[11px] font-bold flex items-start gap-2 ${
          darkMode ? 'bg-amber-500/12 border-amber-400/25 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          <RotateCcw size={13} className="shrink-0 mt-0.5 text-amber-500" />
          <span className="leading-snug">
            {lang === 'bn'
              ? 'একদিন মিস করায় স্ট্রিক Day 1-এ ফিরেছে। এই সপ্তাহে আগে নেওয়া দিনের বোনাস দ্বিতীয়বার পাওয়া যাবে না।'
              : 'Missed a day — streak reset to Day 1. Days already claimed this week won’t pay twice.'}
          </span>
        </div>
      )}

      {claimNotice && (
        <div className={`px-3.5 py-2 rounded-2xl border text-[11.5px] font-bold flex items-center gap-2 animate-in fade-in duration-150 ${
          claimNotice.type === 'success'
            ? (darkMode ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800')
            : (darkMode ? 'bg-violet-500/14 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
        }`}>
          <CheckCircle2 size={14.5} className="shrink-0 text-emerald-500" />
          <span className="leading-snug">{claimNotice.text}</span>
        </div>
      )}

      {claimError && (
        <div className={`px-3.5 py-2 rounded-2xl border text-[11.5px] font-bold flex items-center gap-2 ${
          darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}>
          <AlertCircle size={14.5} className="shrink-0" />
          <span>{claimError}</span>
        </div>
      )}

      {/* =====================================================================
          3. DYNAMIC FIRE-THEMED CLAIM CTA
         ===================================================================== */}
      {!statusData.enabled ? (
        <div className={`h-[50px] rounded-full flex items-center justify-center gap-2 text-[12.5px] font-black ${
          darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-200 text-slate-500'
        }`}>
          <Lock size={15} />
          <span>{lang === 'bn' ? 'ডেইলি বোনাস সাময়িকভাবে বন্ধ' : 'Daily Bonus Paused'}</span>
        </div>
      ) : statusData.canClaimToday ? (
        <button
          type="button"
          disabled={claiming}
          onClick={handleClaim}
          style={{
            background: getStreakFireTheme(statusData.nextDay).ctaGrad,
            boxShadow: `0 14px 28px -10px ${getStreakFireTheme(statusData.nextDay).shadow}, inset 0 1px 0 rgba(255,255,255,0.42)`
          }}
          className="w-full h-[52px] rounded-full text-white text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          {claiming ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>{lang === 'bn' ? 'ক্লেইম হচ্ছে...' : 'Claiming...'}</span>
            </>
          ) : statusData.alreadyRewardedTodaySlot ? (
            <>
              <RotateCcw size={15} />
              <span>{lang === 'bn' ? `দিন ${statusData.nextDay} চেক-ইন (রিবিল্ড)` : `Check In Day ${statusData.nextDay} (Rebuild)`}</span>
            </>
          ) : (
            <>
              <Flame size={17} strokeWidth={2.5} />
              <span>
                {lang === 'bn'
                  ? `দিন ${statusData.nextDay} বোনাস নিন (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})`
                  : `Claim Day ${statusData.nextDay} (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})`}
              </span>
            </>
          )}
        </button>
      ) : (
        <div className={`w-full h-[50px] px-4 rounded-full border flex items-center justify-between gap-2 select-none ${
          darkMode
            ? 'bg-white/[0.05] border-white/[0.1] text-slate-200'
            : 'bg-white border-violet-200 text-[#1E1B4B] shadow-2xs'
        }`}>
          <span className="flex items-center gap-2 text-[12.5px] font-black">
            <CheckCircle2 size={16} className="text-emerald-500" />
            <span>
              {statusData.weekCompleted
                ? (lang === 'bn' ? 'সাপ্তাহিক ৭ দিন সম্পন্ন!' : 'Weekly Streak Done!')
                : (lang === 'bn' ? 'আজকের চেক-ইন সম্পন্ন' : 'Checked In Today')}
            </span>
          </span>
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11.5px] font-black tabular-nums ${
            darkMode ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'
          }`}>
            <Clock size={11.5} />
            <span>{formatHMS(nextDaySec)}</span>
          </span>
        </div>
      )}

      {/* =====================================================================
          4. MINIMAL DAY-7 JACKPOT PROGRESS BAR (Color Synced with Active Fire!)
         ===================================================================== */}
      <div className="px-1 pt-0.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className={`font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            <Crown size={13} className="text-amber-400" />
            <span>
              {daysLeftForJackpot === 0
                ? (lang === 'bn' ? 'দিন ৭ জ্যাকপট আনলক সম্পন্ন!' : 'Day 7 Jackpot Unlocked!')
                : (lang === 'bn' ? `৳${day7Reward.toFixed(0)} জ্যাকপটের আর ${daysLeftForJackpot} দিন বাকি` : `${daysLeftForJackpot} day${daysLeftForJackpot > 1 ? 's' : ''} left to ৳${day7Reward.toFixed(0)} Jackpot`)}
            </span>
          </span>
          <span className="font-mono font-black text-amber-400">{jackpotPct}%</span>
        </div>
        <div className={`h-2 rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${jackpotPct}%`, background: fireTheme.ctaGrad }}
          />
        </div>
      </div>

      {/* RULES POPUP MODAL */}
      {showRulesModal && createPortal(
        <div role="dialog" aria-modal="true" data-tp-no-roller="1" className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs" onClick={() => setShowRulesModal(false)} />
          <div className={`relative z-10 w-full max-w-sm rounded-[26px] border p-5 space-y-3 animate-in zoom-in-95 duration-200 ${
            darkMode ? 'bg-[#0E1528]/98 border-violet-400/25 text-white' : 'bg-white border-violet-200 text-[#1E1B4B]'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white" style={{ background: fireTheme.ctaGrad }}>
                  <Flame size={16} />
                </span>
                <h3 className="text-[14.5px] font-black">
                  {lang === 'bn' ? 'ডেইলি স্ট্রিক নিয়মাবলি' : 'Daily Streak Rules'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { playSound('tap'); setShowRulesModal(false); }}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-2 text-[11.5px] leading-relaxed">
              <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                {lang === 'bn'
                  ? '১. প্রতিদিন লগইন করে চেক-ইন করলেই Day 1 থেকে Day 6 পর্যন্ত ক্রমান্বয়ে বোনাস, নতুন ফায়ার কালার ও ৭ম দিনে মেগা জ্যাকপট বোনাস পাবেন!'
                  : '1. Check in daily to evolve your Fire style & earn increasing rewards from Day 1 to Day 6, plus the big Day 7 Jackpot!'}
              </p>
              <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                {lang === 'bn'
                  ? '২. টানা চেক-ইনের মাঝে কোনো একদিন মিস করলে স্ট্রিক আবার ১ম দিনে (Day 1) ফিরে যাবে।'
                  : '2. Missing any day resets your consecutive streak back to Day 1.'}
              </p>
              <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                {lang === 'bn'
                  ? '৩. একই সপ্তাহে আগে ক্লেইম করা দিনের বোনাস দ্বিতীয়বার দেওয়া হবে না—নতুন সপ্তাহ শুরু হলে সব ৭ দিনের বোনাস আবার নতুন করে আনলক হবে।'
                  : '3. Each day’s cash reward can only be claimed once per week—all 7 days unlock fresh every new week.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => { playSound('tap'); setShowRulesModal(false); }}
              style={{ background: brandGrad }}
              className="w-full h-10 rounded-full text-white text-[12.5px] font-black cursor-pointer active:scale-95"
            >
              {lang === 'bn' ? 'বুঝেছি!' : 'Got It!'}
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
