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
import { fetchDailyBonusStatus, claimDailyBonus } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';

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
    try {
      if (localStorage.getItem('tp_sound_muted') === '1') return;
    } catch (_) {}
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
 * 8-Stage Evolving TikTok-Style Fire Theme System
 * Every consecutive day transforms BOTH the fire's color spectrum AND its sculpted flame silhouette!
 */
export function getStreakFireTheme(streakCount = 0) {
  const n = Math.max(0, Math.floor(Number(streakCount) || 0));
  if (n <= 0) {
    return {
      tier: 0,
      style: 'dormant',
      nameEn: 'Ready to Ignite',
      nameBn: 'জ্বলার অপেক্ষায়',
      outer: ['#DDD6FE', '#A78BFA', '#7C3AED', '#4C1D95'],
      mid: ['#F5F3FF', '#C4B5FD', '#7C3AED'],
      core: ['#FFFFFF', '#DDD6FE', '#8B5CF6'],
      halo: 'radial-gradient(circle, rgba(139,92,246,0.34) 0%, rgba(168,85,247,0.16) 55%, transparent 75%)',
      overlayGlow: 'radial-gradient(circle, rgba(139,92,246,0.45) 0%, rgba(76,29,149,0.22) 45%, rgba(6,9,20,0.92) 78%)',
      shadow: 'rgba(139,92,246,0.38)',
      embers: ['#DDD6FE', '#C084FC', '#A78BFA'],
      ringColor: 'rgba(167,139,250,0.65)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)',
      badgeText: '#C4B5FD',
      badgeLightText: '#6D28D9',
      accentHex: '#8B5CF6'
    };
  }
  if (n === 1) {
    return {
      tier: 1,
      style: 'spark',
      nameEn: 'Ember Spark',
      nameBn: 'অগ্নিশিখা · ধাপ ১',
      outer: ['#FEF08A', '#FB923C', '#F97316', '#C2410C'],
      mid: ['#FEF9C3', '#FDBA74', '#EA580C'],
      core: ['#FFFFFF', '#FEF08A', '#FB923C'],
      halo: 'radial-gradient(circle, rgba(251,146,60,0.52) 0%, rgba(234,88,12,0.25) 54%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(251,146,60,0.52) 0%, rgba(194,65,12,0.24) 44%, rgba(8,10,18,0.92) 76%)',
      shadow: 'rgba(249,115,22,0.5)',
      embers: ['#FEF08A', '#FB923C', '#FDBA74'],
      ringColor: 'rgba(251,146,60,0.72)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #F97316 55%, #EA580C 100%)',
      badgeText: '#FDBA74',
      badgeLightText: '#C2410C',
      accentHex: '#F97316'
    };
  }
  if (n === 2) {
    return {
      tier: 2,
      style: 'blaze',
      nameEn: 'Crimson Blaze',
      nameBn: 'ক্রিমসন ফায়ার · ধাপ ২',
      outer: ['#FDE047', '#FB7185', '#F43F5E', '#9F1239'],
      mid: ['#FEF08A', '#FDA4AF', '#E11D48'],
      core: ['#FFFFFF', '#FDE047', '#F43F5E'],
      halo: 'radial-gradient(circle, rgba(244,63,94,0.54) 0%, rgba(249,115,22,0.28) 54%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(244,63,94,0.54) 0%, rgba(159,18,57,0.26) 44%, rgba(9,7,16,0.92) 76%)',
      shadow: 'rgba(244,63,94,0.52)',
      embers: ['#FDE047', '#FB7185', '#F97316'],
      ringColor: 'rgba(251,113,133,0.75)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #F43F5E 55%, #BE123C 100%)',
      badgeText: '#FDA4AF',
      badgeLightText: '#BE123C',
      accentHex: '#F43F5E'
    };
  }
  if (n === 3) {
    return {
      tier: 3,
      style: 'neon',
      nameEn: 'Neon Pulse',
      nameBn: 'নিয়ন ফায়ার · ধাপ ৩',
      outer: ['#FDBA74', '#F472B6', '#D946EF', '#7C3AED'],
      mid: ['#FCE7F3', '#F0ABFC', '#A855F7'],
      core: ['#FFFFFF', '#F5D0FE', '#EC4899'],
      halo: 'radial-gradient(circle, rgba(217,70,239,0.54) 0%, rgba(236,72,153,0.3) 52%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(217,70,239,0.55) 0%, rgba(124,58,237,0.28) 45%, rgba(8,7,18,0.92) 76%)',
      shadow: 'rgba(217,70,239,0.52)',
      embers: ['#F9A8D4', '#E879F9', '#FDE047'],
      ringColor: 'rgba(232,121,249,0.75)',
      ctaGrad: 'linear-gradient(100deg, #EC4899 0%, #D946EF 52%, #7C3AED 100%)',
      badgeText: '#F0ABFC',
      badgeLightText: '#A21CAF',
      accentHex: '#D946EF'
    };
  }
  if (n === 4) {
    return {
      tier: 4,
      style: 'plasma',
      nameEn: 'Blue Plasma',
      nameBn: 'প্লাজমা ফায়ার · ধাপ ৪',
      outer: ['#E0F2FE', '#38BDF8', '#2563EB', '#3730A3'],
      mid: ['#F0F9FF', '#7DD3FC', '#3B82F6'],
      core: ['#FFFFFF', '#BAE6FD', '#0EA5E9'],
      halo: 'radial-gradient(circle, rgba(56,189,248,0.56) 0%, rgba(37,99,235,0.3) 52%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(56,189,248,0.52) 0%, rgba(37,99,235,0.28) 45%, rgba(5,10,22,0.93) 76%)',
      shadow: 'rgba(14,165,233,0.55)',
      embers: ['#BAE6FD', '#38BDF8', '#818CF8'],
      ringColor: 'rgba(56,189,248,0.78)',
      ctaGrad: 'linear-gradient(100deg, #06B6D4 0%, #3B82F6 52%, #4F46E5 100%)',
      badgeText: '#7DD3FC',
      badgeLightText: '#0369A1',
      accentHex: '#0EA5E9'
    };
  }
  if (n === 5) {
    return {
      tier: 5,
      style: 'dragon',
      nameEn: 'Emerald Dragon',
      nameBn: 'ড্রাগন ফায়ার · ধাপ ৫',
      outer: ['#ECFCCB', '#34D399', '#10B981', '#0F766E'],
      mid: ['#D1FAE5', '#6EE7B7', '#059669'],
      core: ['#FFFFFF', '#A7F3D0', '#10B981'],
      halo: 'radial-gradient(circle, rgba(16,185,129,0.56) 0%, rgba(52,211,153,0.28) 52%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(16,185,129,0.54) 0%, rgba(15,118,110,0.26) 45%, rgba(4,14,14,0.93) 76%)',
      shadow: 'rgba(16,185,129,0.54)',
      embers: ['#D9F99D', '#34D399', '#6EE7B7'],
      ringColor: 'rgba(52,211,153,0.78)',
      ctaGrad: 'linear-gradient(100deg, #10B981 0%, #059669 52%, #0D9488 100%)',
      badgeText: '#6EE7B7',
      badgeLightText: '#047857',
      accentHex: '#10B981'
    };
  }
  if (n === 6) {
    return {
      tier: 6,
      style: 'cosmic',
      nameEn: 'Cosmic Amethyst',
      nameBn: 'কসমিক ফায়ার · ধাপ ৬',
      outer: ['#FAE8FF', '#C084FC', '#9333EA', '#4C1D95'],
      mid: ['#FEF3C7', '#E879F9', '#7E22CE'],
      core: ['#FFFFFF', '#FDE68A', '#C084FC'],
      halo: 'radial-gradient(circle, rgba(192,132,252,0.58) 0%, rgba(147,51,234,0.32) 52%, transparent 76%)',
      overlayGlow: 'radial-gradient(circle, rgba(168,85,247,0.58) 0%, rgba(76,29,149,0.32) 45%, rgba(9,6,20,0.94) 76%)',
      shadow: 'rgba(168,85,247,0.56)',
      embers: ['#FDE68A', '#E879F9', '#C084FC'],
      ringColor: 'rgba(192,132,252,0.8)',
      ctaGrad: 'linear-gradient(100deg, #A855F7 0%, #7C3AED 52%, #D946EF 100%)',
      badgeText: '#E9D5FF',
      badgeLightText: '#7E22CE',
      accentHex: '#A855F7'
    };
  }
  if (n >= 100) {
    // Day 100+ LEGENDARY CENTURION MYTHIC PRISMATIC ETERNAL FLAME!
    return {
      tier: 100,
      style: 'centurion',
      nameEn: 'Centurion 100 · Mythic',
      nameBn: 'সেঞ্চুরিয়ন ১০০ · মিথিক',
      outer: ['#FFFFFF', '#67E8F9', '#C084FC', '#EC4899'],
      mid: ['#FEF9C3', '#FDE047', '#38BDF8'],
      core: ['#FFFFFF', '#E0F2FE', '#FDE047'],
      halo: 'radial-gradient(circle, rgba(103,232,249,0.68) 0%, rgba(192,132,252,0.44) 44%, rgba(250,204,21,0.28) 66%, transparent 84%)',
      overlayGlow: 'radial-gradient(circle, rgba(56,189,248,0.52) 0%, rgba(168,85,247,0.34) 42%, rgba(7,8,20,0.95) 76%)',
      shadow: 'rgba(103,232,249,0.68)',
      embers: ['#67E8F9', '#FDE047', '#F472B6'],
      ringColor: 'rgba(103,232,249,0.88)',
      ctaGrad: 'linear-gradient(100deg, #06B6D4 0%, #8B5CF6 38%, #EC4899 72%, #F59E0B 100%)',
      badgeText: '#67E8F9',
      badgeLightText: '#0E7490',
      accentHex: '#06B6D4'
    };
  }
  if (n >= 30) {
    // Day 30-99 Celestial Diamond Starfire
    return {
      tier: 30,
      style: 'diamond',
      nameEn: 'Celestial Diamond',
      nameBn: 'ডায়মন্ড স্টারফায়ার · ৩০+',
      outer: ['#FFFFFF', '#A5F3FC', '#38BDF8', '#4F46E5'],
      mid: ['#F0F9FF', '#BAE6FD', '#818CF8'],
      core: ['#FFFFFF', '#E0F2FE', '#38BDF8'],
      halo: 'radial-gradient(circle, rgba(165,243,252,0.62) 0%, rgba(99,102,241,0.36) 52%, transparent 80%)',
      overlayGlow: 'radial-gradient(circle, rgba(56,189,248,0.54) 0%, rgba(79,70,229,0.32) 44%, rgba(6,9,22,0.94) 76%)',
      shadow: 'rgba(56,189,248,0.62)',
      embers: ['#FFFFFF', '#67E8F9', '#A5B4FC'],
      ringColor: 'rgba(165,243,252,0.85)',
      ctaGrad: 'linear-gradient(100deg, #38BDF8 0%, #6366F1 52%, #A855F7 100%)',
      badgeText: '#A5F3FC',
      badgeLightText: '#1D4ED8',
      accentHex: '#38BDF8'
    };
  }
  if (n >= 14) {
    // Day 14-29 Inferno Nova
    return {
      tier: 14,
      style: 'nova',
      nameEn: 'Inferno Nova',
      nameBn: 'ইনফার্নো নোভা · ১৪+',
      outer: ['#FEF08A', '#FB7185', '#D946EF', '#581C87'],
      mid: ['#FFFFFF', '#FDBA74', '#E11D48'],
      core: ['#FFFFFF', '#FDE047', '#F43F5E'],
      halo: 'radial-gradient(circle, rgba(244,63,94,0.6) 0%, rgba(217,70,239,0.36) 52%, transparent 80%)',
      overlayGlow: 'radial-gradient(circle, rgba(244,63,94,0.56) 0%, rgba(126,34,206,0.32) 44%, rgba(9,6,18,0.94) 76%)',
      shadow: 'rgba(244,63,94,0.6)',
      embers: ['#FDE047', '#FB7185', '#E879F9'],
      ringColor: 'rgba(251,113,133,0.82)',
      ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #F43F5E 48%, #9333EA 100%)',
      badgeText: '#FDBA74',
      badgeLightText: '#BE123C',
      accentHex: '#F43F5E'
    };
  }
  // Day 7-13 Legendary Solar Phoenix
  return {
    tier: 7,
    style: 'phoenix',
    nameEn: 'Solar Phoenix',
    nameBn: 'সোলার ফিনিক্স · ৭+',
    outer: ['#FFFFFF', '#FDE047', '#F59E0B', '#DB2777'],
    mid: ['#FEF9C3', '#FDBA74', '#EC4899'],
    core: ['#FFFFFF', '#FEF08A', '#F59E0B'],
    halo: 'radial-gradient(circle, rgba(253,224,71,0.62) 0%, rgba(236,72,153,0.34) 50%, rgba(124,58,237,0.16) 72%, transparent 82%)',
    overlayGlow: 'radial-gradient(circle, rgba(250,204,21,0.56) 0%, rgba(236,72,153,0.3) 44%, rgba(10,7,18,0.94) 76%)',
    shadow: 'rgba(245,158,11,0.6)',
    embers: ['#FEF08A', '#F472B6', '#FBBF24'],
    ringColor: 'rgba(253,224,71,0.85)',
    ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)',
    badgeText: '#FDE047',
    badgeLightText: '#B45309',
    accentHex: '#F59E0B'
  };
}

// Sculpted Evolving Multi-Style 3D Flame Emblem (Changes silhouette + colors per day!)
function StreakFlameEmblem({ streakCount = 0, darkMode = false, size = 'normal', idPrefix = 'tpF' }) {
  const theme = getStreakFireTheme(streakCount);
  const isLit = streakCount > 0;
  const isLarge = size === 'large';
  const boxCls = isLarge ? 'w-[172px] h-[172px]' : 'w-[124px] h-[124px]';
  const svgCls = isLarge ? 'w-[148px] h-[158px]' : 'w-[108px] h-[116px]';

  // Unique flame geometry per streak tier so the actual fire SHAPE evolves each day!
  const outerPath =
    theme.style === 'centurion'
      // Imperial Day 100+ Crowned Mythic Phoenix Spire with Wide Soaring Flame Wings
      ? 'M60 0C66 15 73 27 77 42C83 28 92 17 101 10C106 26 112 48 111 73C110 102 88 122 60 122C32 122 10 102 9 73C8 48 14 26 19 10C28 17 37 28 43 42C47 27 54 15 60 0Z'
      : theme.style === 'diamond'
        // Sharp Crystalline Celestial Diamond Starfire
        ? 'M60 2L72 28L88 16L85 48L104 36C109 53 110 68 108 82C105 106 85 121 60 121C35 121 15 106 12 82C10 68 11 53 16 36L35 48L32 16L48 28L60 2Z'
        : theme.style === 'plasma'
      // Sharp jagged high-voltage blue plasma flame
      ? 'M60 4L74 34L85 26L82 54L99 42C105 56 108 69 108 81C108 105 86.5 121 60 121C33.5 121 12 105 12 81C12 63 21 48 31 36L35 50L44 22L53 35L60 4Z'
      : theme.style === 'dragon'
        // Winged mystic emerald dragon-crest fire
        ? 'M60 6C65 18 75 30 79 44C86 38 95 28 98 20C106 38 111 58 109 79C107 104 86 121 60 121C34 121 13 104 11 79C9 58 14 38 22 20C25 28 34 38 41 44C45 30 55 18 60 6Z'
        : theme.style === 'cosmic'
          // Royal triple-peak cosmic flame
          ? 'M60 5C67 20 75 34 77 48C82 40 88 30 91 22C102 36 109 56 108 79C107 104 86 121 60 121C34 121 13 104 12 79C11 56 18 36 29 22C32 30 38 40 43 48C45 34 53 20 60 5Z'
          : theme.style === 'phoenix' || theme.style === 'nova'
            // Legendary Solar Phoenix / Inferno Nova majestic wide twin-wing crest
            ? 'M60 3C68 18 76 31 80 46C86 35 94 25 100 18C107 34 112 56 110 78C108 104 86.5 121 60 121C33.5 121 12 104 10 78C8 56 13 34 20 18C26 25 34 35 40 46C44 31 52 18 60 3Z'
            : theme.style === 'neon'
              // Swirling TikTok neon S-curve flame
              ? 'M64 6C57 20 79 34 86 50C90 59 86 67 86 67C92 60 97 49 97 41C106 54 109 68 108 81C106 105 86 121 60 121C34 121 12 104 12 79C12 57 27 42 38 28C41 24 44 19 45 15C46 26 51 34 55 38C50 25 55 13 64 6Z'
              : theme.style === 'blaze'
                // Tall twin-tongue crimson blaze
                ? 'M58 6C65 19 80 34 84 51C86 59 83 66 83 66C89 58 95 45 96 36C105 49 109 65 108 80C106 105 86 121 60 121C34 121 12 104 12 79C12 56 26 40 36 27C39 23 41 19 42 16C44 27 48 35 51 39C48 25 51 14 58 6Z'
                // Classic Day 0 / Day 1 sculpted spark flame
                : 'M61 8C61 8 79 28 84 46C86.5 55 83.5 63 83.5 63C88 57 92.5 47 93 41C103 52 108 66 108 79C108 104 86.5 121 60 121C33.5 121 12 104 12 79C12 58 26 42 36 31C38 28.8 40 25 40.5 22C42.5 31 46.5 37 49.5 40C47.5 28 53 16 61 8Z';

  const innerPath =
    theme.style === 'plasma' || theme.style === 'diamond'
      ? 'M60 32L71 54L80 48L84 68C88 76 90 83 89 90C87 104 75 113 60 113C45 113 33 104 31 90C30 82 32 74 37 66L41 50L50 56L60 32Z'
      : theme.style === 'centurion' || theme.style === 'phoenix' || theme.style === 'nova' || theme.style === 'dragon' || theme.style === 'cosmic'
        ? 'M60 28C66 40 74 52 76 66C81 59 85 51 87 45C92 56 94 71 92 84C90 101 76 113 60 113C44 113 30 101 28 84C26 71 28 56 33 45C35 51 39 59 44 66C46 52 54 40 60 28Z'
        : 'M60 34C60 34 73 49 75 63C76 70 74 75 74 75C78 70 81 63 81 59C88 67 91 76 91 85C91 101 77 113 60 113C43 113 29 101 29 85C29 70 40 58 47 49C49 56 52 60 54 62C52.5 52 55 41 60 34Z';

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

      {/* Legendary Day 7+ Orbit Halo & Day 100+ Double Imperial Prismatic Rings */}
      {theme.tier >= 7 && (
        <div
          className="pointer-events-none absolute inset-1.5 rounded-full border animate-spin"
          style={{
            animationDuration: theme.tier >= 100 ? '7s' : '9s',
            borderStyle: 'dashed',
            borderColor: theme.tier >= 100 ? 'rgba(103,232,249,0.55)' : 'rgba(253,224,71,0.38)'
          }}
        />
      )}
      {theme.tier >= 100 && (
        <div
          className="pointer-events-none absolute -inset-1 rounded-full border animate-spin"
          style={{
            animationDuration: '11s',
            animationDirection: 'reverse',
            borderStyle: 'dotted',
            borderColor: 'rgba(250,204,21,0.6)'
          }}
        />
      )}

      {/* Sculpted Living Physics Evolving 3D Flame SVG (Sways Left-Right Organically!) */}
      <svg
        viewBox="-14 -16 148 152"
        overflow="visible"
        className={`relative z-10 ${svgCls}`}
        style={{
          filter: `drop-shadow(0 14px 22px ${theme.shadow})`,
          willChange: 'transform'
        }}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${idPrefix}Outer`} x1="60" y1="6" x2="60" y2="122" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={theme.outer[0]} />
            <stop offset="36%" stopColor={theme.outer[1]} />
            <stop offset="74%" stopColor={theme.outer[2]} />
            <stop offset="100%" stopColor={theme.outer[3]} />
          </linearGradient>
          <linearGradient id={`${idPrefix}Mid`} x1="60" y1="28" x2="60" y2="114" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={theme.mid[0]} />
            <stop offset="52%" stopColor={theme.mid[1]} />
            <stop offset="100%" stopColor={theme.mid[2]} />
          </linearGradient>
          <radialGradient id={`${idPrefix}Core`} cx="50%" cy="62%" r="48%">
            <stop offset="0%" stopColor={theme.core[0]} stopOpacity="0.96" />
            <stop offset="55%" stopColor={theme.core[1]} stopOpacity="0.72" />
            <stop offset="100%" stopColor={theme.core[2]} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Left & Right Independent Dancing Fire Wisps (Real Fluid Wind Physics) */}
        {isLit && (
          <>
            <path
              d="M34 92C18 76 16 52 28 32C30 46 37 54 44 62C42 74 40 84 34 92Z"
              fill={`url(#${idPrefix}Outer)`}
              opacity="0.72"
              className="tp-flame-lick-l"
              style={{ transformOrigin: '36px 98px' }}
            />
            <path
              d="M86 92C102 76 104 52 92 32C90 46 83 54 76 62C78 74 80 84 86 92Z"
              fill={`url(#${idPrefix}Outer)`}
              opacity="0.72"
              className="tp-flame-lick-r"
              style={{ transformOrigin: '84px 98px' }}
            />
          </>
        )}

        {/* Outer Flame Body — Grounded at Base, Sways Smoothly Left & Right */}
        <g
          className={isLit ? 'tp-flame-sway-outer' : 'tp-flame-dormant'}
          style={{ transformOrigin: '60px 116px' }}
        >
          <path d={outerPath} fill={`url(#${idPrefix}Outer)`} />
        </g>

        {/* Inner Luminous Tongue — Counter-Phase Physics Flicker */}
        <g
          className={isLit ? 'tp-flame-sway-inner' : 'tp-flame-dormant'}
          style={{ transformOrigin: '60px 112px' }}
        >
          <path d={innerPath} fill={`url(#${idPrefix}Mid)`} opacity="0.94" />
        </g>

        {/* Living Breathing Hot Core */}
        <circle
          cx="60"
          cy="86"
          r="24"
          fill={`url(#${idPrefix}Core)`}
          className={isLit ? 'tp-flame-core-pulse' : ''}
          style={{ transformOrigin: '60px 86px' }}
        />
      </svg>
    </div>
  );
}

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
        {/* Expanding Twin Shockwave Color Rings */}
        <span
          className="tp-ignite-ring-1 pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140px] h-[140px] rounded-full border-2"
          style={{ borderColor: theme.ringColor }}
        />
        <span
          className="tp-ignite-ring-2 pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140px] h-[140px] rounded-full border"
          style={{ borderColor: theme.ringColor }}
        />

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
        setSelectedDayNum(res.canClaimToday ? res.nextDay : Math.max(1, res.currentStreak || 1));
        if (!checkedIntroRef.current) {
          checkedIntroRef.current = true;
          if (Number(res.currentStreak || 0) > 0 && res.todayKey) {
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
              palette: 'pink',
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
        @keyframes tpFlameSwayOuter {
          0%   { transform: skewX(0deg) scaleX(1) scaleY(1); }
          18%  { transform: skewX(-5.5deg) scaleX(0.96) scaleY(1.06); }
          38%  { transform: skewX(4.8deg) scaleX(1.04) scaleY(0.97); }
          58%  { transform: skewX(-4.2deg) scaleX(0.97) scaleY(1.08); }
          78%  { transform: skewX(5.2deg) scaleX(1.03) scaleY(0.98); }
          100% { transform: skewX(0deg) scaleX(1) scaleY(1); }
        }
        @keyframes tpFlameSwayInner {
          0%   { transform: skewX(0deg) scaleX(1) scaleY(1); }
          22%  { transform: skewX(6deg) scaleX(0.94) scaleY(1.08); }
          48%  { transform: skewX(-6.5deg) scaleX(1.05) scaleY(0.95); }
          74%  { transform: skewX(4.5deg) scaleX(0.96) scaleY(1.06); }
          100% { transform: skewX(0deg) scaleX(1) scaleY(1); }
        }
        @keyframes tpFlameLickL {
          0%, 100% { transform: rotate(0deg) scaleY(0.92); opacity: 0.55; }
          35%      { transform: rotate(-11deg) scaleY(1.12); opacity: 0.88; }
          70%      { transform: rotate(4deg) scaleY(0.96); opacity: 0.62; }
        }
        @keyframes tpFlameLickR {
          0%, 100% { transform: rotate(0deg) scaleY(0.94); opacity: 0.58; }
          40%      { transform: rotate(11deg) scaleY(1.14); opacity: 0.9; }
          75%      { transform: rotate(-4deg) scaleY(0.95); opacity: 0.6; }
        }
        @keyframes tpFlameCorePulse {
          0%, 100% { transform: scale(0.94); opacity: 0.86; }
          50%      { transform: scale(1.1); opacity: 1; }
        }
        @keyframes tpFlameDormant {
          0%, 100% { transform: scale(1); }
          50%      { transform: scale(1.03); }
        }
        @keyframes tpEmberRise {
          0%   { transform: translate(0px, 10px) scale(0.4); opacity: 0; }
          30%  { transform: translate(-5px, -4px) scale(0.9); opacity: 0.95; }
          65%  { transform: translate(6px, -16px) scale(1.05); opacity: 0.7; }
          100% { transform: translate(-3px, -28px) scale(0.8); opacity: 0; }
        }
        .tp-flame-sway-outer { animation: tpFlameSwayOuter 2.25s ease-in-out infinite; }
        .tp-flame-sway-inner { animation: tpFlameSwayInner 1.55s ease-in-out infinite; }
        .tp-flame-lick-l { animation: tpFlameLickL 1.75s ease-in-out infinite; }
        .tp-flame-lick-r { animation: tpFlameLickR 2.05s ease-in-out 0.35s infinite; }
        .tp-flame-core-pulse { animation: tpFlameCorePulse 1.3s ease-in-out infinite; }
        .tp-flame-dormant { animation: tpFlameDormant 3s ease-in-out infinite; }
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
