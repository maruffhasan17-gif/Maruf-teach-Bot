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
/**
 * TrustPay 14-Stage 7-Day Streak Fire Roadmap (Zero Duplicates · MAX at Day 100!)
 * Every 7 consecutive days unlocks a brand-new iconic flame color, culminating in
 * 6 Elite "Kora" Flames before Day 100 MAX:
 *   Cosmic Blue (49) -> Deep Indigo (56) -> Crimson Ruby (63) ->
 *   Frost Icy (70) -> Void Shadow (77) -> Aurora Borealis (84) -> Rainbow Spectrum MAX (100)!
 */
export const STREAK_FIRE_TIERS = [
  {
    tier: 1,
    minDay: 1,
    dayLabelEn: 'Day 1',
    dayLabelBn: 'দিন ১',
    nameEn: 'Molten Lava',
    nameBn: 'গলিত লাভা',
    isElite: false,
    isMythic: false,
    svgOuter: '#FF2A00',
    svgMid: '#FF7A00',
    svgCore: '#FFE43F',
    halo: 'radial-gradient(circle, rgba(255,95,0,0.58) 0%, rgba(255,145,0,0.28) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(255,95,0,0.54) 0%, rgba(194,65,12,0.28) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(255,95,0,0.62)',
    embers: ['#FFE082', '#FF9800', '#FF5722'],
    ringColor: 'rgba(255,145,0,0.8)',
    ctaGrad: 'linear-gradient(100deg, #EA580C 0%, #F97316 50%, #F59E0B 100%)',
    badgeText: '#FDBA74',
    badgeLightText: '#C2410C',
    accentHex: '#F97316',
    fireFilter: 'hue-rotate(0deg) saturate(1.10) brightness(1.00) drop-shadow(0 14px 22px rgba(255,95,0,0.62))'
  },
  {
    tier: 7,
    minDay: 7,
    dayLabelEn: 'Day 7',
    dayLabelBn: 'দিন ৭',
    nameEn: 'Sunburst Yellow',
    nameBn: 'উজ্জ্বল সূর্যমুখী',
    isElite: false,
    isMythic: false,
    svgOuter: '#EAB308',
    svgMid: '#FFF500',
    svgCore: '#FEF9C3',
    halo: 'radial-gradient(circle, rgba(250,204,21,0.58) 0%, rgba(234,179,8,0.26) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(250,204,21,0.52) 0%, rgba(161,98,7,0.28) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(250,204,21,0.65)',
    embers: ['#FEF08A', '#FACC15', '#EAB308'],
    ringColor: 'rgba(250,204,21,0.82)',
    ctaGrad: 'linear-gradient(100deg, #CA8A04 0%, #EAB308 50%, #FACC15 100%)',
    badgeText: '#FEF08A',
    badgeLightText: '#A16207',
    accentHex: '#EAB308',
    fireFilter: 'sepia(1) hue-rotate(14deg) saturate(4.2) brightness(1.12) contrast(1.05) drop-shadow(0 14px 24px rgba(250,204,21,0.65))'
  },
  {
    tier: 14,
    minDay: 14,
    dayLabelEn: 'Day 14',
    dayLabelBn: 'দিন ১৪',
    nameEn: 'Dragon Green',
    nameBn: 'ড্রাগন সবুজ',
    isElite: false,
    isMythic: false,
    svgOuter: '#059669',
    svgMid: '#00FF66',
    svgCore: '#A7F3D0',
    halo: 'radial-gradient(circle, rgba(16,185,129,0.58) 0%, rgba(5,150,105,0.28) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(16,185,129,0.54) 0%, rgba(6,95,70,0.3) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(16,185,129,0.66)',
    embers: ['#6EE7B7', '#10B981', '#34D399'],
    ringColor: 'rgba(52,211,153,0.84)',
    ctaGrad: 'linear-gradient(100deg, #059669 0%, #10B981 50%, #34D399 100%)',
    badgeText: '#6EE7B7',
    badgeLightText: '#047857',
    accentHex: '#10B981',
    fireFilter: 'hue-rotate(108deg) saturate(1.42) brightness(1.05) contrast(1.05) drop-shadow(0 14px 24px rgba(16,185,129,0.66))'
  },
  {
    tier: 21,
    minDay: 21,
    dayLabelEn: 'Day 21',
    dayLabelBn: 'দিন ২১',
    nameEn: 'Spectral Cyan',
    nameBn: 'ভূতুড়ে সায়ান',
    isElite: false,
    isMythic: false,
    svgOuter: '#06B6D4',
    svgMid: '#00F0FF',
    svgCore: '#CFFAFE',
    halo: 'radial-gradient(circle, rgba(0,240,255,0.58) 0%, rgba(6,182,212,0.28) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(0,240,255,0.52) 0%, rgba(14,116,144,0.3) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(0,240,255,0.68)',
    embers: ['#A5F3FC', '#00F0FF', '#22D3EE'],
    ringColor: 'rgba(34,211,238,0.85)',
    ctaGrad: 'linear-gradient(100deg, #0891B2 0%, #06B6D4 50%, #22D3EE 100%)',
    badgeText: '#67E8F9',
    badgeLightText: '#0E7490',
    accentHex: '#06B6D4',
    fireFilter: 'hue-rotate(152deg) saturate(1.55) brightness(1.12) contrast(1.08) drop-shadow(0 14px 24px rgba(0,240,255,0.68))'
  },
  {
    tier: 28,
    minDay: 28,
    dayLabelEn: 'Day 28',
    dayLabelBn: 'দিন ২৮',
    nameEn: 'Rose Quartz',
    nameBn: 'গোলাপী স্ফটিক',
    isElite: false,
    isMythic: false,
    svgOuter: '#DB2777',
    svgMid: '#FF4D9E',
    svgCore: '#FBCFE8',
    halo: 'radial-gradient(circle, rgba(255,77,158,0.58) 0%, rgba(219,39,119,0.28) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(255,77,158,0.54) 0%, rgba(157,23,77,0.3) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(255,77,158,0.68)',
    embers: ['#FBCFE8', '#FF4D9E', '#F472B6'],
    ringColor: 'rgba(244,114,182,0.84)',
    ctaGrad: 'linear-gradient(100deg, #DB2777 0%, #EC4899 50%, #F472B6 100%)',
    badgeText: '#F9A8D4',
    badgeLightText: '#BE185D',
    accentHex: '#EC4899',
    fireFilter: 'sepia(1) hue-rotate(282deg) saturate(5.2) brightness(0.92) contrast(1.18) drop-shadow(0 14px 24px rgba(255,77,158,0.68))'
  },
  {
    tier: 35,
    minDay: 35,
    dayLabelEn: 'Day 35',
    dayLabelBn: 'দিন ৩৫',
    nameEn: 'Cyber Neon',
    nameBn: 'সাইবার নিয়ন',
    isElite: false,
    isMythic: false,
    svgOuter: '#9D174D',
    svgMid: '#FF007F',
    svgCore: '#FDA4AF',
    halo: 'radial-gradient(circle, rgba(255,0,127,0.62) 0%, rgba(157,23,77,0.32) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(255,0,127,0.56) 0%, rgba(131,24,67,0.34) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(255,0,127,0.72)',
    embers: ['#FDA4AF', '#FF007F', '#FB7185'],
    ringColor: 'rgba(255,0,127,0.86)',
    ctaGrad: 'linear-gradient(100deg, #9D174D 0%, #E0115F 50%, #FF007F 100%)',
    badgeText: '#FDA4AF',
    badgeLightText: '#9D174D',
    accentHex: '#E0115F',
    fireFilter: 'sepia(1) hue-rotate(294deg) saturate(6.2) brightness(0.72) contrast(1.35) drop-shadow(0 14px 24px rgba(255,0,127,0.74))'
  },
  {
    tier: 42,
    minDay: 42,
    dayLabelEn: 'Day 42',
    dayLabelBn: 'দিন ৪২',
    nameEn: 'Nebula Violet',
    nameBn: 'নেবুলা বেগুনি',
    isElite: false,
    isMythic: false,
    svgOuter: '#7C3AED',
    svgMid: '#A855F7',
    svgCore: '#E9D5FF',
    halo: 'radial-gradient(circle, rgba(168,85,247,0.62) 0%, rgba(124,58,237,0.30) 52%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(168,85,247,0.56) 0%, rgba(88,28,135,0.32) 44%, rgba(7,9,18,0.94) 76%)',
    shadow: 'rgba(168,85,247,0.72)',
    embers: ['#E9D5FF', '#D946EF', '#A855F7'],
    ringColor: 'rgba(192,132,252,0.85)',
    ctaGrad: 'linear-gradient(100deg, #6D28D9 0%, #9333EA 50%, #D946EF 100%)',
    badgeText: '#D8B4FE',
    badgeLightText: '#6D28D9',
    accentHex: '#9333EA',
    fireFilter: 'sepia(1) hue-rotate(242deg) saturate(4.6) brightness(0.80) contrast(1.18) drop-shadow(0 14px 24px rgba(168,85,247,0.72))'
  },
  // === 6 ELITE ("KORA") PRE-MAX FLAMES ===
  {
    tier: 49,
    minDay: 49,
    dayLabelEn: 'Day 49',
    dayLabelBn: 'দিন ৪৯',
    nameEn: 'Cosmic Blue',
    nameBn: 'মহাজাগতিক নীল',
    isElite: true,
    isMythic: false,
    svgOuter: '#1E40AF',
    svgMid: '#00A6FF',
    svgCore: '#BAE6FD',
    halo: 'radial-gradient(circle, rgba(0,166,255,0.66) 0%, rgba(30,64,175,0.34) 50%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(0,166,255,0.58) 0%, rgba(30,64,175,0.36) 44%, rgba(6,10,22,0.95) 76%)',
    shadow: 'rgba(0,166,255,0.80)',
    embers: ['#BAE6FD', '#00D2FF', '#0099FF'],
    ringColor: 'rgba(56,189,248,0.88)',
    ctaGrad: 'linear-gradient(100deg, #1E40AF 0%, #0284C7 48%, #00D2FF 100%)',
    badgeText: '#7DD3FC',
    badgeLightText: '#0369A1',
    accentHex: '#0099FF',
    fireFilter: 'hue-rotate(190deg) saturate(1.75) brightness(1.06) contrast(1.14) drop-shadow(0 14px 26px rgba(0,166,255,0.80))'
  },
  {
    tier: 56,
    minDay: 56,
    dayLabelEn: 'Day 56',
    dayLabelBn: 'দিন ৫৬',
    nameEn: 'Deep Indigo',
    nameBn: 'ডিপ ইন্ডিগো',
    isElite: true,
    isMythic: false,
    svgOuter: '#312E81',
    svgMid: '#4F46E5',
    svgCore: '#A5B4FC',
    halo: 'radial-gradient(circle, rgba(79,70,229,0.68) 0%, rgba(49,46,129,0.38) 50%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(79,70,229,0.60) 0%, rgba(49,46,129,0.40) 44%, rgba(6,7,20,0.96) 76%)',
    shadow: 'rgba(79,70,229,0.82)',
    embers: ['#C7D2FE', '#818CF8', '#4F46E5'],
    ringColor: 'rgba(129,140,248,0.88)',
    ctaGrad: 'linear-gradient(100deg, #312E81 0%, #4338CA 50%, #6366F1 100%)',
    badgeText: '#A5B4FC',
    badgeLightText: '#3730A3',
    accentHex: '#4F46E5',
    fireFilter: 'sepia(1) hue-rotate(204deg) saturate(5.5) brightness(0.56) contrast(1.40) drop-shadow(0 14px 26px rgba(79,70,229,0.84))'
  },
  {
    tier: 63,
    minDay: 63,
    dayLabelEn: 'Day 63',
    dayLabelBn: 'দিন ৬৩',
    nameEn: 'Crimson Ruby',
    nameBn: 'রক্তিম রুবি',
    isElite: true,
    isMythic: false,
    svgOuter: '#991B1B',
    svgMid: '#FF0F26',
    svgCore: '#FF758F',
    halo: 'radial-gradient(circle, rgba(255,15,52,0.66) 0%, rgba(153,27,27,0.38) 48%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(225,10,46,0.60) 0%, rgba(136,19,55,0.36) 44%, rgba(7,6,14,0.95) 76%)',
    shadow: 'rgba(225,10,46,0.84)',
    embers: ['#FF4D6D', '#FF0A3C', '#FB7185'],
    ringColor: 'rgba(255,45,85,0.88)',
    ctaGrad: 'linear-gradient(100deg, #991B1B 0%, #DC2626 50%, #FF0A3C 100%)',
    badgeText: '#FDA4AF',
    badgeLightText: '#BE123C',
    accentHex: '#DC2626',
    fireFilter: 'sepia(1) hue-rotate(306deg) saturate(6.5) brightness(0.62) contrast(1.45) drop-shadow(0 14px 26px rgba(225,10,46,0.84))'
  },
  {
    tier: 70,
    minDay: 70,
    dayLabelEn: 'Day 70',
    dayLabelBn: 'দিন ৭০',
    nameEn: 'Frost Icy',
    nameBn: 'তুষার বরফ আগুন',
    isElite: true,
    isMythic: false,
    svgOuter: '#38BDF8',
    svgMid: '#A5F3FC',
    svgCore: '#FFFFFF',
    halo: 'radial-gradient(circle, rgba(224,242,254,0.74) 0%, rgba(56,189,248,0.36) 50%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(165,243,252,0.54) 0%, rgba(14,116,144,0.30) 44%, rgba(6,11,22,0.96) 76%)',
    shadow: 'rgba(125,211,252,0.82)',
    embers: ['#FFFFFF', '#E0F2FE', '#38BDF8'],
    ringColor: 'rgba(165,243,252,0.92)',
    ctaGrad: 'linear-gradient(100deg, #0284C7 0%, #38BDF8 50%, #A5F3FC 100%)',
    badgeText: '#E0F2FE',
    badgeLightText: '#0369A1',
    accentHex: '#38BDF8',
    fireFilter: 'grayscale(1) sepia(0.35) hue-rotate(164deg) saturate(2.1) brightness(1.42) contrast(1.06) drop-shadow(0 8px 22px rgba(56,189,248,0.78)) drop-shadow(0 0 12px rgba(255,255,255,0.72))'
  },
  {
    tier: 77,
    minDay: 77,
    dayLabelEn: 'Day 77',
    dayLabelBn: 'দিন ৭৭',
    nameEn: 'Void Shadow',
    nameBn: 'কৃষ্ণচ্ছায়া আগুন',
    isElite: true,
    isMythic: false,
    svgOuter: '#1A052B',
    svgMid: '#3B0764',
    svgCore: '#A855F7',
    halo: 'radial-gradient(circle, rgba(107,33,168,0.62) 0%, rgba(59,7,100,0.44) 48%, transparent 78%)',
    overlayGlow: 'radial-gradient(circle, rgba(107,33,168,0.54) 0%, rgba(30,10,56,0.52) 44%, rgba(3,4,10,0.98) 76%)',
    shadow: 'rgba(139,92,246,0.80)',
    embers: ['#C084FC', '#6B21A8', '#E9D5FF'],
    ringColor: 'rgba(168,85,247,0.88)',
    ctaGrad: 'linear-gradient(100deg, #1E1B4B 0%, #3B0764 50%, #6B21A8 100%)',
    badgeText: '#D8B4FE',
    badgeLightText: '#3B0764',
    accentHex: '#6B21A8',
    fireFilter: 'grayscale(1) sepia(0.65) hue-rotate(234deg) saturate(3.4) brightness(0.38) contrast(1.45) drop-shadow(0 0 16px rgba(168,85,247,0.88)) drop-shadow(0 12px 26px rgba(88,28,135,0.75))'
  },
  {
    tier: 84,
    minDay: 84,
    dayLabelEn: 'Day 84',
    dayLabelBn: 'দিন ৮৪',
    nameEn: 'Aurora Borealis',
    nameBn: 'অরোরা শিখা',
    isElite: true,
    isMythic: false,
    isAurora: true,
    animClass: 'tp-aurora-fire-hue',
    svgOuter: '#10B981',
    svgMid: '#06B6D4',
    svgCore: '#EC4899',
    halo: 'radial-gradient(circle, rgba(16,185,129,0.58) 0%, rgba(6,182,212,0.38) 40%, rgba(236,72,153,0.30) 66%, transparent 84%)',
    overlayGlow: 'radial-gradient(circle, rgba(16,185,129,0.50) 0%, rgba(236,72,153,0.32) 44%, rgba(5,10,20,0.96) 76%)',
    shadow: 'rgba(16,185,129,0.78)',
    embers: ['#34D399', '#22D3EE', '#F472B6'],
    ringColor: 'rgba(52,211,153,0.90)',
    ctaGrad: 'linear-gradient(100deg, #10B981 0%, #06B6D4 50%, #EC4899 100%)',
    badgeText: '#6EE7B7',
    badgeLightText: '#0F766E',
    accentHex: '#10B981',
    fireFilter: undefined
  },
  {
    tier: 100,
    minDay: 100,
    dayLabelEn: 'Day 100 · MAX',
    dayLabelBn: 'দিন ১০০ · MAX',
    nameEn: 'Rainbow Spectrum · MAX',
    nameBn: 'রংধনু শিখা · MAX',
    isElite: true,
    isMythic: true,
    animClass: 'tp-mythic-fire-hue',
    svgOuter: '#FF007F',
    svgMid: '#00FFFF',
    svgCore: '#FFD700',
    halo: 'radial-gradient(circle, rgba(103,232,249,0.62) 0%, rgba(192,132,252,0.42) 38%, rgba(250,204,21,0.3) 62%, rgba(244,63,94,0.2) 76%, transparent 86%)',
    overlayGlow: 'radial-gradient(circle, rgba(168,85,247,0.5) 0%, rgba(14,165,233,0.3) 42%, rgba(7,8,20,0.95) 76%)',
    shadow: 'rgba(192,132,252,0.76)',
    embers: ['#67E8F9', '#FDE047', '#F472B6'],
    ringColor: 'rgba(103,232,249,0.88)',
    ctaGrad: 'linear-gradient(100deg, #F59E0B 0%, #10B981 26%, #06B6D4 52%, #8B5CF6 76%, #EF4444 100%)',
    badgeText: '#67E8F9',
    badgeLightText: '#7C3AED',
    accentHex: '#A855F7',
    fireFilter: undefined
  }
];

export function getStreakFireTheme(streakCount = 0) {
  const n = Math.max(0, Math.floor(Number(streakCount) || 0));

  if (n <= 0) {
    return {
      tier: 0,
      minDay: 0,
      nextTierDay: 1,
      style: 'dormant',
      isElite: false,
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

  let activeIdx = 0;
  for (let i = STREAK_FIRE_TIERS.length - 1; i >= 0; i--) {
    if (n >= STREAK_FIRE_TIERS[i].minDay) {
      activeIdx = i;
      break;
    }
  }
  const active = STREAK_FIRE_TIERS[activeIdx];
  const nextTier = STREAK_FIRE_TIERS[activeIdx + 1] || null;

  return {
    ...active,
    style: active.isMythic ? 'mythic' : 'evolving',
    nextTierDay: nextTier ? nextTier.minDay : null,
    nextTierNameEn: nextTier ? nextTier.nameEn : null,
    nextTierNameBn: nextTier ? nextTier.nameBn : null
  };
}

function FireSwatchSvg({ tierItem, size = 26 }) {
  const uid = `tpSw_${tierItem.tier}`;
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className="shrink-0">
      <defs>
        {tierItem.isMythic ? (
          <linearGradient id={`${uid}_o`} x1="4" y1="34" x2="32" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF3B30" />
            <stop offset="22%" stopColor="#FF9500" />
            <stop offset="44%" stopColor="#FFCC00" />
            <stop offset="66%" stopColor="#34C759" />
            <stop offset="84%" stopColor="#00C7BE" />
            <stop offset="100%" stopColor="#AF52DE" />
          </linearGradient>
        ) : (
          <linearGradient id={`${uid}_o`} x1="18" y1="34" x2="18" y2="3" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={tierItem.svgOuter} />
            <stop offset="60%" stopColor={tierItem.svgMid} />
            <stop offset="100%" stopColor={tierItem.svgCore} />
          </linearGradient>
        )}
        <linearGradient id={`${uid}_i`} x1="18" y1="31" x2="18" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={tierItem.svgCore} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <path
        d="M19.4 3.2C19.9 8.2 15.2 10.7 13.7 14.3C12.9 12.6 13.1 10.6 13.6 9.3C9.6 12.1 7 16.5 7 21.3C7 27.9 11.9 33 18.2 33C24.7 33 29.4 27.9 29.4 21.5C29.4 14.2 24.4 7.7 19.4 3.2Z"
        fill={`url(#${uid}_o)`}
        stroke={tierItem.tier === 70 ? '#CBD5E1' : tierItem.tier === 77 ? '#A855F7' : 'none'}
        strokeWidth={tierItem.tier === 70 ? '0.8' : tierItem.tier === 77 ? '0.9' : '0'}
      />
      <path
        d="M18.3 15.4C18.6 18.4 15.8 19.8 15.2 22.1C14.7 21.1 14.9 19.9 15.1 19.1C13 20.8 12.2 23.1 12.2 25.2C12.2 28.6 14.9 31.2 18.2 31.2C21.6 31.2 24.2 28.6 24.2 25.2C24.2 21.2 21.3 17.8 18.3 15.4Z"
        fill={`url(#${uid}_i)`}
        opacity="0.9"
      />
    </svg>
  );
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
        className={`relative z-10 ${lottieCls} ${theme.animClass || (theme.isMythic ? 'tp-mythic-fire-hue' : '')}`}
        style={{
          filter: (theme.animClass || theme.isMythic) ? undefined : theme.fireFilter,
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
      className={`inline-block shrink-0 align-middle ${theme.animClass || (theme.isMythic ? 'tp-mythic-fire-hue' : '')}`}
      style={{
        width: size,
        height: size,
        filter: (theme.animClass || theme.isMythic) ? undefined : theme.fireFilter,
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
        {/* Top-Right Subtle Details & Fire Colors (?) Pill */}
        <button
          type="button"
          onClick={() => { playSound('tap'); setShowRulesModal(true); }}
          aria-label="Streak Details & Fire Colors"
          className={`absolute right-0 top-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer active:scale-95 transition ${
            darkMode
              ? 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              : 'bg-white border-violet-200 text-slate-600 shadow-2xs'
          }`}
        >
          <HelpCircle size={11.5} style={{ color: fireTheme.accentHex }} />
          <span>{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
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

      {/* DETAILS & FIRE COLORS ROADMAP POPUP MODAL */}
      {showRulesModal && createPortal(
        <div role="dialog" aria-modal="true" data-tp-no-roller="1" className="fixed inset-0 z-[120] flex items-center justify-center p-3.5">
          <div className="fixed inset-0 bg-slate-950/72 backdrop-blur-xs" onClick={() => setShowRulesModal(false)} />
          <div className={`relative z-10 w-full max-w-sm max-h-[85vh] flex flex-col rounded-[28px] border overflow-hidden animate-in zoom-in-95 duration-200 ${
            darkMode ? 'bg-[#0D1324]/98 border-violet-400/25 text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]' : 'bg-white border-violet-200 text-[#1E1B4B] shadow-2xl'
          }`}>
            {/* Sticky Header */}
            <div className={`flex items-center justify-between px-4 py-3.5 border-b shrink-0 ${
              darkMode ? 'border-white/[0.07]' : 'border-violet-100'
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm" style={{ background: fireTheme.ctaGrad }}>
                  <Flame size={16} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-black leading-tight truncate">
                    {lang === 'bn' ? 'স্ট্রিক ফায়ার কালার ও নিয়ম' : 'Streak Fire & Details'}
                  </h3>
                  <p className="text-[10px] font-semibold text-slate-400 truncate mt-0.5">
                    {lang === 'bn' ? 'প্রতি ৭ দিনে নতুন কালার • ১০০ দিনে MAX' : 'New fire color every 7 days · MAX at Day 100'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { playSound('tap'); setShowRulesModal(false); }}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
              >
                <X size={15} />
              </button>
            </div>

            {/* Scrollable Body: Full 13 Fire Colors Grid + Compact Rules */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
              {/* Fire Color Evolution Roadmap */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase tracking-[0.14em] ${darkMode ? 'text-violet-300' : 'text-violet-600'}`}>
                    {lang === 'bn' ? 'ফায়ার কালার লিস্ট (১৪ লেভেল)' : 'Fire Color Roadmap (14 Tiers)'}
                  </span>
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    darkMode ? 'bg-white/[0.06] text-slate-300' : 'bg-violet-50 text-violet-700'
                  }`}>
                    {streakCount}d {lang === 'bn' ? 'বর্তমান' : 'Now'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {STREAK_FIRE_TIERS.map((tierItem) => {
                    const isCurrent = fireTheme.tier === tierItem.tier && streakCount > 0;
                    const isUnlocked = streakCount >= tierItem.minDay;
                    const spanFull = tierItem.isMythic;
                    return (
                      <div
                        key={tierItem.tier}
                        className={`relative rounded-2xl p-2.5 border flex items-center gap-2.5 transition-all ${
                          spanFull ? 'col-span-2' : ''
                        } ${
                          isCurrent
                            ? (darkMode
                                ? 'bg-white/[0.08] border-violet-400/60 shadow-[0_6px_18px_-6px_rgba(139,92,246,0.55)]'
                                : 'bg-violet-50/90 border-violet-400 shadow-xs')
                            : isUnlocked
                              ? (darkMode ? 'bg-white/[0.04] border-white/[0.09]' : 'bg-slate-50/80 border-slate-200/80')
                              : (darkMode ? 'bg-white/[0.02] border-white/[0.06] opacity-85' : 'bg-white border-slate-100')
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            darkMode ? 'bg-[#090E1C] border-white/[0.08]' : 'bg-white border-slate-100 shadow-2xs'
                          }`}
                          style={{ boxShadow: `0 4px 12px -4px ${tierItem.shadow}` }}
                        >
                          <FireSwatchSvg tierItem={tierItem} size={24} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span
                              className="text-[9.5px] font-black uppercase tracking-wider px-1.5 py-[1px] rounded-md"
                              style={{
                                background: tierItem.isMythic ? tierItem.ctaGrad : (darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'),
                                color: tierItem.isMythic ? '#FFFFFF' : (darkMode ? tierItem.badgeText : tierItem.badgeLightText)
                              }}
                            >
                              {lang === 'bn' ? tierItem.dayLabelBn : tierItem.dayLabelEn}
                            </span>
                            {isCurrent && (
                              <span className="text-[8.5px] font-black uppercase px-1.5 py-[1px] rounded-full bg-emerald-500/20 text-emerald-500">
                                {lang === 'bn' ? 'চালু' : 'NOW'}
                              </span>
                            )}
                            {!isCurrent && isUnlocked && (
                              <Check size={11} className="text-emerald-500 shrink-0" strokeWidth={3} />
                            )}
                            {!tierItem.isMythic && tierItem.isElite && !isCurrent && !isUnlocked && (
                              <Sparkles size={10} className="text-amber-400 shrink-0" />
                            )}
                          </div>
                          <p className={`text-[11px] font-extrabold leading-tight truncate mt-1 ${
                            darkMode ? 'text-white' : 'text-[#1E1B4B]'
                          }`}>
                            {lang === 'bn' ? tierItem.nameBn : tierItem.nameEn}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compact Rules */}
              <div className="space-y-1.5">
                <span className={`text-[10px] font-black uppercase tracking-[0.14em] block ${darkMode ? 'text-violet-300' : 'text-violet-600'}`}>
                  {lang === 'bn' ? 'স্ট্রিক নিয়মাবলি' : 'How It Works'}
                </span>
                <div className="space-y-1.5 text-[11px] leading-relaxed">
                  <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                    {lang === 'bn'
                      ? '১. প্রতিদিন চেক-ইন করে Day 1 থেকে Day 6 পর্যন্ত বোনাস ও ৭ম দিনে মেগা ৳5 জ্যাকপট জিতুন!'
                      : '1. Check in daily for increasing cash rewards (Day 1–6) and the Day 7 ৳5 Jackpot!'}
                  </p>
                  <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                    {lang === 'bn'
                      ? '২. প্রতি ৭ দিন পরপর আপনার আগুনের নতুন প্রিমিয়াম কালার আনলক হবে এবং ১০০ দিনে MAX রংধনু ফায়ার পাবেন।'
                      : '2. Unlock a new fire color every 7 days, unlocking Elite flames before the Day 100 MAX Rainbow Fire.'}
                  </p>
                  <p className={`p-2.5 rounded-xl border ${darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-300' : 'bg-violet-50/50 border-violet-100 text-slate-700'}`}>
                    {lang === 'bn'
                      ? '৩. কোনো একদিন মিস করলে স্ট্রিক ভেঙে আবার Day 1 (কমলা আগুন) থেকে শুরু হবে।'
                      : '3. Missing a day resets your streak & fire color back to Day 1.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Sticky Footer Button */}
            <div className={`px-4 py-3 border-t shrink-0 ${darkMode ? 'border-white/[0.07]' : 'border-violet-100'}`}>
              <button
                type="button"
                onClick={() => { playSound('tap'); setShowRulesModal(false); }}
                style={{ background: brandGrad }}
                className="w-full h-10 rounded-full text-white text-[12.5px] font-black cursor-pointer active:scale-95"
              >
                {lang === 'bn' ? 'বুঝেছি!' : 'Got It!'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
