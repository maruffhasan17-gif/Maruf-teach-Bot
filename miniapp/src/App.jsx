import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Home, Calendar, Clipboard, Camera, User, Users, Shield, ShieldCheck, Award, ArrowLeft, ArrowDown, ArrowUp, ArrowRight, ChevronLeft, ChevronRight, Zap, Share2, Copy, X, ArrowRightLeft, Wallet, Gift, ArrowUpRight, ArrowDownLeft, MinusCircle, TrendingUp, Sparkles, Info, CircleDollarSign, Gem, Coins, Delete, ChevronDown, Clock, Save, CheckCircle2 , Volume2, VolumeX, Check, Settings , ClipboardPaste, Loader2, Plus, PlusCircle, AlertCircle, AlertTriangle, RefreshCw, Headphones, Send, Edit3, ExternalLink, LogOut, PlayCircle, Moon, Sun, Bell, Eye, EyeOff, Search, QrCode, HelpCircle, FileText, Trophy, Crown, Medal, Flame, Mail, Heart, Globe, Lock } from 'lucide-react';
import { TonConnectUIProvider, TonConnectButton, useTonAddress, useTonConnectUI, THEME } from '@tonconnect/ui-react';
import WebApp from '@twa-dev/sdk';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { fetchUserData, syncUserProfile, submitFreeTonTask, saveFiatWallet, withdrawFiat, submitSellOrder, buildTransaction, submitBuyOrder, submitAddMoney, submitBuyCrypto, checkTreasuryAvailability, notifyAdminRefuel, submitSupportMessage, fetchMarketRates, fetchReferralData, prepareReferralShare, fetchUserDepositAddress, checkEvmDeposit, checkTonDeposit, fetchUserHistory, getUserAvatarUrl, acknowledgeWithdrawNotice, acknowledgeReceivedTransfer, setupTwoStepPin, requestTwoStepForgotEmail, checkTwoStepResetStatus, requestRecoveryEmailLink, checkRecoveryEmailLinkStatus, setupTwoStepTotp, confirmTwoStepTotp, disableTwoStepTotp, resetTwoStepPinWithTotp, searchUsers, lookupRecipientUser, submitTransferMoney, fetchAdsConfig, fetchPublicPayouts, claimAdsgramReward, fetchMiniappTasks, claimMiniappTask } from './api';
import lottie from 'lottie-web/build/player/lottie_light';
import confetti from 'canvas-confetti';
import brandLogo from './assets/trustpaylogo.webp?inline';
import { ReferralLeaderboardPage, TrustLegalPage } from './components/TrustLegalAndLeaderboard';
import GramOnChainSellPage from './components/GramOnChainSellPage';
import UsdtBep20SellPage from './components/UsdtBep20SellPage';
import GiftHubPage from './components/GiftHubPage';
import StandaloneGiftClaimPage from './components/StandaloneGiftClaimPage';
import DailyBonusPage from './components/DailyBonusPage';
import SettingsPage from './components/SettingsPage';
import NftPassesPage from './components/NftPassesPage';
import { isHapticEnabled, isSoundEnabled, installGlobalHapticGuard, applyGraphicsModeToDom } from './utils/appPreferences';
import { installMindControlGuide, notifyMindControlPageSwitch } from './utils/mindControlGuide';
import splashBrandIcon from './assets/trustpay-splash-icon.jpg';
import lotusLineArt from './assets/lotus-line-art.webp';
import roseBranchArt from './assets/rose-branch-art.webp';
import addmoneyRoseArt from './assets/addmoney-rose-art.webp';
import sakuraBranchArt from './assets/sakura-branch-art.webp';
import mapleBranchArt from './assets/maple-branch-art.webp';
import wisteriaCascadeArt from './assets/wisteria-cascade-art.webp';
import roseBotanicalArt from './assets/rose-botanical-art.webp';
import marufFrameImg from './assets/frame-maruf.png';
import { TrustPaySnowfall, TrustPaySantaHat, SnowflakeIcon, SnowfallContext, ButtonSnowCap, TaskFrostCap, SnowClaimCelebration, TrustPaySnowNavBar } from './components/TrustPayWinter';
import { SantaCompanionProvider, SantaButtonPerch, SantaSettingsCard, useSantaCompanion } from './components/MiniSantaCompanion';

const stickerJsonCache = new Map();
const loadedTaskPhotoUrls = new Set();
const getTasksCacheKey = (uid) => `trustpay_tasks_cache_v2_${uid || 'guest'}`;
const saveTasksToLocalCache = (uid, taskList) => {
  try {
    if (!Array.isArray(taskList)) return;
    localStorage.setItem(getTasksCacheKey(uid), JSON.stringify({ ts: Date.now(), tasks: taskList }));
  } catch (_) {}
};
const loadTasksFromLocalCache = (uid) => {
  try {
    const raw = JSON.parse(localStorage.getItem(getTasksCacheKey(uid)) || 'null');
    if (raw && Array.isArray(raw.tasks) && raw.tasks.length > 0 && (Date.now() - Number(raw.ts || 0) < 86400000)) {
      return raw.tasks;
    }
  } catch (_) {}
  return [];
};
const resolveTaskPhotoUrl = (rawUrl) => {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('http') || rawUrl.startsWith('data:')) return rawUrl;
  const base = (window.location.hostname === 'localhost' || window.location.hostname.includes('192.168'))
    ? 'http://localhost:3000'
    : 'https://trustpay-bot.com';
  return `${base}${rawUrl}`;
};
const preloadTaskChannelPhotos = (taskList = []) => {
  if (!Array.isArray(taskList)) return;
  taskList.forEach((t) => {
    if (t?.channelPhotoDataUrl && String(t.channelPhotoDataUrl).startsWith('data:image/')) {
      loadedTaskPhotoUrls.add(t.channelPhotoDataUrl);
      return;
    }
    const src = resolveTaskPhotoUrl(t?.channelPhotoUrl);
    if (!src || loadedTaskPhotoUrls.has(src)) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { loadedTaskPhotoUrls.add(src); };
    img.src = src;
    if (typeof img.decode === 'function') {
      img.decode().then(() => { loadedTaskPhotoUrls.add(src); }).catch(() => {});
    }
  });
};
const TaskChannelAvatar = ({ dataUrl, src, alt, darkMode }) => {
  const inlineSrc = (dataUrl && String(dataUrl).startsWith('data:image/')) ? dataUrl : '';
  const effectiveSrc = inlineSrc || src || '';
  const [status, setStatus] = useState(() => {
    if (!effectiveSrc) return 'empty';
    if (inlineSrc || loadedTaskPhotoUrls.has(effectiveSrc)) return 'loaded';
    return 'loading';
  });

  useEffect(() => {
    if (!effectiveSrc) {
      setStatus('empty');
      return;
    }
    if (inlineSrc || loadedTaskPhotoUrls.has(effectiveSrc)) {
      setStatus('loaded');
      return;
    }
    setStatus('loading');
    let active = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedTaskPhotoUrls.add(effectiveSrc);
      if (active) setStatus('loaded');
    };
    img.onerror = () => {
      if (active) setStatus('error');
    };
    img.src = effectiveSrc;
    if (img.complete && img.naturalWidth > 0) {
      loadedTaskPhotoUrls.add(effectiveSrc);
      setStatus('loaded');
    }
    return () => { active = false; };
  }, [effectiveSrc, inlineSrc]);

  if (status === 'loading') {
    return (
      <div
        aria-hidden="true"
        className={`absolute inset-0 z-10 overflow-hidden ${
          darkMode ? 'bg-slate-800/95' : 'bg-violet-100/95'
        }`}
      >
        <div
          className="w-full h-full animate-pulse"
          style={{
            background: darkMode
              ? 'linear-gradient(110deg, rgba(51,65,85,0.45) 20%, rgba(139,92,246,0.38) 50%, rgba(51,65,85,0.45) 80%)'
              : 'linear-gradient(110deg, rgba(237,233,254,0.85) 20%, rgba(255,255,255,0.95) 50%, rgba(245,208,254,0.75) 80%)'
          }}
        />
      </div>
    );
  }

  if (status !== 'loaded' || !effectiveSrc) return null;
  return (
    <img
      src={effectiveSrc}
      alt={alt}
      decoding="sync"
      className="relative z-10 w-full h-full object-cover"
    />
  );
};
const roundBdt = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100;

// ============================================================================
// APP-WIDE FINTECH SOUND SYSTEM (Web Audio API — Zero Latency, No External MP3)
// Plays pleasant celebratory chimes on Success and distinct alert tones on Error
// ============================================================================
let sharedAudioCtx = null;
let lastSuccessSoundTime = 0;
function getAppAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playAppSound(type = 'success') {
  if (type === 'success') {
    const nowMs = Date.now();
    if (nowMs - lastSuccessSoundTime < 800) {
      return; // Prevent duplicate sound playback within 800ms
    }
    lastSuccessSoundTime = nowMs;
  }
  try {
    if (isHapticEnabled() && window.Telegram?.WebApp?.HapticFeedback) {
      if (type === 'success' || type === 'copy') {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      } else if (type === 'error') {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('error');
      } else if (type === 'tap') {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      } else {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    }
  } catch (_) {}

  if (!isSoundEnabled()) return;

  try {
    const ctx = getAppAudioContext();
    if (!ctx) return;

    const playNotes = () => {
      try {
        const now = ctx.currentTime;

        // Master warm low-pass filter so all tones sound silky, warm & never harsh on mobile speakers
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(type === 'tap' ? 1400 : 2400, now);
        filter.Q.setValueAtTime(0.7, now);
        filter.connect(ctx.destination);

        if (type === 'tap') {
          // Whisper-soft iOS / Telegram style tactile page-transition tap (24ms warm droplet)
          const osc = ctx.createOscillator();
          const gainNode = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(540, now);
          osc.frequency.exponentialRampToValueAtTime(210, now + 0.024);

          gainNode.gain.setValueAtTime(0.0001, now);
          gainNode.gain.linearRampToValueAtTime(0.035, now + 0.004);
          gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

          osc.connect(gainNode);
          gainNode.connect(filter);

          osc.start(now);
          osc.stop(now + 0.03);
          return;
        }

        if (type === 'success' || type === 'copy') {
          // Silky Apple-Pay / iOS Wallet style 2-note crystal bell chime (F5 -> C6 with warm fifth resonance)
          // Pure sine waves only (no harsh triangle/square buzz)
          const bellNotes = [
            { freq: 698.46, shimmer: 1396.91, start: 0.0, dur: 0.22, gain: 0.085 },
            { freq: 1046.50, shimmer: 2093.00, start: 0.095, dur: 0.55, gain: 0.11 }
          ];
          bellNotes.forEach(({ freq, shimmer, start, dur, gain }) => {
            const mainOsc = ctx.createOscillator();
            const overtoneOsc = ctx.createOscillator();
            const mainGain = ctx.createGain();
            const overtoneGain = ctx.createGain();

            mainOsc.type = 'sine';
            mainOsc.frequency.setValueAtTime(freq, now + start);

            overtoneOsc.type = 'sine';
            overtoneOsc.frequency.setValueAtTime(shimmer, now + start);

            mainGain.gain.setValueAtTime(0.0001, now + start);
            mainGain.gain.linearRampToValueAtTime(gain, now + start + 0.014);
            mainGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

            overtoneGain.gain.setValueAtTime(0.0001, now + start);
            overtoneGain.gain.linearRampToValueAtTime(gain * 0.18, now + start + 0.01);
            overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.55);

            mainOsc.connect(mainGain);
            overtoneOsc.connect(overtoneGain);
            mainGain.connect(filter);
            overtoneGain.connect(filter);

            mainOsc.start(now + start);
            overtoneOsc.start(now + start);
            mainOsc.stop(now + start + dur + 0.03);
            overtoneOsc.stop(now + start + dur + 0.03);
          });
        } else if (type === 'error') {
          // Soft, muted warm double marimba knock (pure sine, zero buzz)
          const errNotes = [
            { freq: 293.66, endFreq: 261.63, start: 0.0, dur: 0.13, gain: 0.075 },
            { freq: 220.00, endFreq: 185.00, start: 0.135, dur: 0.22, gain: 0.08 }
          ];
          errNotes.forEach(({ freq, endFreq, start, dur, gain }) => {
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + start);
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);

            gainNode.gain.setValueAtTime(0.0001, now + start);
            gainNode.gain.linearRampToValueAtTime(gain, now + start + 0.012);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

            osc.connect(gainNode);
            gainNode.connect(filter);

            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
          });
        } else if (type === 'confirm') {
          // Gentle soft glass pop for confirmation modals
          const promptNotes = [
            { freq: 659.25, start: 0.0, dur: 0.08, gain: 0.05 },
            { freq: 880.00, start: 0.065, dur: 0.18, gain: 0.06 }
          ];
          promptNotes.forEach(({ freq, start, dur, gain }) => {
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + start);
            gainNode.gain.setValueAtTime(0.0001, now + start);
            gainNode.gain.linearRampToValueAtTime(gain, now + start + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
            osc.connect(gainNode);
            gainNode.connect(filter);
            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
          });
        }
      } catch (_) {}
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(playNotes).catch(playNotes);
    } else {
      playNotes();
    }
  } catch (_) {}
}

if (typeof window !== 'undefined') {
  installGlobalHapticGuard();
  window.playAppSound = playAppSound;
  const unlockAudio = () => {
    try {
      installGlobalHapticGuard();
      if (!isSoundEnabled()) return;
      const ctx = getAppAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch (_) {}
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
}

const CrescentMoonIcon = ({ size = 18, isDark = false, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 select-none transition-transform duration-300 ${className}`}
  >
    <path
      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      fill={isDark ? '#fbbf24' : '#4f46e5'}
      stroke={isDark ? '#fde68a' : '#4338ca'}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="18.5" cy="5.5" r="1.2" fill={isDark ? '#fde047' : '#818cf8'} />
    <circle cx="14.5" cy="3.5" r="0.85" fill={isDark ? '#fef08a' : '#a5b4fc'} />
  </svg>
);

const CustomRoseIcon = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 select-none ${className}`}
  >
    <defs>
      <radialGradient id="roseOuterGrad" cx="50%" cy="38%" r="55%">
        <stop offset="0%" stopColor="#fb7185" />
        <stop offset="55%" stopColor="#e11d48" />
        <stop offset="100%" stopColor="#9f1239" />
      </radialGradient>
      <radialGradient id="roseInnerGrad" cx="48%" cy="35%" r="50%">
        <stop offset="0%" stopColor="#fda4af" />
        <stop offset="50%" stopColor="#f43f5e" />
        <stop offset="100%" stopColor="#be123c" />
      </radialGradient>
      <linearGradient id="roseStemGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>
    {/* Stem & Leaves */}
    <path d="M32 38 C32 47, 30 54, 29 60" stroke="url(#roseStemGrad)" strokeWidth="4" strokeLinecap="round" />
    <path d="M31 48 C22 47, 15 41, 18 35 C23 36, 29 41, 31 48 Z" fill="url(#roseStemGrad)" />
    <path d="M32 51 C41 50, 48 44, 45 38 C40 39, 34 44, 32 51 Z" fill="url(#roseStemGrad)" />
    {/* Outer Blooming Rose Petals */}
    <path d="M32 8 C19 8, 10 18, 13 30 C16 39, 24 43, 32 43 C40 43, 48 39, 51 30 C54 18, 45 8, 32 8 Z" fill="url(#roseOuterGrad)" />
    <path d="M16 20 C12 28, 18 39, 32 41 C46 39, 52 28, 48 20 C44 13, 38 12, 32 15 C26 12, 20 13, 16 20 Z" fill="url(#roseInnerGrad)" />
    {/* Inner Swirl Bud & Highlights */}
    <path d="M22 22 C22 15, 42 15, 42 22 C42 30, 32 35, 32 35 C32 35, 22 30, 22 22 Z" fill="#e11d48" />
    <path d="M26 21 C28 16, 36 16, 38 21 C39 25, 35 29, 32 29 C29 29, 25 25, 26 21 Z" fill="#fda4af" />
    <path d="M29 21 C31 19, 34 19, 35 22 C35 24, 33 25, 31 24" stroke="#fff1f2" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const TelegramAnimatedSticker = ({ src = 'tg-rose-sticker.json', size = 28, className = '' }) => {
  const containerRef = useRef(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let animInstance = null;
    let isCancelled = false;
    const fullUrl = `${import.meta.env.BASE_URL || '/app/'}${src}`;

    const mountSticker = async () => {
      try {
        let data = stickerJsonCache.get(src);
        if (!data) {
          const resp = await fetch(fullUrl);
          if (!resp.ok) throw new Error('Failed to load sticker');
          data = await resp.json();
          stickerJsonCache.set(src, data);
        }
        if (isCancelled || !containerRef.current) return;
        containerRef.current.innerHTML = '';
        animInstance = lottie.loadAnimation({
          container: containerRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: data
        });
        setLoaded(true);
      } catch (_) {
        setLoaded(false);
      }
    };

    mountSticker();

    return () => {
      isCancelled = true;
      if (animInstance) {
        try { animInstance.destroy(); } catch (_) {}
      }
    };
  }, [src]);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 relative select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <span
        ref={containerRef}
        className="w-full h-full flex items-center justify-center"
        style={{ display: loaded ? 'flex' : 'none' }}
      />
      {!loaded && <CustomRoseIcon size={Math.round(size * 0.88)} />}
    </span>
  );
};

const initialGraphData = [
  { time: '10:00', price: 118.5 },
  { time: '10:05', price: 119.2 },
  { time: '10:10', price: 118.8 },
  { time: '10:15', price: 119.5 },
  { time: '10:20', price: 120.1 },
  { time: '10:25', price: 119.9 },
  { time: 'Now', price: 120.0 },
];

const PremiumGiftBox = () => (
  <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl chest-float">
     <defs>
        <linearGradient id="box-top" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0%" stopColor="#ffffff" />
           <stop offset="100%" stopColor="#f0fdf4" />
        </linearGradient>
        <linearGradient id="box-left" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0%" stopColor="#e2e8f0" />
           <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="box-right" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0%" stopColor="#f8fafc" />
           <stop offset="100%" stopColor="#f1f5f9" />
        </linearGradient>
        <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0%" stopColor="#10b981" />
           <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0%" stopColor="#fbbf24" />
           <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
           <feGaussianBlur stdDeviation="6" result="blur" />
           <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
     </defs>
     <circle cx="50" cy="50" r="35" fill="#10b981" opacity="0.15" filter="url(#glow)" className="pulse-glow" />
     <path d="M50 75 L20 60 L20 35 L50 50 Z" fill="url(#box-left)" />
     <path d="M50 75 L80 60 L80 35 L50 50 Z" fill="url(#box-right)" />
     <path d="M50 20 L20 35 L50 50 L80 35 Z" fill="url(#box-top)" />
     <path d="M40 70 L30 65 L30 40 L40 45 Z" fill="url(#ribbon)" />
     <path d="M60 70 L70 65 L70 40 L60 45 Z" fill="url(#ribbon)" />
     <path d="M35 27.5 L65 42.5 L75 37.5 L45 22.5 Z" fill="url(#ribbon)" />
     <path d="M65 27.5 L35 42.5 L25 37.5 L55 22.5 Z" fill="url(#ribbon)" opacity="0.8" />
     <circle cx="50" cy="35" r="7" fill="url(#gold)" filter="url(#glow)" />
     <path d="M50 35 L40 25 L45 20 Z" fill="url(#gold)" />
     <path d="M50 35 L60 25 L55 20 Z" fill="url(#gold)" />
  </svg>
);

// 1. HOME: Sacred Royal Lotus Pattern
const HomeLotusPattern = ({ className = "opacity-[0.06] tp-card-flower-lotus" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-indigo-900 ${className}`} 
    width="140" 
    height="140" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M50 85 C35 70, 20 50, 50 15 C80 50, 65 70, 50 85 Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="currentColor" fillOpacity="0.06" />
    <path d="M50 85 C25 80, 5 60, 25 35 C40 50, 48 70, 50 85 Z" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" fill="currentColor" fillOpacity="0.05" />
    <path d="M50 85 C75 80, 95 60, 75 35 C60 50, 52 70, 50 85 Z" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" fill="currentColor" fillOpacity="0.05" />
    <path d="M50 85 C15 90, 0 75, 10 50 C25 65, 40 78, 50 85 Z" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" />
    <path d="M50 85 C85 90, 100 75, 90 50 C75 65, 60 78, 50 85 Z" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" />
    <circle cx="50" cy="15" r="2.2" fill="currentColor" />
    <circle cx="25" cy="35" r="1.7" fill="currentColor" />
    <circle cx="75" cy="35" r="1.7" fill="currentColor" />
  </svg>
);

// 2. ADD MONEY: Cascading Prosperity Orchid & Jasmine Blooms
const AddMoneyFloraPattern = ({ className = "opacity-[0.06] tp-card-flower-indigo" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-indigo-900 ${className}`} 
    width="145" 
    height="145" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M10 90 Q40 85, 60 55 T90 20" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <g transform="translate(60, 55)">
      {[0, 72, 144, 216, 288].map((rot, idx) => (
        <path key={idx} d="M0 0 C-4 -12, 4 -12, 0 0" stroke="currentColor" strokeWidth="1" transform={`rotate(${rot})`} fill="currentColor" fillOpacity="0.1" />
      ))}
      <circle cx="0" cy="0" r="2" fill="currentColor" />
    </g>
    <g transform="translate(85, 25)">
      {[0, 72, 144, 216, 288].map((rot, idx) => (
        <path key={idx} d="M0 0 C-3 -9, 3 -9, 0 0" stroke="currentColor" strokeWidth="0.9" transform={`rotate(${rot})`} fill="currentColor" fillOpacity="0.1" />
      ))}
      <circle cx="0" cy="0" r="1.6" fill="currentColor" />
    </g>
    <path d="M40 70 C30 65, 25 50, 35 48 C42 55, 40 65, 40 70 Z" stroke="currentColor" strokeWidth="1" fill="currentColor" fillOpacity="0.07" />
    <path d="M70 42 C78 38, 85 45, 80 50 C74 48, 72 44, 70 42 Z" stroke="currentColor" strokeWidth="0.9" />
  </svg>
);

// 3. SELL CRYPTO: Sacred Geometric Swap Mandala Blossom
const SellCryptoMandalaPattern = ({ className = "opacity-[0.06] tp-card-flower-mandala" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-indigo-950 ${className}`} 
    width="140" 
    height="140" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle cx="50" cy="50" r="32" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 3" />
    <circle cx="50" cy="50" r="14" stroke="currentColor" strokeWidth="1.1" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
      <g key={i} transform={`rotate(${angle} 50 50)`}>
        <path d="M50 14 C44 26, 44 38, 50 50 C56 38, 56 26, 50 14 Z" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.06" />
        <circle cx="50" cy="14" r="1.6" fill="currentColor" />
      </g>
    ))}
    <circle cx="50" cy="50" r="3.2" fill="currentColor" />
  </svg>
);

// 4. PROFILE: Imperial Laurel Botanical Wreath
const ProfileImperialFloraPattern = ({ className = "opacity-[0.06] tp-card-flower-imperial" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-blue-950 ${className}`} 
    width="140" 
    height="140" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M25 80 C20 50, 35 25, 50 20 C65 25, 80 50, 75 80" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M30 65 C22 60, 24 50, 32 55" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.07" />
    <path d="M70 65 C78 60, 76 50, 68 55" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.07" />
    <path d="M35 48 C28 42, 32 34, 40 40" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.07" />
    <path d="M65 48 C72 42, 68 34, 60 40" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.07" />
    <circle cx="50" cy="18" r="2.6" fill="currentColor" />
    <path d="M50 14 Q46 6, 50 2 Q54 6, 50 14" stroke="currentColor" strokeWidth="1.1" fill="currentColor" fillOpacity="0.12" />
  </svg>
);

// 5. WITHDRAW: Harvest Golden Lily & Upward Tulip Bloom
const WithdrawLilyPattern = ({ className = "opacity-[0.06] tp-card-flower-lily" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-amber-950 ${className}`} 
    width="140" 
    height="140" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M50 90 Q50 65, 50 45" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M50 60 C35 55, 18 40, 24 20 C35 32, 45 42, 50 55" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.08" />
    <path d="M50 60 C65 55, 82 40, 76 20 C65 32, 55 42, 50 55" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.08" />
    <path d="M50 50 C44 35, 42 20, 50 10 C58 20, 56 35, 50 50" stroke="currentColor" strokeWidth="1.3" fill="currentColor" fillOpacity="0.1" />
    <circle cx="50" cy="8" r="2.2" fill="currentColor" />
    <circle cx="23" cy="18" r="1.6" fill="currentColor" />
    <circle cx="77" cy="18" r="1.6" fill="currentColor" />
  </svg>
);

// 6. REFERRAL: Royal Blooming Damask Rose & Rosebud Botanical Pattern
const ReferralRosePattern = ({ className = "opacity-[0.08] tp-card-flower-rose" }) => (
  <svg 
    className={`absolute pointer-events-none select-none right-[-10px] bottom-[-10px] text-rose-700 ${className}`} 
    width="150" 
    height="150" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Outer Blooming Rose Petals */}
    {[0, 60, 120, 180, 240, 300].map((angle, i) => (
      <g key={`outer-${i}`} transform={`rotate(${angle} 50 46)`}>
        <path 
          d="M50 12 C34 16, 26 30, 36 44 C42 50, 58 50, 64 44 C74 30, 66 16, 50 12 Z" 
          stroke="currentColor" 
          strokeWidth="1.2" 
          fill="currentColor" 
          fillOpacity="0.07" 
        />
      </g>
    ))}
    {/* Middle Cupped Rose Petals */}
    {[30, 102, 174, 246, 318].map((angle, i) => (
      <g key={`mid-${i}`} transform={`rotate(${angle} 50 46)`}>
        <path 
          d="M50 22 C39 24, 35 35, 42 44 C46 48, 54 48, 58 44 C65 35, 61 24, 50 22 Z" 
          stroke="currentColor" 
          strokeWidth="1.25" 
          fill="currentColor" 
          fillOpacity="0.1" 
        />
      </g>
    ))}
    {/* Inner Spiraling Rosebud Core */}
    <path 
      d="M50 32 C43 32, 40 39, 44 45 C48 50, 56 49, 57 43 C58 37, 52 35, 48 38 C45 41, 47 45, 51 44" 
      stroke="currentColor" 
      strokeWidth="1.5" 
      strokeLinecap="round" 
    />
    {/* Rose Stem & Serrated Rose Leaves */}
    <path d="M50 68 Q49 82, 46 95" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M48 77 C36 74, 25 80, 28 87 C35 88, 43 83, 48 77 Z" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.09" />
    <path d="M49 82 C61 79, 72 85, 69 92 C62 93, 54 88, 49 82 Z" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.09" />
  </svg>
);

// Scaled delicate rose branch art for Profile & Spin cards
const CardRoseBranch = ({ className = "" }) => (
  <div 
    className={`absolute pointer-events-none select-none -right-1 -bottom-2 w-[115px] h-[105px] overflow-hidden ${className}`}
  >
    <img 
      src={roseBranchArt} 
      alt="" 
      aria-hidden="true" 
      draggable={false} 
      className="w-full h-full object-contain opacity-[0.80] dark:opacity-[0.65] filter drop-shadow-sm transform rotate-[-6deg] scale-110"
    />
  </div>
);

// Backward-compatibility alias
const FloralWatermark = HomeLotusPattern;

const PageBackgroundFlowers = ({ page = 'home', darkMode = false }) => (
  <div className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden">
    {/* Persistently mounted primary tab backgrounds (Home, Add Money, Profile) — crisp botanical art on clean background */}
    <div className={`transform-gpu will-change-[opacity] pointer-events-none ${page === 'home' || page === 'add-money' ? 'opacity-100' : 'opacity-0'}`}>
      <div
        className="absolute -left-6 bottom-16 w-[230px] pointer-events-none select-none overflow-hidden transform-gpu"
        style={{
          WebkitMaskImage: 'linear-gradient(to top, black 80%, transparent 100%)',
          maskImage: 'linear-gradient(to top, black 80%, transparent 100%)'
        }}
      >
        <img
          src={roseBotanicalArt}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.35] brightness-125' : 'opacity-[0.78]'}`}
        />
      </div>
    </div>

    <div className={`transform-gpu will-change-[opacity] pointer-events-none ${page === 'add-money' ? 'opacity-100' : 'opacity-0'}`}>
      {/* Top-Right Signature Rose Botanical Art */}
      <div
        className="absolute -right-3 -top-2 w-[235px] pointer-events-none select-none overflow-hidden transform-gpu"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 74%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 74%, transparent 100%)'
        }}
      >
        <img
          src={addmoneyRoseArt}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.42] brightness-125' : 'opacity-[0.82]'}`}
        />
      </div>
      {/* Lower-Left Delicate Botanical Blossom Peeking Beside Cards */}
      <div
        className="absolute -left-8 bottom-24 w-[210px] pointer-events-none select-none overflow-hidden transform-gpu"
        style={{
          WebkitMaskImage: 'radial-gradient(ellipse 85% 85% at 35% 55%, black 55%, transparent 100%)',
          maskImage: 'radial-gradient(ellipse 85% 85% at 35% 55%, black 55%, transparent 100%)'
        }}
      >
        <img
          src={roseBotanicalArt}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          draggable={false}
          className={`w-full h-auto -scale-x-100 ${darkMode ? 'opacity-[0.26] brightness-125' : 'opacity-[0.52]'}`}
        />
      </div>
    </div>

    <div className={`transform-gpu will-change-[opacity] pointer-events-none ${page === 'profile' ? 'opacity-100' : 'opacity-0'}`}>
      <div
        className="absolute -right-3 top-2 w-[210px] pointer-events-none select-none overflow-hidden transform-gpu"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)'
        }}
      >
        <img
          src={roseBranchArt}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.45] brightness-125' : 'opacity-[0.88]'}`}
        />
      </div>
    </div>

    {(page === 'buy' || page === 'sell') && (
      <div
        className="absolute -right-4 -top-8 w-[190px] pointer-events-none select-none overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)'
        }}
      >
        <img
          src={page === 'buy' ? sakuraBranchArt : wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.14]' : 'opacity-[0.65]'}`}
        />
      </div>
    )}
    {page === 'withdraw' && (
      <div
        className="absolute -right-3 top-2 w-[220px] pointer-events-none select-none overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)'
        }}
      >
        <img
          src={wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.45] brightness-125' : 'opacity-[0.85]'}`}
        />
      </div>
    )}
    {page === 'notifications' && (
      <div
        className="absolute -right-3 top-2 w-[220px] pointer-events-none select-none overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)'
        }}
      >
        <img
          src={sakuraBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.42] brightness-125' : 'opacity-[0.8]'}`}
        />
      </div>
    )}
    {page === 'referral' && (
      <>
        <div
          className="absolute -right-3 top-2 w-[230px] pointer-events-none select-none overflow-hidden"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)'
          }}
        >
          <img
            src={roseBotanicalArt}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto ${darkMode ? 'opacity-[0.48] brightness-125' : 'opacity-[0.88]'}`}
          />
        </div>
        <div
          className="absolute -left-6 bottom-24 w-[190px] pointer-events-none select-none overflow-hidden"
          style={{
            WebkitMaskImage: 'linear-gradient(to top, black 75%, transparent 100%)',
            maskImage: 'linear-gradient(to top, black 75%, transparent 100%)'
          }}
        >
          <img
            src={roseBranchArt}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto transform -scale-x-100 ${darkMode ? 'opacity-[0.32] brightness-125' : 'opacity-[0.65]'}`}
          />
        </div>
      </>
    )}
    {(page === 'transfer' || page === 'two-step' || page === 'support') && (
      <div
        className="absolute -right-3 top-2 w-[225px] pointer-events-none select-none overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)'
        }}
      >
        <img
          src={page === 'transfer' ? wisteriaCascadeArt : sakuraBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`w-full h-auto ${darkMode ? 'opacity-[0.46] brightness-125' : 'opacity-[0.86]'}`}
        />
      </div>
    )}
  </div>
);

const BloomingFlowerGraphic = ({ size = 145 }) => {
  const outerSize = size;
  const ringSize = Math.round(size * 0.86);
  const cardSize = Math.round(size * 0.62);
  const logoSize = Math.round(size * 0.44);

  return (
    <div
      className="relative mx-auto my-1 flex items-center justify-center select-none"
      style={{ width: `${outerSize}px`, height: `${outerSize}px` }}
    >
      <style>{`
        @keyframes tpOrbitSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes tpOrbitReverse {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes tpAuraBreath {
          0%, 100% { transform: scale(0.92); opacity: 0.55; }
          50% { transform: scale(1.08); opacity: 0.95; }
        }
        @keyframes tpLogoFloat {
          0%, 100% { transform: translateY(0px) scale(0.98); }
          50% { transform: translateY(-3px) scale(1.03); }
        }
      `}</style>

      {/* Soft Luxury Ambient Aura */}
      <div
        style={{
          position: 'absolute',
          inset: '6%',
          borderRadius: '9999px',
          background: 'radial-gradient(circle, rgba(124,58,237,0.28) 0%, rgba(79,70,229,0.16) 50%, transparent 74%)',
          filter: 'blur(18px)',
          animation: 'tpAuraBreath 3s infinite ease-in-out'
        }}
      />

      {/* Outer Counter-Rotating Precision Dashed Halo */}
      <svg
        style={{
          position: 'absolute',
          width: `${outerSize}px`,
          height: `${outerSize}px`,
          animation: 'tpOrbitReverse 14s linear infinite',
          pointerEvents: 'none'
        }}
        viewBox="0 0 160 160"
        fill="none"
      >
        <circle
          cx="80"
          cy="80"
          r="72"
          stroke="rgba(139, 92, 246, 0.22)"
          strokeWidth="1.25"
          strokeDasharray="4 8"
        />
        <circle cx="80" cy="8" r="3" fill="#8B5CF6" fillOpacity="0.75" />
        <circle cx="80" cy="152" r="2.5" fill="#6366F1" fillOpacity="0.55" />
      </svg>

      {/* Main Sweeping Conic Gradient Orbital Ring */}
      <svg
        style={{
          position: 'absolute',
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          animation: 'tpOrbitSpin 2.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite',
          pointerEvents: 'none'
        }}
        viewBox="0 0 140 140"
        fill="none"
      >
        <defs>
          <linearGradient id="tpExecArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="1" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle
          cx="70"
          cy="70"
          r="62"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth="2.5"
        />
        <circle
          cx="70"
          cy="70"
          r="62"
          stroke="url(#tpExecArcGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray="210 190"
        />
      </svg>

      {/* Glowing Dark Squircle Pedestal Card with Official TP Icon */}
      <div
        className="relative z-10 flex items-center justify-center rounded-[26px] overflow-hidden bg-[#090617] border border-violet-400/55 shadow-[0_18px_40px_-10px_rgba(124,58,237,0.48),0_0_24px_rgba(217,70,239,0.24)]"
        style={{
          width: `${cardSize}px`,
          height: `${cardSize}px`,
          animation: 'tpLogoFloat 2.6s infinite ease-in-out'
        }}
      >
        <img
          src={splashBrandIcon}
          alt="Trust Pay"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block'
          }}
        />
      </div>
    </div>
  );
};

const BloomingFlowerLoader = ({ lang = 'en' }) => (
  <div className="fixed inset-0 bg-gradient-to-b from-[#f8fafc] via-[#f5f3ff]/60 to-[#eef2ff] dark:from-[#060913] dark:via-[#0b1120] dark:to-[#111827] z-[99999] flex flex-col items-center justify-center font-sans select-none p-6 overflow-hidden">
    <style>{`
      @keyframes tpExecBarSweep {
        0% { transform: translateX(-100%); }
        50% { transform: translateX(15%); }
        100% { transform: translateX(115%); }
      }
    `}</style>

    {/* Subtle Top & Bottom Ambient Mesh Glow */}
    <div
      className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[340px] h-[240px] rounded-full blur-3xl opacity-60"
      style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.22) 0%, transparent 70%)' }}
    />

    <div className="relative z-10 flex flex-col items-center justify-center">
      <BloomingFlowerGraphic size={156} />

      {/* Brand Title & Subtitle */}
      <h2 className="text-slate-900 dark:text-white font-black text-[25px] mt-5 tracking-tight">
        Trust Pay
      </h2>
      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-violet-600/80 dark:text-violet-400/80 mt-0.5">
        Instant P2P &amp; Web3 Exchange
      </p>

      {/* Clean Status Pill */}
      <div className="flex items-center gap-2 mt-4 px-4 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-violet-200/80 dark:border-violet-500/30 shadow-xs backdrop-blur-md">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-500 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-600 dark:bg-violet-400" />
        </span>
        <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
          {lang === 'bn' ? 'লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...' : 'Securing connection, please wait...'}
        </span>
      </div>

      {/* Liquid Shimmer Progress Bar */}
      <div className="w-40 h-[4.5px] bg-slate-200/90 dark:bg-slate-800 rounded-full mt-4 overflow-hidden relative">
        <div
          className="absolute inset-y-0 w-24 bg-gradient-to-r from-violet-600 via-indigo-500 to-fuchsia-500 rounded-full"
          style={{ animation: 'tpExecBarSweep 1.35s infinite ease-in-out' }}
        />
      </div>
    </div>
  </div>
);

const CutCornerCard = ({ children, className = '', containerClassName = '', onClick, flower = null }) => {
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return (
    <div 
      onClick={onClick}
      className={`tp-cut-corner-outer relative p-[1.5px] ${
        isDark
          ? 'bg-gradient-to-br from-indigo-500/35 via-slate-700/85 to-purple-500/30 shadow-[0_10px_28px_rgba(0,0,0,0.55)]'
          : 'bg-gradient-to-br from-slate-200 via-slate-100 to-indigo-100/70 shadow-[0_4px_16px_rgba(15,23,42,0.04)]'
      } transition-colors duration-200 ${containerClassName}`}
      style={{
        clipPath: 'polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)',
      }}
    >
      <div 
        className={`tp-cut-corner-inner relative bg-white w-full h-full overflow-hidden transition-colors duration-200 ${className}`}
        style={{
          clipPath: 'polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px)',
        }}
      >
        {flower || <HomeLotusPattern />}
        <div className="relative z-10 w-full">{children}</div>
      </div>
    </div>
  );
};

const CutCornerButton = ({ 
  children, 
  onClick, 
  disabled = false, 
  isSubmitting = false, 
  icon: Icon, 
  className = '', 
  variant = 'primary'
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isSubmitting}
      className={`relative w-full h-[50px] font-extrabold text-[14px] tracking-wide flex items-center justify-center gap-2 overflow-hidden transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${
        variant === 'primary'
          ? 'bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 text-white shadow-[0_8px_20px_rgba(79,70,229,0.25)] hover:shadow-[0_10px_25px_rgba(79,70,229,0.35)]'
          : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-50'
      } ${className}`}
      style={{
        clipPath: 'polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)',
      }}
    >
      {/* Subtle Flower Watermark in Button */}
      <svg
        className="absolute -right-4 -bottom-4 w-20 h-20 text-white/10 pointer-events-none transform rotate-12"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M50 85 C35 70, 20 50, 50 15 C80 50, 65 70, 50 85 Z" stroke="currentColor" strokeWidth="2.5" />
        <path d="M50 85 C25 80, 5 60, 25 35 C40 50, 48 70, 50 85 Z" stroke="currentColor" strokeWidth="2" />
        <path d="M50 85 C75 80, 95 60, 75 35 C60 50, 52 70, 50 85 Z" stroke="currentColor" strokeWidth="2" />
      </svg>
      
      {isSubmitting ? (
        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      ) : (
        <>
          {Icon && <Icon size={18} className="shrink-0" />}
          <span className="relative z-10">{children}</span>
        </>
      )}
    </button>
  );
};

const calculateSendMoneyFee = (amt) => {
  const a = parseFloat(amt) || 0;
  if (a <= 0) return 0;
  if (a <= 100) return 5;   // 25 - 100 TK: 5 TK fee
  if (a <= 500) return 10;  // 101 - 500 TK: 10 TK fee
  if (a <= 1000) return 15; // 501 - 1000 TK: 15 TK fee
  return 20;                // 1001 - 5000 TK: 20 TK fee
};


const LuxurySuccessEmblem = ({ badgeText = 'VERIFIED SUCCESS' }) => (
  <div className="relative flex flex-col items-center justify-center pt-1 pb-2 select-none">
    <style>{`
      @keyframes tpSuccessPop {
        0% { transform: scale(0.35) rotate(-12deg); opacity: 0; }
        60% { transform: scale(1.1) rotate(3deg); opacity: 1; }
        80% { transform: scale(0.96) rotate(-1deg); }
        100% { transform: scale(1) rotate(0deg); opacity: 1; }
      }
      @keyframes tpSuccessWave {
        0% { transform: scale(0.85); opacity: 0.75; }
        100% { transform: scale(1.75); opacity: 0; }
      }
      @keyframes tpSuccessCheckDraw {
        0% { stroke-dashoffset: 60; opacity: 0.2; }
        30% { opacity: 1; }
        100% { stroke-dashoffset: 0; opacity: 1; }
      }
      @keyframes tpSuccessSpinSlow {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes tpSparkleFloat {
        0%, 100% { transform: translateY(0px) scale(1); opacity: 0.95; }
        50% { transform: translateY(-5px) scale(1.18); opacity: 1; }
      }
    `}</style>

    <div className="relative w-24 h-24 flex items-center justify-center">
      {/* Expanding Emerald Sonar Waves */}
      <div
        className="absolute inset-1 rounded-full border-2 border-emerald-400/50 pointer-events-none"
        style={{ animation: 'tpSuccessWave 2.1s cubic-bezier(0.16, 1, 0.3, 1) infinite' }}
      />
      <div
        className="absolute inset-1 rounded-full border border-teal-400/40 pointer-events-none"
        style={{ animation: 'tpSuccessWave 2.1s cubic-bezier(0.16, 1, 0.3, 1) 0.65s infinite' }}
      />

      {/* Ambient Backlight Glow */}
      <div className="absolute -inset-2 rounded-full bg-gradient-to-tr from-emerald-500/30 via-teal-400/25 to-amber-300/25 blur-xl pointer-events-none" />

      {/* Rotating Outer Jewel Ring */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 100 100"
        style={{ animation: 'tpSuccessSpinSlow 14s linear infinite' }}
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="url(#tpSuccessGradRing)"
          strokeWidth="1.75"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="tpSuccessGradRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
      </svg>

      {/* Main 3D Emerald Core Sphere */}
      <div
        className="relative w-[74px] h-[74px] rounded-full p-[3px] bg-gradient-to-tr from-emerald-600 via-emerald-400 to-teal-300 shadow-[0_12px_32px_rgba(16,185,129,0.45)] flex items-center justify-center"
        style={{ animation: 'tpSuccessPop 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
      >
        <div className="w-full h-full rounded-full bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 flex items-center justify-center relative overflow-hidden shadow-inner">
          {/* Glossy Top Crown Highlight */}
          <div className="absolute -top-3 left-2 right-2 h-8 rounded-full bg-white/30 blur-[2px] pointer-events-none" />

          {/* Animated Precision Checkmark */}
          <svg className="w-10 h-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]" viewBox="0 0 52 52" fill="none">
            <path
              d="M14.5 27.2L22.6 35.3L38.2 18.5"
              stroke="white"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: 60,
                strokeDashoffset: 60,
                animation: 'tpSuccessCheckDraw 0.55s cubic-bezier(0.65, 0, 0.35, 1) 0.2s forwards'
              }}
            />
          </svg>
        </div>
      </div>

      {/* Floating Celebration Sparkle Stars */}
      <div
        className="absolute -top-1 -right-1 text-amber-400 drop-shadow"
        style={{ animation: 'tpSparkleFloat 2.2s ease-in-out infinite' }}
      >
        <Sparkles size={20} fill="currentColor" />
      </div>
      <div
        className="absolute -bottom-0.5 -left-1 text-emerald-400 drop-shadow"
        style={{ animation: 'tpSparkleFloat 2.5s ease-in-out 0.4s infinite' }}
      >
        <Sparkles size={16} fill="currentColor" />
      </div>
      <span className="absolute top-1 left-0 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_#F59E0B] animate-ping" />
      <span className="absolute bottom-2 right-0 w-1.5 h-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_#14B8A6] animate-ping" />
    </div>

    {badgeText && (
      <div className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 text-[10.5px] font-black uppercase tracking-wider shadow-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
        <Sparkles size={11} className="text-amber-500" />
        <span>{badgeText}</span>
      </div>
    )}
  </div>
);

const WithdrawFlowerModal = ({ isOpen, onClose, details, lang = 'en', darkMode = false }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className={`relative w-full max-w-[350px] p-6 text-center rounded-[30px] shadow-2xl border transition-all animate-in zoom-in-95 duration-300 overflow-hidden ${
        darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
      }`}>
        {/* Ambient Emerald Glow + Corner Botanical Accent */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-56 h-28 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
        <img
          src={sakuraBranchArt}
          alt=""
          className={`absolute -top-3 -right-3 w-28 h-28 object-contain pointer-events-none select-none ${
            darkMode ? 'opacity-[0.14] brightness-125' : 'opacity-[0.16]'
          }`}
        />

        {/* Luxury Animated Checkmark Emblem */}
        <LuxurySuccessEmblem badgeText={lang === 'bn' ? 'অনুরোধ গৃহীত হয়েছে' : 'REQUEST SUBMITTED'} />

        <h3 className="text-[19px] font-black leading-tight mt-1 mb-1">
          {lang === 'bn' ? 'উত্তোলন অনুরোধ সফল!' : 'Withdrawal Submitted!'}
        </h3>
        <p className="text-[12px] text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
          {lang === 'bn' ? 'আপনার অনুরোধটি সফলভাবে গ্রহণ করা হয়েছে এবং প্রক্রিয়াধীন আছে।' : 'Your withdrawal request has been received and is processing.'}
        </p>

        {/* Breakdown Card */}
        {details && (
          <div className={`rounded-2xl p-3.5 border mb-4 text-left space-y-2 text-[12px] relative z-10 ${
            darkMode ? 'bg-slate-800/60 border-slate-700/80' : 'bg-slate-50/90 border-slate-200/80'
          }`}>
            <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
              <span>{lang === 'bn' ? 'পরিমাণ:' : 'Amount:'}</span>
              <span className="font-bold text-slate-900 dark:text-white">৳ {parseFloat(details.amount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-rose-500">
              <span>{lang === 'bn' ? 'সেন্ড মানি ফি:' : 'Send Money Fee:'}</span>
              <span className="font-bold">- ৳ {parseFloat(details.fee || 0).toFixed(2)}</span>
            </div>
            <div className="h-px bg-slate-200 dark:bg-slate-700 w-full my-1" />
            <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
              <span className="font-bold">{lang === 'bn' ? 'আপনি পাবেন:' : 'You Receive:'}</span>
              <span className="font-black text-[14px]">৳ {parseFloat(details.receiveAmount || 0).toFixed(2)}</span>
            </div>
            {details.method && (
              <div className="flex justify-between items-center text-slate-500 dark:text-slate-400 text-[11px] pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                <span>{lang === 'bn' ? 'প্রাপক একাউন্ট:' : 'Account:'}</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{details.method} ({details.number})</span>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 text-white font-black text-xs shadow-[0_8px_20px_rgba(16,185,129,0.3)] active:scale-95 transition-all cursor-pointer relative z-10"
        >
          {lang === 'bn' ? 'ঠিক আছে (Done)' : 'Done'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// ULTRA-PREMIUM 3D LUXURY GIFT VECTOR ARTWORK & ANIMATED EMBLEMS
// ============================================================================
// ULTRA-PREMIUM 3D LUXURY GIFT VECTOR ARTWORK & ANIMATED EMBLEMS
// ============================================================================
const GIFT_THEME_META = {
  surprise: {
    id: 'surprise',
    labelBn: 'রয়েল সারপ্রাইজ',
    labelEn: 'Royal Surprise',
    subBn: '24K গোল্ড মিস্ট্রি বক্স',
    accentFrom: '#F59E0B',
    accentVia: '#FBBF24',
    accentTo: '#D97706',
    glowRgba: 'rgba(245, 158, 11, 0.45)',
    cardGrad: 'from-[#2A1805] via-[#452708] to-[#1E1003]',
    lightCardGrad: 'from-amber-50 via-yellow-50/90 to-orange-50',
    borderActive: 'border-amber-400 ring-2 ring-amber-400/40',
    badgeBg: 'from-amber-400 via-yellow-500 to-amber-600',
    titleBn: 'আপনার জন্য একটি রাজকীয় সারপ্রাইজ উপহার এসেছে!'
  },
  love: {
    id: 'love',
    labelBn: 'রয়্যাল লাভ',
    labelEn: 'Royal Love',
    subBn: 'রুবি হার্ট ও ভেলভেট খাম',
    accentFrom: '#F43F5E',
    accentVia: '#FB7185',
    accentTo: '#E11D48',
    glowRgba: 'rgba(244, 63, 94, 0.45)',
    cardGrad: 'from-[#2D0814] via-[#4C0D22] to-[#1F040C]',
    lightCardGrad: 'from-rose-50 via-pink-50/90 to-red-50',
    borderActive: 'border-rose-400 ring-2 ring-rose-400/40',
    badgeBg: 'from-rose-500 via-pink-500 to-red-600',
    titleBn: 'আপনার জন্য ভালোবাসার বিশেষ উপহার ও বার্তা এসেছে!'
  },
  salami: {
    id: 'salami',
    labelBn: 'শাহী সালামি',
    labelEn: 'Shahi Salami',
    subBn: 'গোল্ডেন চাঁদ ও ফানুস',
    accentFrom: '#10B981',
    accentVia: '#34D399',
    accentTo: '#059669',
    glowRgba: 'rgba(16, 185, 129, 0.45)',
    cardGrad: 'from-[#04261C] via-[#064230] to-[#021811]',
    lightCardGrad: 'from-emerald-50 via-teal-50/90 to-green-50',
    borderActive: 'border-emerald-400 ring-2 ring-emerald-400/40',
    badgeBg: 'from-emerald-500 via-teal-500 to-emerald-700',
    titleBn: 'ঈদ মোবারক! আপনার জন্য শাহী ঈদের সালামি এসেছে!'
  },
  birthday: {
    id: 'birthday',
    labelBn: 'বার্থডে রয়্যাল',
    labelEn: 'Birthday Royal',
    subBn: 'ক্রাউন কেক ও স্পার্কল',
    accentFrom: '#A855F7',
    accentVia: '#EC4899',
    accentTo: '#7C3AED',
    glowRgba: 'rgba(168, 85, 247, 0.45)',
    cardGrad: 'from-[#1F0B38] via-[#35125E] to-[#130624]',
    lightCardGrad: 'from-purple-50 via-fuchsia-50/90 to-pink-50',
    borderActive: 'border-purple-400 ring-2 ring-purple-400/40',
    badgeBg: 'from-purple-500 via-fuchsia-500 to-pink-600',
    titleBn: 'শুভ জন্মদিন! আপনার জন্য রাজকীয় জন্মদিনের উপহার এসেছে!'
  },
  congrats: {
    id: 'congrats',
    labelBn: 'ডায়মন্ড ট্রফি',
    labelEn: 'Diamond Trophy',
    subBn: 'ভিক্টরি কাপ ও সম্মাননা',
    accentFrom: '#3B82F6',
    accentVia: '#60A5FA',
    accentTo: '#1D4ED8',
    glowRgba: 'rgba(59, 130, 246, 0.45)',
    cardGrad: 'from-[#081A38] via-[#102C5E] to-[#051024]',
    lightCardGrad: 'from-blue-50 via-indigo-50/90 to-sky-50',
    borderActive: 'border-sky-400 ring-2 ring-sky-400/40',
    badgeBg: 'from-blue-500 via-indigo-500 to-cyan-600',
    titleBn: 'অভিনন্দন! আপনার সাফল্যের জন্য বিশেষ উপহার এসেছে!'
  }
};

const PremiumGiftArtwork = ({ theme = 'surprise', size = 56, animated = false, className = '' }) => {
  const key = String(theme || 'surprise').toLowerCase();
  const uid = `pg-${key}-${size}`;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${
        animated ? 'animate-[tpGiftFloat_3s_ease-in-out_infinite]' : ''
      } ${className}`}
    >
      {key === 'surprise' && (
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_8px_16px_rgba(245,158,11,0.45)]">
          <defs>
            <linearGradient id={`${uid}-boxL`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#991B1B" />
              <stop offset="50%" stopColor="#7F1D1D" />
              <stop offset="100%" stopColor="#450A0A" />
            </linearGradient>
            <linearGradient id={`${uid}-boxR`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="50%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <linearGradient id={`${uid}-lid`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="50%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="35%" stopColor="#FACC15" />
              <stop offset="70%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#FEF08A" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="64" r="52" fill={`url(#${uid}-glow)`} />
          <ellipse cx="60" cy="104" rx="38" ry="8" fill="rgba(0,0,0,0.35)" />
          <polygon points="22,52 60,68 60,104 22,86" fill={`url(#${uid}-boxL)`} stroke="#FBBF24" strokeWidth="0.8" strokeOpacity="0.5" />
          <polygon points="98,52 60,68 60,104 98,86" fill={`url(#${uid}-boxR)`} stroke="#FBBF24" strokeWidth="0.8" strokeOpacity="0.5" />
          <polygon points="36,58 46,62 46,98 36,93" fill={`url(#${uid}-gold)`} />
          <polygon points="84,58 74,62 74,98 84,93" fill={`url(#${uid}-gold)`} />
          <polygon points="60,28 104,44 60,60 16,44" fill={`url(#${uid}-lid)`} stroke="#FDE047" strokeWidth="1" />
          <polygon points="16,44 60,60 60,70 16,53" fill="#991B1B" stroke="#FBBF24" strokeWidth="0.7" />
          <polygon points="104,44 60,60 60,70 104,53" fill="#B91C1C" stroke="#FBBF24" strokeWidth="0.7" />
          <polygon points="35,37 45,33 85,51 75,55" fill={`url(#${uid}-gold)`} />
          <polygon points="85,37 75,33 35,51 45,55" fill={`url(#${uid}-gold)`} />
          <polygon points="34,51 45,55 45,65 34,60" fill={`url(#${uid}-gold)`} />
          <polygon points="86,51 75,55 75,65 86,60" fill={`url(#${uid}-gold)`} />
          <path d="M60,42 C42,20 26,30 38,44 C46,48 54,45 60,42 Z" fill={`url(#${uid}-gold)`} stroke="#FEF9C3" strokeWidth="1" />
          <path d="M60,42 C78,20 94,30 82,44 C74,48 66,45 60,42 Z" fill={`url(#${uid}-gold)`} stroke="#FEF9C3" strokeWidth="1" />
          <polygon points="60,34 68,42 60,50 52,42" fill="#FEF08A" stroke="#B45309" strokeWidth="1.2" />
          <polygon points="60,37 65,42 60,47 55,42" fill="#FFFFFF" opacity="0.85" />
          <path d="M22,22 L24,27 L29,29 L24,31 L22,36 L20,31 L15,29 L20,27 Z" fill="#FEF08A" />
          <path d="M98,18 L99.5,22 L103.5,23.5 L99.5,25 L98,29 L96.5,25 L92.5,23.5 L96.5,22 Z" fill="#FDE047" />
          <circle cx="60" cy="14" r="2.5" fill="#FEF08A" />
        </svg>
      )}

      {key === 'love' && (
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_8px_16px_rgba(244,63,94,0.45)]">
          <defs>
            <linearGradient id={`${uid}-env`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="50%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
            <linearGradient id={`${uid}-heart`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE4E6" />
              <stop offset="30%" stopColor="#F43F5E" />
              <stop offset="75%" stopColor="#9F1239" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FB7185" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill={`url(#${uid}-glow)`} />
          <ellipse cx="60" cy="104" rx="38" ry="7" fill="rgba(0,0,0,0.3)" />
          <path d="M22,58 C6,46 8,28 24,34 C16,40 20,48 28,50 Z" fill={`url(#${uid}-gold)`} />
          <path d="M98,58 C114,46 112,28 96,34 C104,40 100,48 92,50 Z" fill={`url(#${uid}-gold)`} />
          <rect x="18" y="42" width="84" height="56" rx="10" fill={`url(#${uid}-env)`} stroke="#FDE047" strokeWidth="1.5" />
          <rect x="26" y="28" width="68" height="44" rx="6" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.2" />
          <line x1="36" y1="38" x2="66" y2="38" stroke="#F43F5E" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
          <line x1="36" y1="45" x2="82" y2="45" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
          <path d="M18,94 L60,66 L102,94" fill="rgba(136,19,55,0.55)" stroke="#FDA4AF" strokeWidth="1" />
          <path
            d="M60,84 C60,84 35,68 35,51 C35,41 44,35 52,39 C56,41 58,44 60,47 C62,44 64,41 68,39 C76,35 85,41 85,51 C85,68 60,84 60,84 Z"
            fill={`url(#${uid}-heart)`}
            stroke={`url(#${uid}-gold)`}
            strokeWidth="2.2"
          />
          <ellipse cx="47" cy="48" rx="5" ry="3" transform="rotate(-30 47 48)" fill="#FFFFFF" opacity="0.65" />
          <path d="M24,22 L26,26 L30,28 L26,30 L24,34 L22,30 L18,28 L22,26 Z" fill="#FECDD3" />
          <path d="M96,20 L98,24 L102,26 L98,28 L96,32 L94,28 L90,26 L94,24 Z" fill="#FDE047" />
        </svg>
      )}

      {key === 'salami' && (
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_8px_16px_rgba(16,185,129,0.45)]">
          <defs>
            <linearGradient id={`${uid}-em`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="50%" stopColor="#059669" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill={`url(#${uid}-glow)`} />
          <ellipse cx="60" cy="105" rx="36" ry="6" fill="rgba(0,0,0,0.3)" />
          <rect x="30" y="28" width="60" height="72" rx="12" transform="rotate(-6 60 64)" fill={`url(#${uid}-em)`} stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <path d="M38,92 L38,52 C38,38 60,32 60,32 C60,32 82,38 82,52 L82,92 Z" transform="rotate(-6 60 64)" fill="rgba(6,78,59,0.65)" stroke="#FDE047" strokeWidth="1" strokeDasharray="3 2" />
          <path
            d="M58,22 C36,24 22,44 26,66 C30,88 52,100 74,94 C54,94 40,78 40,58 C40,38 52,26 68,24 C64,22 61,22 58,22 Z"
            fill={`url(#${uid}-gold)`}
            stroke="#FEF9C3"
            strokeWidth="1"
          />
          <line x1="74" y1="22" x2="74" y2="38" stroke="#FDE047" strokeWidth="2" />
          <polygon points="74,36 84,44 64,44" fill={`url(#${uid}-gold)`} />
          <rect x="66" y="44" width="16" height="22" rx="3" fill="#FEF08A" stroke="#D97706" strokeWidth="1.5" />
          <circle cx="74" cy="55" r="5" fill="#FFFFFF" opacity="0.9" />
          <polygon points="64,66 84,66 78,74 70,74" fill={`url(#${uid}-gold)`} />
          <path d="M92,24 L94,30 L100,32 L94,34 L92,40 L90,34 L84,32 L90,30 Z" fill="#FEF08A" />
          <path d="M24,28 L25.5,32 L29.5,33.5 L25.5,35 L24,39 L22.5,35 L18.5,33.5 L22.5,32 Z" fill="#A7F3D0" />
        </svg>
      )}

      {key === 'birthday' && (
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_8px_16px_rgba(168,85,247,0.45)]">
          <defs>
            <linearGradient id={`${uid}-tier1`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C084FC" />
              <stop offset="50%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#581C87" />
            </linearGradient>
            <linearGradient id={`${uid}-tier2`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="50%" stopColor="#DB2777" />
              <stop offset="100%" stopColor="#831843" />
            </linearGradient>
            <linearGradient id={`${uid}-cream`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#FCE7F3" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E879F9" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#9333EA" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill={`url(#${uid}-glow)`} />
          <ellipse cx="60" cy="98" rx="44" ry="9" fill={`url(#${uid}-gold)`} stroke="#FEF9C3" strokeWidth="1.2" />
          <rect x="24" y="66" width="72" height="30" rx="8" fill={`url(#${uid}-tier1)`} stroke="#FDE047" strokeWidth="1.2" />
          <path d="M24,72 Q33,82 42,72 Q51,82 60,72 Q69,82 78,72 Q87,82 96,72 L96,68 L24,68 Z" fill={`url(#${uid}-cream)`} />
          <rect x="34" y="42" width="52" height="26" rx="7" fill={`url(#${uid}-tier2)`} stroke="#FDE047" strokeWidth="1.2" />
          <path d="M34,48 Q42,57 51,48 Q60,57 69,48 Q78,57 86,48 L86,44 L34,44 Z" fill={`url(#${uid}-cream)`} />
          <rect x="44" y="26" width="5" height="16" rx="2" fill="#FEF08A" stroke="#D97706" strokeWidth="0.8" />
          <rect x="57.5" y="22" width="5" height="20" rx="2" fill="#FEF08A" stroke="#D97706" strokeWidth="0.8" />
          <rect x="71" y="26" width="5" height="16" rx="2" fill="#FEF08A" stroke="#D97706" strokeWidth="0.8" />
          <path d="M46.5,14 C46.5,14 42,20 44.5,24 C46.5,26 48.5,24 48.5,24 C51,20 46.5,14 46.5,14 Z" fill="#FBBF24" />
          <path d="M60,10 C60,10 55,16 58,21 C60,23 62,21 62,21 C65,16 60,10 60,10 Z" fill="#FEF08A" />
          <path d="M73.5,14 C73.5,14 69,20 71.5,24 C73.5,26 75.5,24 75.5,24 C78,20 73.5,14 73.5,14 Z" fill="#FBBF24" />
          <circle cx="40" cy="86" r="2.5" fill="#FEF08A" />
          <circle cx="60" cy="86" r="2.5" fill="#FEF08A" />
          <circle cx="80" cy="86" r="2.5" fill="#FEF08A" />
          <path d="M18,32 L20,36 L24,38 L20,40 L18,44 L16,40 L12,38 L16,36 Z" fill="#FDE047" />
          <path d="M102,28 L104,32 L108,34 L104,36 L102,40 L100,36 L96,34 L100,32 Z" fill="#F472B6" />
        </svg>
      )}

      {key === 'congrats' && (
        <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_8px_16px_rgba(59,130,246,0.45)]">
          <defs>
            <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="35%" stopColor="#FACC15" />
              <stop offset="75%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <linearGradient id={`${uid}-gem`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill={`url(#${uid}-glow)`} />
          <ellipse cx="60" cy="105" rx="34" ry="7" fill="rgba(0,0,0,0.35)" />
          <path d="M36,34 C18,34 18,58 38,62" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="5" strokeLinecap="round" />
          <path d="M84,34 C102,34 102,58 82,62" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="5" strokeLinecap="round" />
          <path d="M34,26 L86,26 L80,58 C78,72 68,78 60,78 C52,78 42,72 40,58 Z" fill={`url(#${uid}-gold)`} stroke="#FEF9C3" strokeWidth="1.5" />
          <rect x="55" y="76" width="10" height="14" rx="2" fill={`url(#${uid}-gold)`} />
          <rect x="40" y="90" width="40" height="10" rx="4" fill="#1E293B" stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <polygon points="60,34 72,48 60,62 48,48" fill={`url(#${uid}-gem)`} stroke="#FFFFFF" strokeWidth="1.5" />
          <polygon points="60,38 67,48 60,54 53,48" fill="#E0F2FE" opacity="0.75" />
          <path d="M60,8 L62,15 L69,17 L62,19 L60,26 L58,19 L51,17 L58,15 Z" fill="#FEF08A" />
          <path d="M20,20 L22,24 L26,26 L22,28 L20,32 L18,28 L14,26 L18,24 Z" fill="#BAE6FD" />
          <path d="M100,20 L102,24 L106,26 L102,28 L100,32 L98,28 L94,26 L98,24 Z" fill="#FDE047" />
        </svg>
      )}
    </div>
  );
};

// ============================================================================
// ONE-TIME ANIMATED "MONEY RECEIVED" POPUP CARD FOR RECIPIENT
// ============================================================================
const MoneyReceivedPopupModal = ({ transfer, onDismiss, lang = 'en', darkMode = false }) => {
  if (!transfer) return null;

  const [isOpened, setIsOpened] = useState(false);
  const isGift = Boolean(transfer.isGift);
  const themeKey = String(transfer.giftTheme || 'surprise').toLowerCase();
  const currentTheme = GIFT_THEME_META[themeKey] || GIFT_THEME_META.surprise;
  const senderName = transfer.senderName || 'Trust Pay User';
  const senderMbsId = transfer.senderMbsId || (transfer.senderId ? `MBS${String(transfer.senderId).slice(-5)}` : '');
  const isSenderBoss = Boolean(String(transfer.senderId) === '8799135330' || senderMbsId === 'MT999999');
  const amountFormatted = Number(transfer.amount || 0).toFixed(2);
  const commentText = String(transfer.comment || transfer.note || '').trim();

  const handleOpenGift = () => {
    if (isOpened) return;
    playAppSound('success');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
    setIsOpened(true);
  };

  const handleClaimAndClose = () => {
    playAppSound('tap');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }
    onDismiss();
  };

  return (
    <div 
      onClick={isGift && !isOpened ? handleOpenGift : undefined}
      className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl animate-in fade-in duration-300 select-none cursor-pointer"
    >
      <style>{`
        @keyframes tpGiftFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg) scale(1); }
          25% { transform: translateY(-7px) rotate(-2.5deg) scale(1.04); }
          50% { transform: translateY(-10px) rotate(0deg) scale(1.06); }
          75% { transform: translateY(-5px) rotate(2.5deg) scale(1.03); }
        }
        @keyframes tpRaysSpin {
          0% { transform: rotate(0deg) scale(1); }
          50% { transform: rotate(180deg) scale(1.08); }
          100% { transform: rotate(360deg) scale(1); }
        }
        @keyframes tpCardReveal3D {
          0% { transform: perspective(900px) rotateX(22deg) scale(0.72) translateY(30px); opacity: 0; }
          65% { transform: perspective(900px) rotateX(-3deg) scale(1.03) translateY(-4px); opacity: 1; }
          100% { transform: perspective(900px) rotateX(0deg) scale(1) translateY(0px); opacity: 1; }
        }
        @keyframes tpRingPulse {
          0% { transform: scale(0.85); opacity: 0.75; }
          100% { transform: scale(1.65); opacity: 0; }
        }
      `}</style>

      {/* Ambient Rotating God-Rays & Luxury Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
        <div
          style={{ background: `radial-gradient(circle, ${currentTheme.glowRgba} 0%, transparent 70%)` }}
          className="w-[420px] h-[420px] rounded-full blur-3xl opacity-80"
        />
        {isGift && (
          <svg
            viewBox="0 0 400 400"
            className="absolute w-[460px] h-[460px] opacity-25 animate-[tpRaysSpin_22s_linear_infinite]"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <polygon
                key={i}
                points="200,200 182,10 218,10"
                fill={currentTheme.accentVia}
                transform={`rotate(${i * 30} 200 200)`}
              />
            ))}
          </svg>
        )}
      </div>

      {/* ==================================================================== */}
      {/* CASE A: ULTRA-PREMIUM 3D GIFT UNBOXING EXPERIENCE                    */}
      {/* ==================================================================== */}
      {isGift ? (
        <div 
          onClick={e => e.stopPropagation()} 
          className="relative w-full max-w-sm flex flex-col items-center justify-center cursor-default"
        >
          {!isOpened ? (
            /* 1. UNOPENED 3D ROYAL GIFT SHOWCASE */
            <div 
              onClick={handleOpenGift}
              className="w-full flex flex-col items-center justify-center cursor-pointer group py-4"
            >
              {/* Top Sender Badge */}
              <div className="mb-5 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-amber-400/40 text-white text-xs font-black shadow-[0_0_25px_rgba(245,158,11,0.3)] flex items-center gap-2">
                <Sparkles size={14} className="text-amber-300 animate-spin" style={{ animationDuration: '5s' }} />
                <span className="text-amber-200">{senderName}</span>
                <span>{lang === 'bn' ? 'একটি প্রিমিয়াম গিফট পাঠিয়েছেন!' : 'sent you a Royal Gift!'}</span>
              </div>

              {/* 3D Pedestal Stage with Pulsing Halo Rings & Large Gift Artwork */}
              <div className="relative w-64 h-64 flex items-center justify-center">
                <div
                  style={{ borderColor: currentTheme.accentVia, animation: 'tpRingPulse 2.2s ease-out infinite' }}
                  className="absolute w-44 h-44 rounded-full border-2"
                />
                <div
                  style={{ borderColor: currentTheme.accentFrom, animation: 'tpRingPulse 2.2s ease-out 0.9s infinite' }}
                  className="absolute w-44 h-44 rounded-full border"
                />

                {/* Glassmorphic Royal Showcase Pod */}
                <div className={`relative w-52 h-52 rounded-[40px] bg-gradient-to-b ${currentTheme.cardGrad} border-2 border-amber-400/60 shadow-[0_25px_70px_rgba(0,0,0,0.85)] flex flex-col items-center justify-center p-4 group-hover:scale-105 transition-transform duration-300`}>
                  <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-300 to-transparent opacity-90" />
                  <PremiumGiftArtwork theme={themeKey} size={132} animated={true} />
                  <span className={`mt-1 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r ${currentTheme.badgeBg} text-white shadow-md`}>
                    {lang === 'bn' ? currentTheme.labelBn : currentTheme.labelEn}
                  </span>
                </div>
              </div>

              {/* Tap to Open CTA Button */}
              <div className="mt-6 text-center space-y-2">
                <div className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r ${currentTheme.badgeBg} text-white font-black text-sm shadow-[0_10px_30px_rgba(245,158,11,0.45)] border-t border-white/40 group-hover:scale-105 active:scale-95 transition-transform`}>
                  <Sparkles size={16} />
                  <span>{lang === 'bn' ? 'উপহারটি আনবক্স করতে ট্যাপ করুন' : 'Tap to Unbox Your Gift'}</span>
                  <Sparkles size={16} />
                </div>
                <p className="text-[11px] text-white/60 font-medium block">
                  {lang === 'bn' ? 'টাচ করলেই ম্যাজিকের মতো উপহার খুলে যাবে ✨' : 'Tap anywhere to reveal your surprise ✨'}
                </p>
              </div>
            </div>
          ) : (
            /* 2. UNBOXED 3D LUXURY GIFT REVEAL CARD */
            <div 
              style={{ animation: 'tpCardReveal3D 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
              className={`relative w-full max-w-[360px] p-5 sm:p-6 rounded-[32px] shadow-[0_25px_70px_rgba(0,0,0,0.85)] border-2 text-center space-y-4 overflow-hidden ${
                darkMode 
                  ? `bg-gradient-to-b ${currentTheme.cardGrad} border-amber-400/60 text-white` 
                  : 'bg-gradient-to-b from-[#FFFDF9] via-white to-[#FEF9EE] border-amber-400/90 text-slate-900'
              }`}
            >
              {/* Top Shimmer Line */}
              <div className="absolute inset-x-8 top-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />

              {/* Floating 3D Gift Emblem at Top Center */}
              <div className="relative flex flex-col items-center justify-center pt-1">
                <div className="relative">
                  <PremiumGiftArtwork theme={themeKey} size={86} animated={true} />
                </div>
                <span className={`mt-1 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r ${currentTheme.badgeBg} text-white shadow-sm`}>
                  {lang === 'bn' ? currentTheme.labelBn : currentTheme.labelEn}
                </span>
                <p className="text-xs font-bold text-amber-600 dark:text-amber-300 mt-1.5">
                  {currentTheme.titleBn}
                </p>
              </div>

              {/* Huge Sparkling Gift Amount */}
              <div className="py-2.5 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-0.5">
                <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-300 block uppercase tracking-widest">
                  {lang === 'bn' ? 'উপহারের পরিমাণ' : 'GIFT AMOUNT'}
                </span>
                <div className="text-3xl sm:text-4xl font-black font-mono tracking-tight text-emerald-500 dark:text-emerald-400 drop-shadow-xs">
                  +৳{amountFormatted} <span className="text-sm font-extrabold font-sans">BDT</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-300/80 block">
                  {lang === 'bn' ? 'সরাসরি আপনার মেইন ব্যালেন্সে যুক্ত হয়েছে ✓' : 'Added directly to your main balance ✓'}
                </span>
              </div>

              {/* Sender Profile Card */}
              <div className={`flex items-center gap-3 p-3 rounded-2xl border text-left ${
                darkMode ? 'bg-black/30 border-white/15' : 'bg-amber-50/70 border-amber-200/80'
              }`}>
                <div className="relative shrink-0 flex items-center justify-center">
                  {isSenderBoss ? (
                    <div className="relative flex items-center justify-center w-11 h-11">
                      <UserAvatarBox
                        userId={transfer.senderId}
                        photoUrl={transfer.senderPhotoUrl}
                        name={senderName}
                        sizeClass="w-11 h-11 rounded-full text-base shadow-xs overflow-hidden"
                      />
                      <img
                        src={marufFrameImg}
                        alt="Crown Frame"
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68px] h-[68px] max-w-none pointer-events-none z-20"
                      />
                    </div>
                  ) : (
                    <UserAvatarBox
                      userId={transfer.senderId}
                      photoUrl={transfer.senderPhotoUrl}
                      name={senderName}
                      sizeClass="w-11 h-11 rounded-full text-base shadow-sm"
                    />
                  )}
                </div>
                <div className={`min-w-0 flex-1 leading-tight ${isSenderBoss ? 'pl-2.5' : ''}`}>
                  <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block">
                    {lang === 'bn' ? 'উপহার পাঠিয়েছেন' : 'Gift Sent By'}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5 flex-nowrap">
                    <span className="font-black text-sm truncate">
                      {senderName}
                    </span>
                    <span className="text-[9.5px] font-mono font-black px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30 shrink-0">
                      {senderMbsId}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sender's Special Note */}
              {commentText && (
                <div className={`p-3.5 rounded-2xl border text-left relative ${
                  darkMode 
                    ? 'bg-white/5 border-amber-400/30 text-amber-100' 
                    : 'bg-white border-amber-200 text-slate-800 shadow-2xs'
                }`}>
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-500 mb-1 flex items-center gap-1">
                    <Sparkles size={11} />
                    <span>{lang === 'bn' ? 'প্রেরকের শুভেচ্ছা বার্তা:' : 'Personal Message:'}</span>
                  </div>
                  <p className="font-serif italic font-bold text-sm leading-relaxed break-words">
                    "{commentText}"
                  </p>
                </div>
              )}

              {/* Claim 3D Button */}
              <button
                type="button"
                onClick={handleClaimAndClose}
                className={`w-full h-[48px] rounded-2xl bg-gradient-to-r ${currentTheme.badgeBg} text-white font-black text-sm shadow-[0_10px_25px_rgba(245,158,11,0.4)] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border-t border-white/35 border-b-[3px] border-black/30`}
              >
                <Sparkles size={16} />
                <span>{lang === 'bn' ? 'উপহার গ্রহণ করুন (Claim Gift)' : 'Claim Gift'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ==================================================================== */
        /* CASE B: STANDARD DIRECT TRANSFER (রেগুলার মানি রিসিভড)                */
        /* ==================================================================== */
        <div 
          onClick={e => e.stopPropagation()} 
          className={`relative w-full max-w-[355px] p-6 rounded-[32px] shadow-2xl border text-center space-y-4 animate-in zoom-in-95 duration-300 overflow-hidden cursor-default ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
          }`}
        >
          {/* Ambient Emerald Celebration Glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-32 rounded-full bg-emerald-500/20 blur-2xl pointer-events-none" />

          {/* Animated Celebration Emblem */}
          <LuxurySuccessEmblem badgeText={lang === 'bn' ? 'টাকা পেয়েছেন • MONEY RECEIVED' : 'MONEY RECEIVED'} />

          {/* Title & Amount */}
          <div className="relative z-10 space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight">
              {lang === 'bn' ? 'অভিনন্দন! আপনি টাকা পেয়েছেন 🎉' : 'Money Received! 🎉'}
            </h3>
            <div className="text-3xl font-black font-mono tracking-tight text-emerald-600 dark:text-emerald-400 drop-shadow-2xs">
              +৳{amountFormatted} <span className="text-sm font-extrabold">BDT</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'টাকাটি সরাসরি আপনার অ্যাপ ব্যালেন্সে যোগ করা হয়েছে'
                : 'Instantly credited to your Trust Pay balance'}
            </p>
          </div>

          {/* Sender Profile Card */}
          <div className={`relative z-10 p-3.5 rounded-2xl border text-left space-y-2.5 ${
            darkMode
              ? 'bg-gradient-to-r from-slate-800/90 via-slate-800/70 to-emerald-950/30 border-slate-700/90'
              : 'bg-gradient-to-r from-emerald-50/70 via-teal-50/40 to-white border-emerald-200/80'
          }`}>
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
              <span>{lang === 'bn' ? 'প্রেরকের বিবরণ (Sent By)' : 'Sent By'}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[9.5px] font-black">
                ✓ P2P Direct
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <UserAvatarBox
                  userId={transfer.senderId}
                  avatarDataUrl={transfer.senderAvatarDataUrl}
                  photoUrl={transfer.senderPhotoUrl}
                  name={senderName}
                  sizeClass="w-12 h-12 rounded-2xl text-base"
                />
                <div className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] text-white font-bold">
                  ✓
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {senderName}
                </div>
                <div className="text-[11px] font-mono font-bold text-purple-600 dark:text-purple-400 truncate">
                  ID: {senderMbsId} {transfer.senderId ? `• UID: ${transfer.senderId}` : ''}
                </div>
              </div>
            </div>

            {/* Sender Note / Comment in sleek quote bubble */}
            {commentText && (
              <div className={`mt-2 p-2.5 rounded-xl border text-xs ${
                darkMode
                  ? 'bg-slate-900/80 border-slate-700/80 text-slate-200'
                  : 'bg-white/90 border-emerald-200/70 text-slate-700'
              }`}>
                <div className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-0.5">
                  💬 {lang === 'bn' ? 'প্রেরকের মন্তব্য (Note):' : 'Sender Note:'}
                </div>
                <p className="font-bold italic break-words leading-snug">
                  "{commentText}"
                </p>
              </div>
            )}
          </div>

          {/* Okay Button */}
          <button
            type="button"
            onClick={onDismiss}
            className="relative z-10 w-full h-[48px] rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 text-white font-black text-sm shadow-[0_8px_22px_rgba(16,185,129,0.35)] hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border-b-[3px] border-[#065f46]"
          >
            <CheckCircle2 size={17} />
            <span>{lang === 'bn' ? 'ঠিক আছে (Okay)' : 'Okay'}</span>
          </button>
        </div>
      )}
    </div>
  );
};


export function NetworkLogo({ id, networkId, size = 20, className = "w-5 h-5 shrink-0 rounded-full" }) {
    const netId = String(id || networkId || 'TON').toUpperCase();

    if (netId === 'TON') {
        return (
            <svg viewBox="0 0 56 56" width={size} height={size} className={className} fill="none">
                <circle cx="28" cy="28" r="28" fill="#0098EA"/>
                <path fill="#FFFFFF" d="M37.5603 15.6277H18.4386C14.9228 15.6277 12.6944 19.4202 14.4632 22.4861L26.2644 42.9409C27.0345 44.2765 28.9644 44.2765 29.7345 42.9409L41.5381 22.4861C43.3045 19.4251 41.0761 15.6277 37.5627 15.6277H37.5603ZM26.2548 36.8068L23.6847 31.8327L17.4833 20.7414C17.0742 20.0315 17.5795 19.1218 18.4362 19.1218H26.2524V36.8092L26.2548 36.8068ZM38.5108 20.739L32.3118 31.8351L29.7417 36.8068V19.1194H37.5579C38.4146 19.1194 38.9199 20.0291 38.5108 20.739Z"/>
            </svg>
        );
    }

    if (netId === 'GRAM') {
        return (
            <svg viewBox="0 0 56 56" width={size} height={size} className={className} fill="none">
                <circle cx="28" cy="28" r="28" fill="#1E2026"/>
                <circle cx="28" cy="28" r="27.2" stroke="white" strokeOpacity="0.16" strokeWidth="1.2"/>
                <path fill="#FFFFFF" d="M37.5603 15.6277H18.4386C14.9228 15.6277 12.6944 19.4202 14.4632 22.4861L26.2644 42.9409C27.0345 44.2765 28.9644 44.2765 29.7345 42.9409L41.5381 22.4861C43.3045 19.4251 41.0761 15.6277 37.5627 15.6277H37.5603ZM26.2548 36.8068L23.6847 31.8327L17.4833 20.7414C17.0742 20.0315 17.5795 19.1218 18.4362 19.1218H26.2524V36.8092L26.2548 36.8068ZM38.5108 20.739L32.3118 31.8351L29.7417 36.8068V19.1194H37.5579C38.4146 19.1194 38.9199 20.0291 38.5108 20.739Z"/>
            </svg>
        );
    }

    if (netId === 'USDT') {
        return (
            <svg viewBox="0 0 32 32" width={size} height={size} className={className} fill="none">
                <circle cx="16" cy="16" r="16" fill="#26A17B" />
                <path fill="#FFFFFF" d="M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117"/>
            </svg>
        );
    }

    if (netId === 'BEP20' || netId === 'BSC' || netId === 'BNB') {
        return (
            <svg viewBox="0 0 56 56" width={size} height={size} className={className} fill="none">
                <circle cx="28" cy="28" r="28" fill="#F0B90B"/>
                <g fill="#FFFFFF">
                    <path d="M21.48 24.64L28 18.12L34.52 24.64L38.32 20.84L28 10.52L17.68 20.84L21.48 24.64Z"/>
                    <path d="M13.88 28L17.68 24.2L21.48 28L17.68 31.8L13.88 28Z"/>
                    <path d="M21.48 31.36L28 37.88L34.52 31.36L38.32 35.16L28 45.48L17.68 35.16L21.48 31.36Z"/>
                    <path d="M34.52 28L38.32 24.2L42.12 28L38.32 31.8L34.52 28Z"/>
                    <path d="M31.86 28L28 24.14L24.14 28L28 31.86L31.86 28Z"/>
                </g>
            </svg>
        );
    }

    if (netId === 'ARBITRUM' || netId === 'ARB' || netId === 'ARBITRUM ONE') {
        return (
            <svg viewBox="0 0 32 32" fill="none" width={size} height={size} className={className}>
                <circle cx="16" cy="16" r="16" fill="#213147"/>
                <path d="M16.0039 19.7661L19.6819 25.5391L23.0799 23.5691L18.2499 15.9561L16.0039 19.7661ZM26.1739 21.2541L26.1719 19.6771L20.8929 11.4551L18.9329 14.7781L24.0289 23.0181L25.8729 21.9511C25.962 21.8785 26.0348 21.7881 26.0866 21.6856C26.1385 21.5831 26.1682 21.4708 26.1739 21.3561V21.2541Z" fill="#28A0F0"/>
                <path d="M4.05469 22.742L6.65569 24.241L15.3137 10.356L13.8447 10.318C12.5927 10.301 11.2447 10.626 10.6247 11.637L5.70869 19.257L4.05569 21.798V22.743L4.05469 22.742ZM20.3107 10.356L16.4387 10.37L7.67669 24.83L10.7387 26.593L11.5717 25.181L20.3107 10.357V10.356Z" fill="white"/>
                <path d="M27.8057 10.3359C27.7879 9.93631 27.6731 9.54701 27.4714 9.20156C27.2697 8.85611 26.987 8.56488 26.6477 8.35295L17.0197 2.81695C16.676 2.6481 16.2982 2.5603 15.9152 2.5603C15.5323 2.5603 15.1544 2.6481 14.8107 2.81695L5.44871 8.24095C4.98405 8.46357 4.60053 8.82577 4.35171 9.27695C4.17371 9.60195 4.07171 9.96195 4.05371 10.3319V21.7979L5.70671 19.2569L5.69371 10.4099C5.7014 10.2887 5.73589 10.1706 5.79468 10.0643C5.85347 9.95794 5.93511 9.86595 6.03371 9.79495L15.5487 4.28395C15.6617 4.22888 15.7856 4.19994 15.9113 4.19924C16.0369 4.19855 16.1611 4.22613 16.2747 4.27995L25.7777 9.74695C25.8881 9.81738 25.9801 9.91324 26.0458 10.0265C26.1116 10.1398 26.1493 10.2671 26.1557 10.3979V21.3579C26.1534 21.4715 26.1268 21.5832 26.0778 21.6856C26.0289 21.788 25.9586 21.8788 25.8717 21.9519L24.0297 23.0199L23.0797 23.5709L19.6817 25.5409L16.2357 27.5369C16.0455 27.6041 15.8373 27.6002 15.6497 27.5259L11.5727 25.1809L10.7397 26.5929L14.4037 28.7029L14.7207 28.8829C14.8587 28.9579 14.9517 29.0109 14.9847 29.0269C15.2917 29.1609 15.6227 29.2289 15.9577 29.2269C16.2647 29.2269 16.5677 29.1699 16.8547 29.0569L26.8627 23.2619C27.1449 23.0422 27.3755 22.7633 27.5384 22.4449C27.7013 22.1266 27.7926 21.7764 27.8057 21.4189V10.3359Z" fill="#96BEDC"/>
            </svg>
        );
    }

    if (netId === 'TRC20' || netId === 'TRON' || netId === 'TRX') {
        return (
            <svg viewBox="0 0 56 56" fill="none" width={size} height={size} className={className}>
                <circle cx="28" cy="28" r="28" fill="#FF0013"/>
                <path d="M40.7 19.3L14.2 14.5L25.6 43.2L44.2 23.6L40.7 19.3ZM38.6 21.1L40.9 23.8L30.2 25.8L38.6 21.1ZM27.9 24.8L18.4 17.6L36.5 20.8L27.9 24.8ZM27.2 26.8L17.5 19.4L25.4 38.6L27.2 26.8ZM29.1 27.7L40.2 25.7L27.2 39.3L29.1 27.7Z" fill="#FFFFFF"/>
            </svg>
        );
    }

    if (netId === 'POLYGON' || netId === 'MATIC' || netId === 'POS') {
        return (
            <svg viewBox="0 0 56 56" fill="none" width={size} height={size} className={className}>
                <circle cx="28" cy="28" r="28" fill="#8247E5"/>
                <path d="M36.8 22.4C36.1 22 35.2 22 34.5 22.4L29.2 25.5L25.6 27.5L20.3 30.6C19.6 31 18.7 31 18 30.6L13.9 28.2C13.2 27.8 12.8 27.1 12.8 26.2V21.5C12.8 20.7 13.2 19.9 13.9 19.5L18 17.1C18.7 16.7 19.6 16.7 20.3 17.1L24.4 19.5C25.1 19.9 25.5 20.7 25.5 21.5V24.6L29.1 22.5V19.4C29.1 18.6 28.7 17.8 28 17.4L20.4 13C19.7 12.6 18.8 12.6 18.1 13L10.3 17.5C9.6 17.9 9.2 18.7 9.2 19.5V28.4C9.2 29.2 9.6 30 10.3 30.4L18 34.8C18.7 35.2 19.6 35.2 20.3 34.8L25.6 31.8L29.2 29.7L34.5 26.7C35.2 26.3 36.1 26.3 36.8 26.7L40.9 29.1C41.6 29.5 42 30.2 42 31.1V35.8C42 36.6 41.6 37.4 40.9 37.8L36.8 40.2C36.1 40.6 35.2 40.6 34.5 40.2L30.4 37.8C29.7 37.4 29.3 36.6 29.3 35.8V32.7L25.7 34.8V37.9C25.7 38.7 26.1 39.5 26.8 39.9L34.5 44.3C35.2 44.7 36.1 44.7 36.8 44.3L44.5 39.9C45.2 39.5 45.6 38.7 45.6 37.9V28.9C45.6 28.1 45.2 27.3 44.5 26.9L36.8 22.4Z" fill="#FFFFFF"/>
            </svg>
        );
    }

    if (netId === 'ERC20' || netId === 'ETH' || netId === 'ETHEREUM') {
        return (
            <svg viewBox="0 0 56 56" fill="none" width={size} height={size} className={className}>
                <circle cx="28" cy="28" r="28" fill="#627EEA"/>
                <path d="M28 10L27.7 10.9V32.8L28 33.1L38.2 27.1L28 10Z" fill="#FFFFFF" fillOpacity="0.85"/>
                <path d="M28 10L17.8 27.1L28 33.1V22.4V10Z" fill="#FFFFFF"/>
                <path d="M28 35L27.8 35.2V43.1L28 43.6L38.2 29.1L28 35Z" fill="#FFFFFF" fillOpacity="0.85"/>
                <path d="M28 43.6V35L17.8 29.1L28 43.6Z" fill="#FFFFFF"/>
                <path d="M28 33.1L38.2 27.1L28 22.4V33.1Z" fill="#FFFFFF" fillOpacity="0.5"/>
                <path d="M17.8 27.1L28 33.1V22.4L17.8 27.1Z" fill="#FFFFFF" fillOpacity="0.75"/>
            </svg>
        );
    }

    if (netId === 'SOL' || netId === 'SOLANA') {
        return (
            <svg viewBox="0 0 56 56" fill="none" width={size} height={size} className={className}>
                <circle cx="28" cy="28" r="28" fill="#0B0E14"/>
                <defs>
                    <linearGradient id="solNetGrad" x1="14" y1="40" x2="42" y2="16" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#9945FF"/>
                        <stop offset="50%" stopColor="#14F195"/>
                        <stop offset="100%" stopColor="#00C2FF"/>
                    </linearGradient>
                </defs>
                <path d="M18.3 34.8C18.6 34.5 19 34.3 19.5 34.3H41.3C42.1 34.3 42.5 35.2 41.9 35.8L37.7 40C37.4 40.3 37 40.5 36.5 40.5H14.7C13.9 40.5 13.5 39.6 14.1 39L18.3 34.8ZM18.3 16C18.6 15.7 19 15.5 19.5 15.5H41.3C42.1 15.5 42.5 16.4 41.9 17L37.7 21.2C37.4 21.5 37 21.7 36.5 21.7H14.7C13.9 21.7 13.5 20.8 14.1 20.2L18.3 16ZM37.7 25.3C37.4 25 37 24.8 36.5 24.8H14.7C13.9 24.8 13.5 25.7 14.1 26.3L18.3 30.5C18.6 30.8 19 31 19.5 31H41.3C42.1 31 42.5 30.1 41.9 29.5L37.7 25.3Z" fill="url(#solNetGrad)"/>
            </svg>
        );
    }

    return (
        <img 
            src={`${import.meta.env.BASE_URL}${netId.toLowerCase()}.svg`} 
            alt={netId} 
            className={className} 
            onError={(e) => {
                e.target.style.display = 'none';
            }}
        />
    );
}

const getPaymentLogo = (method) => {
  if (method === 'bKash') return `${import.meta.env.BASE_URL}bkash.png`;
  return `${import.meta.env.BASE_URL}nagad.png`;
};

const AbstractWalletIcon = () => (
    <svg viewBox="0 0 64 64" className="w-16 h-16 opacity-10">
      <rect x="8" y="16" width="48" height="32" rx="6" fill="#4F46E5" />
      <path d="M8 28h48v20a6 6 0 01-6 6H14a6 6 0 01-6-6V28z" fill="#4338CA" />
      <circle cx="44" cy="32" r="4" fill="#6366F1" />
      <rect x="8" y="24" width="48" height="4" fill="#312E81" opacity="0.3" />
    </svg>
);

function TonConnectStyles() {
    useEffect(() => {
        const injectStyles = () => {
            const tcRoot = document.getElementById('tc-widget-root');
            if (tcRoot && tcRoot.shadowRoot) {
                const styleId = 'custom-tc-styles';
                if (!tcRoot.shadowRoot.getElementById(styleId)) {
                    const style = document.createElement('style');
                    style.id = styleId;
                    style.textContent = `
                        /* Target TonConnect Toasts */
                        div[data-tc-toast], 
                        [class*="toast-"], 
                        [class*="Toast-"],
                        [class*="notification"] {
                            position: fixed !important;
                            top: 90px !important;
                            left: 50% !important;
                            transform: translateX(-50%) !important;
                            right: auto !important;
                            bottom: auto !important;
                            margin: 0 !important;
                            z-index: 99999 !important;
                            width: max-content !important;
                            max-width: 90vw !important;
                        }
                    `;
                    tcRoot.shadowRoot.appendChild(style);
                }
            }
        };

        const observer = new MutationObserver(() => {
            injectStyles();
        });

        observer.observe(document.body, { childList: true, subtree: true });
        injectStyles(); // initial try

        // Setup interval to catch shadowRoot creation if delayed
        const interval = setInterval(injectStyles, 500);

        return () => {
            observer.disconnect();
            clearInterval(interval);
        };
    }, []);

    return null;
}

const translations = {
  bn: {
    appName: 'Trust Pay',
    welcome: 'স্বাগতম',
    totalBalance: 'মোট ব্যালেন্স',
    balanceSub: 'উইথড্র ও ক্রিপ্টো কেনায় ব্যবহারযোগ্য',
    addMoney: 'অ্যাড মানি',
    buyCrypto: 'ক্রিপ্টো কিনুন',
    buyCryptoSub: 'ইনস্ট্যান্ট সেন্ড',
    sellCrypto: 'ক্রিপ্টো বিক্রি',
    sellCryptoSub: 'ইনস্ট্যান্ট সোয়াপ',
    chartTitle: 'USDT/TK লাইভ চার্ট',
    home: 'হোম',
    sell: 'সেল',
    profile: 'প্রোফাইল',
    claim: 'ফ্রি ক্লেইম',
    availableBal: 'অ্যাভেইলেবল ব্যালেন্স',
    userId: 'ইউজার আইডি',
    withdrawBalance: 'টাকা তুলুন (WITHDRAW)',
    transactionHistory: 'ট্রানজেকশন হিস্ট্রি',
    transactionHistorySub: 'সব ক্রয়, বিক্রয় ও উত্তোলনের বিবরণ',
    customerSupport: 'সাপোর্ট ও সাহায্য',
    customerSupportSub: 'সরাসরি অ্যাডমিন টিমের সাথে কথা বলুন',
    languageSetting: 'ভাষা পরিবর্তন (Language)',
    currentLang: 'বাংলা',
    selectCrypto: 'ক্রিপ্টো নির্বাচন করুন',
    bdtSpend: 'টাকার পরিমাণ (BDT)',
    youWillReceive: 'আপনি পাবেন',
    receiveAddress: 'রিসিভ অ্যাড্রেস (ওয়ালেট)',
    confirmBuy: 'ক্রয় নিশ্চিত করুন',
    insufficientBal: 'অপর্যাপ্ত ব্যালেন্স!',
    sendTrx: 'টাকা পাঠিয়ে TrxID সাবমিট করুন',
    adminNumber: 'অ্যাডমিন নাম্বার',
    verifyAddMoney: 'ভেরিফাই ও অ্যাড মানি',
    depositAmount: 'জমার পরিমাণ (BDT)',
    selectMethod: 'পেমেন্ট মেথড সিলেক্ট করুন',
    instantCreditNote: 'টাকা পাঠানোর সাথে সাথে TrxID অটো-ভেরিফাই হবে এবং ইন-অ্যাপ ব্যালেন্সে যুক্ত হবে।',
    continuePayment: 'পরবর্তী ধাপ (পেমেন্ট)',
    inProgress: 'প্রক্রিয়াধীন',
    completed: 'সফল',
    withdrawFunds: 'টাকা উত্তোলন করুন',
    fee: 'সেন্ড মানি ফি',
    youReceive: 'আপনি পাবেন',
    withdrawNote: 'উইথড্র রিকোয়েস্ট সাধারণত ১ থেকে ২ ঘণ্টার মধ্যে এবং সর্বোচ্চ ২৪ ঘণ্টার মধ্যে সম্পন্ন হয়।',
    loading: 'লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...',
    howToUse: 'বটটি যেভাবে ব্যবহার করবেন',
    step1Title: 'টাকা আয় করুন:',
    step1Desc: 'বটটি চালু রাখুন এবং ব্যালেন্সে টাকা যুক্ত বা লেনদেন করে পয়েন্ট ও ক্যাশ আয় করুন।',
    step2Title: 'ওয়ালেট যুক্ত করুন:',
    step2Desc: 'উইথড্র এবং স্বয়ংক্রিয় লেনদেনের জন্য নিরাপদে আপনার TON ওয়ালেট কানেক্ট করুন।',
    step3Title: 'উত্তোলন করুন:',
    step3Desc: 'আপনার অর্জিত ব্যালেন্স সরাসরি বিকাশ/নগদে অথবা ক্রিপ্টোতে তুলে নিন।'
  },
  en: {
    appName: 'Trust Pay',
    welcome: 'Welcome back',
    totalBalance: 'Total Balance',
    balanceSub: 'Available for withdrawal & crypto purchase',
    addMoney: 'Add Money',
    buyCrypto: 'Buy Crypto',
    buyCryptoSub: 'Instant Send',
    sellCrypto: 'Sell Crypto',
    sellCryptoSub: 'Instant Swap',
    chartTitle: 'USDT/TK Live Chart',
    home: 'HOME',
    sell: 'SELL',
    profile: 'PROFILE',
    claim: 'CLAIM',
    availableBal: 'Available Balance',
    userId: 'User ID',
    withdrawBalance: 'WITHDRAW BALANCE',
    transactionHistory: 'Transaction History',
    transactionHistorySub: 'All buys, sells & withdrawals',
    customerSupport: 'Customer Support',
    customerSupportSub: 'Direct message to admin team',
    languageSetting: 'Language / ভাষা',
    currentLang: 'English',
    selectCrypto: 'Select Crypto Asset',
    bdtSpend: 'BDT Amount to Spend',
    youWillReceive: 'You Will Receive',
    receiveAddress: 'Receive Address (TON Wallet)',
    confirmBuy: 'CONFIRM & BUY',
    insufficientBal: 'Insufficient Balance!',
    sendTrx: 'Send Money & Submit TrxID',
    adminNumber: 'Admin Number',
    verifyAddMoney: 'VERIFY & ADD MONEY',
    depositAmount: 'Deposit Amount (BDT)',
    selectMethod: 'Select Payment Method',
    instantCreditNote: 'Payment is auto-verified via SMS and credited to your balance instantly.',
    continuePayment: 'CONTINUE TO PAYMENT',
    inProgress: 'In Progress',
    completed: 'Completed',
    withdrawFunds: 'WITHDRAW FUNDS',
    fee: 'Send Money Fee',
    youReceive: 'You will receive',
    withdrawNote: 'Withdrawals usually take 1 to 2 hours or up to 24 hours to process.',
    loading: 'Loading, please wait...',
    howToUse: 'How to use this bot',
    step1Title: 'Earn TK:',
    step1Desc: 'Start the bot and keep it active to accumulate TK points and earnings.',
    step2Title: 'Connect Wallet:',
    step2Desc: 'Link your TON wallet securely to enable withdrawals and swaps.',
    step3Title: 'Withdraw:',
    step3Desc: 'Convert your earned TK balance to USDT or BDT directly to your account.'
  }
};

function ConnectedWalletModal({ isOpen, onClose, userTonAddress, onDisconnect, lang = 'en', darkMode = false }) {
  const [copied, setCopied] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  if (!isOpen || !userTonAddress) return null;

  const isDark = darkMode || (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));
  const firstChars = userTonAddress.slice(0, 6);
  const lastChars = userTonAddress.slice(-6);

  const handleCopy = () => {
    if (!userTonAddress) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(userTonAddress);
    }
    playAppSound('tap');
    setCopied(true);
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDisconnectClick = async () => {
    setIsDisconnecting(true);
    try {
      if (onDisconnect) {
        await onDisconnect();
      }
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      }
      onClose();
    } catch (err) {
      console.error('Disconnect error:', err);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const modalNode = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[348px] rounded-[30px] p-5 text-center border animate-in zoom-in-95 duration-200 overflow-hidden ${
          isDark
            ? 'bg-[#0D1322] border-violet-400/25 text-white shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)]'
            : 'bg-white border-violet-200/85 text-slate-900 shadow-[0_24px_60px_-14px_rgba(109,40,217,0.28)]'
        }`}
      >
        {/* Top Luminous Royal Violet -> Fuchsia Hairline Bar */}
        <div
          className="absolute top-0 left-0 right-0 h-[3.5px]"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />

        {/* Top Close Icon Orb */}
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center border transition-all active:scale-90 z-10 cursor-pointer ${
            isDark
              ? 'bg-white/[0.06] border-white/[0.1] text-slate-300 hover:bg-white/[0.12]'
              : 'bg-violet-50/80 border-violet-200/70 text-slate-600 hover:bg-violet-100'
          }`}
        >
          <X size={15} />
        </button>

        {/* Sculpted Floating Trust Pay Emblem with Violet-Fuchsia Halo Ring */}
        <div className="relative w-[68px] h-[68px] mx-auto mt-1 mb-3 flex items-center justify-center">
          <div
            className="w-[62px] h-[62px] rounded-full p-[2px] shadow-[0_12px_26px_-8px_rgba(139,92,246,0.55)]"
            style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
          >
            <div className={`w-full h-full rounded-full flex items-center justify-center p-2.5 ${
              isDark ? 'bg-[#121A30]' : 'bg-white'
            }`}>
              <img src={brandLogo} alt="Trust Pay" className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(124,58,237,0.35)]" />
            </div>
          </div>
          <span className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-500 border-2 flex items-center justify-center text-white shadow-sm ${
            isDark ? 'border-[#0D1322]' : 'border-white'
          }`}>
            <Check size={11} strokeWidth={3} />
          </span>
        </div>

        {/* Live Status Pill */}
        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider mb-2 ${
          isDark
            ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
            : 'bg-emerald-50 border-emerald-200/90 text-emerald-700'
        }`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>{lang === 'bn' ? 'ওয়ালেট সংযুক্ত' : 'WALLET CONNECTED'}</span>
        </div>

        <h3 className={`text-[18px] font-black tracking-tight leading-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
          {lang === 'bn' ? 'কানেক্টেড TON ওয়ালেট' : 'Connected TON Wallet'}
        </h3>
        <p className={`text-[11.5px] font-medium mt-1 mb-4 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {lang === 'bn' ? 'আপনার TON ওয়ালেটটি নিরাপদে Trust Pay-এর সাথে যুক্ত আছে' : 'Your TON wallet is securely linked with Trust Pay'}
        </p>

        {/* Contained Luxury Address Panel (Zero Overflow Guarantee!) */}
        <div className={`rounded-[22px] p-3.5 border mb-4 text-left space-y-2.5 overflow-hidden ${
          isDark
            ? 'bg-[#121A30]/95 border-violet-400/20'
            : 'bg-violet-50/45 border-violet-200/80'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-extrabold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'ওয়ালেট অ্যাড্রেস' : 'Wallet Address'}
            </span>
            <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 border ${
              isDark
                ? 'bg-violet-500/18 border-violet-400/30 text-violet-200'
                : 'bg-white border-violet-200/90 text-[#6D28D9]'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-[#0098EA]" />
              TON Mainnet
            </span>
          </div>

          {/* Perfectly Fitted Truncated Address + Contained Copy Pill */}
          <div className={`rounded-2xl px-2.5 py-2 border flex items-center justify-between gap-2 overflow-hidden ${
            isDark
              ? 'bg-[#0B1020] border-white/[0.08]'
              : 'bg-white border-violet-200/80 shadow-2xs'
          }`}>
            <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden font-mono text-[12px] font-black tracking-tight">
              <span className={`px-1.5 py-0.5 rounded-lg truncate ${
                isDark ? 'bg-violet-500/18 text-violet-200' : 'bg-violet-50 text-[#6D28D9]'
              }`}>
                {firstChars}
              </span>
              <span className="text-slate-400/70 text-[11px] shrink-0">•••</span>
              <span className={`px-1.5 py-0.5 rounded-lg truncate ${
                isDark ? 'bg-fuchsia-500/18 text-fuchsia-200' : 'bg-fuchsia-50 text-fuchsia-700'
              }`}>
                {lastChars}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              style={!copied ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
              className={`shrink-0 h-8 px-3 rounded-full transition-all active:scale-92 flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap cursor-pointer ${
                copied
                  ? 'bg-emerald-500 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.55)]'
                  : 'text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)]'
              }`}
              title={lang === 'bn' ? 'সম্পূর্ণ অ্যাড্রেস কপি করুন' : 'Copy address'}
            >
              {copied ? (
                <>
                  <Check size={12.5} strokeWidth={2.8} />
                  <span>{lang === 'bn' ? 'কপিড' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy size={12} strokeWidth={2.4} />
                  <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>

          {/* Full Address Details (Tap to Copy) */}
          <button
            type="button"
            onClick={handleCopy}
            className={`w-full text-left rounded-xl px-2.5 py-2 border transition cursor-pointer ${
              isDark
                ? 'bg-white/[0.03] border-white/[0.06] hover:border-violet-400/30'
                : 'bg-white/80 border-violet-100 hover:border-violet-300'
            }`}
          >
            <p className={`text-[9px] font-extrabold uppercase tracking-wider mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
              {lang === 'bn' ? 'সম্পূর্ণ অ্যাড্রেস (ট্যাপ করে কপি করুন)' : 'Full Address (Tap to copy)'}
            </p>
            <p className={`text-[10.5px] font-mono break-all leading-snug ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {userTonAddress}
            </p>
          </button>
        </div>

        {/* Sculpted Full-Pill Disconnect Button */}
        <button
          type="button"
          onClick={handleDisconnectClick}
          disabled={isDisconnecting}
          className={`w-full h-11 px-4 rounded-full border font-extrabold text-[12.5px] flex items-center justify-center gap-2 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'bg-rose-500/14 border-rose-500/35 text-rose-300 hover:bg-rose-500/22'
              : 'bg-rose-50 border-rose-200/90 text-rose-600 hover:bg-rose-100/80'
          }`}
        >
          {isDisconnecting ? (
            <>
              <Loader2 size={15} className="animate-spin text-rose-500" />
              <span>{lang === 'bn' ? 'ডিসকানেক্ট হচ্ছে...' : 'Disconnecting...'}</span>
            </>
          ) : (
            <>
              <LogOut size={15} strokeWidth={2.4} />
              <span>{lang === 'bn' ? 'ওয়ালেট ডিসকানেক্ট করুন' : 'Disconnect Wallet'}</span>
            </>
          )}
        </button>

        {/* Clean Close Link */}
        <button
          type="button"
          onClick={onClose}
          className={`w-full mt-2.5 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
            isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'
          }`}
        >
          {lang === 'bn' ? 'ফিরে যান' : 'Close'}
        </button>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

function HeaderWalletButton({ lang = 'en', setIsModalOpen, user, variant = 'default', darkMode = false }) {
  const isGlass = variant === 'glass';
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();
  const [showWalletModal, setShowWalletModal] = useState(false);

  useEffect(() => {
    if (userTonAddress && user?.id) {
      syncUserProfile({
        userId: user.id,
        first_name: user.first_name,
        username: user.username,
        tonAddress: userTonAddress,
      }).catch(() => {});
    }
  }, [userTonAddress, user?.id]);

  const handleDisconnect = async () => {
    if (tonConnectUI) {
      await tonConnectUI.disconnect();
    }
  };

  const handleOpenModal = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowWalletModal(true);
    if (setIsModalOpen) setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setShowWalletModal(false);
    if (setIsModalOpen) setIsModalOpen(false);
  };

  if (userTonAddress) {
    return (
      <>
        <button 
          type="button"
          onClick={handleOpenModal}
          className={isGlass ? "flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-md active:scale-95 transition-all cursor-pointer" : "flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 shadow-sm active:scale-95 transition-all cursor-pointer"}
          title={userTonAddress}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-[12px] font-extrabold tracking-tight">Connected</span>
        </button>

        <ConnectedWalletModal
          isOpen={showWalletModal}
          onClose={handleCloseModal}
          userTonAddress={userTonAddress}
          onDisconnect={handleDisconnect}
          lang={lang}
          darkMode={darkMode}
        />
      </>
    );
  }

  return (
    <button 
      type="button"
      onClick={() => tonConnectUI.openModal()}
      className={isGlass ? "flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-md active:scale-95 transition-all cursor-pointer" : "flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0098ea] hover:bg-[#0088d1] text-white shadow-sm shadow-[#0098ea]/20 active:scale-95 transition-all cursor-pointer"}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0">
        <path d="M12 2L3 7L12 12L21 7L12 12Z" fill="currentColor"/>
        <path d="M3 17L12 22L21 17L12 12L3 17Z" fill="currentColor" fillOpacity="0.8"/>
      </svg>
      <span className="text-[12px] font-extrabold tracking-tight">Connect</span>
    </button>
  );
}

const GUEST_ID = 123456789;

function resolveTelegramUser() {
  try {
    // 0. Persist cryptographic Telegram WebApp initData whenever available
    const rawInit = window.Telegram?.WebApp?.initData || WebApp?.initData || '';
    if (rawInit) {
      try {
        sessionStorage.setItem('tp_verified_init_data', rawInit);
        localStorage.setItem('tp_verified_init_data', rawInit);
      } catch (_) {}
    }

    // 1. Direct candidates from Telegram WebApp SDK
    const candidates = [
      window.Telegram?.WebApp?.initDataUnsafe?.user,
      WebApp?.initDataUnsafe?.user
    ];
    for (const c of candidates) {
      if (c && c.id && Number(c.id) !== GUEST_ID) {
        try {
          sessionStorage.setItem('tp_verified_tg_user', JSON.stringify(c));
          localStorage.setItem('tp_verified_tg_user', JSON.stringify(c));
          localStorage.setItem('tp_active_uid', String(c.id));
        } catch (_) {}
        return c;
      }
    }

    // 2. Parse raw Telegram WebApp initData string
    if (rawInit) {
      try {
        const initParams = new URLSearchParams(rawInit);
        const userJson = initParams.get('user');
        if (userJson) {
          const parsed = JSON.parse(userJson);
          if (parsed && parsed.id && Number(parsed.id) !== GUEST_ID) {
            sessionStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
            localStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
            localStorage.setItem('tp_active_uid', String(parsed.id));
            return parsed;
          }
        }
      } catch (_) {}
    }

    // 3. Parse URL hash / search params for signed tgWebAppData only (never trust raw unsigned ?user= parameter)
    const rawParams = [window.location.hash.slice(1), window.location.search.slice(1)];
    for (const raw of rawParams) {
      if (!raw) continue;
      try {
        const params = new URLSearchParams(raw);
        const tgData = params.get('tgWebAppData');
        if (tgData && tgData.includes('hash=')) {
          try {
            sessionStorage.setItem('tp_verified_init_data', tgData);
            localStorage.setItem('tp_verified_init_data', tgData);
          } catch (_) {}
          const innerParams = new URLSearchParams(tgData);
          const userJson = innerParams.get('user');
          if (userJson) {
            const parsed = JSON.parse(userJson);
            if (parsed && parsed.id && Number(parsed.id) !== GUEST_ID) {
              sessionStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
              localStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
              localStorage.setItem('tp_active_uid', String(parsed.id));
              return parsed;
            }
          }
        }
      } catch (_) {}
    }

    // 4. Check Telegram's internal sessionStorage __telegram__initParams
    try {
      const tgInit = sessionStorage.getItem('__telegram__initParams');
      if (tgInit) {
        const parsedInit = JSON.parse(tgInit);
        if (parsedInit?.tgWebAppData) {
          try {
            sessionStorage.setItem('tp_verified_init_data', parsedInit.tgWebAppData);
            localStorage.setItem('tp_verified_init_data', parsedInit.tgWebAppData);
          } catch (_) {}
          const innerParams = new URLSearchParams(parsedInit.tgWebAppData);
          const userJson = innerParams.get('user');
          if (userJson) {
            const parsed = JSON.parse(userJson);
            if (parsed && parsed.id && Number(parsed.id) !== GUEST_ID) {
              sessionStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
              localStorage.setItem('tp_verified_tg_user', JSON.stringify(parsed));
              localStorage.setItem('tp_active_uid', String(parsed.id));
              return parsed;
            }
          }
        }
      }
    } catch (_) {}

    // 5. Fallback to previously verified Telegram user across WebView refreshes
    const cached = sessionStorage.getItem('tp_verified_tg_user') || localStorage.getItem('tp_verified_tg_user');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.id && Number(parsed.id) !== GUEST_ID) {
          return parsed;
        }
      } catch (_) {}
    }

    // 6. Fallback to active UID
    const activeUid = localStorage.getItem('tp_active_uid');
    if (activeUid && Number(activeUid) !== GUEST_ID && !isNaN(Number(activeUid))) {
      return { id: Number(activeUid), first_name: 'User', last_name: '', username: '' };
    }
  } catch (_) {}
  return { id: GUEST_ID, first_name: 'Guest', last_name: 'Account', username: '' };
}

const BannedSecurityScreen = ({ userId, reason, lang = 'en' }) => {
  const handleClose = () => {
    if (window.Telegram?.WebApp?.close) {
      window.Telegram.WebApp.close();
    } else {
      window.location.href = 'about:blank';
    }
  };

  return (
    <div className="fixed inset-0 z-[999999] bg-[#090b10] text-slate-100 flex flex-col justify-between p-6 select-none overflow-y-auto">
      {/* Background Cyber Red Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-96 h-96 bg-red-600/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-32 left-1/2 -translate-x-1/2 w-96 h-96 bg-rose-700/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 my-auto flex flex-col items-center text-center max-w-sm mx-auto space-y-5">
        {/* Pulsing Warning Badge Icon */}
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-red-500/20 to-rose-950/40 border border-red-500/30 flex items-center justify-center shadow-[0_0_50px_rgba(239,68,68,0.35)]">
            <AlertCircle size={52} className="text-red-500 animate-bounce" />
          </div>
          <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-red-600 text-white font-black text-[10px] tracking-widest uppercase rounded-full shadow-lg">
            BLOCKED
          </span>
        </div>

        {/* Headings */}
        <div className="space-y-1.5 pt-2">
          <h1 className="text-2xl font-black tracking-tight text-red-500 uppercase">
            {lang === 'bn' ? 'অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ' : 'Account Permanently Banned'}
          </h1>
          <p className="text-xs font-bold text-slate-400 tracking-wider uppercase">
            Trust Pay Cyber Fraud Investigation Unit
          </p>
        </div>

        {/* Investigation Details Card */}
        <div className="w-full bg-slate-900/90 border border-red-900/50 rounded-2xl p-4 text-left space-y-3 backdrop-blur-md shadow-2xl">
          <div className="flex items-center gap-2 border-b border-red-900/30 pb-2">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
            <span className="text-[11px] font-black tracking-widest text-red-400 uppercase">
              {lang === 'bn' ? 'তদন্ত রিপোর্ট ও ব্লকলিস্ট নোটিশ' : 'Security Audit Notice'}
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400 font-medium">User ID:</span>
              <span className="font-mono font-bold text-red-400">{userId || '8314973015'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400 font-medium">Status:</span>
              <span className="font-bold text-red-500 uppercase">Permanently Blacklisted</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400 font-medium">Device & IP:</span>
              <span className="font-bold text-slate-200">Hardware Locked</span>
            </div>
          </div>

          <div className="bg-red-950/40 border border-red-900/40 rounded-xl p-3 text-[11px] leading-relaxed text-red-300 font-medium">
            <span className="font-bold text-red-400">কারণ: </span>
            {reason || 'সাইবার ক্রাইম এবং জিরো-ব্যালেন্স ক্রিপ্টো ডিপোজিট প্রতারণা করার দায়ে আপনার অ্যাকাউন্ট ও ডিভাইস আজীবনের জন্য বহিষ্কার করা হয়েছে।'}
          </div>
        </div>

        {/* Legal Warning Notice */}
        <p className="text-[11px] text-slate-500 leading-normal max-w-xs">
          {lang === 'bn' 
            ? 'ডিজিটাল নিরাপত্তা আইনে আপনার সমস্ত ডিজিটাল ফুটপ্রিন্ট সাইবার ক্রাইম মনিটরিং সিস্টেমে তালিকাভুক্ত করা হয়েছে। এই প্ল্যাটফর্মে কোনো প্রবেশাধিকার নেই।' 
            : 'Your device fingerprint and IP have been logged under cyber crime regulations. Access to this platform is permanently revoked.'}
        </p>
      </div>

      {/* Exit Button */}
      <div className="relative z-10 w-full max-w-sm mx-auto pt-4">
        <button
          onClick={handleClose}
          type="button"
          className="w-full h-12 rounded-xl bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-sm tracking-wide shadow-[0_0_25px_rgba(239,68,68,0.4)] transition-all flex items-center justify-center gap-2"
        >
          <LogOut size={16} />
          <span>{lang === 'bn' ? 'অ্যাপ থেকে প্রস্থান করুন (Exit)' : 'Close & Exit'}</span>
        </button>
      </div>
    </div>
  );
};

const RestrictedNoticeScreen = ({ onBack, reason, restrictedUntil, lang = 'en', featureName = 'লেনদেন' }) => {
  return (
    <div className="animate-in fade-in zoom-in-95 duration-200 p-4 max-w-sm mx-auto text-center space-y-4 pt-8">
      <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-lg">
        <AlertCircle size={44} className="text-amber-500 animate-pulse" />
      </div>

      <div className="space-y-1">
        <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-full">
          ACCOUNT RESTRICTED
        </span>
        <h2 className="text-xl font-extrabold text-slate-900 pt-2">
          {lang === 'bn' ? `${featureName} সাময়িকভাবে স্থগিত` : `${featureName} is Restricted`}
        </h2>
      </div>

      <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 text-left space-y-2.5 text-xs">
        <p className="text-amber-900 leading-relaxed font-medium">
          {lang === 'bn' 
            ? 'নিরাপত্তা বা পলিসি সংক্রান্ত পর্যালোচনার কারণে আপনার অ্যাকাউন্টটি সাময়িকভাবে রেস্ট্রিক্ট করা রয়েছে। রেস্ট্রিকশন চলাকালীন কোনো ক্রিপ্টো ক্রয়, বিক্রয় বা উইথড্র করা সম্ভব নয়।' 
            : 'Your account is currently restricted. Withdrawals, buying and selling crypto are disabled during the restriction period.'}
        </p>

        {restrictedUntil && (
          <div className="flex justify-between py-1 border-t border-amber-200/60 text-slate-700 font-bold">
            <span>{lang === 'bn' ? 'মেয়াদ শেষ:' : 'Expires At:'}</span>
            <span className="text-amber-800">{new Date(restrictedUntil).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        )}

        {reason && (
          <div className="pt-1 text-[11px] text-amber-800 font-medium">
            <span className="font-bold">{lang === 'bn' ? 'কারণ: ' : 'Reason: '}</span>
            {reason}
          </div>
        )}
      </div>

      <div className="space-y-2 pt-2">
        <button
          onClick={onBack}
          type="button"
          className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
        >
          <ArrowLeft size={16} />
          <span>{lang === 'bn' ? 'হোমে ফিরে যান' : 'Back to Home'}</span>
        </button>

        <a
          href="https://t.me/maruff666"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-2"
        >
          <Headphones size={15} />
          <span>{lang === 'bn' ? 'সাপোর্টে যোগাযোগ করুন' : 'Contact Support'}</span>
        </a>
      </div>
    </div>
  );
};

// ---- Real-time Notification System Helpers ----
const transformTxToNotification = (tx, lang = 'en') => {
  const type = tx.type;
  const status = String(tx.status || 'pending').toLowerCase();
  const isRejected = status === 'rejected' || status === 'failed' || status === 'cancelled';
  const isCompleted = status === 'completed' || status === 'approved' || status === 'success';
  const ts = tx.timestamp?._seconds
    ? tx.timestamp._seconds * 1000
    : (typeof tx.timestamp === 'number'
      ? tx.timestamp
      : (tx.timestamp ? new Date(tx.timestamp).getTime() : Date.now()));

  let id = tx.id || `notif_${ts}_${Math.random()}`;
  let title = '';
  let body = '';
  let amount = '';
  let category = 'trade'; // 'withdraw' | 'deposit' | 'trade' | 'system'
  let variant = 'info'; // 'success' | 'warning' | 'error' | 'info'

  if (type === 'withdraw') {
    category = 'withdraw';
    const amt = tx.amount || 0;
    const rec = tx.receiveAmount || amt;
    const method = tx.method || 'bKash/Nagad';
    if (isCompleted) {
      variant = 'success';
      title = lang === 'bn' ? 'টাকা উত্তোলন সফল' : 'Withdrawal Approved';
      body = lang === 'bn'
        ? `আপনার ৳${amt} উত্তোলন সফল হয়েছে এবং ${method} একাউন্টে ৳${rec} পাঠানো হয়েছে।`
        : `Your ৳${amt} withdrawal was approved and ৳${rec} was sent to your ${method} account.`;
      amount = `-৳${amt}`;
    } else if (isRejected) {
      variant = 'error';
      title = lang === 'bn' ? 'উত্তোলন বাতিল ও রিফান্ড' : 'Withdrawal Refunded';
      body = lang === 'bn'
        ? `আপনার ৳${amt} উত্তোলন অনুরোধ বাতিল করে একাউন্ট ব্যালেন্সে রিফান্ড করা হয়েছে।${tx.rejectReason ? ` কারণ: ${tx.rejectReason}` : ''}`
        : `Your ৳${amt} withdrawal was rejected and refunded to balance.${tx.rejectReason ? ` Reason: ${tx.rejectReason}` : ''}`;
      amount = `+৳${amt}`;
    } else {
      variant = 'warning';
      title = lang === 'bn' ? 'উত্তোলন প্রক্রিয়াধীন' : 'Withdrawal Processing';
      body = lang === 'bn'
        ? `৳${amt} উত্তোলনের অনুরোধ গৃহীত হয়েছে। অ্যাডমিন পর্যালোচনা সম্পন্ন হলে ফান্ড জমা হবে।`
        : `Withdrawal request for ৳${amt} is being processed.`;
      amount = `-৳${amt}`;
    }
  } else if (type === 'add_money' || type === 'deposit') {
    category = 'deposit';
    const amt = tx.amount || tx.totalBdt || 0;
    const method = tx.paymentMethod || 'Manual Deposit';
    if (isCompleted) {
      variant = 'success';
      title = lang === 'bn' ? 'টাকা ডিপোজিট সফল' : 'Deposit Confirmed';
      body = lang === 'bn'
        ? `৳${amt} সফলভাবে আপনার ট্রাস্ট পে ব্যালেন্সে যুক্ত করা হয়েছে। (${method})`
        : `৳${amt} was confirmed and added to your balance. (${method})`;
      amount = `+৳${amt}`;
    } else {
      variant = 'warning';
      title = lang === 'bn' ? 'ডিপোজিট প্রক্রিয়াধীন' : 'Deposit Processing';
      body = lang === 'bn'
        ? `TrxID: ${tx.trxId || 'N/A'} যাচাই করা হচ্ছে।`
        : `Verifying TrxID: ${tx.trxId || 'N/A'}`;
      amount = `+৳${amt}`;
    }
  } else if (type === 'sell') {
    category = 'trade';
    const asset = tx.asset || 'USDT';
    const cAmt = tx.amount || 0;
    const tk = tx.estimatedTk || tx.creditedTk || 0;
    if (isCompleted) {
      variant = 'success';
      title = lang === 'bn' ? `${asset} সেল সফল` : `${asset} Sold Successfully`;
      body = lang === 'bn'
        ? `${cAmt} ${asset} বিক্রি সম্পন্ন হয়েছে এবং +৳${tk} আপনার একাউন্টে যোগ হয়েছে।`
        : `Successfully sold ${cAmt} ${asset}. +৳${tk} credited to your account.`;
      amount = `+৳${tk}`;
    } else if (isRejected) {
      variant = 'error';
      title = lang === 'bn' ? `${asset} সেল বাতিল` : `${asset} Sell Cancelled`;
      body = lang === 'bn'
        ? `${cAmt} ${asset} বিক্রি সম্পন্ন হয়নি বা ওয়ালেটে বাতিল করা হয়েছে।`
        : `${cAmt} ${asset} sell was cancelled or rejected.`;
      amount = `0 ${asset}`;
    } else {
      variant = 'warning';
      title = lang === 'bn' ? `${asset} সেল প্রক্রিয়া চলছে` : `${asset} Sell Processing`;
      body = lang === 'bn'
        ? `${cAmt} ${asset} ব্লকচেইনে যাচাই করা হচ্ছে...`
        : `Verifying ${cAmt} ${asset} sell...`;
      amount = `+৳${tk}`;
    }
  } else if (type === 'buy') {
    category = 'trade';
    const asset = tx.asset || 'GRAM';
    const cAmt = tx.amount || 0;
    const bdt = tx.totalBdt || tx.amount || 0;
    if (isRejected) {
      variant = 'error';
      title = lang === 'bn' ? `${asset} বাই বাতিল ও রিফান্ড` : `${asset} Buy Refunded`;
      body = lang === 'bn'
        ? `ক্রিপ্টো বাই অর্ডার বাতিল করা হয়েছে এবং টাকা ব্যালেন্সে রিফান্ড করা হয়েছে।`
        : `Crypto buy order cancelled and refunded to balance.`;
      amount = `+৳${bdt}`;
    } else {
      variant = 'success';
      title = lang === 'bn' ? `${asset} বাই সফল` : `${asset} Buy Completed`;
      body = lang === 'bn'
        ? `অর্ডার সম্পন্ন হয়েছে! ${cAmt} ${asset} আপনার ওয়ালেটে ট্রান্সফার হয়েছে।`
        : `Order completed! ${cAmt} ${asset} transferred to your wallet.`;
      amount = `-৳${bdt}`;
    }
  } else if (type === 'transfer_sent') {
    category = 'trade';
    variant = 'success';
    const amt = tx.amount || 0;
    title = lang === 'bn' ? 'মানি ট্রান্সফার সফল' : 'Money Transferred';
    body = lang === 'bn'
      ? `৳${amt} পাঠানো হয়েছে: ${tx.counterpartyName || 'User'} (${tx.counterpartyMbsId || ''})`
      : `Sent ৳${amt} to ${tx.counterpartyName || 'User'} (${tx.counterpartyMbsId || ''})`;
    amount = `-৳${amt}`;
  } else if (type === 'transfer_received') {
    category = 'deposit';
    variant = 'success';
    const amt = tx.amount || 0;
    title = lang === 'bn' ? 'মানি ট্রান্সফার রিসিভড' : 'Money Received';
    body = lang === 'bn'
      ? `+৳${amt} গ্রহণ করেছেন: ${tx.counterpartyName || 'User'} (${tx.counterpartyMbsId || ''})`
      : `Received +৳${amt} from ${tx.counterpartyName || 'User'} (${tx.counterpartyMbsId || ''})`;
    amount = `+৳${amt}`;
  } else {
    category = 'system';
    variant = 'info';
    title = tx.title || (lang === 'bn' ? 'সিস্টেম নোটিশ' : 'System Notice');
    body = tx.message || tx.subtitle || '';
    amount = tx.amount ? `৳${tx.amount}` : '';
  }

  return { id, type, status, isCompleted, isRejected, ts, title, body, amount, category, variant };
};

// ============================================================================
// TELEGRAM USER AVATAR BOX WITH LIVE PROXY & INITIAL FALLBACK
// ============================================================================
function UserAvatarBox({ userId, photoUrl, avatarDataUrl, name = 'U', sizeClass = 'w-13 h-13 rounded-2xl text-xl' }) {
  const [imgIndex, setImgIndex] = useState(0);
  const proxyUrl = (userId && Number(userId) !== 123456789) ? getUserAvatarUrl(userId) : '';
  const directDataUrl = avatarDataUrl || (photoUrl && String(photoUrl).startsWith('data:image/') ? photoUrl : '');
  const externalPhotoUrl = photoUrl && !String(photoUrl).startsWith('data:image/') && !String(photoUrl).startsWith('/api/miniapp/user-avatar')
    ? photoUrl
    : '';
  // Prioritize instant local/Telegram CDN photoUrl before hitting backend avatar proxy to prevent initial Profile tab lag
  const candidates = Array.from(new Set([directDataUrl, externalPhotoUrl, proxyUrl].filter(Boolean)));
  const activeSrc = candidates[imgIndex] || '';
  const initial = (name || 'U').trim().charAt(0).toUpperCase() || 'U';

  useEffect(() => {
    setImgIndex(0);
  }, [userId, photoUrl, avatarDataUrl]);

  return (
    <div className={`${sizeClass} bg-gradient-to-tr from-purple-600 via-indigo-600 to-violet-500 text-white font-black flex items-center justify-center shadow-md shadow-purple-600/25 shrink-0 select-none overflow-hidden relative transform-gpu`}>
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={name || 'User'}
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover"
          onError={() => setImgIndex(prev => prev + 1)}
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}

// Dedicated Skeleton Card for User Profiles (Real Skeleton Loading with pulsing placeholders)
function UserProfileSkeletonCard({ darkMode = false }) {
  return (
    <div className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all duration-200 shadow-2xs select-none ${
      darkMode 
        ? 'bg-slate-900/90 border-slate-800/80' 
        : 'bg-white border-slate-200/80'
    }`}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Avatar skeleton */}
        <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800 shrink-0 animate-pulse" />

        {/* Text lines skeleton */}
        <div className="min-w-0 flex-1 space-y-2 py-0.5">
          <div className="flex items-center gap-2">
            <div className="h-4 w-28 sm:w-36 bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse" />
            <div className="h-3 w-16 bg-slate-200/70 dark:bg-slate-800/60 rounded-md animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-4.5 w-16 bg-purple-200/60 dark:bg-purple-950/60 rounded-md animate-pulse" />
            <div className="h-3 w-20 bg-slate-200/70 dark:bg-slate-800/60 rounded-md animate-pulse" />
          </div>
        </div>
      </div>

      {/* Right chevron box skeleton */}
      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 shrink-0 ml-2 animate-pulse" />
    </div>
  );
}

// Preload multiple avatars AND Boss frame in parallel until downloaded BEFORE ending skeleton loading
const preloadUserAvatarsBatch = (users) => {
  if (!users || !users.length) return Promise.resolve();

  const promises = users.map(u => {
    return new Promise(resolve => {
      const isBoss = Boolean(u.isOwner || String(u.userId) === '8799135330' || u.mbsId === 'MT999999');
      const proxyUrl = (u.userId && Number(u.userId) !== 123456789) ? getUserAvatarUrl(u.userId) : '';
      const directUrl = (u.photoUrl && !String(u.photoUrl).startsWith('/api/miniapp/user-avatar')) ? u.photoUrl : '';
      const src = directUrl || proxyUrl;

      let pending = src ? 1 : 0;
      if (isBoss) pending++;

      if (pending === 0) return resolve();

      const doneOne = () => {
        pending--;
        if (pending <= 0) resolve();
      };

      if (src) {
        const img = new Image();
        img.onload = doneOne;
        img.onerror = doneOne;
        img.src = src;
        if (img.complete && img.naturalWidth > 0) doneOne();
      }

      if (isBoss) {
        const frameImg = new Image();
        frameImg.onload = doneOne;
        frameImg.onerror = doneOne;
        frameImg.src = marufFrameImg;
        if (frameImg.complete && frameImg.naturalWidth > 0) doneOne();
      }

      setTimeout(resolve, 8000); // 8s safety timeout so UI never freezes indefinitely
    });
  });

  return Promise.all(promises);
};

// Strict Top-to-Bottom Ordered Recipient Card with Royal Golden Card for Boss
function UserRecipientCard({ u, index = 0, onSelect, darkMode = false, lang = 'en' }) {
  const isBoss = Boolean(u.isOwner || u.userId === '8799135330' || u.mbsId === 'MT999999');
  // Strict serial top-to-bottom delay: 0ms, 45ms, 90ms, 135ms, 180ms
  const staggerDelay = (index % 5) * 45;

  return (
    <div data-tp-fold="1">
      <button
        type="button"
        onClick={() => onSelect(u)}
        className={`w-full rounded-[22px] border flex items-center justify-between gap-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer text-left group relative ${
          isBoss
            ? (darkMode
                ? 'py-3.5 px-3.5 bg-gradient-to-r from-amber-950/40 via-amber-900/30 to-amber-950/40 border-2 border-amber-400/80 shadow-[0_6px_22px_rgba(245,158,11,0.22)] ring-1 ring-amber-400/40 hover:border-amber-300'
                : 'py-3.5 px-3.5 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-amber-50 border-2 border-amber-400/90 shadow-[0_6px_22px_rgba(245,158,11,0.18)] ring-1 ring-amber-400/30 hover:border-amber-500')
            : (darkMode
                ? 'p-3 bg-[#0D1322]/90 border-white/[0.08] hover:border-violet-400/50 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.65)] overflow-hidden'
                : 'p-3 bg-white/95 border-violet-100/90 hover:border-violet-300 shadow-[0_8px_22px_-14px_rgba(109,40,217,0.18)] overflow-hidden')
        }`}
      >
        {/* Subtle Golden Ambient Shimmer for Boss VIP Card */}
        {isBoss && (
          <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none z-1">
            <div className="w-full h-full bg-gradient-to-r from-transparent via-amber-300/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
          </div>
        )}

        <div className="flex items-center gap-2.5 min-w-0 relative z-10 flex-1">
          <div className="relative shrink-0 flex items-center justify-center">
            {/* Boss Royal Winged Crown Avatar Frame */}
            {isBoss ? (
              <div className="relative flex items-center justify-center w-11 h-11 ml-1 my-0.5">
                <UserAvatarBox
                  userId={u.userId}
                  photoUrl={u.photoUrl}
                  name={u.name}
                  sizeClass="w-11 h-11 rounded-full text-base shadow-xs overflow-hidden"
                />
                <img
                  src={marufFrameImg}
                  alt="Royal Crown Frame"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68px] h-[68px] max-w-none pointer-events-none z-20 drop-shadow-[0_2px_8px_rgba(245,158,11,0.55)]"
                />
              </div>
            ) : (
              <UserAvatarBox
                userId={u.userId}
                photoUrl={u.photoUrl}
                name={u.name}
                sizeClass="w-12 h-12 rounded-2xl text-base shadow-xs"
              />
            )}

            {isBoss ? (
              <span className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-500 border-2 border-white dark:border-slate-950 flex items-center justify-center text-[9px] text-slate-950 font-black shadow-xs z-30">
                ✓
              </span>
            ) : u.isVerified ? (
              <span className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] text-white font-bold shadow-2xs">
                ✓
              </span>
            ) : null}
          </div>

          {/* Left: Name & TrustPay ID (Strict min-w-0 so long names never overlap badges!) */}
          <div className="min-w-0 flex-1 overflow-hidden leading-tight flex items-center">
            {isBoss ? (
              <div className="flex items-center min-w-0 pl-3.5 overflow-hidden">
                <h4 className="font-black text-base sm:text-[17px] text-amber-950 dark:text-amber-200 truncate tracking-tight">
                  {u.name}
                </h4>
              </div>
            ) : (
              <div className="min-w-0 w-full overflow-hidden">
                <h4 className="font-black text-[13.5px] text-slate-900 dark:text-white truncate">
                  {u.name}
                </h4>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full border text-violet-700 dark:text-violet-300 bg-violet-500/10 border-violet-500/25 truncate max-w-full">
                    {u.mbsId}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Middle: Role Title (USER for all users / FOUNDER for Boss) + Action Chevron */}
        <div className={`flex items-center gap-2 shrink-0 relative z-10 ${
          isBoss ? 'pl-4 sm:pl-5 text-amber-500 dark:text-amber-300' : 'pl-1.5 text-purple-600 dark:text-purple-400'
        }`}>
          {isBoss ? (
            <span className="text-[8.5px] sm:text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-0.5 shrink-0 ml-1">
              👑 FOUNDER
            </span>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              USER
            </span>
          )}

          <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs shrink-0 ${
            isBoss
              ? 'bg-gradient-to-tr from-amber-400 to-yellow-500 text-slate-950 border border-amber-300/80 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
              : 'bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800/60'
          }`}>
            <ChevronRight size={14} strokeWidth={isBoss ? 3 : 2.5} />
          </div>
        </div>
      </button>
    </div>
  );
}

// ============================================================================
// CUSTOM BOT NUMBER KEYPAD & 2-STEP PIN INPUT SYSTEM
// ============================================================================
function BotNumberKeypad({ pin = '', maxLength = 4, onChangePin, disabled = false, darkMode = false, lang = 'en' }) {
  const handlePressDigit = (digit) => {
    if (disabled) return;
    if (pin.length >= maxLength) return;
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    } catch (_) {}
    onChangePin(pin + String(digit));
  };

  const handleBackspace = () => {
    if (disabled || !pin.length) return;
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      }
    } catch (_) {}
    onChangePin(pin.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || !pin.length) return;
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.selectionChanged();
      }
    } catch (_) {}
    onChangePin('');
  };

  const slots = Array.from({ length: maxLength });

  return (
    <div className="space-y-3.5 select-none">
      {/* PIN Visual Dots / Digit Boxes */}
      <div className="flex items-center justify-center gap-2 sm:gap-2.5 py-1">
        {slots.map((_, idx) => {
          const isFilled = idx < pin.length;
          const isCurrent = idx === pin.length;
          return (
            <div
              key={idx}
              className={`h-12 ${maxLength === 6 ? 'w-10 sm:w-11' : 'w-12 sm:w-13'} rounded-2xl border-2 flex items-center justify-center font-mono font-black text-lg transition-all duration-150 ${
                isFilled
                  ? 'border-purple-600 bg-purple-500/15 text-purple-600 dark:text-purple-300 shadow-xs scale-[1.02]'
                  : isCurrent
                  ? 'border-indigo-500 bg-white dark:bg-slate-800 ring-3 ring-indigo-500/15'
                  : darkMode
                  ? 'border-slate-700 bg-slate-800/60 text-slate-500'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              {isFilled ? (
                <span className="w-3 h-3 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 animate-in zoom-in-75 duration-150 block" />
              ) : isCurrent ? (
                <span className="w-0.5 h-5 bg-indigo-500 animate-pulse rounded-full block" />
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Custom In-App Bot Number Keypad */}
      <div className={`p-2.5 rounded-3xl border grid grid-cols-3 gap-2 ${
        darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-100/80 border-slate-200/80'
      }`}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
          <button
            key={num}
            type="button"
            disabled={disabled}
            onClick={() => handlePressDigit(num)}
            className={`h-12 rounded-2xl font-mono font-black text-lg flex items-center justify-center border transition-all active:scale-95 cursor-pointer shadow-2xs ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800 active:bg-purple-950/60'
                : 'bg-white border-slate-200/90 text-slate-900 hover:bg-indigo-50/50 active:bg-indigo-100'
            }`}
          >
            {num}
          </button>
        ))}

        {/* Clear Button */}
        <button
          type="button"
          disabled={disabled || !pin.length}
          onClick={handleClear}
          className={`h-12 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
            darkMode
              ? 'bg-rose-950/30 border-rose-900/40 text-rose-400 hover:bg-rose-950/50 disabled:opacity-40'
              : 'bg-rose-50 border-rose-200/70 text-rose-600 hover:bg-rose-100 disabled:opacity-40'
          }`}
        >
          {lang === 'bn' ? 'মুছুন' : 'CLR'}
        </button>

        {/* Digit 0 */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => handlePressDigit(0)}
          className={`h-12 rounded-2xl font-mono font-black text-lg flex items-center justify-center border transition-all active:scale-95 cursor-pointer shadow-2xs ${
            darkMode
              ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800 active:bg-purple-950/60'
              : 'bg-white border-slate-200/90 text-slate-900 hover:bg-indigo-50/50 active:bg-indigo-100'
          }`}
        >
          0
        </button>

        {/* Backspace Button */}
        <button
          type="button"
          disabled={disabled || !pin.length}
          onClick={handleBackspace}
          className={`h-12 rounded-2xl font-black text-sm flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 disabled:opacity-40'
              : 'bg-slate-200/80 border-slate-300/80 text-slate-700 hover:bg-slate-300/80 disabled:opacity-40'
          }`}
        >
          <Delete size={18} />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// REUSABLE 2-STEP PIN VERIFICATION MODAL (FOR BUY, WITHDRAW & TRANSFER)
// ============================================================================
function TwoStepPinModal({
  isOpen,
  onClose,
  onConfirmPin,
  pinLength = 4,
  isSubmitting = false,
  errorText = '',
  titleBn = '২-স্টেপ পিন ভেরিফিকেশন',
  titleEn = '2-Step PIN Verification',
  subtitleBn = 'লেনদেনটি সম্পন্ন করতে আপনার গোপন পিন কোড দিন',
  subtitleEn = 'Enter your security PIN to authorize this transaction',
  darkMode = false,
  lang = 'en'
}) {
  const [pin, setPin] = useState('');
  const activeLen = Number(pinLength) === 6 ? 6 : 4;

  useEffect(() => {
    if (isOpen) {
      setPin('');
    }
  }, [isOpen, pinLength]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className={`relative w-full max-w-[355px] p-5 rounded-3xl shadow-2xl border transition-all animate-in zoom-in-95 duration-200 overflow-hidden ${
        darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
      }`}>
        {/* Subtle floral art in modal corner */}
        <div className="absolute -right-3 -top-3 w-28 h-28 pointer-events-none select-none opacity-35 overflow-hidden">
          <img src={sakuraBranchArt} alt="" className="w-full h-auto object-contain" />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/25 shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-[15px] font-black leading-tight text-slate-900 dark:text-white">
                {lang === 'bn' ? titleBn : titleEn}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5 leading-snug">
                {lang === 'bn' ? subtitleBn : subtitleEn}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center active:scale-90 transition-all cursor-pointer shrink-0"
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>

        {/* Bot Number Keypad — automatically renders 4 or 6 boxes matching user's configured PIN */}
        <div className="relative z-10">
          <BotNumberKeypad
            pin={pin}
            maxLength={activeLen}
            onChangePin={setPin}
            disabled={isSubmitting}
            darkMode={darkMode}
            lang={lang}
          />
        </div>

        {errorText && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center gap-2 text-[11px] font-bold text-rose-600 dark:text-rose-300">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorText}</span>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="button"
          disabled={isSubmitting || pin.length !== activeLen}
          onClick={() => onConfirmPin(pin)}
          className="mt-3.5 w-full h-[48px] rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 text-white font-black text-sm shadow-[0_4px_14px_rgba(124,58,237,0.35)] hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>{lang === 'bn' ? 'যাচাই করা হচ্ছে...' : 'Verifying...'}</span>
            </>
          ) : (
            <>
              <ShieldCheck size={17} />
              <span>{lang === 'bn' ? 'পিন কনফার্ম করুন' : 'Confirm PIN'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// DEDICATED 2-STEP SECURITY SETTINGS PAGE (OPENED FROM PROFILE)
// ============================================================================
function TwoStepPage({
  user,
  twoStepEnabled = false,
  twoStepLength = 4,
  twoStepTotpEnabled = false,
  twoStepBackupCodesRemaining = 0,
  twoStepRecoveryEmail = '',
  twoStepEmailVerified = false,
  onUpdateTwoStepState,
  onTriggerGreenSnow,
  onBack,
  darkMode = false,
  lang = 'en'
}) {
  const [pinLength, setPinLength] = useState(Number(twoStepLength) === 6 ? 6 : 4);
  const [pin, setPin] = useState('');
  const [currentPinForDisable, setCurrentPinForDisable] = useState('');
  const [activePopup, setActivePopup] = useState(null); // null | 'enable' | 'disable' | 'forgot' | 'totp_setup' | 'totp_disable'
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [popupError, setPopupError] = useState('');

  // Free Google Authenticator 2FA (TOTP) State (Mandatory BEFORE TPK Lock!)
  const [totpQrData, setTotpQrData] = useState({ qrUrl: '', secret: '' });
  const [totpCodeInput, setTotpCodeInput] = useState('');
  const [totpStep, setTotpStep] = useState('qr'); // 'qr' (QR + Copy Key + Continue) | 'verify' (6-digit code)
  const [totpKeyCopied, setTotpKeyCopied] = useState(false);
  const [totpRedirectToPin, setTotpRedirectToPin] = useState(false);
  const [totpBackupCodes, setTotpBackupCodes] = useState([]);
  const [totpBusy, setTotpBusy] = useState(false);
  const [forgotTotpCode, setForgotTotpCode] = useState('');
  const [forgotNewPin, setForgotNewPin] = useState('');

  // Keep legacy refs safe (unused by UI now)
  const [forgotEmailInput, setForgotEmailInput] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState('');
  const [forgotSending, setForgotSending] = useState(false);
  const [forgotChecking, setForgotChecking] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [emailPinInput, setEmailPinInput] = useState('');
  const [emailVerifyToken, setEmailVerifyToken] = useState('');
  const [emailMaskedPending, setEmailMaskedPending] = useState('');
  const [emailSending, setEmailSending] = useState(false);
  const [emailChecking, setEmailChecking] = useState(false);

  const [enableStep, setEnableStep] = useState('pin'); // Direct PIN step — zero email friction!
  const [enableEmailConfirmedBanner, setEnableEmailConfirmedBanner] = useState(false);

  const activeSavedLen = Number(twoStepLength) === 6 ? 6 : 4;
  const uid = user?.id || 123456789;
  const isEmailVerified = Boolean(twoStepRecoveryEmail && (twoStepEmailVerified || twoStepRecoveryEmail));

  useEffect(() => {
    setPinLength(Number(twoStepLength) === 6 ? 6 : 4);
  }, [twoStepEnabled, twoStepLength]);

  const checkForgotApprovalOnce = async (tokenToCheck, showSpinner = false) => {
    if (!tokenToCheck) return false;
    if (showSpinner) setForgotChecking(true);
    try {
      const res = await checkTwoStepResetStatus(tokenToCheck);
      if (res?.status === 'approved') {
        playAppSound('success');
        try {
          localStorage.setItem(`tp_2step_reset_seen_${uid}`, String(res.resetCelebrateAt || Date.now()));
        } catch (_) {}
        setForgotToken('');
        setActivePopup(null);
        setPopupError('');
        if (onUpdateTwoStepState) onUpdateTwoStepState(false, 4, twoStepRecoveryEmail, isEmailVerified);
        if (onTriggerGreenSnow) {
          onTriggerGreenSnow(
            lang === 'bn' ? 'পিন রিসেট সম্পন্ন!' : 'PIN Reset Approved!',
            lang === 'bn' ? '২-স্টেপ আনলক হয়েছে' : '2-Step Unlocked'
          );
        }
        setFeedback({
          type: 'success',
          text: lang === 'bn'
            ? 'ইমেইল ভেরিফিকেশন সফল হয়েছে! আপনার পুরোনো ২-স্টেপ পিন রিসেট করা হয়েছে।'
            : 'Email verified! Your forgotten 2-Step PIN has been safely reset.'
        });
        return true;
      } else if (res?.status === 'expired') {
        setPopupError(lang === 'bn' ? 'লিংকটির মেয়াদ শেষ হয়েছে। আবার পাঠান।' : 'Verification link expired. Please send a new link.');
        setForgotToken('');
      }
      return false;
    } finally {
      if (showSpinner) setForgotChecking(false);
    }
  };

  const checkEmailVerifyOnce = async (tokenToCheck, showSpinner = false, isOnboardingWizard = false) => {
    if (!tokenToCheck) return false;
    if (showSpinner) setEmailChecking(true);
    try {
      const res = await checkRecoveryEmailLinkStatus(tokenToCheck);
      if (res?.status === 'approved') {
        playAppSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          try { window.Telegram.WebApp.HapticFeedback.notificationOccurred('success'); } catch (_) {}
        }
        try {
          localStorage.setItem(`tp_2step_email_seen_${uid}`, String(res.emailCelebrateAt || Date.now()));
        } catch (_) {}
        const verifiedMasked = res.maskedEmail || emailMaskedPending || '';
        setEmailVerifyToken('');
        setEmailMaskedPending('');
        setEmailInput('');
        setEmailPinInput('');
        setPopupError('');
        if (onUpdateTwoStepState) onUpdateTwoStepState(twoStepEnabled, activeSavedLen, verifiedMasked, true);
        if (isOnboardingWizard) {
          // Smooth realtime transition straight into Step 2: Set PIN!
          setEnableEmailConfirmedBanner(true);
          setPin('');
          setEnableStep('pin');
        } else {
          setActivePopup(null);
          if (onTriggerGreenSnow) {
            onTriggerGreenSnow(
              lang === 'bn' ? 'ইমেইল ভেরিফাই সম্পন্ন!' : 'Email Verified!',
              verifiedMasked
            );
          }
          setFeedback({
            type: 'success',
            text: lang === 'bn'
              ? 'রিকভারি ইমেইল সফলভাবে ভেরিফাই ও লিংক হয়েছে।'
              : 'Recovery email verified and linked successfully.'
          });
        }
        return true;
      } else if (res?.status === 'expired') {
        setPopupError(lang === 'bn' ? 'লিংকটির মেয়াদ শেষ হয়েছে। আবার পাঠান।' : 'Verification link expired. Please request a new one.');
        setEmailVerifyToken('');
      }
      return false;
    } finally {
      if (showSpinner) setEmailChecking(false);
    }
  };

  // Poll & listen for focus/visibilitychange while waiting for Forgot PIN email link approval
  useEffect(() => {
    if (!forgotToken || activePopup !== 'forgot') return;
    let stopped = false;

    const runCheck = async () => {
      if (stopped) return;
      const done = await checkForgotApprovalOnce(forgotToken, false);
      if (done) stopped = true;
    };

    const interval = setInterval(runCheck, 3200);
    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    window.addEventListener('focus', runCheck);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      clearInterval(interval);
      window.removeEventListener('focus', runCheck);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [forgotToken, activePopup, uid, lang, twoStepRecoveryEmail]);

  // Poll & listen for focus/visibilitychange while waiting for Recovery Email verification link approval
  // Works for BOTH standalone 'email' popup AND mandatory Step 1 inside 'enable' 2FA wizard!
  useEffect(() => {
    const isWizardWaiting = activePopup === 'enable' && enableStep === 'email';
    const isStandaloneWaiting = activePopup === 'email';
    if (!emailVerifyToken || (!isWizardWaiting && !isStandaloneWaiting)) return;
    let stopped = false;

    const runCheck = async () => {
      if (stopped) return;
      const done = await checkEmailVerifyOnce(emailVerifyToken, false, isWizardWaiting);
      if (done) stopped = true;
    };

    const interval = setInterval(runCheck, 2400);
    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    window.addEventListener('focus', runCheck);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      clearInterval(interval);
      window.removeEventListener('focus', runCheck);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [emailVerifyToken, activePopup, enableStep, uid, lang, twoStepEnabled, activeSavedLen]);

  const openGoogle2faWizard = async (proceedToPinAfter = false) => {
    setPopupError('');
    setTotpCodeInput('');
    setTotpBackupCodes([]);
    setTotpKeyCopied(false);
    setTotpStep('qr');
    setTotpRedirectToPin(Boolean(proceedToPinAfter));
    setTotpQrData({ qrUrl: '', secret: '' });
    setTotpBusy(true);
    setActivePopup('totp_setup');
    try {
      const res = await setupTwoStepTotp(uid);
      setTotpQrData({ qrUrl: res.qrUrl || '', secret: res.secret || '' });
    } catch (err) {
      setPopupError(err.message || 'Failed to generate QR');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleToggleClick = () => {
    playAppSound('tap');
    setFeedback(null);
    setPopupError('');
    if (!twoStepEnabled) {
      if (!twoStepTotpEnabled) {
        // Mandatory Step 1: Must set up Google Authenticator BEFORE enabling TPK!
        openGoogle2faWizard(true);
        return;
      }
      setPin('');
      setEnableEmailConfirmedBanner(false);
      setEnableStep('pin');
      setActivePopup('enable');
    } else {
      setCurrentPinForDisable('');
      setActivePopup('disable');
    }
  };

  const handleSavePin = async () => {
    if (pin.length !== pinLength || loading) return;
    setLoading(true);
    setPopupError('');
    try {
      const res = await setupTwoStepPin({
        userId: uid,
        action: 'enable',
        pin,
        pinLength
      });
      if (res?.success) {
        playAppSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        if (onUpdateTwoStepState) onUpdateTwoStepState(true, pinLength, res.twoStepRecoveryEmail || twoStepRecoveryEmail, Boolean(res.twoStepEmailVerified || isEmailVerified));
        setActivePopup(null);
        setPin('');
        if (onTriggerGreenSnow) {
          onTriggerGreenSnow(
            lang === 'bn' ? '২-স্টেপ চালু হয়েছে' : '2-Step Active',
            lang === 'bn' ? `${pinLength} ডিজিট পিন সেভ` : `${pinLength}-Digit PIN Protected`
          );
        }
        setFeedback({
          type: 'success',
          text: lang === 'bn'
            ? `আপনার ${pinLength} ডিজিটের ২-স্টেপ সিকিউরিটি পিন সফলভাবে চালু হয়েছে।`
            : `Your ${pinLength}-digit 2-Step Security PIN is now active.`
        });
      }
    } catch (e) {
      playAppSound('error');
      setPopupError(e.message || (lang === 'bn' ? 'পিন সেট করতে সমস্যা হয়েছে' : 'Failed to set PIN'));
    } finally {
      setLoading(false);
    }
  };

  const handleDisablePin = async () => {
    if (currentPinForDisable.length !== activeSavedLen || loading) return;
    setLoading(true);
    setPopupError('');
    try {
      const res = await setupTwoStepPin({
        userId: uid,
        action: 'disable',
        currentPin: currentPinForDisable
      });
      if (res?.success) {
        playAppSound('success');
        if (onUpdateTwoStepState) onUpdateTwoStepState(false, 4, twoStepRecoveryEmail, isEmailVerified);
        setActivePopup(null);
        setCurrentPinForDisable('');
        setFeedback({
          type: 'success',
          text: lang === 'bn'
            ? '২-স্টেপ ভেরিফিকেশন সফলভাবে বন্ধ করা হয়েছে।'
            : '2-Step Verification has been turned off.'
        });
      }
    } catch (e) {
      playAppSound('error');
      setPopupError(e.message || (lang === 'bn' ? 'ভুল পিন দিয়েছেন! আবার চেষ্টা করুন।' : 'Incorrect PIN. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotEmail = async () => {
    if (forgotSending) return;
    setForgotSending(true);
    setPopupError('');
    try {
      const res = await requestTwoStepForgotEmail(uid, forgotEmailInput.trim());
      if (res?.success) {
        playAppSound('success');
        setForgotToken(res.token);
        setForgotMaskedEmail(res.maskedEmail || forgotEmailInput.trim());
      }
    } catch (e) {
      playAppSound('error');
      setPopupError(e.message || (lang === 'bn' ? 'ভেরিফিকেশন ইমেইল পাঠানো যায়নি।' : 'Could not send verification email.'));
    } finally {
      setForgotSending(false);
    }
  };

  const handleSendRecoveryEmailVerifyLink = async () => {
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || emailSending) return;
    setEmailSending(true);
    setPopupError('');
    try {
      const res = await requestRecoveryEmailLink(
        uid,
        cleanEmail,
        (twoStepEnabled && twoStepRecoveryEmail) ? emailPinInput : ''
      );
      if (res?.success) {
        playAppSound('success');
        setEmailVerifyToken(res.token);
        setEmailMaskedPending(res.maskedEmail || cleanEmail);
      }
    } catch (e) {
      playAppSound('error');
      setPopupError(e.message || (lang === 'bn' ? 'ভেরিফিকেশন ইমেইল পাঠানো যায়নি।' : 'Could not send verification email.'));
    } finally {
      setEmailSending(false);
    }
  };

  const securityScore = twoStepEnabled ? (twoStepTotpEnabled ? 100 : 85) : (twoStepTotpEnabled ? 60 : 40);

  const protectedModules = [
    {
      key: 'buy',
      title: lang === 'bn' ? 'ক্রিপ্টো ক্রয়' : 'Crypto Buy',
      desc: 'GRAM / USDT',
      Icon: Coins
    },
    {
      key: 'withdraw',
      title: lang === 'bn' ? 'ক্যাশআউট' : 'Withdrawals',
      desc: 'bKash & Nagad',
      Icon: Wallet
    },
    {
      key: 'transfer',
      title: lang === 'bn' ? 'ট্রান্সফার' : 'P2P Transfer',
      desc: 'TrustPay ID',
      Icon: Send
    }
  ];

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 max-w-md mx-auto pb-2 relative">
      {/* 1. CARD-LESS LUXURY SECURITY HERO STAGE (Eliminates Empty Space!) */}
      <div className="relative pt-1 px-0.5">
        <img
          src={roseBotanicalArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -right-4 -top-5 w-40 h-40 object-contain ${
            darkMode ? 'opacity-[0.24] brightness-125' : 'opacity-[0.42]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)',
            maskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)'
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => { playAppSound('tap'); onBack && onBack(); }}
              className={`w-10 h-10 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                darkMode
                  ? 'bg-[#0D1322]/90 border-white/[0.09] text-white'
                  : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs'
              }`}
            >
              <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
            </button>
            <div className="min-w-0">
              <h2 className={`text-[17px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? '২-স্টেপ ভেরিফিকেশন' : '2-Step Verification'}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                {lang === 'bn' ? 'অ্যাকাউন্ট ও ব্যালেন্সের সর্বোচ্চ নিরাপত্তা' : 'Maximum account & balance protection'}
              </p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 whitespace-nowrap ${
            twoStepEnabled
              ? (darkMode ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
              : (darkMode ? 'bg-violet-500/15 text-violet-300 border-violet-400/30' : 'bg-violet-50 text-[#6D28D9] border-violet-200')
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${twoStepEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-violet-500'}`} />
            {twoStepEnabled ? (lang === 'bn' ? 'চালু আছে' : 'ACTIVE') : (lang === 'bn' ? 'বন্ধ আছে' : 'OFF')}
          </span>
        </div>

        {/* Security Shield Status Meter Strip */}
        <div className={`relative z-10 mt-4 rounded-[26px] p-4 border overflow-hidden ${
          darkMode
            ? 'bg-[#0D1322]/95 border-violet-400/20 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)]'
            : 'bg-white/95 border-violet-200/75 shadow-[0_14px_32px_-16px_rgba(109,40,217,0.18)]'
        }`}>
          <div className="flex items-center gap-3.5">
            <div
              style={{
                background: twoStepEnabled
                  ? 'linear-gradient(135deg, #059669 0%, #10B981 55%, #34D399 100%)'
                  : 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)'
              }}
              className="w-[54px] h-[54px] rounded-[20px] text-white flex items-center justify-center shrink-0 shadow-[0_12px_24px_-8px_rgba(124,58,237,0.5)]"
            >
              {twoStepEnabled ? <ShieldCheck size={27} strokeWidth={2.2} /> : <Shield size={26} strokeWidth={2.2} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[13px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {twoStepEnabled
                    ? (lang === 'bn' ? 'ভল্ট সুরক্ষা সক্রিয়' : 'Vault Protection Active')
                    : (lang === 'bn' ? 'সুরক্ষা বাড়ান' : 'Upgrade Vault Security')}
                </span>
                <span className={`text-[12px] font-black font-mono ${twoStepEnabled ? 'text-emerald-500' : 'text-violet-500'}`}>
                  {securityScore}%
                </span>
              </div>
              <div className={`w-full h-2 rounded-full mt-2 overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${securityScore}%`,
                    background: twoStepEnabled
                      ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                      : 'linear-gradient(90deg, #6D28D9 0%, #D946EF 100%)'
                  }}
                />
              </div>
              <p className="text-[10.5px] font-semibold text-slate-400 mt-1.5">
                {twoStepEnabled
                  ? (lang === 'bn' ? `${activeSavedLen} ডিজিট গোপন পিন দ্বারা সুরক্ষিত` : `Protected with ${activeSavedLen}-digit secret PIN`)
                  : (lang === 'bn' ? 'নিচের সুইচ অন করে পপআপ কীপ্যাডে পিন সেট করুন' : 'Toggle below to set your PIN in the secure keypad')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 2-STEP PIN LOCK CONTROL CARD (Triggers Popup Keypad!) */}
      <div className={`p-4 rounded-[26px] border transition-all ${
        darkMode
          ? 'bg-[#0D1322]/95 border-white/[0.08] text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,0.55)]'
          : 'bg-white/95 border-violet-100/90 text-slate-900 shadow-[0_14px_30px_-16px_rgba(109,40,217,0.14)]'
      }`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              twoStepEnabled
                ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
                : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
            }`}>
              <Lock size={19} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h4 className={`text-[14px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'TPK লক (TrustPay Key)' : 'TPK Lock (TrustPay Key)'}
              </h4>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                {twoStepEnabled
                  ? (lang === 'bn' ? `TPK সক্রিয় (${activeSavedLen} ডিজিট)` : `TPK Active (${activeSavedLen}-digit PIN)`)
                  : (twoStepTotpEnabled
                      ? (lang === 'bn' ? 'TPK চালু করতে ট্যাপ করুন' : 'Tap toggle to activate TPK')
                      : (lang === 'bn' ? 'TPK চালুর আগে Google 2FA লাগবে' : 'Setup Google 2FA first to enable TPK'))}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleClick}
            style={twoStepEnabled ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' } : undefined}
            className={`w-14 h-8 rounded-full p-1 transition-all duration-300 cursor-pointer flex items-center shrink-0 ${
              twoStepEnabled
                ? 'justify-end shadow-[0_6px_16px_-4px_rgba(139,92,246,0.55)]'
                : 'bg-slate-300 dark:bg-slate-700 justify-start'
            }`}
          >
            <div className="w-6 h-6 rounded-full bg-white shadow-md transition-transform" />
          </button>
        </div>

        {/* Forgot PIN Quick Pill when 2-Step is Active */}
        {twoStepEnabled && (
          <div className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
            darkMode ? 'border-white/[0.06]' : 'border-violet-100/80'
          }`}>
            <span className="text-[11px] font-semibold text-slate-400">
              {lang === 'bn' ? 'পিন ভুলে গেছেন?' : 'Forgot your secret PIN?'}
            </span>
            <button
              type="button"
              onClick={() => {
                playAppSound('tap');
                setPopupError('');
                setForgotTotpCode('');
                setForgotNewPin('');
                setActivePopup('forgot');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition active:scale-95 cursor-pointer ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                  : 'bg-violet-50 border-violet-200 text-[#6D28D9] hover:bg-violet-100/80'
              }`}
            >
              <ShieldCheck size={12} />
              <span>{lang === 'bn' ? 'Google 2FA দিয়ে রিসেট' : 'Reset via Google 2FA'}</span>
            </button>
          </div>
        )}

        {/* Clean Vector Feedback Banner (Zero Raw Emoji!) */}
        {feedback && (
          <div className={`mt-3 p-3 rounded-2xl border flex items-center gap-2.5 text-[12px] font-bold animate-in fade-in ${
            feedback.type === 'success'
              ? (darkMode ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
              : (darkMode ? 'bg-rose-500/12 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700')
          }`}>
            {feedback.type === 'success'
              ? <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              : <AlertCircle size={16} className="shrink-0 text-rose-500" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* 3. FREE GOOGLE AUTHENTICATOR 2FA CARD (100% FREE — REPLACES EMAIL RECOVERY!) */}
      <div className={`p-4 rounded-[26px] border flex items-center justify-between gap-3 ${
        darkMode
          ? 'bg-[#0D1322]/95 border-white/[0.08] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.5)]'
          : 'bg-white/95 border-violet-100/90 shadow-[0_12px_28px_-16px_rgba(109,40,217,0.14)]'
      }`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
            twoStepTotpEnabled
              ? (darkMode ? 'bg-emerald-500/16 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
              : (darkMode ? 'bg-violet-500/14 border-violet-400/25 text-violet-300' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
          }`}>
            <QrCode size={18} strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className={`text-[13px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'Google Authenticator 2FA' : 'Google Authenticator 2FA'}
              </p>
              {twoStepTotpEnabled && (
                <span className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full text-[9px] font-extrabold border ${
                  darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <CheckCircle2 size={9} strokeWidth={2.8} />
                  {lang === 'bn' ? 'চালু আছে' : 'Active'}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-400 mt-0.5 truncate">
              {twoStepTotpEnabled
                ? (lang === 'bn' ? '১০০% ফ্রি Google 2FA সক্রিয় আছে' : '100% Free Google 2FA Active')
                : (lang === 'bn' ? 'TPK চালু ও পিন রিসেটের জন্য আবশ্যক' : 'Required for TPK & instant PIN reset')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            playAppSound('tap');
            setPopupError('');
            setTotpCodeInput('');
            if (twoStepTotpEnabled) {
              setActivePopup('totp_disable');
            } else {
              openGoogle2faWizard(false);
            }
          }}
          className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition active:scale-95 cursor-pointer shrink-0 ${
            twoStepTotpEnabled
              ? (darkMode ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600')
              : (darkMode ? 'bg-white/[0.06] border-white/[0.1] text-violet-200 hover:bg-white/[0.1]' : 'bg-violet-50 border-violet-200 text-[#6D28D9] hover:bg-violet-100')
          }`}
        >
          {twoStepTotpEnabled ? (lang === 'bn' ? 'বন্ধ করুন' : 'Disable') : (lang === 'bn' ? 'সেটআপ' : 'Setup')}
        </button>
      </div>

      {/* 4. PROTECTED ACTIONS 3-TILE BENTO GRID (Fills Page with Clear Visual Security Map!) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
            {lang === 'bn' ? 'যেসব লেনদেন সুরক্ষিত থাকবে' : 'Protected Operations'}
          </span>
          <span className={`text-[10.5px] font-bold ${twoStepEnabled ? 'text-emerald-500' : 'text-slate-400'}`}>
            {twoStepEnabled ? (lang === 'bn' ? '৩/৩ সুরক্ষিত' : '3/3 Guarded') : (lang === 'bn' ? '০/৩ সুরক্ষিত' : '0/3 Guarded')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {protectedModules.map((mod) => (
            <div
              key={mod.key}
              className={`rounded-[22px] p-3 border text-center flex flex-col items-center gap-1.5 ${
                darkMode
                  ? 'bg-[#0D1322]/95 border-white/[0.07]'
                  : 'bg-white/95 border-violet-100/90 shadow-2xs'
              }`}
            >
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center border ${
                twoStepEnabled
                  ? (darkMode ? 'bg-emerald-500/14 border-emerald-400/25 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
                  : (darkMode ? 'bg-white/[0.04] border-white/[0.08] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-400')
              }`}>
                <mod.Icon size={16} strokeWidth={2.2} />
              </div>
              <p className={`text-[11px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {mod.title}
              </p>
              <span className={`px-2 py-[1px] rounded-full text-[8.5px] font-extrabold uppercase tracking-wider border ${
                twoStepEnabled
                  ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                  : (darkMode ? 'bg-white/[0.05] border-white/[0.08] text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500')
              }`}>
                {twoStepEnabled ? (lang === 'bn' ? 'লকড' : 'Locked') : (lang === 'bn' ? 'খোলা' : 'Open')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* =========================================================================
          POPUP MODALS (PORTAL TO DOCUMENT.BODY — ENABLE / DISABLE / FORGOT / EMAIL)
          ========================================================================= */}
      {activePopup && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => { if (!loading && !forgotSending && !emailSending) setActivePopup(null); }}
          className="fixed inset-0 z-[99998] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-[360px] rounded-[30px] p-5 border overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto ${
              darkMode
                ? 'bg-[#0D1322] border-violet-400/25 text-white shadow-[0_26px_64px_-14px_rgba(0,0,0,0.85)]'
                : 'bg-white border-violet-200/90 text-slate-900 shadow-[0_26px_64px_-16px_rgba(109,40,217,0.3)]'
            }`}
          >
            {/* Top Luminous Royal Violet -> Fuchsia Hairline Bar */}
            <div
              className="absolute top-0 left-0 right-0 h-[3.5px]"
              style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
            />

            <button
              type="button"
              onClick={() => setActivePopup(null)}
              className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer ${
                darkMode
                  ? 'bg-white/[0.06] border-white/[0.1] text-slate-300'
                  : 'bg-violet-50 border-violet-200 text-slate-600'
              }`}
            >
              <X size={15} />
            </button>

            {/* POPUP A: GUIDED 2-STEP ACTIVATION WIZARD (STEP 1: VERIFY EMAIL -> REALTIME CONFIRM -> STEP 2: SET PIN!) */}
            {activePopup === 'enable' && (
              <div className="space-y-3.5 pt-1">
                {/* 2-Step Visual Progress Stepper */}
                <div className="flex items-center justify-center gap-2 pr-7 pl-2">
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                    enableStep === 'pin'
                      ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                      : (darkMode ? 'bg-violet-500/20 border-violet-400/40 text-violet-200' : 'bg-violet-50 border-violet-300 text-[#6D28D9]')
                  }`}>
                    {enableStep === 'pin' ? <CheckCircle2 size={11} /> : <span className="w-3.5 h-3.5 rounded-full bg-violet-500 text-white text-[9px] flex items-center justify-center">1</span>}
                    <span>{lang === 'bn' ? 'ইমেইল ভেরিফাই' : 'Verify Email'}</span>
                  </div>
                  <div className={`w-5 h-[2px] rounded-full ${enableStep === 'pin' ? 'bg-emerald-400' : (darkMode ? 'bg-white/15' : 'bg-violet-200')}`} />
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                    enableStep === 'pin'
                      ? (darkMode ? 'bg-violet-500/20 border-violet-400/40 text-violet-200' : 'bg-violet-50 border-violet-300 text-[#6D28D9]')
                      : (darkMode ? 'bg-white/[0.04] border-white/[0.08] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-400')
                  }`}>
                    <span className={`w-3.5 h-3.5 rounded-full text-[9px] flex items-center justify-center ${
                      enableStep === 'pin' ? 'bg-violet-500 text-white' : (darkMode ? 'bg-white/10 text-slate-400' : 'bg-slate-200 text-slate-500')
                    }`}>2</span>
                    <span>{lang === 'bn' ? 'পিন সেট করুন' : 'Set PIN'}</span>
                  </div>
                </div>

                {enableStep === 'email' ? (
                  <div className="space-y-3.5 text-center pt-1">
                    <div
                      style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                      className="w-12 h-12 rounded-2xl text-white flex items-center justify-center mx-auto shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)]"
                    >
                      <Mail size={22} />
                    </div>
                    <div>
                      <h3 className={`text-[16.5px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {emailVerifyToken
                          ? (lang === 'bn' ? 'ইমেইলে কনফার্মেশন পাঠানো হয়েছে' : 'Confirmation Email Sent')
                          : (lang === 'bn' ? 'প্রথমে আপনার ইমেইল ভেরিফাই করুন' : 'Verify Your Email First')}
                      </h3>
                      <p className="text-[11.5px] text-slate-400 font-medium mt-1 leading-relaxed">
                        {emailVerifyToken
                          ? (lang === 'bn'
                              ? `${emailMaskedPending}-এ পাঠানো লিংকে ক্লিক করে কনফার্ম করুন — সাথে সাথেই পিন সেট করার অপশন চলে আসবে।`
                              : `Tap the confirmation link sent to ${emailMaskedPending}. As soon as confirmed, your PIN keypad unlocks in real-time.`)
                          : (lang === 'bn'
                              ? '২-স্টেপ চালু করার আগে একটি রিকভারি ইমেইল ভেরিফাই করা আবশ্যক।'
                              : 'Link & verify your recovery email first before setting your 2-Step PIN.')}
                      </p>
                    </div>

                    {!emailVerifyToken ? (
                      <>
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="yourname@gmail.com"
                          style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                          className={`w-full h-11 px-4 rounded-2xl text-xs font-bold outline-none border transition text-center ${
                            darkMode
                              ? 'bg-[#121A30] border-white/[0.1] focus:border-violet-400 placeholder:text-slate-500'
                              : 'bg-violet-50/45 border-violet-200 focus:border-violet-500 placeholder:text-slate-400'
                          }`}
                        />

                        {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}

                        <button
                          type="button"
                          disabled={emailSending || !emailInput.trim()}
                          onClick={handleSendRecoveryEmailVerifyLink}
                          style={{
                            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                            boxShadow: '0 14px 26px -8px rgba(139, 92, 246, 0.55)'
                          }}
                          className="w-full h-[50px] rounded-full text-white font-black text-[13px] active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {emailSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                          <span>
                            {emailSending
                              ? (lang === 'bn' ? 'ভেরিফিকেশন লিংক পাঠানো হচ্ছে...' : 'Sending Verification Link...')
                              : (lang === 'bn' ? 'কনফার্মেশন লিংক পাঠান' : 'Send Verification Link')}
                          </span>
                        </button>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className={`p-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-bold ${
                          darkMode ? 'bg-violet-500/12 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
                        }`}>
                          <Loader2 size={15} className="animate-spin shrink-0" />
                          <span>{lang === 'bn' ? 'রিয়েল-টাইম কনফার্মেশনের অপেক্ষায়...' : 'Waiting for real-time confirmation...'}</span>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={emailChecking}
                            onClick={() => { playAppSound('tap'); checkEmailVerifyOnce(emailVerifyToken, true, true); }}
                            className={`flex-1 h-10 rounded-full text-xs font-extrabold border flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition ${
                              darkMode
                                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            }`}
                          >
                            {emailChecking ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                            <span>{lang === 'bn' ? 'স্ট্যাটাস চেক' : 'Check Now'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { playAppSound('tap'); setEmailVerifyToken(''); setPopupError(''); }}
                            className={`px-4 h-10 rounded-full text-xs font-bold border cursor-pointer active:scale-95 transition ${
                              darkMode ? 'bg-white/[0.05] border-white/[0.1] text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            {lang === 'bn' ? 'আবার পাঠান' : 'Resend'}
                          </button>
                        </div>

                        {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5 animate-in fade-in slide-in-from-right-3 duration-250">
                    {enableEmailConfirmedBanner && (
                      <div className={`px-3 py-2 rounded-2xl border flex items-center justify-center gap-2 text-[11.5px] font-extrabold ${
                        darkMode ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      }`}>
                        <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                        <span>{lang === 'bn' ? 'ইমেইল ভেরিফাই সফল! এবার পিন সেট করুন' : 'Email Confirmed! Now set your secret PIN'}</span>
                      </div>
                    )}

                    <div className="text-center pr-4 pl-4">
                      <div
                        style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                        className="w-12 h-12 rounded-2xl text-white flex items-center justify-center mx-auto mb-2 shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)]"
                      >
                        <ShieldCheck size={23} />
                      </div>
                      <h3 className={`text-[16.5px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {lang === 'bn' ? 'নতুন ২-স্টেপ পিন সেট করুন' : 'Set 2-Step Security PIN'}
                      </h3>
                      <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                        {lang === 'bn' ? '৪ বা ৬ ডিজিটের গোপন পিন বাছুন' : 'Choose 4 or 6 digits for your secret PIN'}
                      </p>
                    </div>

                    {/* 4 Digit / 6 Digit Switcher */}
                    <div className={`flex p-1 rounded-full gap-1 border ${
                      darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-violet-50/75 border-violet-200/80'
                    }`}>
                      {[4, 6].map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() => { playAppSound('tap'); setPinLength(len); setPin(''); }}
                          style={pinLength === len ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                          className={`flex-1 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                            pinLength === len ? 'text-white shadow-sm' : (darkMode ? 'text-slate-300' : 'text-slate-600')
                          }`}
                        >
                          {len} Digit
                        </button>
                      ))}
                    </div>

                    <BotNumberKeypad
                      pin={pin}
                      maxLength={pinLength}
                      onChangePin={setPin}
                      disabled={loading}
                      darkMode={darkMode}
                      lang={lang}
                    />

                    {popupError && (
                      <p className="text-[11.5px] font-bold text-rose-500 text-center">{popupError}</p>
                    )}

                    <button
                      type="button"
                      disabled={loading || pin.length !== pinLength}
                      onClick={handleSavePin}
                      style={{
                        background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                        boxShadow: '0 14px 26px -8px rgba(139, 92, 246, 0.55)'
                      }}
                      className="w-full h-[50px] rounded-full text-white font-black text-[13px] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                      <span>
                        {loading
                          ? (lang === 'bn' ? 'সেভ হচ্ছে...' : 'Saving...')
                          : (lang === 'bn' ? `${pinLength} ডিজিট পিন চালু করুন` : `Activate ${pinLength}-Digit PIN`)}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* POPUP B: DISABLE 2-STEP PIN (POPUP KEYPAD + FORGOT PIN LINK!) */}
            {activePopup === 'disable' && (
              <div className="space-y-3.5 pt-1">
                <div className="text-center pr-6 pl-6">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center mx-auto mb-2">
                    <Lock size={22} />
                  </div>
                  <h3 className={`text-[16.5px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {lang === 'bn' ? '২-স্টেপ বন্ধ করতে পিন দিন' : 'Enter Current PIN'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                    {lang === 'bn'
                      ? `আপনার বর্তমান ${activeSavedLen} ডিজিট গোপন পিন দিন`
                      : `Verify your ${activeSavedLen}-digit PIN to disable 2-Step`}
                  </p>
                </div>

                <BotNumberKeypad
                  pin={currentPinForDisable}
                  maxLength={activeSavedLen}
                  onChangePin={setCurrentPinForDisable}
                  disabled={loading}
                  darkMode={darkMode}
                  lang={lang}
                />

                {popupError && (
                  <p className="text-[11.5px] font-bold text-rose-500 text-center">{popupError}</p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setActivePopup(null)}
                    className={`flex-1 h-[48px] rounded-full font-black text-xs border cursor-pointer active:scale-95 transition ${
                      darkMode ? 'bg-white/[0.05] border-white/[0.1] text-slate-300' : 'bg-violet-50 border-violet-200 text-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={loading || currentPinForDisable.length !== activeSavedLen}
                    onClick={handleDisablePin}
                    className="flex-[1.5] h-[48px] rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white font-black text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={15} className="animate-spin" /> : <Shield size={15} />}
                    <span>{lang === 'bn' ? 'বন্ধ নিশ্চিত করুন' : 'Confirm Turn Off'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap');
                    setPopupError('');
                    setForgotToken('');
                    setForgotEmailInput('');
                    setActivePopup('forgot');
                  }}
                  className={`w-full py-1.5 text-[11.5px] font-extrabold text-center cursor-pointer hover:underline ${
                    darkMode ? 'text-violet-300' : 'text-[#6D28D9]'
                  }`}
                >
                  {lang === 'bn' ? 'পিন ভুলে গেছেন? ইমেইলে রিসেট করুন' : 'Forgot PIN? Reset via Email'}
                </button>
              </div>
            )}

            {/* POPUP C: FORGOT PIN VIA FREE GOOGLE AUTHENTICATOR 2FA OR BACKUP CODE */}
            {activePopup === 'forgot' && (
              <div className="space-y-3.5 pt-1 text-center">
                <div
                  style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                  className="w-12 h-12 rounded-2xl text-white flex items-center justify-center mx-auto shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)]"
                >
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h3 className={`text-[16.5px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {lang === 'bn' ? 'Google 2FA দিয়ে পিন রিসেট' : 'Reset PIN via Google 2FA'}
                  </h3>
                  <p className="text-[11.5px] text-slate-400 font-medium mt-1 leading-relaxed">
                    {twoStepTotpEnabled
                      ? (lang === 'bn'
                          ? 'আপনার Google Authenticator ৬-ডিজিট কোড অথবা ব্যাকআপ কোড দিয়ে সাথে সাথে পিন রিসেট করুন।'
                          : 'Enter your live 6-digit Google Authenticator code or an 8-char backup code to reset your PIN instantly.')
                      : (lang === 'bn'
                          ? 'প্রথমে Google Authenticator 2FA চালু করুন অথবা সাপোর্টে যোগাযোগ করুন।'
                          : 'Enable Google Authenticator 2FA first or contact support for manual recovery.')}
                  </p>
                </div>

                {twoStepTotpEnabled && (
                  <>
                    <input
                      type="text"
                      value={forgotTotpCode}
                      onChange={(e) => setForgotTotpCode(e.target.value.trim())}
                      placeholder={lang === 'bn' ? '৬-ডিজিট 2FA কোড বা ব্যাকআপ কোড' : '6-digit 2FA or Backup Code'}
                      style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                      className={`w-full h-11 px-4 rounded-2xl text-xs font-mono font-bold outline-none border transition text-center ${
                        darkMode
                          ? 'bg-[#121A30] border-white/[0.1] focus:border-violet-400 placeholder:text-slate-500'
                          : 'bg-violet-50/45 border-violet-200 focus:border-violet-500 placeholder:text-slate-400'
                      }`}
                    />
                    {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}
                    <button
                      type="button"
                      disabled={totpBusy || !forgotTotpCode.trim()}
                      onClick={async () => {
                        setTotpBusy(true); setPopupError('');
                        try {
                          const raw = forgotTotpCode.trim();
                          const isSix = /^\d{6}$/.test(raw);
                          const res = await resetTwoStepPinWithTotp({
                            userId: uid,
                            totpCode: isSix ? raw : undefined,
                            backupCode: isSix ? undefined : raw,
                            disablePin: true
                          });
                          if (res?.success) {
                            playAppSound('success');
                            setActivePopup(null);
                            if (onUpdateTwoStepState) onUpdateTwoStepState(false, 4, '', false, true, res.backupCodesRemaining);
                            setFeedback({
                              type: 'success',
                              text: lang === 'bn' ? 'Google 2FA দিয়ে পিন সফলভাবে রিসেট হয়েছে!' : 'PIN safely reset via Google 2FA!'
                            });
                          }
                        } catch (err) {
                          setPopupError(err.message || 'Invalid code');
                        } finally {
                          setTotpBusy(false);
                        }
                      }}
                      style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                      className="w-full h-[48px] rounded-full text-white font-black text-[13px] active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {totpBusy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={15} />}
                      <span>{lang === 'bn' ? 'পিন রিসেট ও আনলক করুন' : 'Reset & Unlock PIN'}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* POPUP D: GUIDED GOOGLE AUTHENTICATOR SETUP (STEP 1: QR + COPY KEY WITH FEEDBACK + CONTINUE -> STEP 2: 6-DIGIT VERIFY -> AUTO TPK PIN!) */}
            {activePopup === 'totp_setup' && (
              <div className="space-y-3 pt-1 text-center">
                <div
                  style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                  className="w-12 h-12 rounded-2xl text-white flex items-center justify-center mx-auto shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)]"
                >
                  <QrCode size={22} />
                </div>
                <h3 className={`text-[16px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {totpStep === 'qr'
                    ? (lang === 'bn' ? 'Google Authenticator সেটআপ' : 'Setup Google Authenticator')
                    : (lang === 'bn' ? '৬-ডিজিট কোড ভেরিফাই করুন' : 'Enter 6-Digit Authenticator Code')}
                </h3>

                {totpStep === 'qr' ? (
                  <div className="space-y-3">
                    <p className="text-[11.5px] text-slate-400 leading-relaxed font-medium">
                      {totpRedirectToPin
                        ? (lang === 'bn'
                            ? 'TPK লক চালু করতে হলে প্রথমে Google Authenticator অ্যাপে নিচের QR স্ক্যান বা কী কপি করে সেটআপ করতে হবে।'
                            : 'To turn ON TPK Lock, please set up this key in Google Authenticator first.')
                        : (lang === 'bn'
                            ? 'Google Authenticator অ্যাপে নিচের QR স্ক্যান করুন অথবা কী কপি করে যোগ করুন, তারপর Continue চাপুন।'
                            : 'Scan this QR or copy the setup key into Google Authenticator, then tap Continue.')}
                    </p>

                    {totpQrData.qrUrl ? (
                      <img src={totpQrData.qrUrl} alt="Google 2FA QR" className="w-44 h-44 mx-auto rounded-2xl bg-white p-2.5 border border-violet-200 shadow-sm" />
                    ) : (
                      <div className="py-10 flex justify-center"><Loader2 size={24} className="animate-spin text-violet-500" /></div>
                    )}

                    {totpQrData.secret && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          {lang === 'bn' ? 'ম্যানুয়াল সেটআপ কী (ট্যাপ করে কপি করুন)' : 'Manual Setup Key (Tap to Copy)'}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              if (navigator.clipboard?.writeText) {
                                await navigator.clipboard.writeText(totpQrData.secret);
                              } else {
                                const ta = document.createElement('textarea');
                                ta.value = totpQrData.secret;
                                document.body.appendChild(ta);
                                ta.select();
                                document.execCommand('copy');
                                document.body.removeChild(ta);
                              }
                            } catch (_) {}
                            playAppSound('success');
                            if (window.Telegram?.WebApp?.HapticFeedback) {
                              try { window.Telegram.WebApp.HapticFeedback.notificationOccurred('success'); } catch (_) {}
                            }
                            setTotpKeyCopied(true);
                            setTimeout(() => setTotpKeyCopied(false), 2500);
                          }}
                          className={`w-full px-3.5 py-2.5 rounded-2xl border font-mono text-[11.5px] font-bold flex items-center justify-between gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                            totpKeyCopied
                              ? 'bg-emerald-500/18 border-emerald-400 text-emerald-500'
                              : (darkMode ? 'bg-white/[0.06] border-white/[0.12] text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-900')
                          }`}
                        >
                          <span className="truncate">{totpQrData.secret}</span>
                          <span className="inline-flex items-center gap-1 shrink-0 font-sans text-[11px] font-black">
                            {totpKeyCopied ? (
                              <>
                                <Check size={14} strokeWidth={2.8} />
                                <span>{lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!'}</span>
                              </>
                            ) : (
                              <>
                                <Copy size={13} />
                                <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    )}

                    {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}

                    <button
                      type="button"
                      disabled={totpBusy || !totpQrData.secret}
                      onClick={() => {
                        playAppSound('tap');
                        setPopupError('');
                        setTotpCodeInput('');
                        setTotpStep('verify');
                      }}
                      style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                      className="w-full h-[48px] rounded-full text-white font-black text-[13px] active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <span>{lang === 'bn' ? 'Continue →' : 'Continue →'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[11.5px] text-slate-400 leading-relaxed">
                      {lang === 'bn'
                        ? 'Google Authenticator অ্যাপে দেখানো ৬-ডিজিট কোডটি নিচে বসান।'
                        : 'Enter the live 6-digit code shown in Google Authenticator below.'}
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpCodeInput}
                      onChange={(e) => setTotpCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      autoFocus
                      style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                      className={`w-full h-12 px-4 rounded-2xl text-lg font-mono font-black tracking-[0.38em] outline-none border text-center ${
                        darkMode ? 'bg-[#121A30] border-white/[0.12] text-white' : 'bg-violet-50/45 border-violet-200'
                      }`}
                    />
                    {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => { setTotpStep('qr'); setPopupError(''); }}
                        className={`px-4 h-[48px] rounded-full text-xs font-extrabold border cursor-pointer ${
                          darkMode ? 'bg-white/[0.05] border-white/[0.1] text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {lang === 'bn' ? '← ব্যাক' : '← Back'}
                      </button>
                      <button
                        type="button"
                        disabled={totpBusy || totpCodeInput.length !== 6}
                        onClick={async () => {
                          setTotpBusy(true); setPopupError('');
                          try {
                            const res = await confirmTwoStepTotp({ userId: uid, totpCode: totpCodeInput });
                            if (res?.success) {
                              playAppSound('success');
                              if (onUpdateTwoStepState) onUpdateTwoStepState(twoStepEnabled, activeSavedLen, '', false, true, res.backupCodesRemaining || 0);
                              if (totpRedirectToPin) {
                                // Smoothly proceed straight to Set TPK PIN keypad!
                                setPin('');
                                setEnableStep('pin');
                                setTotpRedirectToPin(false);
                                setActivePopup('enable');
                              } else {
                                setActivePopup(null);
                                setFeedback({
                                  type: 'success',
                                  text: lang === 'bn' ? 'Google Authenticator সফলভাবে চালু হয়েছে! এখন TPK লক চালু করতে পারবেন।' : 'Google Authenticator activated! You can now turn ON TPK Lock.'
                                });
                              }
                            }
                          } catch (err) {
                            setPopupError(err.message || 'Invalid 6-digit code');
                          } finally {
                            setTotpBusy(false);
                          }
                        }}
                        style={{ background: 'linear-gradient(100deg, #059669 0%, #10B981 100%)' }}
                        className="flex-1 h-[48px] rounded-full text-white font-black text-[13px] cursor-pointer disabled:opacity-50"
                      >
                        {totpBusy ? (lang === 'bn' ? 'যাচাই হচ্ছে...' : 'Verifying...') : (lang === 'bn' ? 'ভেরিফাই ও চালু করুন' : 'Verify & Activate')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* POPUP E: DISABLE GOOGLE 2FA */}
            {activePopup === 'totp_disable' && (
              <div className="space-y-3 pt-1 text-center">
                <h3 className={`text-[16px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'Google 2FA বন্ধ করুন' : 'Disable Google 2FA'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'নিশ্চিত করতে বর্তমান ৬-ডিজিট 2FA কোড বা ব্যাকআপ কোড দিন।' : 'Enter your current 6-digit 2FA or backup code to confirm.'}
                </p>
                <input
                  type="text"
                  value={totpCodeInput}
                  onChange={(e) => setTotpCodeInput(e.target.value.trim())}
                  placeholder="123456"
                  style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                  className={`w-full h-11 px-4 rounded-2xl text-sm font-mono font-bold outline-none border text-center ${
                    darkMode ? 'bg-[#121A30] border-white/[0.1] text-white' : 'bg-violet-50/45 border-violet-200'
                  }`}
                />
                {popupError && <p className="text-[11.5px] font-bold text-rose-500">{popupError}</p>}
                <button
                  type="button"
                  disabled={totpBusy || !totpCodeInput.trim()}
                  onClick={async () => {
                    setTotpBusy(true); setPopupError('');
                    try {
                      const raw = totpCodeInput.trim();
                      const isSix = /^\d{6}$/.test(raw);
                      const res = await disableTwoStepTotp({
                        userId: uid,
                        totpCode: isSix ? raw : undefined,
                        backupCode: isSix ? undefined : raw
                      });
                      if (res?.success) {
                        playAppSound('success');
                        setActivePopup(null);
                        if (onUpdateTwoStepState) onUpdateTwoStepState(twoStepEnabled, activeSavedLen, '', false, false, 0);
                      }
                    } catch (err) {
                      setPopupError(err.message || 'Invalid code');
                    } finally {
                      setTotpBusy(false);
                    }
                  }}
                  className="w-full h-[46px] rounded-full bg-rose-600 text-white font-black text-[12.5px] cursor-pointer disabled:opacity-50"
                >
                  {totpBusy ? '...' : (lang === 'bn' ? 'নিশ্চিত ও বন্ধ করুন' : 'Confirm Disable')}
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// ============================================================================
// DEDICATED CUSTOMER SUPPORT PAGE (OPENED FROM PROFILE)
// ============================================================================
function SupportPage({
  user,
  onBack,
  darkMode = false,
  lang = 'en'
}) {
  const [supportCategory, setSupportCategory] = useState(null);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMsg, setSupportMsg] = useState('');
  const [supportImagePreview, setSupportImagePreview] = useState(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [isSendingSupport, setIsSendingSupport] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState(null);

  const SUPPORT_CATEGORIES = [
    {
      id: 'Account',
      titleBn: 'অ্যাকাউন্ট',
      titleEn: 'Account',
      subjectBn: 'অ্যাকাউন্ট সংক্রান্ত সমস্যা',
      subjectEn: 'Account Support Request',
      iconBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/25',
      IconComp: User
    },
    {
      id: 'Buy',
      titleBn: 'ক্রিপ্টো বাই',
      titleEn: 'Buy',
      subjectBn: 'ক্রিপ্টো বাই সংক্রান্ত সমস্যা',
      subjectEn: 'Buy Crypto Support Request',
      iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
      IconComp: Coins
    },
    {
      id: 'Sell',
      titleBn: 'ক্রিপ্টো সেল',
      titleEn: 'Sell',
      subjectBn: 'ক্রিপ্টো সেল সংক্রান্ত সমস্যা',
      subjectEn: 'Sell Crypto Support Request',
      iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/25',
      IconComp: ArrowRightLeft
    },
    {
      id: 'Add Money',
      titleBn: 'অ্যাড মানি',
      titleEn: 'Add Money',
      subjectBn: 'অ্যাড মানি ও TrxID সংক্রান্ত সমস্যা',
      subjectEn: 'Add Money / Deposit Support Request',
      iconBg: 'bg-pink-500/15 text-pink-600 dark:text-pink-400 border-pink-500/25',
      IconComp: PlusCircle
    },
    {
      id: 'Withdraw',
      titleBn: 'উইথড্র',
      titleEn: 'Withdraw',
      subjectBn: 'উইথড্র সংক্রান্ত সমস্যা',
      subjectEn: 'Withdrawal Support Request',
      iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
      IconComp: Wallet
    },
    {
      id: 'Others',
      titleBn: 'অন্যান্য',
      titleEn: 'Others',
      subjectBn: 'অন্যান্য বিষয় সংক্রান্ত সহায়তা',
      subjectEn: 'General / Other Support Request',
      iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
      IconComp: HelpCircle
    }
  ];

  const handleSelectSupportCategory = (cat) => {
    playAppSound('confirm');
    setSupportCategory(cat);
    setSupportSubject(lang === 'bn' ? cat.subjectBn : cat.subjectEn);
    setSupportFeedback(null);
  };

  const handleSupportImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      playAppSound('error');
      return;
    }
    setIsCompressingImage(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const MAX_DIM = 1000;
          let w = img.width;
          let h = img.height;
          if (w > h && w > MAX_DIM) {
            h = Math.round((h * MAX_DIM) / w);
            w = MAX_DIM;
          } else if (h > MAX_DIM) {
            w = Math.round((w * MAX_DIM) / h);
            h = MAX_DIM;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.75);
          setSupportImagePreview(compressedDataUrl);
        } catch (_) {
          setSupportImagePreview(event.target.result);
        } finally {
          setIsCompressingImage(false);
        }
      };
      img.onerror = () => setIsCompressingImage(false);
      img.src = event.target.result;
    };
    reader.onerror = () => setIsCompressingImage(false);
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 max-w-md mx-auto pb-2 relative">
      {/* 1. CARD-LESS LUXURY SUPPORT HEADER */}
      <div className="relative pt-1 px-0.5">
        <img
          src={roseBotanicalArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -right-4 -top-4 w-36 h-36 object-contain ${
            darkMode ? 'opacity-[0.22] brightness-125' : 'opacity-[0.38]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)',
            maskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)'
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)' }}
              className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]"
            >
              <Headphones size={18} strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <h2 className={`text-[17px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Support Center'}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                {supportCategory
                  ? (lang === 'bn' ? 'সমস্যার বিস্তারিত লিখে সাবমিট করুন' : 'Fill out details & submit ticket')
                  : (lang === 'bn' ? 'যে বিষয়ে সহায়তা প্রয়োজন তা বাছুন' : 'Select the topic you need help with')}
              </p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 whitespace-nowrap ${
            darkMode
              ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {lang === 'bn' ? '২৪/৭ লাইভ' : '24/7 LIVE'}
          </span>
        </div>
      </div>

      {/* 2. UNIFIED FROSTED LUXURY SUPPORT SHEET */}
      <div className={`p-4 rounded-[28px] border relative overflow-hidden ${
        darkMode
          ? 'bg-[#0D1322]/95 border-white/[0.08] text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-violet-100/90 text-slate-900 shadow-[0_14px_34px_-16px_rgba(109,40,217,0.16)]'
      }`}>
        {supportFeedback ? (
          <div className="py-5 text-center space-y-3.5 animate-in zoom-in-95 duration-200 relative z-10">
            {supportFeedback.success ? (
              <LuxurySuccessEmblem size={76} />
            ) : (
              <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center border bg-rose-500/15 text-rose-500 border-rose-500/30">
                <AlertCircle size={30} />
              </div>
            )}
            <div>
              <h4 className={`text-base font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {supportFeedback.success
                  ? (lang === 'bn' ? 'সাপোর্ট রিকোয়েস্ট পাঠানো হয়েছে!' : 'Support Ticket Sent!')
                  : (lang === 'bn' ? 'পাঠাতে ব্যর্থ হয়েছে' : 'Submission Failed')}
              </h4>
              {supportFeedback.ticketId && (
                <span className="inline-block mt-1 px-3 py-0.5 rounded-full bg-violet-500/15 text-violet-500 border border-violet-400/30 text-[10.5px] font-mono font-bold">
                  Ticket #{supportFeedback.ticketId.slice(0, 8).toUpperCase()}
                </span>
              )}
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {supportFeedback.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSupportCategory(null);
                setSupportFeedback(null);
                onBack();
              }}
              style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
              className="w-full mt-2 h-[48px] text-white font-black rounded-full text-xs shadow-md active:scale-95 transition-all cursor-pointer"
            >
              {lang === 'bn' ? 'ঠিক আছে' : 'Done'}
            </button>
          </div>
        ) : !supportCategory ? (
          <div className="space-y-3 relative z-10 animate-in fade-in duration-200">
            <div className={`px-3 py-2.5 rounded-2xl border text-[11.5px] font-bold leading-snug ${
              darkMode
                ? 'bg-violet-500/12 border-violet-400/25 text-violet-200'
                : 'bg-violet-50/75 border-violet-200/80 text-[#6D28D9]'
            }`}>
              {lang === 'bn'
                ? 'কোন বিষয়ে আপনার সাহায্য প্রয়োজন সিলেক্ট করুন:'
                : 'Choose the topic you need assistance with:'}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {SUPPORT_CATEGORIES.map((cat) => {
                const IconC = cat.IconComp;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectSupportCategory(cat)}
                    className={`p-3 rounded-[20px] border text-left transition-all active:scale-95 cursor-pointer flex items-center gap-2.5 group ${
                      darkMode
                        ? 'bg-[#121A30] hover:bg-[#16213C] border-violet-400/18 hover:border-violet-400/40'
                        : 'bg-gradient-to-b from-white to-violet-50/45 hover:to-violet-50 border-violet-200/75 hover:border-violet-300 shadow-2xs'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 ${cat.iconBg}`}>
                      <IconC size={16} />
                    </div>
                    <span className={`font-extrabold text-[12px] leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {lang === 'bn' ? cat.titleBn : cat.titleEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 relative z-10 animate-in slide-in-from-right-4 duration-200">
            <div className={`p-3 rounded-2xl border ${
              darkMode ? 'bg-[#121A30] border-violet-400/30' : 'bg-violet-50/65 border-violet-200/90'
            }`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-black uppercase tracking-wider ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                  {lang === 'bn' ? 'বিষয়' : 'Subject'}
                </span>
                <button
                  type="button"
                  onClick={() => setSupportCategory(null)}
                  className={`text-[10.5px] font-extrabold hover:underline cursor-pointer ${darkMode ? 'text-fuchsia-300' : 'text-[#7C3AED]'}`}
                >
                  {lang === 'bn' ? 'পরিবর্তন করুন' : 'Change'}
                </button>
              </div>
              <div className={`text-[12.5px] font-black leading-snug ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {supportSubject}
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5">
                {lang === 'bn' ? 'সমস্যার বিস্তারিত বিবরণ *' : 'Issue Details *'}
              </label>
              <textarea
                rows={4}
                value={supportMsg}
                onChange={(e) => setSupportMsg(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'আপনার সমস্যার বিস্তারিত এখানে লিখুন (যেমন: TrxID, টাকার পরিমাণ বা ওয়ালেট নাম্বার)...'
                    : 'Describe your issue in detail (e.g., TrxID, amount, or wallet number)...'
                }
                style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                className={`w-full rounded-2xl p-3 text-xs font-medium outline-none resize-none border transition-all ${
                  darkMode
                    ? 'bg-[#121A30] border-white/[0.09] focus:border-violet-400 placeholder:text-slate-500'
                    : 'bg-violet-50/35 border-violet-200/80 focus:bg-white focus:border-violet-500 placeholder:text-slate-400'
                }`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10.5px] font-extrabold text-slate-400 uppercase tracking-wider">
                  {lang === 'bn' ? 'স্ক্রিনশট / ছবি (ঐচ্ছিক)' : 'Screenshot (Optional)'}
                </label>
                {supportImagePreview && (
                  <button
                    type="button"
                    onClick={() => setSupportImagePreview(null)}
                    className="text-[10.5px] font-bold text-rose-500 hover:underline cursor-pointer"
                  >
                    {lang === 'bn' ? 'মুছে ফেলুন' : 'Remove'}
                  </button>
                )}
              </div>

              {supportImagePreview ? (
                <div className={`relative rounded-2xl overflow-hidden border p-2.5 flex items-center gap-3 ${
                  darkMode ? 'bg-[#121A30] border-emerald-500/45' : 'bg-emerald-50/70 border-emerald-300'
                }`}>
                  <img
                    src={supportImagePreview}
                    alt="Preview"
                    className="w-14 h-14 object-cover rounded-xl border border-emerald-500/40 shrink-0 bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-emerald-500 truncate">
                      {lang === 'bn' ? '✓ স্ক্রিনশট যুক্ত হয়েছে' : '✓ Screenshot Attached'}
                    </p>
                    <p className="text-[10.5px] text-slate-400 font-semibold mt-0.5 leading-snug">
                      {lang === 'bn' ? 'সাবমিট করলে সরাসরি সাপোর্ট টিমে যাবে' : 'Will be sent directly to support team'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSupportImagePreview(null)}
                    className="w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform"
                  >
                    <X size={14} strokeWidth={2.5} />
                  </button>
                </div>
              ) : (
                <label className={`w-full py-3 px-3 rounded-2xl border border-dashed flex items-center justify-center gap-2 text-xs font-bold cursor-pointer transition-all ${
                  darkMode
                    ? 'bg-white/[0.03] border-violet-400/30 text-slate-300 hover:border-violet-400'
                    : 'bg-violet-50/35 border-violet-200 text-[#6D28D9] hover:border-violet-400'
                }`}>
                  <Camera size={15} className="text-violet-500 shrink-0" />
                  <span>
                    {isCompressingImage
                      ? (lang === 'bn' ? 'ছবি প্রস্তুত হচ্ছে...' : 'Processing image...')
                      : (lang === 'bn' ? '+ স্ক্রিনশট আপলোড করুন' : '+ Upload Screenshot (Optional)')}
                  </span>
                  <input type="file" accept="image/*" onChange={handleSupportImageChange} className="hidden" />
                </label>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSupportCategory(null)}
                className={`flex-1 h-[48px] rounded-full font-black text-xs active:scale-95 transition-all cursor-pointer border ${
                  darkMode ? 'bg-white/[0.05] border-white/[0.09] text-slate-300' : 'bg-violet-50 border-violet-200 text-slate-700'
                }`}
              >
                {lang === 'bn' ? 'পেছনে যান' : 'Back'}
              </button>
              <button
                type="button"
                disabled={isSendingSupport || isCompressingImage || !supportMsg.trim()}
                onClick={async () => {
                  if (!supportMsg.trim()) return;
                  setIsSendingSupport(true);
                  try {
                    const res = await submitSupportMessage({
                      userId: user?.id,
                      name: user?.first_name,
                      username: user?.username,
                      category: supportCategory?.id || 'Others',
                      subject: supportSubject,
                      message: supportMsg.trim(),
                      imageBase64: supportImagePreview || null
                    });
                    setSupportMsg('');
                    setSupportImagePreview(null);
                    playAppSound('success');
                    setSupportFeedback({
                      success: true,
                      ticketId: res?.ticketId || '',
                      message: lang === 'bn'
                        ? 'আপনার মেসেজ সফলভাবে আমাদের সাপোর্ট টিমে পাঠানো হয়েছে। অ্যাডমিন টিম খুব শীঘ্রই উত্তর দিবে।'
                        : 'Your support ticket has been sent to our team. We will reply shortly.'
                    });
                  } catch (err) {
                    playAppSound('error');
                    setSupportFeedback({
                      success: false,
                      message: err.message || (lang === 'bn' ? 'পাঠাতে সমস্যা হয়েছে, আবার চেষ্টা করুন।' : 'Failed to send, try again.')
                    });
                  } finally {
                    setIsSendingSupport(false);
                  }
                }}
                style={{
                  background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                  boxShadow: '0 12px 24px -8px rgba(139, 92, 246, 0.5)'
                }}
                className="flex-[1.6] h-[48px] text-white rounded-full font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSendingSupport ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <Send size={14} />
                    <span>{lang === 'bn' ? 'সাবমিট করুন' : 'Submit Ticket'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TRANSFER MONEY PAGE (P2P INSTANT SAFE BALANCE TRANSFER WITH FLOWER ART)
// ============================================================================
function TransferMoneyPage({
  user,
  balance = 0,
  mbsId,
  twoStepEnabled = false,
  twoStepLength = 4,
  onGoToTwoStep,
  onBack,
  reloadData,
  darkMode = false,
  lang = 'en'
}) {
  // Step 1 = Search & Select User, Step 2 = Amount & Gift/Note
  // NOTE: Per user instruction: "sathe step systeam thakbe but ota dekha jabe na" (No visible step 1/2 indicator!)
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(true);
  const [pastedFeedback, setPastedFeedback] = useState(false);
  const [directLookupError, setDirectLookupError] = useState('');

  // 5 Users per scroll pagination with Batch Preload Protection
  const [visibleCount, setVisibleCount] = useState(5);
  const [isBatchLoading, setIsBatchLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef(null);
  const topRef = useRef(null);

  // Auto-scroll to top helper that unfocuses keyboard and resets scroll across all viewport containers
  const scrollToPageTop = useCallback(() => {
    // 1. Unfocus any active input/keyboard immediately
    try {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch (_) {}

    // 2. Perform scroll reset across window and document
    const performScroll = () => {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch (_) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      if (topRef.current) {
        try {
          topRef.current.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
        } catch (_) {
          try {
            topRef.current.scrollIntoView();
          } catch (_) {}
        }
      }
    };

    performScroll();
    requestAnimationFrame(performScroll);
    setTimeout(performScroll, 50);
    setTimeout(performScroll, 120);
    setTimeout(performScroll, 250);
  }, []);

  // When switching between recipient list (Screen 1) and transfer details (Screen 2), guarantee view starts at the very top
  useEffect(() => {
    scrollToPageTop();
  }, [selectedRecipient, scrollToPageTop]);

  // When search query or results change, preload the first 5 avatars so all 5 reveal simultaneously in order
  useEffect(() => {
    let cancelled = false;
    setVisibleCount(5);
    setIsBatchLoading(true);

    if (!searchResults || searchResults.length === 0) {
      if (!isSearching) setIsBatchLoading(false);
      return;
    }

    const first5 = searchResults.slice(0, 5);
    preloadUserAvatarsBatch(first5).then(() => {
      if (!cancelled) {
        setIsBatchLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [searchQuery, searchResults, isSearching]);

  const visibleUsers = useMemo(() => {
    return (searchResults || []).slice(0, visibleCount);
  }, [searchResults, visibleCount]);

  const hasMore = visibleCount < (searchResults?.length || 0);

  // Next 5 on scroll: preloads images before revealing to guarantee serial order (never bottom-up!)
  const loadMoreUsers = useCallback(async () => {
    if (isLoadingMore || isBatchLoading || !hasMore) return;
    setIsLoadingMore(true);
    const next5 = (searchResults || []).slice(visibleCount, visibleCount + 5);
    await preloadUserAvatarsBatch(next5);
    setVisibleCount(prev => Math.min(prev + 5, searchResults?.length || 0));
    setIsLoadingMore(false);
  }, [isLoadingMore, isBatchLoading, hasMore, searchResults, visibleCount]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
          loadMoreUsers();
        }
      },
      { threshold: 0.1, rootMargin: '120px' }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, loadMoreUsers]);

  // Window scroll fallback listener
  useEffect(() => {
    const handleScroll = () => {
      if (isLoadingMore || !hasMore) return;
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const clientHeight = window.innerHeight || document.documentElement.clientHeight;
      if (scrollTop + clientHeight >= scrollHeight - 140) {
        loadMoreUsers();
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasMore, isLoadingMore, loadMoreUsers]);

  // Step 2 Form State
  const [amount, setAmount] = useState('');
  const [transferType, setTransferType] = useState('direct'); // 'direct' | 'gift'
  const [giftTheme, setGiftTheme] = useState('surprise'); // 'surprise' | 'love' | 'salami' | 'birthday' | 'congrats'
  const [comment, setComment] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Modals & Submission
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinError, setPinError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transferSuccessData, setTransferSuccessData] = useState(null);

  // Quick Amount Chips
  const quickAmounts = [20, 50, 100, 500, 1000];

  // Gift Theme Configurations (Backed by 3D PremiumGiftArtwork)
  const giftThemes = Object.values(GIFT_THEME_META);

  // Live Debounced User Search (Searches by Name, Username, UID, or TrustPay MBS ID)
  useEffect(() => {
    let cancelled = false;
    const clean = searchQuery.trim();

    const fetchUsers = async () => {
      setIsSearching(true);
      setDirectLookupError('');
      try {
        const users = await searchUsers(clean, user?.id);
        const myUidStr = String(user?.id || '').trim();
        const myMbsStr = String(mbsId || user?.mbsId || '').trim().toUpperCase();
        const filtered = (users || []).filter(u => {
          const uUidStr = String(u.userId || '').trim();
          const uMbsStr = String(u.mbsId || '').trim().toUpperCase();
          if (myUidStr && uUidStr === myUidStr) return false;
          if (myMbsStr && uMbsStr === myMbsStr) return false;
          return true;
        });
        if (!cancelled) {
          setSearchResults(filtered);
        }
      } catch (err) {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    };

    const timer = setTimeout(fetchUsers, clean ? 250 : 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, user?.id]);

  // Paste into search box
  const handlePasteSearch = async () => {
    try {
      const applyText = (text) => {
        if (text && text.trim()) {
          setSearchQuery(text.trim());
          setPastedFeedback(true);
          playAppSound('tap');
          setTimeout(() => setPastedFeedback(false), 1800);
        }
      };

      if (window.Telegram?.WebApp?.readTextFromClipboard) {
        window.Telegram.WebApp.readTextFromClipboard((clip) => {
          if (clip) applyText(clip);
        });
        return;
      }
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        applyText(text);
      }
    } catch (_) {}
  };

  // Direct lookup fallback if user entered an exact ID that wasn't in top search
  const handleDirectLookup = async () => {
    const clean = searchQuery.trim();
    if (!clean) return;
    setIsSearching(true);
    setDirectLookupError('');
    try {
      const res = await lookupRecipientUser(clean, user?.id);
      const found = res?.recipient || res?.user;
      const myUidStr = String(user?.id || '').trim();
      const myMbsStr = String(mbsId || user?.mbsId || '').trim().toUpperCase();

      if (res?.isSelf || String(found?.userId) === myUidStr || String(found?.mbsId || '').toUpperCase() === myMbsStr) {
        setDirectLookupError(lang === 'bn' ? 'নিজের অ্যাকাউন্টে টাকা ট্রান্সফার করা যাবে না!' : 'Cannot transfer to your own account!');
        playAppSound('error');
        return;
      }

      if (res?.success && res?.found && found) {
        playAppSound('tap');
        scrollToPageTop();
        setSelectedRecipient(found);
      } else {
        setDirectLookupError(res?.error || (lang === 'bn' ? 'এই আইডিতে কোনো অ্যাকাউন্ট পাওয়া যায়নি' : 'No account found with this ID'));
        playAppSound('error');
      }
    } catch (e) {
      setDirectLookupError(e.message || (lang === 'bn' ? 'অ্যাকাউন্ট খুঁজতে সমস্যা হয়েছে' : 'Lookup failed'));
      playAppSound('error');
    } finally {
      setIsSearching(false);
    }
  };

  // Step 2 Submission Trigger
  const handleInitiateTransfer = () => {
    const amt = parseFloat(String(amount || '').replace(/,/g, '').trim());
    if (!selectedRecipient) {
      playAppSound('error');
      return;
    }
    const myUidStr = String(user?.id || '').trim();
    const myMbsStr = String(mbsId || user?.mbsId || '').trim().toUpperCase();
    if (String(selectedRecipient.userId) === myUidStr || String(selectedRecipient.mbsId || '').toUpperCase() === myMbsStr) {
      playAppSound('error');
      setErrorMessage(lang === 'bn' ? 'নিজের অ্যাকাউন্টে টাকা ট্রান্সফার করা যাবে না!' : 'Cannot transfer to your own account!');
      return;
    }
    if (!amt || isNaN(amt) || amt < 10) {
      playAppSound('error');
      setErrorMessage(lang === 'bn' ? 'সর্বনিম্ন ১০ টাকা ট্রান্সফার করতে হবে' : 'Minimum transfer is 10 BDT');
      return;
    }
    if (amt > 5000) {
      playAppSound('error');
      setErrorMessage(lang === 'bn' ? 'একবারে সর্বোচ্চ ৫,০০০ টাকা ট্রান্সফার করা যাবে' : 'Maximum transfer is 5,000 BDT');
      return;
    }
    if (amt > balance) {
      playAppSound('error');
      setErrorMessage(lang === 'bn' ? 'আপনার অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই!' : 'Insufficient balance!');
      return;
    }

    setErrorMessage('');
    playAppSound('confirm');
    if (twoStepEnabled) {
      setShowPinModal(true);
    } else {
      setShowConfirmModal(true);
    }
  };

  const handleConfirmPinAndTransfer = async (enteredPin = '') => {
    setIsSubmitting(true);
    setPinError('');
    try {
      const cleanComment = comment.trim().slice(0, 100);
      const res = await submitTransferMoney({
        userId: user?.id || 123456789,
        senderId: user?.id || 123456789,
        recipientQuery: selectedRecipient.userId || selectedRecipient.mbsId,
        amount: parseFloat(amount),
        comment: cleanComment,
        note: cleanComment,
        isGift: transferType === 'gift',
        giftTheme: transferType === 'gift' ? giftTheme : undefined,
        twoStepPin: enteredPin || undefined
      });

      if (res?.success) {
        setShowPinModal(false);
        setShowConfirmModal(false);
        playAppSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        setTransferSuccessData({
          transferId: res.transferId,
          amount: res.amount || parseFloat(amount),
          comment: cleanComment,
          isGift: transferType === 'gift',
          giftTheme,
          recipientName: selectedRecipient.name,
          recipientMbsId: selectedRecipient.mbsId,
          recipientUid: selectedRecipient.userId,
          recipientPhotoUrl: selectedRecipient.photoUrl
        });
        setAmount('');
        setComment('');
        if (reloadData) reloadData();
      }
    } catch (e) {
      playAppSound('error');
      const errMsg = e.message || (lang === 'bn' ? 'ট্রান্সফার সম্পন্ন করা যায়নি' : 'Transfer failed');
      if (showPinModal) {
        setPinError(errMsg);
      } else {
        setShowConfirmModal(false);
        setErrorMessage(errMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 pb-2 max-w-md mx-auto animate-in fade-in duration-300">
      {/* Scroll to Top Anchor */}
      <div ref={topRef} id="transfer-page-top-anchor" className="h-0 w-0 pointer-events-none opacity-0 m-0 p-0" />
      {/* ==================================================================== */}
      {/* SCREEN 1: SEARCH & SELECT RECIPIENT                                   */}
      {/* ==================================================================== */}
      {!selectedRecipient ? (
        <div className="space-y-4">
          {/* Top Luxury Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className={`w-9 h-9 rounded-full flex items-center justify-center border active:scale-90 transition-transform cursor-pointer shrink-0 ${
                  darkMode
                    ? 'bg-white/[0.06] border-white/10 text-white'
                    : 'bg-white border-violet-100 text-[#1E1B4B] shadow-xs'
                }`}
              >
                <ChevronLeft size={18} strokeWidth={2.5} />
              </button>
              <div className="min-w-0">
                <h2 className={`text-[15px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'মানি ট্রান্সফার' : 'P2P Transfer'}
                </h2>
                <p className="text-[10.5px] text-slate-400 font-semibold truncate">
                  {lang === 'bn' ? 'প্রাপক নির্বাচন করুন • ইনস্ট্যান্ট' : 'Select recipient • Instant P2P'}
                </p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 ${
              darkMode
                ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {lang === 'bn' ? '০% ফি' : '0% Fee'}
            </span>
          </div>

          {/* Card-less Hero Balance Stage (Unified HomePage & Withdraw Style) */}
          <div className="relative pt-1 pb-2 px-1 overflow-hidden">
            <img
              src={lotusLineArt}
              alt=""
              aria-hidden="true"
              className={`pointer-events-none select-none absolute -right-4 -top-4 w-36 h-36 object-contain ${
                darkMode ? 'opacity-[0.13] brightness-150' : 'opacity-[0.16]'
              }`}
            />
            <div className="relative z-10">
              <p className="text-[11px] font-bold text-slate-400 tracking-wide">
                {lang === 'bn' ? 'উপলব্ধ ব্যালেন্স' : 'Available Balance'}
              </p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className={`text-[20px] font-black ${darkMode ? 'text-violet-400' : 'text-[#6D28D9]'}`}>৳</span>
                <span className={`text-[34px] font-black tracking-tight leading-none tabular-nums ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {Math.floor(Number(balance || 0)).toLocaleString('en-US')}
                </span>
                <span className="text-[17px] font-extrabold text-slate-400 tabular-nums">
                  .{(Number(balance || 0).toFixed(2).split('.')[1] || '00')}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                  darkMode
                    ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                    : 'bg-violet-50 border-violet-200/80 text-violet-700'
                }`}>
                  <Zap size={10.5} className="text-fuchsia-500" />
                  {lang === 'bn' ? 'তাৎক্ষণিক P2P ট্রান্সফার' : 'Instant Zero-Fee P2P'}
                </span>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                  darkMode
                    ? 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                    : 'bg-white border-slate-200/80 text-slate-500'
                }`}>
                  {lang === 'bn' ? 'সর্বনিম্ন ৳১০' : 'Min ৳10'}
                </span>
              </div>
            </div>
          </div>

          {/* 1. Elevated Royal Violet Search Pill */}
          <div className="space-y-1.5">
            <div className={`relative flex items-center rounded-full border transition-all px-4 h-[50px] ${
              darkMode
                ? 'bg-[#0D1322]/90 border-white/[0.1] focus-within:border-violet-400 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.7)]'
                : 'bg-white border-violet-100 focus-within:border-violet-400 shadow-[0_10px_24px_-14px_rgba(109,40,217,0.22)]'
            }`}>
              <Search size={17} className="text-violet-500 dark:text-violet-400 mr-2.5 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'TrustPay ID বা নাম লিখুন...' : 'Enter TrustPay ID or name...'}
                style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                className="w-full bg-transparent text-xs sm:text-sm font-bold outline-none pr-20 placeholder:text-slate-400 placeholder:font-medium"
              />

              <div className="absolute right-1.5 flex items-center gap-1">
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center text-xs hover:bg-slate-200 cursor-pointer transition-colors"
                  >
                    <X size={13} strokeWidth={2.5} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePasteSearch}
                    style={pastedFeedback ? undefined : {
                      background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                      boxShadow: '0 6px 14px -4px rgba(139, 92, 246, 0.55)'
                    }}
                    className={`flex items-center gap-1 px-3.5 h-[36px] rounded-full text-[11px] font-black transition-all cursor-pointer active:scale-95 ${
                      pastedFeedback
                        ? 'bg-emerald-600 text-white'
                        : 'text-white'
                    }`}
                  >
                    {pastedFeedback ? (
                      <>
                        <Check size={12} strokeWidth={3} />
                        <span>{lang === 'bn' ? 'পেস্ট!' : 'Pasted!'}</span>
                      </>
                    ) : (
                      <>
                        <Clipboard size={12} />
                        <span>{lang === 'bn' ? 'পেস্ট' : 'Paste'}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Direct lookup error banner */}
            {directLookupError && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-2xl p-2.5 flex items-start gap-2 shadow-2xs">
                <AlertCircle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-300 font-medium leading-tight">{directLookupError}</p>
              </div>
            )}
          </div>

          {/* 2. Natural User List Header */}
          <div className="flex items-center justify-between px-1 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {searchQuery ? (lang === 'bn' ? 'অনুসন্ধানের ফলাফল' : 'Search Results') : (lang === 'bn' ? 'সক্রিয় ইউজার তালিকা' : 'Active Users')}
              </span>
              {searchResults.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                  {visibleUsers.length} / {searchResults.length} {lang === 'bn' ? 'জন' : 'users'}
                </span>
              )}
            </div>
            {isSearching && (
              <span className="flex items-center gap-1.5 text-[10.5px] text-purple-600 dark:text-purple-400 font-bold">
                <Loader2 size={12} className="animate-spin" />
                <span>{lang === 'bn' ? 'খোঁজা হচ্ছে...' : 'Searching...'}</span>
              </span>
            )}
          </div>

          {/* 3. User Items in Natural Flow (With Real Batch Skeleton Loading Animation) */}
          <div className="space-y-2.5">
            {/* Keyframe animation for serial top-to-bottom entrance */}
            <style>{`
              @keyframes slideDownIn {
                0% { opacity: 0; transform: translateY(-7px); }
                100% { opacity: 1; transform: translateY(0); }
              }
            `}</style>

            {(isSearching || isBatchLoading) && searchResults.length === 0 ? (
              // Initial/Search Skeleton Loading: 5 Skeleton Cards
              Array.from({ length: 5 }).map((_, idx) => (
                <UserProfileSkeletonCard key={`init-skel-${idx}`} darkMode={darkMode} />
              ))
            ) : isBatchLoading && searchResults.length > 0 ? (
              // Batch is preloading avatars in background: show 5 Skeleton Cards together
              Array.from({ length: 5 }).map((_, idx) => (
                <UserProfileSkeletonCard key={`batch-skel-${idx}`} darkMode={darkMode} />
              ))
            ) : visibleUsers.length > 0 ? (
              <>
                {visibleUsers.map((u, idx) => (
                  <UserRecipientCard
                    key={u.userId}
                    u={u}
                    index={idx}
                    onSelect={(sel) => {
                      const myUidStr = String(user?.id || '').trim();
                      const myMbsStr = String(mbsId || user?.mbsId || '').trim().toUpperCase();
                      if (String(sel?.userId) === myUidStr || String(sel?.mbsId || '').toUpperCase() === myMbsStr) {
                        playAppSound('error');
                        if (window.Telegram?.WebApp?.showAlert) {
                          window.Telegram.WebApp.showAlert(lang === 'bn' ? 'নিজের অ্যাকাউন্টে টাকা ট্রান্সফার করা যাবে না!' : 'Cannot transfer to your own account!');
                        }
                        return;
                      }
                      playAppSound('tap');
                      if (window.Telegram?.WebApp?.HapticFeedback) {
                        window.Telegram.WebApp.HapticFeedback.selectionChanged();
                      }
                      scrollToPageTop();
                      setSelectedRecipient(sel);
                    }}
                    darkMode={darkMode}
                    lang={lang}
                  />
                ))}

                {/* When scrolling down to load next 5 users: render 5 Skeleton Cards at bottom */}
                {isLoadingMore && (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <UserProfileSkeletonCard key={`more-skel-${idx}`} darkMode={darkMode} />
                  ))
                )}
              </>
            ) : !isSearching ? (
              <div className="py-10 px-4 text-center space-y-2 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto text-xl">
                  🔍
                </div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {searchQuery
                    ? (lang === 'bn' ? 'এই নামে কোনো অ্যাকাউন্ট পাওয়া যায়নি' : 'No account found with this search')
                    : (lang === 'bn' ? 'ইউজারের নাম বা আইডি লিখে খুঁজুন' : 'Search by name or ID')}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleDirectLookup}
                    className="mt-2 px-3 py-1.5 rounded-xl bg-purple-600 text-white font-black text-xs inline-flex items-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                  >
                    <Search size={12} />
                    <span>{lang === 'bn' ? 'সরাসরি আইডি দিয়ে খুঁজুন' : 'Direct Lookup by ID'}</span>
                  </button>
                )}
              </div>
            ) : null}

            {/* 4. Infinite Scroll Sentinel & 5-user Lazy Load Status */}
            {hasMore && !isLoadingMore && (
              <div ref={sentinelRef} className="pt-2">
                <button
                  type="button"
                  onClick={loadMoreUsers}
                  className="w-full py-2.5 rounded-2xl border border-dashed border-purple-300 dark:border-purple-800/80 bg-purple-50/50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 hover:bg-purple-100/60 dark:hover:bg-purple-950/60 text-xs font-bold transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <span>{lang === 'bn' ? `স্ক্রোল করুন অথবা আরো ৫ জন লোড করুন (${visibleUsers.length}/${searchResults.length})` : `Load 5 more (${visibleUsers.length}/${searchResults.length})`}</span>
                  <ChevronDown size={14} />
                </button>
              </div>
            )}
            {hasMore && isLoadingMore && (
              <div ref={sentinelRef} className="h-4" />
            )}
          </div>
        </div>
      ) : (
        /* ==================================================================== */
        /* SCREEN 2: TRANSFER DETAILS (AMOUNT, GIFT & NOTE)                    */
        /* ==================================================================== */
        <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap');
                  scrollToPageTop();
                  setSelectedRecipient(null);
                }}
                className="w-8 h-8 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center shadow-xs border border-slate-200 dark:border-slate-800 active:scale-95 transition-transform text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <ChevronRight size={16} className="rotate-180" strokeWidth={2.5} />
              </button>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                  {lang === 'bn' ? 'টাকা পাঠান' : 'Send Money'}
                </h2>
                <p className="text-[10px] text-slate-400 font-medium leading-none">
                  {lang === 'bn' ? 'পরিমাণ ও শুভেচ্ছা নির্বাচন করুন' : 'Amount & Note Details'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[9.5px] font-bold text-slate-400 block leading-tight">{lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}</span>
              <span className="text-xs font-black font-mono text-purple-600 dark:text-purple-400">৳{Number(balance || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Form Card */}
          <div className={`p-5 rounded-[28px] border shadow-sm space-y-4 relative overflow-hidden ${
            darkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
          }`}>
            {/* 1. Centered Recipient Profile & Small Name Underneath */}
            {(() => {
              const isSelectedBoss = Boolean(selectedRecipient.isOwner || selectedRecipient.userId === '8799135330' || selectedRecipient.mbsId === 'MT999999');
              return (
                <div className="relative flex flex-col items-center justify-center pt-1 pb-1">
                  {/* Top-Right Change Button */}
                  <button
                    type="button"
                    onClick={() => {
                      playAppSound('tap');
                      scrollToPageTop();
                      setSelectedRecipient(null);
                    }}
                    className={`absolute right-0 top-0 px-2.5 py-1 rounded-full text-[10px] font-black border cursor-pointer active:scale-95 transition-all ${
                      isSelectedBoss
                        ? 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-700/70'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? 'পরিবর্তন' : 'Change'}
                  </button>

                  {/* Centered Profile Avatar */}
                  <div className="relative flex items-center justify-center mb-2.5">
                    {isSelectedBoss ? (
                      <div className="relative flex items-center justify-center w-16 h-16 my-1.5">
                        <div className="absolute -inset-2 rounded-full bg-amber-400/20 blur-md pointer-events-none" />
                        <UserAvatarBox
                          userId={selectedRecipient.userId}
                          photoUrl={selectedRecipient.photoUrl}
                          name={selectedRecipient.name}
                          sizeClass="w-16 h-16 rounded-full text-xl shadow-md overflow-hidden"
                        />
                        <img
                          src={marufFrameImg}
                          alt="Royal Crown Frame"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[96px] h-[96px] max-w-none pointer-events-none z-20 drop-shadow-[0_4px_12px_rgba(245,158,11,0.55)]"
                        />
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[10px] text-slate-950 font-black shadow-xs z-30">
                          ✓
                        </span>
                      </div>
                    ) : (
                      <div className="relative flex items-center justify-center">
                        <div className="p-1 rounded-full bg-gradient-to-tr from-purple-500/20 via-indigo-500/20 to-pink-500/20 border border-purple-300/40 dark:border-purple-700/40 shadow-sm">
                          <UserAvatarBox
                            userId={selectedRecipient.userId}
                            photoUrl={selectedRecipient.photoUrl}
                            name={selectedRecipient.name}
                            sizeClass="w-16 h-16 rounded-full text-xl shadow-sm overflow-hidden"
                          />
                        </div>
                        <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[10px] text-white font-black shadow-xs">
                          ✓
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Small Centered Recipient Name & TrustPay ID Underneath */}
                  <div className="flex flex-col items-center text-center leading-tight">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      <h3 className={`font-black text-xs sm:text-sm tracking-tight ${
                        isSelectedBoss ? 'text-amber-900 dark:text-amber-200' : 'text-slate-800 dark:text-slate-100'
                      }`}>
                        {selectedRecipient.name}
                      </h3>
                      {isSelectedBoss && (
                        <span className="text-[8px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-1.5 py-0.5 rounded-full shadow-2xs">
                          👑 FOUNDER
                        </span>
                      )}
                    </div>
                    {!isSelectedBoss && (
                      <span className="mt-1 text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {selectedRecipient.mbsId}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 2. Borderless Centered Amount Entry (NO Box Around Input) */}
            <div className="py-2 text-center">
              <div className="flex items-baseline justify-center gap-1">
                <span className={`text-3xl sm:text-4xl font-black select-none transition-colors ${
                  amount ? 'text-purple-600 dark:text-purple-400' : 'text-slate-300 dark:text-slate-600'
                }`}>
                  ৳
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={amount}
                  onChange={e => {
                    setAmount(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="0"
                  style={{
                    color: darkMode ? '#ffffff' : '#0f172a',
                    width: `${Math.max(2, String(amount || '0').length + 0.6)}ch`,
                    maxWidth: '220px'
                  }}
                  className="bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-center text-4xl sm:text-5xl font-black font-mono tracking-tight placeholder:text-slate-300 dark:placeholder:text-slate-700 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>

              <div className="mt-1 flex items-center justify-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                  {lang === 'bn' ? 'পরিমাণ লিখুন (৳১০ - ৳৫,০০০)' : 'Enter amount (৳10 - ৳5,000)'}
                </span>
                <span className="text-[9.5px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                  {lang === 'bn' ? '০% ফি' : '0% Fee'}
                </span>
              </div>

              {/* Subtle Quick Amount Pills */}
              <div className="flex items-center justify-center flex-wrap gap-1.5 mt-3">
                {quickAmounts.map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      playAppSound('tap');
                      setAmount(val.toString());
                      if (errorMessage) setErrorMessage('');
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                      amount === val.toString()
                        ? 'bg-purple-600 text-white border-purple-600 font-black shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:border-purple-300'
                    }`}
                  >
                    ৳{val}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap');
                    const maxVal = Math.min(5000, roundBdt(balance || 0));
                    setAmount(maxVal.toFixed(2));
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-black border border-purple-300/80 dark:border-purple-800 bg-purple-500/10 text-purple-600 dark:text-purple-300 cursor-pointer active:scale-95"
                >
                  {lang === 'bn' ? 'সব' : 'Max'}
                </button>
              </div>
            </div>

            {/* 3. Third Section: Gift Option & Luxury 3D Gift Artworks */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap');
                    setTransferType('direct');
                  }}
                  className={`p-2.5 rounded-2xl border flex items-center gap-2.5 transition-all cursor-pointer text-left ${
                    transferType === 'direct'
                      ? 'bg-purple-500/12 border-purple-500 text-purple-700 dark:text-purple-300 font-black shadow-xs ring-1 ring-purple-500/30'
                      : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 font-bold'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    transferType === 'direct'
                      ? 'bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-xs'
                      : 'bg-slate-200/70 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                  }`}>
                    <Zap size={17} fill="currentColor" />
                  </div>
                  <div className="leading-tight min-w-0">
                    <span className="text-xs block font-black truncate">{lang === 'bn' ? 'সাধারণ পেমেন্ট' : 'Direct Send'}</span>
                    <span className="text-[9.5px] text-slate-400 block truncate">{lang === 'bn' ? 'সরাসরি ব্যালেন্স জমা' : 'Instant Credit'}</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap');
                    setTransferType(transferType === 'gift' ? 'direct' : 'gift');
                  }}
                  className={`p-2 rounded-2xl border flex items-center gap-2 transition-all cursor-pointer text-left relative overflow-hidden ${
                    transferType === 'gift'
                      ? 'bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 border-amber-400 text-amber-800 dark:text-amber-200 font-black shadow-sm ring-1 ring-amber-400/40'
                      : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 font-bold hover:border-amber-300/60'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <PremiumGiftArtwork theme={giftTheme} size={38} animated={transferType === 'gift'} />
                  </div>
                  <div className="leading-tight min-w-0">
                    <span className="text-xs block font-black truncate">{lang === 'bn' ? 'গিফট পাঠান' : 'Send Gift'}</span>
                    <span className="text-[9.5px] text-amber-600 dark:text-amber-400 block font-bold truncate">
                      {lang === 'bn' ? '3D গিফট ও অ্যানিমেশন' : '3D Gift & Animation'}
                    </span>
                  </div>
                </button>
              </div>

              {/* IF GIFT SELECTED: Luxury 3D Gift Artwork Selector & Message Box */}
              {transferType === 'gift' ? (
                <div className={`p-3.5 rounded-2xl border space-y-3 animate-in fade-in zoom-in-95 duration-200 ${
                  darkMode
                    ? 'bg-gradient-to-b from-slate-800/80 to-slate-900 border-amber-500/30 shadow-inner'
                    : 'bg-gradient-to-b from-amber-50/70 via-white to-rose-50/40 border-amber-200/90 shadow-2xs'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      <Sparkles size={12} className="text-amber-500" />
                      <span>{lang === 'bn' ? 'প্রিমিয়াম 3D গিফট বাছুন' : 'Choose 3D Luxury Gift'}</span>
                    </span>
                    <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30">
                      {GIFT_THEME_META[giftTheme]?.labelBn}
                    </span>
                  </div>

                  {/* 5 Custom 3D SVG Gift Cards */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {giftThemes.map(th => {
                      const isSelected = giftTheme === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => {
                            playAppSound('tap');
                            setGiftTheme(th.id);
                          }}
                          className={`group relative py-2 px-1 rounded-2xl border flex flex-col items-center justify-between transition-all cursor-pointer active:scale-95 ${
                            isSelected
                              ? darkMode
                                ? 'bg-gradient-to-b from-slate-800 to-slate-900 border-2 border-amber-400 shadow-[0_6px_18px_rgba(245,158,11,0.28)] -translate-y-0.5'
                                : 'bg-white border-2 border-amber-500 shadow-[0_6px_18px_rgba(245,158,11,0.22)] -translate-y-0.5'
                              : darkMode
                                ? 'bg-slate-800/50 border-slate-700/70 opacity-75 hover:opacity-100'
                                : 'bg-white/80 border-slate-200/80 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 text-[8px] font-black flex items-center justify-center shadow-xs z-20">
                              ✓
                            </span>
                          )}
                          <div className="w-11 h-11 flex items-center justify-center my-0.5">
                            <PremiumGiftArtwork theme={th.id} size={44} animated={isSelected} />
                          </div>
                          <span className={`text-[8.5px] font-extrabold leading-tight text-center line-clamp-1 w-full px-0.5 ${
                            isSelected ? 'text-amber-700 dark:text-amber-300 font-black' : 'text-slate-600 dark:text-slate-400'
                          }`}>
                            {th.labelBn}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Gift Message Note Input */}
                  <div>
                    <textarea
                      rows={2}
                      value={comment}
                      onChange={e => setComment(e.target.value)}
                      placeholder={lang === 'bn' ? 'গিফট কার্ডের ভেতরে আপনার শুভেচ্ছা বার্তা লিখুন (ঐচ্ছিক)...' : 'Write a warm gift message (optional)...'}
                      style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                      className={`w-full p-2.5 rounded-xl border text-xs font-medium outline-none transition-all resize-none ${
                        darkMode ? 'bg-slate-900/90 border-slate-700 focus:border-amber-400' : 'bg-white border-amber-200 focus:border-amber-500'
                      }`}
                    />
                  </div>
                </div>
              ) : (
                /* IF DIRECT: Compact Optional Note Input */
                <div className={`flex items-center rounded-xl border px-3 h-[40px] ${
                  darkMode ? 'bg-slate-800/40 border-slate-700/80' : 'bg-slate-50/80 border-slate-200/80'
                }`}>
                  <input
                    type="text"
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder={lang === 'bn' ? 'মন্তব্য বা নোট লিখুন (ঐচ্ছিক)...' : 'Add a note (optional)...'}
                    style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                    className="w-full bg-transparent text-xs font-bold outline-none placeholder:text-slate-400 placeholder:font-normal"
                  />
                </div>
              )}
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl p-2.5 flex items-start gap-2">
                <AlertCircle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-300 font-medium leading-tight">{errorMessage}</p>
              </div>
            )}

            {/* Signature Full-Pill Royal Violet -> Fuchsia Transfer CTA (With Brief Click Spin) */}
            <div className="relative pt-1">
              <ButtonSnowCap variant="pill" />
              <button
                type="button"
                onClick={handleInitiateTransfer}
                disabled={isSubmitting}
                style={{
                  background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                  boxShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.54), inset 0 1px 0 rgba(255,255,255,0.42)'
                }}
                className="group relative overflow-hidden w-full h-[54px] px-2.5 rounded-full text-white font-black text-[13.5px] flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-65"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                  {isSubmitting
                    ? <Loader2 size={16} className="animate-spin text-white" />
                    : transferType === 'gift'
                      ? <Sparkles size={16} className="text-white" />
                      : <Send size={15} strokeWidth={2.4} className="text-white" />}
                </span>
                <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                  {isSubmitting
                    ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Processing...')
                    : transferType === 'gift'
                      ? (lang === 'bn' ? `${GIFT_THEME_META[giftTheme]?.labelBn || 'গিফট'} হিসেবে পাঠান` : 'Send Luxury Gift')
                      : (lang === 'bn' ? 'নিরাপদে ট্রান্সফার করুন' : 'Transfer Money Securely')}
                </span>
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight size={15} strokeWidth={2.6} />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CONFIRMATION MODAL                                                    */}
      {/* ==================================================================== */}
      {showConfirmModal && selectedRecipient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className={`w-full max-w-sm rounded-[28px] p-5 border shadow-2xl text-center space-y-3.5 animate-in zoom-in-95 duration-200 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
          }`}>
            {transferType === 'gift' ? (
              <div className="w-16 h-16 mx-auto flex items-center justify-center">
                <PremiumGiftArtwork theme={giftTheme} size={64} animated={true} />
              </div>
            ) : (
              <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                <div
                  className="w-14 h-14 rounded-full text-white flex items-center justify-center border border-white/35"
                  style={{
                    background: 'linear-gradient(115deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)',
                    boxShadow: '0 12px 26px -6px rgba(139, 92, 246, 0.55), inset 0 1px 0 rgba(255,255,255,0.45)'
                  }}
                >
                  <Send size={22} strokeWidth={2.4} className="-translate-x-[1px] translate-y-[1px]" />
                </div>
              </div>
            )}

            <div>
              <h3 className="text-base font-black">
                {lang === 'bn' ? 'ট্রান্সফার নিশ্চিত করুন' : 'Confirm Money Transfer'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {transferType === 'gift'
                  ? (lang === 'bn' ? `প্রাপক একটি প্রিমিয়াম 3D "${GIFT_THEME_META[giftTheme]?.labelBn}" অ্যানিমেশন পাবেন` : 'Recipient will receive an animated 3D gift')
                  : (lang === 'bn' ? 'টাকাটি অবিলম্বে প্রাপকের ব্যালেন্সে জমা হবে' : 'Immediate balance credit to recipient')}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2 text-left text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">প্রাপক:</span>
                <span className="font-black text-slate-900 dark:text-white">{selectedRecipient.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">TrustPay ID:</span>
                <span className="font-mono font-bold text-purple-600 dark:text-purple-400">{selectedRecipient.mbsId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">পরিমাণ:</span>
                <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">৳{parseFloat(amount).toFixed(2)}</span>
              </div>
              {transferType === 'gift' && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">গিফট থিম:</span>
                  <span className="font-black text-amber-600 dark:text-amber-400">{GIFT_THEME_META[giftTheme]?.labelBn}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">ফি:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">ফ্রি (৳০.০০)</span>
              </div>
              {comment && (
                <div className="pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 font-bold block mb-0.5">বার্তা / নোট:</span>
                  <span className="font-serif italic font-bold text-purple-600 dark:text-purple-300 block break-words">"{comment}"</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer active:scale-95"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPinAndTransfer('')}
                disabled={isSubmitting}
                className="h-[42px] rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center gap-1.5 border-b-[3px] border-[#3730a3] active:translate-y-[3px] active:border-b-0 cursor-pointer shadow-md disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <span>{lang === 'bn' ? 'হ্যাঁ, পাঠিয়ে দিন' : 'Confirm & Send'}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2-Step PIN Modal */}
      <TwoStepPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirmPin={handleConfirmPinAndTransfer}
        isSubmitting={isSubmitting}
        errorMessage={pinError}
        lang={lang}
        darkMode={darkMode}
        pinLength={twoStepLength}
        titleBn="ট্রান্সফার কনফার্ম করতে PIN দিন"
        titleEn="Enter PIN to Confirm Transfer"
      />

      {/* ==================================================================== */}
      {/* TRANSFER SUCCESS RECEIPT MODAL                                       */}
      {/* ==================================================================== */}
      {transferSuccessData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className={`w-full max-w-sm rounded-[32px] p-6 border shadow-2xl text-center space-y-4 animate-in zoom-in-95 duration-300 relative overflow-hidden ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
          }`}>
            {transferSuccessData.isGift ? (
              <div className="flex flex-col items-center justify-center pt-1">
                <div className="w-20 h-20 flex items-center justify-center">
                  <PremiumGiftArtwork theme={transferSuccessData.giftTheme || 'surprise'} size={78} animated={true} />
                </div>
                <span className="mt-1 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-400/30">
                  {GIFT_THEME_META[transferSuccessData.giftTheme || 'surprise']?.labelBn} পাঠানো হয়েছে
                </span>
              </div>
            ) : (
              <LuxurySuccessEmblem badgeText={lang === 'bn' ? 'ট্রান্সফার সফল' : 'TRANSFER SUCCESSFUL'} />
            )}

            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {lang === 'bn' ? 'টাকা সফলভাবে পাঠানো হয়েছে!' : 'Money Sent Successfully!'}
              </h3>
              <div className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                ৳{Number(transferSuccessData.amount).toFixed(2)} BDT
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {transferSuccessData.isGift
                  ? (lang === 'bn' ? `${transferSuccessData.recipientName}-কে প্রিমিয়াম 3D গিফট পাঠানো হয়েছে ✨` : `Luxury 3D gift sent to ${transferSuccessData.recipientName}`)
                  : (lang === 'bn' ? `${transferSuccessData.recipientName}-এর অ্যাকাউন্টে সরাসরি জমা হয়েছে` : `Successfully sent to ${transferSuccessData.recipientName}`)}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-left space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">প্রাপক:</span>
                <span className="font-black">{transferSuccessData.recipientName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">TrustPay ID:</span>
                <span className="font-mono font-bold text-purple-600 dark:text-purple-400">{transferSuccessData.recipientMbsId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">ট্রান্সফার ট্রানজেকশন ID:</span>
                <span className="font-mono font-bold">{transferSuccessData.transferId}</span>
              </div>
              {transferSuccessData.comment && (
                <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 font-bold block mb-0.5">বার্তা / চিঠি:</span>
                  <p className="font-serif italic font-bold text-purple-600 dark:text-purple-300 break-words">"{transferSuccessData.comment}"</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playAppSound('tap');
                setTransferSuccessData(null);
                setSelectedRecipient(null);
                onBack();
              }}
              className="w-full h-[46px] rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 border-b-[3px] border-[#3730a3] active:translate-y-[3px] active:border-b-0 cursor-pointer shadow-md"
            >
              <CheckCircle2 size={16} />
              <span>{lang === 'bn' ? 'ঠিক আছে (Done)' : 'Done'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationPage({
  notifications = [],
  lang = 'en',
  darkMode = false,
  onBack,
  onRefresh,
  isRefreshing = false
}) {
  const [activeFilter, setActiveFilter] = useState('all');

  const filters = [
    { id: 'all', label: lang === 'bn' ? 'সকল' : 'All' },
    { id: 'withdraw', label: lang === 'bn' ? 'উত্তোলন' : 'Withdrawals' },
    { id: 'trade', label: lang === 'bn' ? 'ট্রেড ও ডিপোজিট' : 'Trade & Dep' },
    { id: 'system', label: lang === 'bn' ? 'সিস্টেম' : 'System' }
  ];

  const filtered = notifications.filter(item => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'withdraw') return item.category === 'withdraw';
    if (activeFilter === 'trade') return item.category === 'trade' || item.category === 'deposit';
    if (activeFilter === 'system') return item.category === 'system';
    return true;
  });

  const formatTimestamp = (ts) => {
    if (!ts) return '';
    try {
      const date = new Date(ts);
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();
      const timeStr = date.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      if (isToday) return `${lang === 'bn' ? 'আজ' : 'Today'} ${timeStr}`;
      return `${date.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric' })}, ${timeStr}`;
    } catch (_) {
      return '';
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 max-w-md mx-auto pb-2 relative">
      {/* 1. CARD-LESS LUXURY NOTIFICATION HEADER (Matches Home / History / Profile) */}
      <div className="relative pt-1 px-0.5">
        <img
          src={roseBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -right-4 -top-4 w-36 h-36 object-contain ${
            darkMode ? 'opacity-[0.22] brightness-125' : 'opacity-[0.38]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)',
            maskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)'
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => { playAppSound('tap'); onBack && onBack(); }}
              className={`w-10 h-10 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                darkMode
                  ? 'bg-[#0D1322]/90 border-white/[0.09] text-white'
                  : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs'
              }`}
            >
              <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className={`text-[17px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono border shrink-0 ${
                  darkMode
                    ? 'bg-violet-500/18 border-violet-400/30 text-violet-200'
                    : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
                }`}>
                  {notifications.length}
                </span>
              </div>
              <p className="text-slate-400 text-[11px] font-medium mt-0.5 truncate">
                {lang === 'bn' ? 'সকল লেনদেন ও সিস্টেম আপডেট' : 'All transactions & system alerts'}
              </p>
            </div>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={() => { playAppSound('tap'); onRefresh(); }}
              disabled={isRefreshing}
              className={`w-10 h-10 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer disabled:opacity-50 shrink-0 ${
                darkMode
                  ? 'bg-[#0D1322]/90 border-white/[0.09] text-slate-300'
                  : 'bg-white/95 border-violet-200/80 text-[#6D28D9] shadow-2xs'
              }`}
              title={lang === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh'}
            >
              <RefreshCw size={15} className={isRefreshing ? 'animate-spin text-violet-500' : ''} />
            </button>
          )}
        </div>
      </div>

      {/* 2. ROYAL VIOLET -> FUCHSIA SEGMENTED FILTER PILLS */}
      <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-full border ${
        darkMode ? 'bg-[#0D1322]/90 border-white/[0.07]' : 'bg-white/90 border-violet-100 shadow-2xs'
      }`}>
        {filters.map(f => {
          const isAct = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => { playAppSound('tap'); setActiveFilter(f.id); }}
              style={isAct ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
              className={`h-8 px-3.5 rounded-full text-[11.5px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                isAct
                  ? 'text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)]'
                  : (darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-[#6D28D9]')
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* 3. UNIFIED FROSTED NOTIFICATION SHEET */}
      <div className={`rounded-[26px] border overflow-hidden ${
        darkMode
          ? 'bg-[#0D1322] border-white/[0.07] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]'
          : 'bg-white border-violet-100/90 shadow-[0_14px_30px_-16px_rgba(109,40,217,0.14)]'
      }`}>
        {filtered.length === 0 ? (
          <div className="py-12 p-6 flex flex-col items-center justify-center text-center">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-2.5 border ${
              darkMode ? 'bg-violet-500/14 border-violet-400/25 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
            }`}>
              <Bell size={20} />
            </div>
            <p className={`text-[14px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {lang === 'bn' ? 'কোন নোটিফিকেশন নেই' : 'No Notifications Yet'}
            </p>
            <p className="text-[11.5px] text-slate-400 font-medium mt-1 max-w-[230px]">
              {lang === 'bn' ? 'আপনার সাম্প্রতিক লেনদেন ও নোটিশ এখানে আসবে' : 'Your transactions & alerts will appear here'}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-violet-50'}`}>
            {filtered.map((item) => {
              const isSuccess = item.variant === 'success';
              const isError = item.variant === 'error';
              const isWarning = item.variant === 'warning';

              const iconWrap = isSuccess
                ? (darkMode ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600')
                : isError
                ? (darkMode ? 'bg-rose-500/16 text-rose-300' : 'bg-rose-50 text-rose-600')
                : isWarning
                ? (darkMode ? 'bg-amber-500/16 text-amber-300' : 'bg-amber-50 text-amber-600')
                : (darkMode ? 'bg-violet-500/16 text-violet-300' : 'bg-violet-50 text-[#6D28D9]');

              const Icon = isSuccess
                ? CheckCircle2
                : isError
                ? AlertCircle
                : isWarning
                ? Clock
                : Sparkles;

              return (
                <div key={item.id} className={`flex items-center justify-between px-3.5 py-3 transition-colors ${
                  darkMode ? 'hover:bg-white/[0.03]' : 'hover:bg-violet-50/35'
                }`}>
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${iconWrap}`}>
                      <Icon size={17} strokeWidth={2.2} />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-[13px] font-bold leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {item.title}
                      </p>
                      {item.body && (
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate max-w-[195px]">
                          {item.body}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[9.5px] font-extrabold capitalize border ${
                      isSuccess
                        ? (darkMode ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                        : isError
                        ? (darkMode ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : 'bg-rose-50 text-rose-700 border-rose-200')
                        : (darkMode ? 'bg-violet-500/15 text-violet-300 border-violet-400/30' : 'bg-violet-50 text-[#6D28D9] border-violet-200')
                    }`}>
                      {item.category || 'System'}
                    </span>
                    <p className="text-[10px] text-slate-400 font-medium mt-1 tabular-nums">
                      {formatTimestamp(item.ts)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


// ============================================================================
// SCHEDULED SYSTEM TIMING & COUNTDOWN SCREEN (Unlocks automatically at 1:00 PM)
// ============================================================================
const ScheduledMaintenanceScreen = ({ targetTimestamp, isAdmin, onAdminBypass, darkMode = false, lang = 'en' }) => {
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, targetTimestamp - Date.now()));

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, targetTimestamp - Date.now());
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        window.location.reload();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [targetTimestamp]);

  const hours = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((timeLeft % (1000 * 60)) / 1000);

  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className={`fixed inset-0 z-[999999] flex flex-col items-center justify-between p-6 select-none overflow-y-auto ${
      darkMode ? 'bg-[#090b14] text-white' : 'bg-gradient-to-b from-[#f8fafc] via-[#f5f3ff] to-[#ede9fe] text-slate-800'
    }`}>
      {/* Background ambient radial gradients */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[300px] rounded-full blur-3xl opacity-60"
        style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.28) 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[340px] h-[240px] rounded-full blur-3xl opacity-50"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.2) 0%, transparent 70%)' }}
      />

      {/* Top Header / Brand */}
      <div className="relative z-10 w-full flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 p-0.5 shadow-md shadow-violet-500/20 flex items-center justify-center">
            <span className="text-[13px] font-black text-white">TP</span>
          </div>
          <div>
            <span className="font-extrabold text-[15px] tracking-tight block leading-tight">Trust Pay</span>
            <span className="text-[9.5px] font-bold text-violet-500 tracking-wider uppercase block">System Upgrade</span>
          </div>
        </div>

        <div className="px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 bg-violet-500/10 border border-violet-500/25 text-violet-600 dark:text-violet-300">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping inline-block" />
          <span>রুটিন মেইনটেন্যান্স</span>
        </div>
      </div>

      {/* Center Hero Card & Live Countdown */}
      <div className="relative z-10 w-full max-w-sm my-auto flex flex-col items-center text-center py-4">
        {/* Animated 3D Pedestal Icon */}
        <div className="relative mb-5">
          <div className="w-24 h-24 rounded-3xl bg-white/80 dark:bg-slate-900/80 border border-violet-200/60 dark:border-violet-500/30 shadow-[0_16px_36px_-10px_rgba(124,58,237,0.35)] backdrop-blur-xl flex items-center justify-center relative z-10">
            <Clock size={42} className="text-violet-600 dark:text-violet-400 animate-pulse" />
          </div>
          <div className="absolute inset-0 rounded-3xl bg-violet-500/25 blur-xl -z-10 animate-pulse" />
        </div>

        <h1 className="text-[22px] font-black tracking-tight leading-snug">
          আজ দুপুর ০১:০০ টায়<br />সেবা পুনরায় চালু হবে
        </h1>
        <p className={`text-[12px] mt-2 font-medium leading-relaxed max-w-[290px] ${
          darkMode ? 'text-slate-300' : 'text-slate-600'
        }`}>
          দৈনিক সার্ভার পারফরম্যান্স ও ডাটাবেজ অপ্টিমাইজেশন চলছে। কাউন্টডাউন শেষ হওয়ার সাথে সাথে অ্যাপ স্বয়ংক্রিয়ভাবে ওপেন হয়ে যাবে।
        </p>

        {/* 3D Flip Countdown Timer Cards */}
        <div className="grid grid-cols-3 gap-3 w-full mt-6 px-1">
          {/* Hours Card */}
          <div className={`flex flex-col items-center justify-center p-3 rounded-2xl border backdrop-blur-md shadow-sm ${
            darkMode ? 'bg-slate-900/70 border-violet-500/25' : 'bg-white/85 border-violet-200/80'
          }`}>
            <span className="font-mono text-[32px] font-black tracking-tight leading-none text-violet-600 dark:text-violet-400">
              {pad(hours)}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wider mt-1.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              ঘণ্টা (Hours)
            </span>
          </div>

          {/* Minutes Card */}
          <div className={`flex flex-col items-center justify-center p-3 rounded-2xl border backdrop-blur-md shadow-sm ${
            darkMode ? 'bg-slate-900/70 border-violet-500/25' : 'bg-white/85 border-violet-200/80'
          }`}>
            <span className="font-mono text-[32px] font-black tracking-tight leading-none text-indigo-600 dark:text-indigo-400">
              {pad(minutes)}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wider mt-1.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              মিনিট (Mins)
            </span>
          </div>

          {/* Seconds Card */}
          <div className={`flex flex-col items-center justify-center p-3 rounded-2xl border backdrop-blur-md shadow-sm ${
            darkMode ? 'bg-slate-900/70 border-violet-500/25' : 'bg-white/85 border-violet-200/80'
          }`}>
            <span className="font-mono text-[32px] font-black tracking-tight leading-none text-fuchsia-600 dark:text-fuchsia-400">
              {pad(seconds)}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wider mt-1.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              সেকেন্ড (Secs)
            </span>
          </div>
        </div>

        {/* Scheduled Info Pill */}
        <div className={`mt-5 flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-semibold border ${
          darkMode ? 'bg-slate-900/50 border-slate-800 text-slate-300' : 'bg-white/70 border-slate-200 text-slate-600'
        }`}>
          <Calendar size={13} className="text-violet-500 shrink-0" />
          <span>নির্ধারিত সময়: ১ নভেম্বর, দুপুর ০১:০০ টা (BST)</span>
        </div>
      </div>

      {/* Bottom Actions & Channel Link */}
      <div className="relative z-10 w-full max-w-sm flex flex-col gap-2.5 pb-2">
        <a
          href="https://t.me/TrustPay_payout"
          target="_blank"
          rel="noreferrer"
          className="w-full h-12 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-purple-600 text-white font-bold text-[13.5px] flex items-center justify-center gap-2 shadow-md shadow-violet-500/25 active:scale-[0.98] transition cursor-pointer"
        >
          <Send size={15} />
          <span>অফিশিয়াল নোটিশ চ্যানেল (@TrustPay_payout)</span>
        </a>

        {isAdmin && (
          <button
            type="button"
            onClick={onAdminBypass}
            className={`w-full py-2 rounded-xl text-[11.5px] font-bold border transition ${
              darkMode ? 'bg-slate-800/60 border-slate-700 text-amber-300 hover:bg-slate-800' : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
            }`}
          >
            🛡️ অ্যাডমিন অ্যাক্সেস: অ্যাপ প্রিভিউ করুন (Bypass)
          </button>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('app_lang') || 'en');
  const [notificationPrevTab, setNotificationPrevTab] = useState('home');
  const [isRefreshingNotifs, setIsRefreshingNotifs] = useState(false);
  const [hasUnreadNotifs, setHasUnreadNotifs] = useState(false);
  const [notificationsList, setNotificationsList] = useState([]);
  const t = translations[lang] || translations.en;

  // Synchronous initial Dark Mode read so React matches index.html at 0ms with zero flash
  const [darkMode, setDarkMode] = useState(() => {
    try {
      if (window.__TP_THEME__ === 'dark') return true;
      if (window.__TP_THEME__ === 'light') return false;
      const saved = localStorage.getItem('tp_theme_mode');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return document.documentElement.classList.contains('dark');
    } catch (_) {
      return false;
    }
  });

  const applyThemeMode = (isDark, syncBackend = false, deferTelegramHeader = false) => {
    const modeStr = isDark ? 'dark' : 'light';
    window.__TP_THEME__ = modeStr;
    try {
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.setAttribute('data-theme', 'light');
      }
      localStorage.setItem('tp_theme_mode', modeStr);
      document.cookie = 'tp_theme_mode=' + modeStr + '; path=/; max-age=31536000; SameSite=Lax';
    } catch (_) {}

    const syncTelegramHeader = () => {
      try {
        const tg = window.Telegram?.WebApp;
        if (tg) {
          const bgHex = isDark ? '#070b14' : '#f8fafc';
          if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor(bgHex);
          if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor(bgHex);
          if (tg.CloudStorage && typeof tg.CloudStorage.setItem === 'function') {
            tg.CloudStorage.setItem('tp_theme_mode', modeStr, () => {});
          }
        }
      } catch (_) {}
    };

    if (deferTelegramHeader) {
      // Trigger Telegram's native header cross-fade mid-wave (~220ms) so it blends smoothly as the wave reaches the top
      setTimeout(syncTelegramHeader, 220);
    } else {
      syncTelegramHeader();
    }

    setDarkMode(isDark);

    if (syncBackend && activeUserIdRef.current && Number(activeUserIdRef.current) !== GUEST_ID) {
      syncUserProfile({
        userId: activeUserIdRef.current,
        themeMode: modeStr
      }).catch(() => {});
    }
  };

  const handleToggleDarkMode = () => {
    const nextDark = !darkMode;
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }

    // Always sweep smoothly from the bottom-right corner across the whole screen (Zero-Lag GPU)
    const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 820;
    const x = vw;
    const y = vh;
    const endRadius = Math.hypot(vw, vh) + 16;

    const rootEl = typeof document !== 'undefined' ? document.documentElement : null;

    if (rootEl && typeof document.startViewTransition === 'function') {
      try {
        // Freeze per-element CSS transitions during DOM flip to eliminate mobile repaint lag
        rootEl.classList.add('tp-theme-switching');
        const transition = document.startViewTransition(() => {
          flushSync(() => {
            applyThemeMode(nextDark, true, true);
          });
        });
        transition.ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`
              ]
            },
            {
              duration: 480,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        }).catch(() => {});
        transition.finished.finally(() => {
          rootEl.classList.remove('tp-theme-switching');
        });
        return;
      } catch (_) {
        rootEl.classList.remove('tp-theme-switching');
      }
    }

    // Zero-lag GPU radial wave fallback from bottom-right corner
    if (rootEl) {
      rootEl.classList.add('tp-theme-switching');
      try {
        const wave = document.createElement('div');
        wave.className = 'tp-theme-wave-fallback';
        wave.style.left = `${x}px`;
        wave.style.top = `${y}px`;
        wave.style.width = `${endRadius * 2}px`;
        wave.style.height = `${endRadius * 2}px`;
        wave.style.background = nextDark
          ? 'radial-gradient(circle, rgba(7,11,20,0.96) 0%, rgba(109,40,217,0.4) 68%, transparent 100%)'
          : 'radial-gradient(circle, rgba(248,250,252,0.96) 0%, rgba(196,181,253,0.4) 68%, transparent 100%)';
        document.body.appendChild(wave);
        setTimeout(() => wave.remove(), 520);
      } catch (_) {}
      applyThemeMode(nextDark, true);
      requestAnimationFrame(() => {
        setTimeout(() => rootEl.classList.remove('tp-theme-switching'), 60);
      });
      return;
    }

    applyThemeMode(nextDark, true);
  };

  const handleSetLang = (newLang) => {
    setLang(newLang);
    localStorage.setItem('app_lang', newLang);
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }
  };

  // Safety fallback: index.html dismisses #splash-loader on exact video 'ended' event (or user Skip); this guarantees cleanup if slow net delays load
  useEffect(() => {
    const startedAt = typeof window !== 'undefined' && window.__TP_SPLASH_START__ ? window.__TP_SPLASH_START__ : Date.now();
    const maxDisplayMs = 11600;
    const remainingMs = Math.max(600, maxDisplayMs - (Date.now() - startedAt));
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined' && typeof window.__TP_DISMISS_SPLASH__ === 'function') {
        window.__TP_DISMISS_SPLASH__(false);
        return;
      }
      const splash = document.getElementById('splash-loader');
      if (splash) {
        splash.style.opacity = '0';
        splash.style.pointerEvents = 'none';
        setTimeout(() => {
          if (splash.parentNode) splash.parentNode.removeChild(splash);
        }, 460);
      }
    }, remainingMs);
    return () => clearTimeout(timer);
  }, []);

  const handleRefreshNotifications = async () => {
    if (!user?.id || user.id === GUEST_ID) return;
    setIsRefreshingNotifs(true);
    try {
      const notifRes = await fetchUserHistory(user.id);
      if (notifRes?.success && Array.isArray(notifRes.history)) {
        const items = notifRes.history.map(tx => transformTxToNotification(tx, lang));
        const welcomeNotice = {
          id: 'tp_hub_notice',
          type: 'system',
          status: 'completed',
          isCompleted: true,
          ts: 1730000000000,
          title: lang === 'bn' ? '💎 ট্রাস্ট পে ক্রিপ্টো হাব সক্রিয়' : '💎 Trust Pay Hub Active',
          body: lang === 'bn' 
            ? 'USDT ও GRAM ইনস্ট্যান্ট বাই/সেল এবং bKash ও Nagad-এ দ্রুত ক্যাশআউট চালু রয়েছে।' 
            : 'USDT & GRAM instant buy/sell and fast bKash/Nagad cashouts are live.',
          category: 'system',
          variant: 'info'
        };
        const combined = [...items, welcomeNotice].sort((a, b) => (b.ts || 0) - (a.ts || 0));
        setNotificationsList(combined);
      }
    } catch (_) {}
    finally {
      setIsRefreshingNotifs(false);
    }
  };

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [addMoneyStep, setAddMoneyStep] = useState(1);
  useEffect(() => {
    let initialHeight = window.innerHeight;

    const checkViewport = () => {
      if (window.visualViewport) {
        const heightDiff = window.innerHeight - window.visualViewport.height;
        if (heightDiff > 140) {
          setIsKeyboardVisible(true);
        } else {
          setIsKeyboardVisible(false);
        }
      } else {
        const heightDiff = initialHeight - window.innerHeight;
        if (heightDiff > 140) {
          setIsKeyboardVisible(true);
        } else {
          setIsKeyboardVisible(false);
        }
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', checkViewport);
    }
    window.addEventListener('resize', checkViewport);

    if (window.Telegram?.WebApp?.onEvent) {
      try {
        window.Telegram.WebApp.onEvent('viewportChanged', checkViewport);
      } catch (_) {}
    }

    const handleFocus = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        setIsKeyboardVisible(true);
        setTimeout(() => {
          e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 250);
      }
    };

    const handleBlur = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        setTimeout(() => {
          const activeEl = document.activeElement;
          const isInputStillActive = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
          if (!isInputStillActive) {
            setIsKeyboardVisible(false);
          } else {
            checkViewport();
          }
        }, 150);
      }
    };

    window.addEventListener('focusin', handleFocus);
    window.addEventListener('focusout', handleBlur);

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', checkViewport);
      }
      window.removeEventListener('resize', checkViewport);
      if (window.Telegram?.WebApp?.offEvent) {
        try {
          window.Telegram.WebApp.offEvent('viewportChanged', checkViewport);
        } catch (_) {}
      }
      window.removeEventListener('focusin', handleFocus);
      window.removeEventListener('focusout', handleBlur);
    };
  }, []);

  const [initialGiftCode, setInitialGiftCode] = useState(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const tgData = searchParams.get('tgWebAppData') || hashParams.get('tgWebAppData');
      let startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || WebApp?.initDataUnsafe?.start_param;
      if (!startParam && tgData) {
        try {
          const inner = new URLSearchParams(tgData);
          startParam = inner.get('start_param');
        } catch (_) {}
      }
      const rawParam = String(startParam || searchParams.get('startapp') || searchParams.get('tgWebAppStartParam') || hashParams.get('startapp') || searchParams.get('gift') || '').trim();
      const gm = rawParam.match(/^gift_([A-Z0-9]{6,24})$/i);
      if (gm && gm[1]) return gm[1].toUpperCase();
    } catch (_) {}
    return '';
  });

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const tgData = searchParams.get('tgWebAppData') || hashParams.get('tgWebAppData');
      let startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || WebApp?.initDataUnsafe?.start_param;
      if (!startParam && tgData) {
        try {
          const inner = new URLSearchParams(tgData);
          startParam = inner.get('start_param');
        } catch (_) {}
      }
      const directTab = searchParams.get('tab') || searchParams.get('page') || searchParams.get('startapp') || searchParams.get('tgWebAppStartParam') || hashParams.get('startapp') || hashParams.get('tgWebAppStartParam');
      const targetParam = String(startParam || directTab || '').toLowerCase();
      if (/^gift_[a-z0-9]{6,24}$/i.test(targetParam) || targetParam === 'gift') {
        return 'gift';
      }
      if (targetParam === 'nft' || targetParam === 'nft-passes') {
        return 'nft-passes';
      }
      if (targetParam === 'profile' || targetParam === 'add-money' || targetParam === 'withdraw' || targetParam === 'referral') {
        return targetParam;
      }
    } catch (_) {}
    return 'home';
  });
  const [pageAnimClass, setPageAnimClass] = useState('tp-page-anim-sub');
  const prevActiveTabRef = useRef(activeTab);
  const lastPrimaryTabRef = useRef('home');
  const savedTabScrollRef = useRef({});
  const liveScrollYRef = useRef(0);

  // Track live scrollY on primary tabs so sub-menu Back restores the exact spot
  useEffect(() => {
    const navOrder = ['home', 'tasks', 'add-money', 'profile'];
    if (!navOrder.includes(activeTab)) return;
    const onScrollTrack = () => {
      liveScrollYRef.current = window.scrollY || window.pageYOffset || 0;
    };
    window.addEventListener('scroll', onScrollTrack, { passive: true });
    return () => window.removeEventListener('scroll', onScrollTrack);
  }, [activeTab]);

  useEffect(() => {
    const navOrder = ['home', 'tasks', 'add-money', 'profile'];
    const nextIdx = navOrder.indexOf(activeTab);
    if (nextIdx !== -1) {
      lastPrimaryTabRef.current = activeTab;
    }
    const prev = prevActiveTabRef.current;
    if (prev === activeTab) return;
    const prevIdx = navOrder.indexOf(prev);

    if (prevIdx !== -1 && nextIdx !== -1) {
      // Bottom navigation switch -> always start from top
      const dir = nextIdx > prevIdx ? 'right' : 'left';
      setPageAnimClass(dir === 'right' ? 'tp-page-anim-right' : 'tp-page-anim-left');
      savedTabScrollRef.current[activeTab] = 0;
      prevActiveTabRef.current = activeTab;
      liveScrollYRef.current = 0;
      try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, 0); }
      return;
    }

    setPageAnimClass('tp-page-anim-sub');

    if (prevIdx !== -1 && nextIdx === -1) {
      // Opening a sub-menu from a primary tab -> save exact scrollY & open sub-page at top
      savedTabScrollRef.current[prev] = liveScrollYRef.current || window.scrollY || 0;
      prevActiveTabRef.current = activeTab;
      try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, 0); }
      return;
    }

    if (prevIdx === -1 && nextIdx !== -1) {
      // Returning BACK from a sub-menu to a primary tab -> restore exact scroll position!
      const restoreY = Number(savedTabScrollRef.current[activeTab] || 0);
      prevActiveTabRef.current = activeTab;
      if (restoreY > 0) {
        liveScrollYRef.current = restoreY;
        const doRestore = () => {
          try { window.scrollTo({ top: restoreY, behavior: 'instant' }); } catch (_) { window.scrollTo(0, restoreY); }
        };
        requestAnimationFrame(doRestore);
        setTimeout(doRestore, 45);
        return;
      }
    }

    prevActiveTabRef.current = activeTab;
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (_) {
      window.scrollTo(0, 0);
    }
  }, [activeTab]);

  // Global 60 FPS Row-by-Row 3D Fold-Under-Nav-Bar Scroll Animation (Zero-Glitch Exact Layout Math + Dark/Light Mode Safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (['withdraw', 'buy', 'sell', 'sell-onchain', 'sell-usdt-bep20', 'two-step', 'support', 'gift', 'daily-bonus', 'nft-passes'].includes(activeTab)) return;
    const hasBottomNav = ['home', 'tasks', 'add-money', 'profile'].includes(activeTab);
    let entries = [];
    let rafId = 0;
    let rescanTimer = 0;

    const resetAllEntries = () => {
      for (let i = 0; i < entries.length; i++) {
        const el = entries[i].el;
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
        el.classList.remove('tp-roller-item');
      }
      entries = [];
    };

    const collectItems = () => {
      // 1. Always clear any previous inline transforms/opacity first so NO card can ever stay stuck invisible
      resetAllEntries();

      const vh = window.innerHeight || 800;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const found = [];
      const seen = new Set();

      const rowSelector = [
        '.divide-y > *',
        '[data-tp-fold] > *',
        '[data-tp-fold]',
        '.space-y-1\\.5 > *',
        '.space-y-2 > *',
        '.space-y-2\\.5 > *',
        '.space-y-3 > *',
        '.space-y-3\\.5 > *',
        '.grid > *',
        'button.w-full',
      ].join(', ');

      const nodes = document.querySelectorAll(rowSelector);
      nodes.forEach((el) => {
        if (seen.has(el) || el.offsetParent === null) return;
        if (
          el.closest('nav') ||
          el.closest('#main-app-header') ||
          el.closest('[role="dialog"]') ||
          el.closest('[data-tp-no-roller]') ||
          el.classList.contains('fixed')
        ) {
          return;
        }
        const rect = el.getBoundingClientRect();
        const h = rect.height || 0;
        if (h < 20 || h > Math.min(260, vh * 0.38)) return;
        if (el.classList.contains('divide-y') || el.querySelector(':scope > .divide-y')) return;
        let p = el.parentElement;
        while (p) {
          if (seen.has(p)) return;
          p = p.parentElement;
        }
        seen.add(el);
        el.classList.add('tp-roller-item');
        // Exact pixel-accurate untransformed document Y (measured while transform === '')
        found.push({
          el,
          docTop: rect.top + scrollY,
          height: h,
        });
      });
      entries = found;
    };

    const updateFold = () => {
      rafId = 0;
      if (!entries.length) return;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight || 800;
      const navTop = hasBottomNav ? vh - 82 : vh - 52;
      const foldStart = hasBottomNav ? navTop - 64 : navTop - 68;
      const foldSpan = hasBottomNav ? 90 : 96;

      for (let i = 0; i < entries.length; i++) {
        const { el, docTop, height } = entries[i];
        const viewTop = docTop - scrollY;
        const refY = viewTop + Math.min(height * 0.5, 28);

        if (refY > foldStart) {
          const t = Math.min(1, Math.max(0, (refY - foldStart) / foldSpan));
          const ease = t * t * (3 - 2 * t);
          const deg = ease * 50;
          const sc = 1 - ease * 0.11;
          const tz = -(ease * 30);
          const op = 1 - ease * 0.85;
          el.style.transformOrigin = '50% 0%';
          el.style.transform = `perspective(780px) translate3d(0, 0, ${tz.toFixed(1)}px) rotateX(${deg.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          el.style.opacity = op.toFixed(3);
        } else {
          // Always ensure visible & crisp whenever above the bottom fold line
          if (el.style.transform || el.style.opacity) {
            el.style.transform = '';
            el.style.opacity = '';
            el.style.transformOrigin = '';
          }
        }
      }
    };

    const scheduleFrame = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateFold);
      }
    };

    const rescan = () => {
      collectItems();
      scheduleFrame();
    };

    // Wait until after the 260ms nav-bar slide completes so tab switches have ZERO forced reflows
    const t1 = setTimeout(rescan, 320);
    const t2 = setTimeout(rescan, 850);

    window.addEventListener('scroll', scheduleFrame, { passive: true });
    window.addEventListener('touchmove', scheduleFrame, { passive: true });
    window.addEventListener('resize', rescan, { passive: true });

    let mo = null;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver((mutations) => {
        let relevant = false;
        for (let i = 0; i < mutations.length; i++) {
          const target = mutations[i].target;
          if (target && target.closest && (target.closest('nav') || target.tagName === 'CANVAS')) continue;
          relevant = true;
          break;
        }
        if (!relevant) return;
        clearTimeout(rescanTimer);
        rescanTimer = setTimeout(rescan, 320);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(rescanTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleFrame);
      window.removeEventListener('touchmove', scheduleFrame);
      window.removeEventListener('resize', rescan);
      if (mo) mo.disconnect();
      resetAllEntries();
    };
  }, [activeTab, darkMode]);

  const [buyInitialAsset, setBuyInitialAsset] = useState('GRAM');
  const [sellInitialAsset, setSellInitialAsset] = useState('GRAM');
  const [cryptoModalState, setCryptoModalState] = useState({ isOpen: false, mode: 'buy' });
  const BUY_CRYPTO_ENABLED = true; // Buy Crypto ON per Admin
  const [appMarketRates, setAppMarketRates] = useState(() => {
    try {
      const cachedBuy = localStorage.getItem('maruf_buyer_rates_v6');
      const cachedSell = localStorage.getItem('maruf_seller_rates_v6');
      const parsedBuy = cachedBuy ? JSON.parse(cachedBuy) : null;
      const parsedSell = cachedSell ? JSON.parse(cachedSell) : null;
      const isBuyFresh = parsedBuy && (Date.now() - (parsedBuy.timestamp || 0) < 30 * 1000) && parsedBuy.rates?.GRAM;
      const isSellFresh = parsedSell && (Date.now() - (parsedSell.timestamp || 0) < 30 * 1000) && parsedSell.rates?.GRAM;
      return {
        buyEnabled: BUY_CRYPTO_ENABLED,
        sellEnabled: true,
        buyRates: isBuyFresh ? parsedBuy.rates : { GRAM: 135, USDT: 137 },
        sellRates: isSellFresh ? parsedSell.rates : { GRAM: 80, USDT: 118 }
      };
    } catch(e) {
      return { buyEnabled: BUY_CRYPTO_ENABLED, sellEnabled: true, buyRates: { GRAM: 135, USDT: 137 }, sellRates: { GRAM: 80, USDT: 118 } };
    }
  });

  useEffect(() => {
    let isMounted = true;
    const pollRates = () => {
      fetchMarketRates().then(data => {
        if (!isMounted || !data) return;
        const nextBuy = {
          GRAM: Number(data.buyRates?.GRAM) || 135,
          USDT: Number(data.buyRates?.USDT) || 137
        };
        const nextSell = {
          GRAM: Number(data.sellRates?.GRAM) || 80,
          USDT: Number(data.sellRates?.USDT) || 118
        };
        setAppMarketRates({
          buyEnabled: data.buyEnabled !== undefined ? Boolean(data.buyEnabled) : BUY_CRYPTO_ENABLED,
          sellEnabled: data.sellEnabled !== undefined ? Boolean(data.sellEnabled) : true,
          buyRates: nextBuy,
          sellRates: nextSell
        });
        try {
          localStorage.setItem('maruf_market_rates_v6', JSON.stringify({ rates: nextBuy, timestamp: Date.now() }));
          localStorage.setItem('maruf_buyer_rates_v6', JSON.stringify({ rates: { ...nextBuy, sellRates: nextSell }, timestamp: Date.now() }));
          localStorage.setItem('maruf_seller_rates_v6', JSON.stringify({ rates: nextSell, timestamp: Date.now() }));
        } catch (_) {}
      }).catch(() => {});
    };
    pollRates();
    const interval = setInterval(pollRates, 120000); // 2 minutes relaxed interval (rates are fixed)
    return () => { isMounted = false; clearInterval(interval); };
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const primaryNavTabs = useMemo(() => [
    { key: 'home', label: t.home, Icon: Home },
    { key: 'tasks', label: lang === 'bn' ? 'টাস্ক' : 'Tasks', Icon: Gift },
    { key: 'add-money', label: t.addMoney, Icon: PlusCircle },
    { key: 'profile', label: t.profile, Icon: User }
  ], [t.home, t.addMoney, t.profile, lang]);

  const handlePrimaryNavSelect = useCallback((tabKey) => {
    setActiveTab((prev) => (prev === tabKey ? prev : tabKey));
  }, []);

  useEffect(() => {
    try {
      const sp = window.Telegram?.WebApp?.initDataUnsafe?.start_param || WebApp?.initDataUnsafe?.start_param;
      const search = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const target = String(sp || search.get('tab') || search.get('page') || search.get('startapp') || hash.get('startapp') || '').toLowerCase();
      const gm = target.match(/^gift_([a-z0-9]{6,24})$/i);
      if (gm && gm[1]) {
        setInitialGiftCode(gm[1].toUpperCase());
      } else if (target === 'gift' || target === 'profile' || target === 'add-money' || target === 'withdraw' || target === 'referral') {
        setActiveTab(target);
      }
    } catch (_) {}
  }, []);

  const [fiatWallet, setFiatWalletState] = useState(() => {
    try {
      const u = resolveTelegramUser();
      const uid = (u?.id && Number(u.id) !== GUEST_ID) ? u.id : localStorage.getItem('tp_active_uid');
      if (uid && Number(uid) !== GUEST_ID) {
        const cached = localStorage.getItem('tp_fiat_wallet_' + uid);
        if (cached) return JSON.parse(cached);
      }
    } catch (_) {}
    return null;
  });
  const setFiatWallet = useCallback((nextWallet) => {
    setFiatWalletState(nextWallet);
    try {
      const u = resolveTelegramUser();
      const uid = (u?.id && Number(u.id) !== GUEST_ID) ? u.id : localStorage.getItem('tp_active_uid');
      if (uid && Number(uid) !== GUEST_ID) {
        if (nextWallet) {
          localStorage.setItem('tp_fiat_wallet_' + uid, JSON.stringify(nextWallet));
        } else {
          localStorage.removeItem('tp_fiat_wallet_' + uid);
        }
      }
    } catch (_) {}
  }, []);
  const [fiatWithdrawPending, setFiatWithdrawPending] = useState(null);
  const [withdrawConfig, setWithdrawConfig] = useState(() => ({
    withdrawEnabled: true,
    bkashWithdrawEnabled: true,
    nagadWithdrawEnabled: true,
    withdrawDisabledNotice: '',
    bkashDisabledNotice: '',
    nagadDisabledNotice: ''
  }));
  const [snowfallEnabled, setSnowfallEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('tp_snowfall_enabled');
      return saved === null ? true : saved === 'true';
    } catch (_) {
      return true;
    }
  });
  const handleToggleSnowfall = useCallback(() => {
    setSnowfallEnabled(prev => {
      const next = !prev;
      try { localStorage.setItem('tp_snowfall_enabled', String(next)); } catch (_) {}
      playAppSound('tap');
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
      return next;
    });
  }, []);
  const [pendingReceivedTransfer, setPendingReceivedTransfer] = useState(null);
  const [mbsId, setMbsId] = useState(() => {
    try {
      const u = resolveTelegramUser();
      const uid = (u?.id && Number(u.id) !== GUEST_ID) ? u.id : localStorage.getItem('tp_active_uid');
      if (uid && Number(uid) !== GUEST_ID) {
        return localStorage.getItem('tp_mbs_id_' + uid) || null;
      }
    } catch (_) {}
    return null;
  });
  const [user, setUser] = useState(() => resolveTelegramUser());
  const [twoStepEnabled, setTwoStepEnabled] = useState(() => {
    try {
      const uid = resolveTelegramUser()?.id;
      return uid ? localStorage.getItem(`tp_twostep_enabled_${uid}`) === 'true' : false;
    } catch (_) {
      return false;
    }
  });
  const [twoStepLength, setTwoStepLength] = useState(() => {
    try {
      const uid = resolveTelegramUser()?.id;
      const savedLen = uid ? Number(localStorage.getItem(`tp_twostep_len_${uid}`)) : 4;
      return savedLen === 6 ? 6 : 4;
    } catch (_) {
      return 4;
    }
  });
  const [twoStepRecoveryEmail, setTwoStepRecoveryEmail] = useState('');
  const [twoStepEmailVerified, setTwoStepEmailVerified] = useState(false);
  const [twoStepTotpEnabled, setTwoStepTotpEnabled] = useState(false);
  const [twoStepBackupCodesRemaining, setTwoStepBackupCodesRemaining] = useState(0);
  const [autoLiteToast, setAutoLiteToast] = useState(false);

  // Boot Adaptive Graphics Mode + Ultra-Lightweight Mind-Control FPS/Behavior Pulse
  useEffect(() => {
    applyGraphicsModeToDom();
    const uid = user?.id;
    if (uid) installMindControlGuide(uid);
    const onAutoLite = () => {
      setAutoLiteToast(true);
      setTimeout(() => setAutoLiteToast(false), 3800);
    };
    window.addEventListener('tp:auto-lite-applied', onAutoLite);
    return () => window.removeEventListener('tp:auto-lite-applied', onAutoLite);
  }, [user?.id]);

  useEffect(() => {
    notifyMindControlPageSwitch(0);
  }, [activeTab]);
  const [globalGreenSnow, setGlobalGreenSnow] = useState(null);

  const triggerGlobalGreenSnow = (badgeText, subText = '') => {
    const k = Date.now();
    setGlobalGreenSnow({ key: k, palette: 'green', badgeText, subText });
    setTimeout(() => {
      setGlobalGreenSnow(prev => (prev && prev.key === k ? null : prev));
    }, 3650);
  };
  const hasShownWdNoticeOnHomeRef = useRef(null);
  const hasPlayedReceivedSoundRef = useRef(null);

  const handleDismissReceivedTransfer = () => {
    const targetTrf = pendingReceivedTransfer;
    if (targetTrf?.transferId) {
      try {
        localStorage.setItem(`tp_seen_trf_${targetTrf.transferId}`, 'dismissed');
      } catch (_) {}
    }
    playAppSound('confirm');
    setPendingReceivedTransfer(null);
    const uid = user?.id || activeUserIdRef.current;
    if (uid && Number(uid) !== GUEST_ID) {
      acknowledgeReceivedTransfer(uid, targetTrf?.transferId || '');
    }
  };

  const getWithdrawNoticeKey = (wd) => {
    if (!wd || (wd.status !== 'completed' && wd.status !== 'rejected')) return null;
    return `tp_seen_wd_${wd.id || wd.serial || '0'}_${wd.status}_${wd.completedAt || wd.rejectedAt || '0'}`;
  };

  const handleDismissWithdrawNotice = (wdObj) => {
    const targetWd = wdObj || fiatWithdrawPending;
    const key = getWithdrawNoticeKey(targetWd);
    if (key) {
      try { localStorage.setItem(key, 'dismissed'); } catch (_) {}
    }
    hasShownWdNoticeOnHomeRef.current = null;
    setFiatWithdrawPending(null);
    const uid = user?.id || activeUserIdRef.current;
    if (uid && Number(uid) !== GUEST_ID) {
      acknowledgeWithdrawNotice(uid);
    }
  };

  // One-Time Show for Completed / Rejected Withdrawal Banner:
  // While on HomePage, mark it as shown; as soon as user navigates to any other tab, dismiss it permanently!
  useEffect(() => {
    const key = getWithdrawNoticeKey(fiatWithdrawPending);
    if (!key) {
      hasShownWdNoticeOnHomeRef.current = null;
      return;
    }
    if (activeTab === 'home') {
      hasShownWdNoticeOnHomeRef.current = key;
    } else if (hasShownWdNoticeOnHomeRef.current === key) {
      handleDismissWithdrawNotice(fiatWithdrawPending);
    }
  }, [activeTab, fiatWithdrawPending]);
  const [bannedInfo, setBannedInfo] = useState(() => {
    const u = resolveTelegramUser();
    if (u?.id === 8314973015 || String(u?.id) === '8314973015') {
      return {
        isBanned: true,
        reason: 'সাইবার ক্রাইম এবং জিরো-ব্যালেন্স ক্রিপ্টো ডিপোজিট প্রতারণা করার দায়ে আপনার অ্যাকাউন্ট ও ডিভাইস আজীবনের জন্য বহিষ্কার করা হয়েছে।'
      };
    }
    return null;
  });
  const [balance, setBalance] = useState(() => {
    try {
      const u = resolveTelegramUser();
      const uid = (u?.id && Number(u.id) !== GUEST_ID) ? u.id : localStorage.getItem('tp_active_uid');
      if (uid && Number(uid) !== GUEST_ID) {
        const cached = localStorage.getItem('tp_user_balance_' + uid);
        if (cached !== null && cached !== undefined) {
          const num = Number(cached);
          if (Number.isFinite(num)) return num;
        }
      }
    } catch (_) {}
    return 0;
  });
  const [balanceLoaded, setBalanceLoaded] = useState(true);
  const [restrictionInfo, setRestrictionInfo] = useState(null);
  const [antiAbuseData, setAntiAbuseData] = useState({
    hasDepositWithoutTrade: false,
    hasSellBalance: false,
    spentSinceLastDeposit: 0
  });

  // Community join modal removed for instant error-free app access (AdsGram compliant)

  const activeUserIdRef = useRef(user?.id || GUEST_ID);
  const loadSeqRef = useRef(0);
  const mountTimeRef = useRef(Date.now());
  const isFirstLoad = useRef(true);

  const loadData = async (rawUserId) => {
    const resolved = resolveTelegramUser();
    let targetId = (rawUserId && Number(rawUserId) !== GUEST_ID)
      ? rawUserId
      : (resolved?.id && Number(resolved.id) !== GUEST_ID ? resolved.id : (activeUserIdRef.current || GUEST_ID));

    // Never fetch or overwrite with guest data if we have an active real user
    if (Number(targetId) === GUEST_ID) {
      const savedUid = localStorage.getItem('tp_active_uid');
      if (savedUid && Number(savedUid) !== GUEST_ID) {
        targetId = Number(savedUid);
      } else {
        return; // Don't wipe real balance with 0 for guest
      }
    }

    activeUserIdRef.current = targetId;
    const currentSeq = ++loadSeqRef.current;

    try {
      const data = await fetchUserData(targetId);
      // Ignore stale responses if a newer request was fired
      if (currentSeq !== loadSeqRef.current) return;
      if (!data) return;

      if (data.isBanned || data.status === 'banned') {
        setBannedInfo({
          isBanned: true,
          reason: data.banReason || 'সাইবার ক্রাইম এবং জিরো-ব্যালেন্স ক্রিপ্টো ডিপোজিট প্রতারণা করার দায়ে আপনার অ্যাকাউন্ট ও ডিভাইস আজীবনের জন্য বহিষ্কার করা হয়েছে।'
        });
      }

      if (data.isRestricted || data.status === 'restricted') {
        setRestrictionInfo({
          isRestricted: true,
          restrictedUntil: data.restrictedUntil || null,
          reason: data.restrictReason || ''
        });
      } else {
        setRestrictionInfo(null);
      }

      // Only restore backend themeMode if local storage was never set yet (prevents any light-to-dark flash)
      try {
        const localSaved = localStorage.getItem('tp_theme_mode');
        if (!localSaved && data.themeMode === 'dark') {
          applyThemeMode(true, false);
        }
      } catch (_) {}

      if (data.balance !== undefined) {
        const numericBal = Number(data.balance);
        const finalBal = Number.isFinite(numericBal) ? numericBal : 0;
        if (targetId && Number(targetId) !== GUEST_ID) {
          try {
            localStorage.setItem('tp_user_balance_' + targetId, String(finalBal));
          } catch (_) {}
        }
        setBalance(finalBal);
        setBalanceLoaded(true);
      }
      
      setFiatWallet(data.fiatWallet || null);
      if (data.withdrawConfig) {
        setWithdrawConfig(data.withdrawConfig);
      }
      const incomingWd = data.fiatWithdrawPending || null;
      if (incomingWd && (incomingWd.status === 'completed' || incomingWd.status === 'rejected')) {
        const wdKey = getWithdrawNoticeKey(incomingWd);
        let alreadyDismissed = false;
        try {
          alreadyDismissed = Boolean(wdKey && localStorage.getItem(wdKey) === 'dismissed');
        } catch (_) {}
        if (alreadyDismissed) {
          setFiatWithdrawPending(null);
          acknowledgeWithdrawNotice(targetId);
        } else {
          setFiatWithdrawPending(incomingWd);
        }
      } else {
        setFiatWithdrawPending(incomingWd);
      }
      const incomingTrf = data.pendingReceivedTransfer || null;
      if (incomingTrf && incomingTrf.transferId) {
        let seenTrf = false;
        try {
          seenTrf = localStorage.setItem ? localStorage.getItem(`tp_seen_trf_${incomingTrf.transferId}`) === 'dismissed' : false;
        } catch (_) {}
        if (seenTrf) {
          setPendingReceivedTransfer(null);
          acknowledgeReceivedTransfer(targetId, incomingTrf.transferId);
        } else {
          setPendingReceivedTransfer(incomingTrf);
          if (hasPlayedReceivedSoundRef.current !== incomingTrf.transferId) {
            hasPlayedReceivedSoundRef.current = incomingTrf.transferId;
            playAppSound('success');
          }
        }
      } else {
        setPendingReceivedTransfer(null);
      }
      if (data.mbsId) {
        setMbsId(data.mbsId);
        try {
          localStorage.setItem('tp_mbs_id_' + targetId, String(data.mbsId));
        } catch (_) {}
      }
      const nextTwoStepEnabled = Boolean(data.twoStepEnabled);
      const nextTwoStepLen = Number(data.twoStepLength) === 6 ? 6 : 4;
      setTwoStepEnabled(nextTwoStepEnabled);
      setTwoStepLength(nextTwoStepLen);
      if (typeof data.twoStepRecoveryEmail === 'string') {
        setTwoStepRecoveryEmail(data.twoStepRecoveryEmail);
      }
      setTwoStepEmailVerified(Boolean(data.twoStepEmailVerified || data.twoStepRecoveryEmail));
      setTwoStepTotpEnabled(Boolean(data.twoStepTotpEnabled));
      setTwoStepBackupCodesRemaining(Number(data.twoStepBackupCodesRemaining || 0));
      // If user recently approved 2-Step PIN reset via email link & just returned to TrustPay -> fire Emerald Green Snow!
      const resetCelebrateAt = Number(data.twoStepResetCelebrateAt || 0);
      if (resetCelebrateAt > 0 && !nextTwoStepEnabled && (Date.now() - resetCelebrateAt < 10 * 60 * 1000)) {
        try {
          const lastSeen = Number(localStorage.getItem(`tp_2step_reset_seen_${targetId}`) || 0);
          if (resetCelebrateAt > lastSeen) {
            localStorage.setItem(`tp_2step_reset_seen_${targetId}`, String(resetCelebrateAt));
            playAppSound('success');
            triggerGlobalGreenSnow(
              lang === 'bn' ? 'পিন রিসেট সম্পন্ন!' : 'PIN Reset Approved!',
              lang === 'bn' ? '২-স্টেপ আনলক হয়েছে' : '2-Step Unlocked'
            );
          }
        } catch (_) {}
      }
      // If user recently verified & linked Recovery Email via email link & just returned to TrustPay -> fire Emerald Green Snow!
      const emailCelebrateAt = Number(data.twoStepEmailCelebrateAt || 0);
      if (emailCelebrateAt > 0 && data.twoStepRecoveryEmail && (Date.now() - emailCelebrateAt < 10 * 60 * 1000)) {
        try {
          const lastSeenMail = Number(localStorage.getItem(`tp_2step_email_seen_${targetId}`) || 0);
          if (emailCelebrateAt > lastSeenMail) {
            localStorage.setItem(`tp_2step_email_seen_${targetId}`, String(emailCelebrateAt));
            playAppSound('success');
            triggerGlobalGreenSnow(
              lang === 'bn' ? 'ইমেইল ভেরিফাই সম্পন্ন!' : 'Email Verified!',
              data.twoStepRecoveryEmail || ''
            );
          }
        } catch (_) {}
      }
      try {
        localStorage.setItem(`tp_twostep_enabled_${targetId}`, String(nextTwoStepEnabled));
        localStorage.setItem(`tp_twostep_len_${targetId}`, String(nextTwoStepLen));
      } catch (_) {}
      if (data.photoUrl) {
        setUser(prev => (prev && !prev.photo_url ? { ...prev, photo_url: data.photoUrl } : prev));
      }
      setAntiAbuseData({
        hasDepositWithoutTrade: Boolean(data.hasDepositWithoutTrade),
        hasSellBalance: Boolean(data.hasSellBalance),
        spentSinceLastDeposit: parseFloat(data.spentSinceLastDeposit) || 0
      });
    } catch (e) {
      console.warn("loadData error:", e);
    }
  };

  window.reloadGlobalData = () => {
    loadData(activeUserIdRef.current);
    if (typeof window !== 'undefined' && typeof window.__reloadHomeHistory === 'function') {
      window.__reloadHomeHistory();
    }
  };

  // Real-time Notification listener and updater
  useEffect(() => {
    const targetUserId = user?.id || activeUserIdRef.current;
    if (!targetUserId || targetUserId === GUEST_ID) return;
    let alive = true;

    const syncNotifications = async () => {
      try {
        const notifRes = await fetchUserHistory(targetUserId);
        if (!alive || !notifRes?.success || !Array.isArray(notifRes.history)) return;
        
        const items = notifRes.history.map(tx => transformTxToNotification(tx, lang));
        const welcomeNotice = {
          id: 'tp_hub_notice',
          type: 'system',
          status: 'completed',
          isCompleted: true,
          ts: 1730000000000,
          title: lang === 'bn' ? '💎 ট্রাস্ট পে ক্রিপ্টো হাব সক্রিয়' : '💎 Trust Pay Hub Active',
          body: lang === 'bn' 
            ? 'USDT ও GRAM ইনস্ট্যান্ট বাই/সেল এবং bKash ও Nagad-এ দ্রুত ক্যাশআউট চালু রয়েছে।' 
            : 'USDT & GRAM instant buy/sell and fast bKash/Nagad cashouts are live.',
          category: 'system',
          variant: 'info'
        };
        const combined = [...items, welcomeNotice].sort((a, b) => (b.ts || 0) - (a.ts || 0));
        setNotificationsList(combined);
        const lastRead = parseInt(localStorage.getItem('tp_last_read_notif_time') || '0', 10);
        setHasUnreadNotifs(combined.some(n => (n.ts || 0) > lastRead));
      } catch (_) {}
    };

    const notifTimer = setTimeout(syncNotifications, 1400);
    return () => { alive = false; clearTimeout(notifTimer); };
  }, [user?.id, lang]);

  useEffect(() => {
    try {
      if (window.Telegram?.WebApp?.ready) {
        window.Telegram.WebApp.ready();
      }
    } catch (_) {}

    const runInit = () => {
      const resolvedUser = resolveTelegramUser();
      setUser(resolvedUser);
      activeUserIdRef.current = resolvedUser.id;
      if (resolvedUser.id && Number(resolvedUser.id) !== GUEST_ID) {
        loadData(resolvedUser.id);
        const sp = window.Telegram?.WebApp?.initDataUnsafe?.start_param || WebApp?.initDataUnsafe?.start_param || '';
        const syncDelay = String(sp).startsWith('ref_') ? 0 : 1200;
        setTimeout(() => {
          syncUserProfile({
            userId: resolvedUser.id,
            username: resolvedUser.username || '',
            firstName: resolvedUser.first_name || '',
            lastName: resolvedUser.last_name || '',
            photoUrl: resolvedUser.photo_url || ''
          });
        }, syncDelay);
      }
    };

    runInit();

    // Re-verify when Telegram WebApp SDK finishes async bridge handshake
    const checkDelays = [60, 180, 400, 800];
    const timers = checkDelays.map(delay =>
      setTimeout(() => {
        const freshUser = resolveTelegramUser();
        if (freshUser && Number(freshUser.id) !== GUEST_ID) {
          if (Number(freshUser.id) !== Number(activeUserIdRef.current)) {
            runInit();
          }
        }
      }, delay)
    );

    const onAppReturn = () => {
      if (document.visibilityState === 'visible' && activeUserIdRef.current && Number(activeUserIdRef.current) !== GUEST_ID) {
        loadData(activeUserIdRef.current);
      }
    };
    window.addEventListener('focus', onAppReturn);
    document.addEventListener('visibilitychange', onAppReturn);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('focus', onAppReturn);
      document.removeEventListener('visibilitychange', onAppReturn);
    };
  }, []);

  const manifestUrl = 'https://trustpay-bot.com/app/tonconnect-manifest.json';



  if (bannedInfo?.isBanned) {
    return (
      <BannedSecurityScreen 
        userId={user?.id || activeUserIdRef.current}
        reason={bannedInfo.reason}
        lang={lang}
      />
    );
  }

  // Dedicated Standalone Dark-Mode Single Page for Gift Links (startapp=gift_<code>)
  if (initialGiftCode) {
    return (
      <StandaloneGiftClaimPage
        code={initialGiftCode}
        user={user}
        lang={lang}
        reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
      />
    );
  }

  return (
    <TonConnectUIProvider 
      manifestUrl={manifestUrl}
      actionsConfiguration={{
        twaReturnUrl: 'https://t.me/TrustPay_app',
        modals: [],
        notifications: []
      }}
      uiPreferences={{
        theme: darkMode ? THEME.DARK : THEME.LIGHT,
        borderRadius: 'm',
        colorsSet: {
          [THEME.LIGHT]: {
            connectButton: {
              background: '#4f46e5',
              foreground: '#ffffff'
            },
            accent: '#4f46e5',
            telegramButton: '#0098ea'
          },
          [THEME.DARK]: {
            connectButton: {
              background: '#6366f1',
              foreground: '#ffffff'
            },
            accent: '#818cf8',
            telegramButton: '#0098ea'
          }
        }
      }}
    >
      <SnowfallContext.Provider value={{ enabled: snowfallEnabled, darkMode }}>
      <SantaCompanionProvider activeTab={activeTab} user={user} lang={lang} darkMode={darkMode}>
      <TonConnectStyles />
      <div className={`min-h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] ${
        (['home', 'tasks', 'add-money', 'profile'].includes(activeTab) && !(activeTab === 'add-money' && addMoneyStep === 2))
          ? 'pb-[78px]'
          : 'pb-4'
      } relative overflow-x-hidden font-sans selection:bg-[var(--color-brand)]/20 transition-colors duration-200`}>
        <PageBackgroundFlowers page={activeTab} darkMode={darkMode} />
        <TrustPaySnowfall enabled={snowfallEnabled} darkMode={darkMode} />
        <SnowClaimCelebration event={globalGreenSnow} darkMode={darkMode} lang={lang} />
        {autoLiteToast && (
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-full bg-slate-900/95 text-cyan-300 border border-cyan-500/40 text-[11px] font-black shadow-lg flex items-center gap-2 whitespace-nowrap">
            <Zap size={13} className="text-cyan-400" />
            <span>{lang === 'bn' ? 'স্মুথ FPS বুস্ট (Lite Mode) চালু হয়েছে' : 'Auto Smooth FPS Booster (Lite) Active'}</span>
          </div>
        )}
        
        <div className={`relative z-10 p-4 max-w-md mx-auto`}>
          {/* Header - Home shows Trust Pay logo; inner pages show sleek Back + Page Name */}
          {activeTab !== 'buy' && activeTab !== 'sell' && activeTab !== 'sell-onchain' && activeTab !== 'sell-usdt-bep20' && activeTab !== 'withdraw' && activeTab !== 'notifications' && activeTab !== 'claim' && activeTab !== 'history' && activeTab !== 'transfer' && activeTab !== 'two-step' && (
            <div id="main-app-header" className={`flex justify-between items-center mb-4 pt-2 transition-all duration-300`}>
               {activeTab === 'home' ? (
                 <div className="flex items-center gap-3">
                   <div className="w-[44px] h-[44px] flex items-center justify-center shrink-0">
                     <img src={brandLogo} alt="Trust Pay" className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(79,70,229,0.35)]" />
                   </div>
                   <div className="min-w-0">
                     <h1 className="text-base font-semibold text-[var(--color-text-primary)] leading-tight whitespace-nowrap">{t.appName}</h1>
                     <p className="text-[9px] sm:text-[10px] font-semibold text-[var(--color-brand)] uppercase tracking-wider whitespace-nowrap">{t.welcome}</p>
                   </div>
                 </div>
               ) : (
                 <div className="flex items-center gap-2 min-w-0">
                   <button
                     type="button"
                     onClick={() => {
                       playAppSound('tap');
                       if (window.Telegram?.WebApp?.HapticFeedback) {
                         window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
                       }
                       const isPrimaryTab = activeTab === 'home' || activeTab === 'tasks' || activeTab === 'add-money' || activeTab === 'profile';
                       if (activeTab === 'add-money' && addMoneyStep === 2) {
                         setAddMoneyStep(1);
                       } else if (!isPrimaryTab) {
                         setActiveTab(lastPrimaryTabRef.current || 'home');
                       } else {
                         setActiveTab('home');
                       }
                     }}
                     aria-label="Back"
                     className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer touch-manipulation shadow-sm shrink-0 ${
                       darkMode
                         ? 'bg-slate-900/90 border-slate-700/80 text-slate-200'
                         : 'bg-white/95 border-slate-200/90 text-slate-800'
                     }`}
                   >
                     <ChevronLeft size={18} strokeWidth={2.6} />
                   </button>
                   <h1 className="text-[15.5px] font-black tracking-tight text-[var(--color-text-primary)] leading-tight whitespace-nowrap truncate">
                     {activeTab === 'add-money'
                       ? (lang === 'bn' ? 'অ্যাড মানি' : 'Add Money')
                       : activeTab === 'tasks'
                         ? (lang === 'bn' ? 'টাস্ক' : 'Tasks')
                         : activeTab === 'profile'
                           ? (lang === 'bn' ? 'প্রোফাইল' : 'Profile')
                           : activeTab === 'gift'
                             ? (lang === 'bn' ? 'গিফট' : 'Gift')
                             : activeTab === 'daily-bonus'
                               ? (lang === 'bn' ? 'ডেইলি বোনাস' : 'Daily Bonus')
                               : activeTab === 'referral'
                               ? (lang === 'bn' ? 'রেফার ও আয়' : 'Refer & Earn')
                               : (activeTab === 'leaderboard' || activeTab === 'referral-leaderboard')
                                 ? (lang === 'bn' ? 'লিডারবোর্ড' : 'Leaderboard')
                                 : activeTab === 'legal-about'
                                   ? (lang === 'bn' ? 'ডেভেলপার ও পরিচিতি' : 'About & Developer')
                                   : activeTab === 'legal-privacy'
                                     ? (lang === 'bn' ? 'প্রাইভেসি পলিসি' : 'Privacy Policy')
                                     : activeTab === 'legal-terms'
                                       ? (lang === 'bn' ? 'টার্মস ও রিফান্ড' : 'Terms & Refund')
                                       : activeTab === 'legal-security'
                                         ? (lang === 'bn' ? 'সিকিউরিটি ও স্বচ্ছতা' : 'Security & Proof')
                                         : activeTab === 'support'
                                           ? (lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Customer Support')
                                           : activeTab === 'settings'
                                             ? (lang === 'bn' ? 'সেটিংস' : 'Settings')
                                             : activeTab === 'nft-passes'
                                               ? (lang === 'bn' ? 'NFT পাস' : 'NFT Passes')
                                               : t.appName}
                   </h1>
                 </div>
               )}
               {/* Right Header Controls: Notification Bell + Moon/Sun Theme Toggle + Wallet Button */}
               <div className="origin-right flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.Telegram?.WebApp?.HapticFeedback) {
                        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
                      }
                      setNotificationPrevTab(activeTab);
                      setActiveTab('notifications');
                      try {
                        localStorage.setItem('tp_last_read_notif_time', String(Date.now()));
                      } catch (_) {}
                      setHasUnreadNotifs(false);
                    }}
                    title={lang === 'bn' ? 'নোটিফিকেশন সেন্টার' : 'Notifications'}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-300 active:scale-90 cursor-pointer shadow-sm relative ${
                      darkMode
                        ? 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:text-purple-400'
                        : 'bg-white/95 border-slate-200/90 text-slate-700 hover:text-purple-600'
                    }`}
                  >
                    <Bell size={17} />
                    {hasUnreadNotifs && (
                      <>
                        <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                        <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-600 border-2 border-white dark:border-slate-900" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleDarkMode}
                    title={darkMode ? (lang === 'bn' ? 'লাইট মোড চালু করুন' : 'Switch to Light Mode') : (lang === 'bn' ? 'ডার্ক মোড চালু করুন' : 'Switch to Dark Mode')}
                    aria-label="Toggle Dark Mode"
                    className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-300 active:scale-90 cursor-pointer shadow-sm ${
                      darkMode
                        ? 'bg-slate-900/90 border-cyan-500/30 text-amber-300 shadow-[0_0_16px_rgba(6,182,212,0.25)]'
                        : 'bg-white/95 border-slate-200/90 text-indigo-700 hover:bg-slate-50'
                    }`}
                  >
                    {darkMode ? <Sun size={17} className="text-amber-300" /> : <CrescentMoonIcon size={17} isDark={false} />}
                  </button>

                  <HeaderWalletButton lang={lang} setIsModalOpen={setIsModalOpen} user={user} darkMode={darkMode} />
               </div>
            </div>
          )}

          {/* PERSISTENT PRIMARY TABS (0ms Zero-Unmount Switching + Smooth Entry Animation + No Transform Clipping) */}
          <div className={activeTab === 'home' ? `block ${pageAnimClass}` : 'hidden'}>
              <HomePage 
                  onGoToLeaderboard={() => setActiveTab('referral-leaderboard')}
                  isHomeActive={activeTab === 'home'}
                  balance={balance} 
                  balanceLoaded={balanceLoaded}
                  appMarketRates={appMarketRates}
                  user={user} 
                  mbsId={mbsId}
                  lang={lang}
                  t={t}
                  darkMode={darkMode}
                  onToggleDarkMode={handleToggleDarkMode}
                  setIsModalOpen={setIsModalOpen}
                  fiatWithdrawPending={fiatWithdrawPending} 
                  onGoToClaim={() => setActiveTab('claim')} 
                  onOpenBuyCrypto={(asset) => {
                    if (!appMarketRates.buyEnabled) {
                      playAppSound('error');
                      const msg = lang === 'bn'
                        ? 'সম্মানিত গ্রাহক, ক্রিপ্টো ক্রয় (Buy) বর্তমানে বন্ধ রয়েছে। আপনি এখন শুধু ক্রিপ্টো বিক্রয় (Sell) করতে পারবেন।'
                        : 'Crypto Buy is currently OFF. Only Crypto Sell is available right now.';
                      if (window.Telegram?.WebApp?.showAlert) {
                        window.Telegram.WebApp.showAlert(msg);
                      } else {
                        alert(msg);
                      }
                      return;
                    }
                    if (asset && typeof asset === 'string') {
                      setBuyInitialAsset(asset);
                      setActiveTab('buy');
                    } else {
                      setCryptoModalState({ isOpen: true, mode: 'buy' });
                    }
                  }}
                  onGoToSell={(asset) => {
                    if (asset && typeof asset === 'string') {
                      setSellInitialAsset(asset);
                      setActiveTab('sell');
                    } else {
                      setCryptoModalState({ isOpen: true, mode: 'sell' });
                    }
                  }}
                  onGoToAddMoney={() => setActiveTab('add-money')}
                  onGoToWithdraw={() => setActiveTab('withdraw')}
                  onGoToGift={() => setActiveTab('gift')}
                  onGoToDailyBonus={() => setActiveTab('daily-bonus')}
                  onGoToNftPasses={() => { playAppSound('tap'); setActiveTab('nft-passes'); }}
                  onGoToHistory={() => setActiveTab('history')}
                  onGoToTransfer={() => setActiveTab('transfer')}
                  onDismissWithdrawNotice={() => handleDismissWithdrawNotice(fiatWithdrawPending)}
              />
          </div>

          <div className={activeTab === 'tasks' ? `block ${pageAnimClass}` : 'hidden'}>
              <TasksPage
                  user={user}
                  lang={lang}
                  darkMode={darkMode}
                  isActive={activeTab === 'tasks'}
                  onBalanceChanged={() => loadData(activeUserIdRef.current)}
                  onOpenLeaderboard={() => setActiveTab('referral-leaderboard')}
              />
          </div>

          <div className={activeTab === 'add-money' ? `block ${pageAnimClass}` : 'hidden'}>
              {restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'টাকা যোগ (Add Money)' : 'Add Money'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <AddMoneyPage 
                      user={user} 
                      balance={balance} 
                      lang={lang} 
                      t={t} 
                      darkMode={darkMode}
                      setIsModalOpen={setIsModalOpen}
                      currentStep={addMoneyStep}
                      onStepChange={setAddMoneyStep}
                      onDone={() => {
                          setAddMoneyStep(1);
                          setIsModalOpen(false);
                          setActiveTab('home');
                      }}
                      onGoToBuyCrypto={appMarketRates.buyEnabled ? () => {
                          setAddMoneyStep(1);
                          setIsModalOpen(false);
                          setActiveTab('buy');
                      } : undefined}
                      reloadData={() => loadData(user?.id || 123456789)}
                  />
              )}
          </div>

          <div className={activeTab === 'profile' ? `block ${pageAnimClass}` : 'hidden'}>
              <ProfilePage 
                  onGoToLeaderboard={() => setActiveTab('leaderboard')}
                  user={user} 
                  balance={balance} 
                  mbsId={mbsId} 
                  lang={lang}
                  t={t}
                  onSetLang={handleSetLang}
                  darkMode={darkMode}
                  onToggleDarkMode={handleToggleDarkMode}
                  snowfallEnabled={snowfallEnabled}
                  onToggleSnowfall={handleToggleSnowfall}
                  fiatWallet={fiatWallet} 
                  fiatWithdrawPending={fiatWithdrawPending} 
                  withdrawConfig={withdrawConfig}
                  twoStepEnabled={twoStepEnabled}
                  twoStepLength={twoStepLength}
                  onGoToTwoStep={() => setActiveTab('two-step')}
                  onGoToSettings={() => { playAppSound('tap'); setActiveTab('settings'); }}
                  onGoToNftPasses={() => { playAppSound('tap'); setActiveTab('nft-passes'); }}
                  onGoToSupport={() => setActiveTab('support')}
                  onGoToTransfer={() => setActiveTab('transfer')}
                  onGoToWithdraw={() => setActiveTab('withdraw')} 
                  onGoToHistory={() => setActiveTab('history')} 
                  onGoToReferral={() => setActiveTab('referral')}
                  onOpenTrustPage={(key) => setActiveTab(key)}
                  setFiatWallet={setFiatWallet} 
                  setIsModalOpen={setIsModalOpen}
                  reloadData={() => loadData(user?.id || 123456789)} 
              />
          </div>

          {/* DYNAMIC ON-DEMAND SUBPAGES (Smooth Subpage Animation & No Transform Clipping) */}
          {activeTab !== 'home' && activeTab !== 'add-money' && activeTab !== 'profile' && (
          <div key={activeTab} className="tp-page-anim-sub">
          {activeTab === 'referral-leaderboard' && (
              <ReferralLeaderboardPage
                  user={user}
                  onBack={() => setActiveTab('profile')}
                  onGoToReferral={() => setActiveTab('referral')}
                  onGoToDailyBonus={() => setActiveTab('daily-bonus')}
                  onGoToBuy={() => setCryptoModalState({ isOpen: true, mode: 'buy' })}
                  darkMode={darkMode}
                  lang={lang}
              />
          )}
          {(activeTab === 'legal-about' || activeTab === 'legal-privacy' || activeTab === 'legal-terms' || activeTab === 'legal-security') && (
              <TrustLegalPage
                  section={activeTab.replace('legal-', '')}
                  onBack={() => setActiveTab('profile')}
                  darkMode={darkMode}
                  lang={lang}
              />
          )}
          {activeTab === 'buy' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'ক্রিপ্টো ক্রয় (Buy Crypto)' : 'Buy Crypto'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <BuyCryptoPage 
                      user={user} 
                      balance={balance} 
                      lang={lang} 
                      t={t} 
                      darkMode={darkMode}
                      initialAsset={buyInitialAsset}
                      twoStepEnabled={twoStepEnabled}
                      twoStepLength={twoStepLength}
                      onBack={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }}
                      reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }} 
                      onGoToAddMoney={() => setActiveTab('add-money')} 
                  />
              )
          )}
          {activeTab === 'sell-usdt-bep20' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'USDT (BEP-20) সেল' : 'USDT (BEP-20) Sell'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <UsdtBep20SellPage
                      user={user}
                      lang={lang}
                      darkMode={darkMode}
                      sellRates={appMarketRates.sellRates}
                      onBack={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }}
                      reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
                  />
              )
          )}
          {activeTab === 'sell-onchain' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'অন-চেইন GRAM সেল' : 'On-Chain GRAM Sell'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <GramOnChainSellPage
                      user={user}
                      lang={lang}
                      darkMode={darkMode}
                      sellRates={appMarketRates.sellRates}
                      onBack={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }}
                      reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
                  />
              )
          )}
          {activeTab === 'sell' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'ক্রিপ্টো বিক্রয় (Sell Crypto)' : 'Sell Crypto'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <SellCryptoPage 
                      user={user} 
                      balance={balance} 
                      lang={lang} 
                      t={t} 
                      darkMode={darkMode}
                      initialAsset={sellInitialAsset}
                      onBack={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }}
                      onDone={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }} 
                      onGoToWithdraw={() => setActiveTab('withdraw')} 
                      reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }} 
                  />
              )
          )}
          
          {activeTab === 'gift' && (
              <GiftHubPage
                  user={user}
                  balance={balance}
                  lang={lang}
                  darkMode={darkMode}
                  initialCode={initialGiftCode}
                  onClearInitialCode={() => setInitialGiftCode('')}
                  onBack={() => { setActiveTab('home'); window.__reloadHomeHistory?.(); }}
                  reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
              />
          )}
          {activeTab === 'daily-bonus' && (
              <DailyBonusPage
                  user={user}
                  lang={lang}
                  darkMode={darkMode}
                  reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
              />
          )}
          {activeTab === 'nft-passes' && (
              <NftPassesPage
                  user={user}
                  balance={balance}
                  lang={lang}
                  darkMode={darkMode}
                  onGoToReferral={() => setActiveTab('referral')}
                  onGoToAddMoney={() => setActiveTab('add-money')}
                  reloadData={() => { loadData(user?.id || 123456789); window.__reloadHomeHistory?.(); }}
              />
          )}
          {activeTab === 'history' && <HistoryPage user={user} lang={lang} darkMode={darkMode} t={t} onBack={() => setActiveTab(lastPrimaryTabRef.current || 'home')} />}
          {activeTab === 'referral' && (
              <ReferralPage
                  user={user}
                  lang={lang}
                  darkMode={darkMode}
                  onBack={() => setActiveTab('profile')}
                  reloadData={() => loadData(user?.id || 123456789)}
              />
          )}
          {activeTab === 'claim' && <ClaimPage user={user} lang={lang} t={t} onBack={() => setActiveTab('home')} />}
          {activeTab === 'withdraw' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'টাকা উত্তোলন (Withdrawal)' : 'Withdrawal'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <WithdrawFiatPage 
                      user={user} 
                      balance={balance} 
                      lang={lang}
                      t={t}
                      darkMode={darkMode}
                      twoStepEnabled={twoStepEnabled}
                      twoStepLength={twoStepLength}
                      fiatWallet={fiatWallet} 
                      setFiatWallet={setFiatWallet}
                      withdrawConfig={withdrawConfig}
                      fiatWithdrawPending={fiatWithdrawPending} 
                      antiAbuseData={antiAbuseData}
                      setIsModalOpen={setIsModalOpen}
                      onBack={() => setActiveTab('home')} 
                      reloadData={() => loadData(user?.id || 123456789)} 
                  />
              )
          )}
          {activeTab === 'transfer' && (
              restrictionInfo?.isRestricted ? (
                  <RestrictedNoticeScreen 
                      onBack={() => setActiveTab('home')}
                      featureName={lang === 'bn' ? 'মানি ট্রান্সফার (Transfer Money)' : 'Transfer Money'}
                      reason={restrictionInfo.reason}
                      restrictedUntil={restrictionInfo.restrictedUntil}
                      lang={lang}
                  />
              ) : (
                  <TransferMoneyPage
                      user={user}
                      balance={balance}
                      mbsId={mbsId}
                      twoStepEnabled={twoStepEnabled}
                      twoStepLength={twoStepLength}
                      onGoToTwoStep={() => setActiveTab('two-step')}
                      onBack={() => setActiveTab('home')}
                      reloadData={() => loadData(user?.id || 123456789)}
                      darkMode={darkMode}
                      lang={lang}
                  />
              )
          )}
          {activeTab === 'two-step' && (
              <TwoStepPage
                  user={user}
                  twoStepEnabled={twoStepEnabled}
                  twoStepLength={twoStepLength}
                  twoStepTotpEnabled={twoStepTotpEnabled}
                  twoStepBackupCodesRemaining={twoStepBackupCodesRemaining}
                  twoStepRecoveryEmail={twoStepRecoveryEmail}
                  twoStepEmailVerified={twoStepEmailVerified}
                  onUpdateTwoStepState={(enabled, len, recoveryMail, emailVerified, totpOn, backupLeft) => {
                      const cleanLen = Number(len) === 6 ? 6 : 4;
                      setTwoStepEnabled(Boolean(enabled));
                      setTwoStepLength(cleanLen);
                      if (typeof recoveryMail === 'string') setTwoStepRecoveryEmail(recoveryMail);
                      if (typeof emailVerified === 'boolean') setTwoStepEmailVerified(emailVerified);
                      if (typeof totpOn === 'boolean') setTwoStepTotpEnabled(totpOn);
                      if (typeof backupLeft === 'number') setTwoStepBackupCodesRemaining(backupLeft);
                      const uid = user?.id || 123456789;
                      try {
                        localStorage.setItem(`tp_twostep_enabled_${uid}`, String(Boolean(enabled)));
                        localStorage.setItem(`tp_twostep_len_${uid}`, String(cleanLen));
                      } catch (_) {}
                      loadData(uid);
                  }}
                  onTriggerGreenSnow={(badgeText, subText) => triggerGlobalGreenSnow(badgeText, subText)}
                  onBack={() => setActiveTab('profile')}
                  darkMode={darkMode}
                  lang={lang}
              />
          )}
          {activeTab === 'support' && (
              <SupportPage
                  user={user}
                  onBack={() => setActiveTab('profile')}
                  darkMode={darkMode}
                  lang={lang}
              />
          )}
          {activeTab === 'settings' && (
              <SettingsPage
                  lang={lang}
                  darkMode={darkMode}
              />
          )}
          {activeTab === 'notifications' && (
              <NotificationPage
                  notifications={notificationsList}
                  lang={lang}
                  darkMode={darkMode}
                  onBack={() => setActiveTab(notificationPrevTab || 'home')}
                  onRefresh={handleRefreshNotifications}
                  isRefreshing={isRefreshingNotifs}
              />
          )}
          </div>
          )}
        </div>

        {/* SOFT GRADIENT VEIL STRICTLY BEHIND/UNDER NAVIGATION BAR (Zero Double-Blur GPU Lag!) */}
        {!isModalOpen && !isKeyboardVisible && !['withdraw', 'buy', 'sell', 'sell-onchain', 'sell-usdt-bep20', 'two-step', 'support', 'gift', 'daily-bonus', 'nft-passes'].includes(activeTab) && (
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 pointer-events-none z-30"
            style={{
              height: ['home', 'tasks', 'add-money', 'profile'].includes(activeTab) && !(activeTab === 'add-money' && addMoneyStep === 2)
                ? '84px'
                : '54px',
            }}
          >
            {/* Soft Theme-Matched Gradient Curtain */}
            <div
              className="absolute inset-0"
              style={{
                background: darkMode
                  ? 'linear-gradient(to top, rgba(7, 11, 20, 0.96) 0%, rgba(7, 11, 20, 0.72) 52%, transparent 100%)'
                  : 'linear-gradient(to top, rgba(248, 250, 252, 0.96) 0%, rgba(248, 250, 252, 0.72) 52%, transparent 100%)',
              }}
            />
          </div>
        )}

        {/* TRUSTPAY WINTER SNOW-TRAIL FLOATING NAVIGATION BAR */}
        {!isModalOpen && ['home', 'tasks', 'add-money', 'profile'].includes(activeTab) && (
          <TrustPaySnowNavBar
            tabs={primaryNavTabs}
            activeTab={activeTab}
            onSelect={handlePrimaryNavSelect}
            darkMode={darkMode}
            hidden={isKeyboardVisible || (activeTab === 'add-money' && addMoneyStep === 2)}
          />
        )}
        </div>

        {/* ONE-TIME ANIMATED MONEY RECEIVED POPUP CARD */}
        <MoneyReceivedPopupModal
          transfer={pendingReceivedTransfer}
          onDismiss={handleDismissReceivedTransfer}
          lang={lang}
          darkMode={darkMode}
        />

        {/* CRYPTO ASSET SELECTOR BOTTOM SHEET MODAL (BUY / SELL) */}
        <CryptoAssetSelectModal
          isOpen={cryptoModalState.isOpen}
          mode={cryptoModalState.mode}
          buyEnabled={appMarketRates?.buyEnabled !== false}
          onClose={() => setCryptoModalState({ isOpen: false, mode: 'buy' })}
          onSelectAsset={(asset, mode) => {
            setCryptoModalState({ isOpen: false, mode: 'buy' });
            if (mode === 'buy') {
              setBuyInitialAsset(asset);
              setActiveTab('buy');
            } else if (asset === 'GRAM_ONCHAIN') {
              setActiveTab('sell-onchain');
            } else if (asset === 'USDT_BEP20') {
              setActiveTab('sell-usdt-bep20');
            } else {
              setSellInitialAsset(asset);
              setActiveTab('sell');
            }
          }}
          liveRates={appMarketRates.buyRates}
          sellRates={appMarketRates.sellRates}
          lang={lang}
          darkMode={darkMode}
        />

      </SantaCompanionProvider>
      </SnowfallContext.Provider>
      </TonConnectUIProvider>
  );
}

function AppHeader({ user, lang = 'en' }) {
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();
  const [showWalletModal, setShowWalletModal] = useState(false);
  
  return (
      <div className="flex justify-between items-center mb-8 pt-2 animate-in fade-in slide-in-from-top-4 duration-500">
         <div className="flex items-center gap-3">
             <div className="w-10 h-10 glass-panel rounded-full flex items-center justify-center font-bold text-[var(--color-text-primary)] hover:scale-105 transition-transform duration-300 shadow-sm cursor-pointer border border-white">
                {(user?.first_name?.charAt(0)?.toUpperCase() || 'U')}
             </div>
             <div className="flex flex-col justify-center">
                <p className="text-[9px] font-bold text-[var(--color-text-secondary)] uppercase tracking-[0.2em] mb-0.5 opacity-80">Welcome back</p>
                <h1 className="text-[15px] font-extrabold text-[var(--color-text-primary)] leading-none tracking-tight">Trust Pay</h1>
             </div>
         </div>
         
         {/* Premium Custom Connect Button */}
         <button onClick={() => {
            if (userTonAddress) {
               setShowWalletModal(true);
            } else {
               tonConnectUI.openModal();
            }
         }} className="glass-button flex items-center gap-2 rounded-full px-4 py-2.5 active-scale smooth-transition group cursor-pointer">
            <Wallet size={16} className="text-[var(--color-brand)] group-hover:scale-110 transition-transform duration-300" />
            <span className="text-xs font-bold text-[var(--color-text-primary)]">
               {userTonAddress ? `${userTonAddress.slice(0, 4)}...${userTonAddress.slice(-4)}` : 'Connect'}
            </span>
         </button>

         <ConnectedWalletModal
            isOpen={showWalletModal}
            onClose={() => setShowWalletModal(false)}
            userTonAddress={userTonAddress}
            onDisconnect={async () => {
               if (tonConnectUI) await tonConnectUI.disconnect();
            }}
            lang={lang}
         />
      </div>
  );
}

// ==================== CRYPTO BRAND LOGOS ====================
const TetherLogo = ({ size = 36, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`}>
    <circle cx="16" cy="16" r="16" fill="#26A17B" />
    <path fill="#FFFFFF" d="M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117"/>
  </svg>
);

const GramTokenLogo = ({ size = 36, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`}>
    <circle cx="28" cy="28" r="28" fill="#1E2026" />
    <circle cx="28" cy="28" r="27.2" stroke="white" strokeOpacity="0.16" strokeWidth="1.2" />
    <path d="M37.5603 15.6277H18.4386C14.9228 15.6277 12.6944 19.4202 14.4632 22.4861L26.2644 42.9409C27.0345 44.2765 28.9644 44.2765 29.7345 42.9409L41.5381 22.4861C43.3045 19.4251 41.0761 15.6277 37.5627 15.6277H37.5603ZM26.2548 36.8068L23.6847 31.8327L17.4833 20.7414C17.0742 20.0315 17.5795 19.1218 18.4362 19.1218H26.2524V36.8092L26.2548 36.8068ZM38.5108 20.739L32.3118 31.8351L29.7417 36.8068V19.1194H37.5579C38.4146 19.1194 38.9199 20.0291 38.5108 20.739Z" fill="white" />
  </svg>
);

const ToncoinLogo = ({ size = 36, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`}>
    <circle cx="16" cy="16" r="16" fill="#0098EA" />
    <path d="M22.8 10.5L9.2 10.5C8.4 10.5 7.9 11.4 8.4 12.1L15.2 24.3C15.6 25 16.4 25 16.8 24.3L23.6 12.1C24.1 11.4 23.6 10.5 22.8 10.5ZM16 21.8L11.5 13.5H20.5L16 21.8Z" fill="white" />
  </svg>
);

const MiniSparkline = ({ color = '#10b981', isUp = true }) => (
  <svg width="44" height="18" viewBox="0 0 48 20" fill="none" className="shrink-0 opacity-90">
    <path
      d={isUp 
        ? "M2 16 C10 14, 16 17, 24 10 C32 4, 38 7, 46 3" 
        : "M2 4 C10 6, 16 3, 24 10 C32 16, 38 13, 46 17"}
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const HOME_TIMEFRAME_PRESETS = {
  '1D': [
    { time: '02:00', price: 118.4 },
    { time: '06:00', price: 118.9 },
    { time: '10:00', price: 119.5 },
    { time: '14:00', price: 119.2 },
    { time: '18:00', price: 120.4 },
    { time: '22:00', price: 120.8 },
    { time: 'Now', price: 121.2 },
  ],
  '1W': [
    { time: 'Mon', price: 116.5 },
    { time: 'Tue', price: 117.2 },
    { time: 'Wed', price: 117.8 },
    { time: 'Thu', price: 118.6 },
    { time: 'Fri', price: 119.4 },
    { time: 'Sat', price: 120.1 },
    { time: 'Sun', price: 121.2 },
  ],
  '1M': [
    { time: 'Week 1', price: 114.2 },
    { time: 'Week 2', price: 116.0 },
    { time: 'Week 3', price: 118.5 },
    { time: 'Week 4', price: 121.2 },
  ],
  '1Y': [
    { time: 'Q1', price: 108.0 },
    { time: 'Q2', price: 112.5 },
    { time: 'Q3', price: 116.8 },
    { time: 'Q4', price: 121.2 },
  ],
  'ALL': [
    { time: '2024', price: 102.0 },
    { time: '2025', price: 114.5 },
    { time: '2026', price: 121.2 },
  ]
};

/* =========================================================================
   CRYPTO ASSET SELECTION BOTTOM SHEET MODAL (Half-screen slide-up with flower art)
   ========================================================================= */
function CryptoAssetSelectModal({ 
  isOpen, 
  onClose, 
  mode = 'buy', 
  buyEnabled = true,
  onSelectAsset, 
  liveRates = {}, 
  sellRates = {}, 
  lang = 'en', 
  darkMode = false 
}) {
  const userTonAddress = useTonAddress();
  const isWalletConnected = Boolean(userTonAddress);
  const [depositStep, setDepositStep] = useState('method'); // 'method' | 'onchain-coin'
  const [stepDir, setStepDir] = useState('next');

  useEffect(() => {
    if (isOpen) {
      setDepositStep('method');
      setStepDir('next');
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const isBuy = mode === 'buy';
  const isDepositStep2 = !isBuy && (depositStep === 'onchain-coin' || depositStep === 'connected-coin');
  const isConnectedCoinStep = !isBuy && depositStep === 'connected-coin';
  const buyDisabled = !buyEnabled;
  const gramRate = isBuy ? (liveRates?.GRAM || 135) : (sellRates?.GRAM || 80);
  const usdtRate = isBuy ? (liveRates?.USDT || 137) : (sellRates?.USDT || 118);
  const flowerImg = isBuy ? sakuraBranchArt : wisteriaCascadeArt;

  return (
    <div role="dialog" aria-modal="true" data-tp-no-roller="1" className="fixed inset-0 z-[100] flex items-end justify-center">
      <style>{`
        @keyframes tpSheetNextIn {
          0% { opacity: 0; transform: translate3d(24px, 0, 0) scale(0.985); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes tpSheetBackIn {
          0% { opacity: 0; transform: translate3d(-24px, 0, 0) scale(0.985); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        .tp-sheet-next { animation: tpSheetNextIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-sheet-back { animation: tpSheetBackIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      `}</style>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-Up Bottom Sheet Modal (roughly half-screen) */}
      <div
        className={`relative z-10 w-full max-w-md rounded-t-[32px] border-t overflow-hidden shadow-[0_-18px_50px_rgba(0,0,0,0.32)] animate-in slide-in-from-bottom duration-300 ${
          darkMode
            ? 'bg-[#0D1322]/98 border-violet-400/25 text-white'
            : 'bg-white/98 border-violet-200/90 text-slate-900'
        } backdrop-blur-2xl p-5 pb-7`}
        style={{ maxHeight: '85vh' }}
      >
        {/* Top Luminous Royal Violet -> Fuchsia Hairline Bar */}
        <div
          className="absolute top-0 left-0 right-0 h-[3px]"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />

        {/* Drag Handle */}
        <div className={`w-11 h-1 rounded-full mx-auto mb-4 shrink-0 ${darkMode ? 'bg-white/20' : 'bg-violet-200'}`} />

        {/* Clean Botanical Branch Art (Zero Radial Glow Stain) */}
        <div
          className="absolute -right-2 top-0 w-[165px] h-[230px] overflow-hidden pointer-events-none select-none flex items-center justify-end"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 70%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 70%, transparent 100%)'
          }}
        >
          <img
            src={flowerImg}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.28] brightness-125' : 'opacity-[0.55]'}`}
          />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between gap-2 mb-4">
          <div className="flex items-start gap-2.5 min-w-0">
            {isDepositStep2 && (
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap');
                  setStepDir('back');
                  setDepositStep('method');
                }}
                className={`mt-1 w-8 h-8 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer shrink-0 ${
                  darkMode
                    ? 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.12]'
                    : 'bg-violet-50/90 border-violet-200/80 text-violet-700 hover:bg-violet-100'
                }`}
              >
                <ArrowLeft size={15} strokeWidth={2.6} />
              </button>
            )}
            <div className="min-w-0">
              <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider mb-1.5 ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                  : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {isBuy
                  ? (lang === 'bn' ? 'অন-চেইন ক্রিপ্টো ক্রয়' : 'Instant Crypto Buy')
                  : isConnectedCoinStep
                    ? (lang === 'bn' ? 'কানেক্টেড ওয়ালেট • ধাপ ২' : 'Connected Wallet • Step 2')
                    : isDepositStep2
                      ? (lang === 'bn' ? 'অন-চেইন ডিপোজিট • ধাপ ২' : 'On-Chain Deposit • Step 2')
                      : (lang === 'bn' ? 'ইনস্ট্যান্ট ক্রিপ্টো ডিপোজিট' : 'Instant Crypto Deposit')}
              </div>
              <h2 className={`text-[19px] font-black tracking-tight leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {isBuy
                  ? (lang === 'bn' ? 'ক্রিপ্টো নির্বাচন করুন' : 'Select Crypto to Buy')
                  : isDepositStep2
                    ? (lang === 'bn' ? 'কয়েন নির্বাচন করুন' : 'Select Coin to Deposit')
                    : (lang === 'bn' ? 'ডিপোজিট মাধ্যম বাছাই করুন' : 'Choose Deposit Method')}
              </h2>
              <p className={`text-[11.5px] font-medium mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {isBuy
                  ? (lang === 'bn' ? 'যে কয়েনটি কিনতে চান বেছে নিন' : 'Choose the coin you want to buy')
                  : isConnectedCoinStep
                    ? (lang === 'bn' ? 'কানেক্টেড ওয়ালেট থেকে GRAM বা USDT বাছাই করুন' : 'Choose GRAM or USDT via your connected wallet')
                    : isDepositStep2
                      ? (lang === 'bn' ? 'GRAM অথবা USDT বেছে নিন' : 'Choose GRAM or USDT for on-chain deposit')
                      : isWalletConnected
                        ? (lang === 'bn' ? 'অন-চেইন অথবা কানেক্টেড ওয়ালেট বেছে নিন' : 'Deposit via On-Chain or Connected Wallet')
                        : (lang === 'bn' ? 'ওয়ালেট কানেক্ট ছাড়াই অন-চেইন ডিপোজিট করুন' : 'Fast direct On-Chain deposit into BDT balance')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer shrink-0 ${
              darkMode
                ? 'bg-white/[0.06] border-white/[0.1] text-slate-300 hover:bg-white/[0.12]'
                : 'bg-violet-50/80 border-violet-200/80 text-slate-600 hover:bg-violet-100'
            }`}
          >
            <X size={15} />
          </button>
        </div>

        {/* Sculpted Luxury Cards: Deposit uses 2-step soft-animated flow (Slim & Sleek Cards + Official Network Logos!) */}
        {!isBuy ? (
          depositStep === 'method' ? (
            <div key="deposit-step-method" className={`relative z-10 space-y-2.5 mb-4 ${stepDir === 'back' ? 'tp-sheet-back' : 'animate-in fade-in duration-200'}`}>
              {/* Option 1: On-Chain (Slim & Crisp -> goes to Step 2 Coin Selection) */}
              <div
                onClick={() => {
                  playAppSound('tap');
                  setStepDir('next');
                  setDepositStep('onchain-coin');
                }}
                className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                  darkMode
                    ? 'bg-[#121A30]/95 border-violet-400/25 hover:border-violet-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                    : 'bg-gradient-to-r from-white to-violet-50/65 border-violet-200/90 hover:border-violet-300 shadow-[0_8px_20px_-14px_rgba(109,40,217,0.2)]'
                } group`}
              >
                <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="w-10 h-10 rounded-[14px] text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-[0_6px_14px_-5px_rgba(124,58,237,0.55)]"
                    style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                  >
                    <Globe size={19} strokeWidth={2.3} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        On-Chain
                      </span>
                      <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                        darkMode ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-[#6D28D9]'
                      }`}>GRAM • USDT</span>
                    </div>
                    <span className={`text-[11px] font-medium block mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {lang === 'bn' ? 'যেকোনো ওয়ালেট থেকে অটো ডিপোজিট' : 'Direct deposit from any wallet'}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex items-center shrink-0">
                  <div
                    style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                    className="w-8 h-8 rounded-full text-white flex items-center justify-center shadow-[0_5px_12px_-4px_rgba(139,92,246,0.55)] group-hover:scale-105 transition-all"
                  >
                    <ArrowRight size={14.5} strokeWidth={2.8} />
                  </div>
                </div>
              </div>

              {/* Option 2: Connect Wallet (Slim & Crisp, Shown ONLY when TON wallet is connected!) */}
              {isWalletConnected && (
                <div
                  onClick={() => {
                    playAppSound('tap');
                    setStepDir('next');
                    setDepositStep('connected-coin');
                  }}
                  className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                    darkMode
                      ? 'bg-[#121A30]/95 border-emerald-400/25 hover:border-emerald-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                      : 'bg-gradient-to-r from-white to-emerald-50/65 border-emerald-200/90 hover:border-emerald-300 shadow-[0_8px_20px_-14px_rgba(16,185,129,0.2)]'
                  } group`}
                >
                  <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                    <div className={`w-10 h-10 rounded-[14px] border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                      darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600 shadow-2xs'
                    }`}>
                      <Wallet size={19} strokeWidth={2.3} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          Connect Wallet
                        </span>
                        <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                          darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
                        }`}>CONNECTED</span>
                      </div>
                      <span className={`text-[11px] font-medium block mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        {lang === 'bn' ? 'কানেক্টেড ওয়ালেট থেকে ১-ট্যাপ ডিপোজিট' : '1-Tap deposit via TON wallet'}
                      </span>
                    </div>
                  </div>
                  <div className="relative z-10 flex items-center shrink-0">
                    <div className="w-8 h-8 rounded-full text-white flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 shadow-[0_5px_12px_-4px_rgba(16,185,129,0.55)] group-hover:scale-105 transition-all">
                      <ArrowRight size={14.5} strokeWidth={2.8} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : depositStep === 'connected-coin' ? (
            <div key="deposit-step-connected-coin" className="relative z-10 space-y-2.5 mb-4 tp-sheet-next">
              {/* Connected Wallet Step 2 — Card 1: USDT (TON Logo) — ON TOP */}
              <div
                onClick={() => {
                  playAppSound('tap');
                  onSelectAsset('USDT', mode);
                }}
                className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                  darkMode
                    ? 'bg-[#121A30]/95 border-emerald-400/25 hover:border-emerald-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                    : 'bg-gradient-to-r from-white to-emerald-50/60 border-emerald-200/85 hover:border-emerald-300 shadow-[0_8px_20px_-14px_rgba(16,185,129,0.2)]'
                } group`}
              >
                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-[14px] border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                    darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-emerald-100 shadow-2xs'
                  }`}>
                    <img src={`${import.meta.env.BASE_URL}usdt.svg`} alt="USDT" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        USDT
                      </span>
                      <span className={`inline-flex items-center gap-1 pl-1 pr-1.5 py-[1px] rounded-full text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                        darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
                      }`}>
                        <svg width="11" height="11" viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="28" fill="#0098EA"/><path d="M37.56 15.63H18.44c-3.52 0-5.74 3.79-3.98 6.86l11.8 20.45c.77 1.34 2.7 1.34 3.47 0l11.81-20.45c1.76-3.06-.46-6.86-3.98-6.86zM26.25 36.81l-2.57-4.97-6.2-11.1c-.41-.71.1-1.62.95-1.62h7.82v17.69zm12.26-16.07l-6.2 11.1-2.57 4.97V19.12h7.82c.85 0 1.36.91.95 1.62z" fill="#fff"/></svg>
                        <span>TON</span>
                      </span>
                    </div>
                    <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                      1 USD = ৳{usdtRate}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                  <span className={`text-[11.5px] font-black ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                    {lang === 'bn' ? 'ডিপোজিট' : 'Deposit'}
                  </span>
                  <div className="w-7 h-7 rounded-full text-white flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 shadow-[0_5px_12px_-4px_rgba(16,185,129,0.55)] group-hover:scale-105 transition-all">
                    <ArrowRight size={13.5} strokeWidth={2.8} />
                  </div>
                </div>
              </div>

              {/* Connected Wallet Step 2 — Card 2: GRAM (TON Logo) — BELOW */}
              <div
                onClick={() => {
                  playAppSound('tap');
                  onSelectAsset('GRAM', mode);
                }}
                className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                  darkMode
                    ? 'bg-[#121A30]/95 border-violet-400/25 hover:border-violet-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                    : 'bg-gradient-to-r from-white to-violet-50/60 border-violet-200/85 hover:border-violet-300 shadow-[0_8px_20px_-14px_rgba(109,40,217,0.2)]'
                } group`}
              >
                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-[14px] border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                    darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-violet-100 shadow-2xs'
                  }`}>
                    <img src={`${import.meta.env.BASE_URL}gram.svg`} alt="GRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        GRAM
                      </span>
                      <span className={`inline-flex items-center gap-1 pl-1 pr-1.5 py-[1px] rounded-full text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                        darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
                      }`}>
                        <svg width="11" height="11" viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="28" fill="#0098EA"/><path d="M37.56 15.63H18.44c-3.52 0-5.74 3.79-3.98 6.86l11.8 20.45c.77 1.34 2.7 1.34 3.47 0l11.81-20.45c1.76-3.06-.46-6.86-3.98-6.86zM26.25 36.81l-2.57-4.97-6.2-11.1c-.41-.71.1-1.62.95-1.62h7.82v17.69zm12.26-16.07l-6.2 11.1-2.57 4.97V19.12h7.82c.85 0 1.36.91.95 1.62z" fill="#fff"/></svg>
                        <span>TON</span>
                      </span>
                    </div>
                    <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      1 GRAM = ৳{gramRate}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                  <span className={`text-[11.5px] font-black ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                    {lang === 'bn' ? 'ডিপোজিট' : 'Deposit'}
                  </span>
                  <div
                    style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                    className="w-7 h-7 rounded-full text-white flex items-center justify-center shadow-[0_5px_12px_-4px_rgba(139,92,246,0.55)] group-hover:scale-105 transition-all"
                  >
                    <ArrowRight size={13.5} strokeWidth={2.8} />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div key="deposit-step-coin" className="relative z-10 space-y-2.5 mb-4 tp-sheet-next">
              {/* On-Chain Step 2 — Card 1: USDT (BEP-20 Gold BNB Logo) — ON TOP, Clean "1 USD = ৳118" */}
              <div
                onClick={() => {
                  playAppSound('tap');
                  onSelectAsset('USDT_BEP20', mode);
                }}
                className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                  darkMode
                    ? 'bg-[#121A30]/95 border-emerald-400/25 hover:border-emerald-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                    : 'bg-gradient-to-r from-white to-emerald-50/60 border-emerald-200/85 hover:border-emerald-300 shadow-[0_8px_20px_-14px_rgba(16,185,129,0.2)]'
                } group`}
              >
                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-[14px] border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                    darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-emerald-100 shadow-2xs'
                  }`}>
                    <img src={`${import.meta.env.BASE_URL}usdt.svg`} alt="USDT BEP20" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        USDT
                      </span>
                      <span className={`inline-flex items-center gap-1 pl-1 pr-1.5 py-[1px] rounded-full text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                        darkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                      }`}>
                        <svg width="11" height="11" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="16" fill="#F3BA2F"/><path d="M12.12 14.4L16 10.52l3.89 3.89 2.26-2.26L16 6 9.86 12.14l2.26 2.26zM6 16l2.26-2.26L10.52 16 8.26 18.26 6 16zm6.12 1.6L16 21.48l3.89-3.89 2.26 2.26L16 26l-6.15-6.15 2.27-2.25zM21.48 16l2.26-2.26L26 16l-2.26 2.26L21.48 16zm-3.19 0L16 13.71 13.71 16 16 18.29 18.29 16z" fill="#fff"/></svg>
                        <span>BEP-20 • TON</span>
                      </span>
                    </div>
                    <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                      1 USD = ৳{usdtRate}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                  <span className={`text-[11.5px] font-black ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                    {lang === 'bn' ? 'ডিপোজিট' : 'Deposit'}
                  </span>
                  <div className="w-7 h-7 rounded-full text-white flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 shadow-[0_5px_12px_-4px_rgba(16,185,129,0.55)] group-hover:scale-105 transition-all">
                    <ArrowRight size={13.5} strokeWidth={2.8} />
                  </div>
                </div>
              </div>

              {/* On-Chain Step 2 — Card 2: GRAM (TON Logo + MEMO) — BELOW */}
              <div
                onClick={() => {
                  playAppSound('tap');
                  onSelectAsset('GRAM_ONCHAIN', mode);
                }}
                className={`relative overflow-hidden px-3.5 py-3 rounded-[20px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                  darkMode
                    ? 'bg-[#121A30]/95 border-violet-400/25 hover:border-violet-400/55 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                    : 'bg-gradient-to-r from-white to-violet-50/60 border-violet-200/85 hover:border-violet-300 shadow-[0_8px_20px_-14px_rgba(109,40,217,0.2)]'
                } group`}
              >
                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-[14px] border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                    darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-violet-100 shadow-2xs'
                  }`}>
                    <img src={`${import.meta.env.BASE_URL}gram.svg`} alt="GRAM" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-black text-[15px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        GRAM
                      </span>
                      <span className={`inline-flex items-center gap-1 pl-1 pr-1.5 py-[1px] rounded-full text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                        darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
                      }`}>
                        <svg width="11" height="11" viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="28" fill="#0098EA"/><path d="M37.56 15.63H18.44c-3.52 0-5.74 3.79-3.98 6.86l11.8 20.45c.77 1.34 2.7 1.34 3.47 0l11.81-20.45c1.76-3.06-.46-6.86-3.98-6.86zM26.25 36.81l-2.57-4.97-6.2-11.1c-.41-.71.1-1.62.95-1.62h7.82v17.69zm12.26-16.07l-6.2 11.1-2.57 4.97V19.12h7.82c.85 0 1.36.91.95 1.62z" fill="#fff"/></svg>
                        <span>TON • MEMO</span>
                      </span>
                    </div>
                    <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      1 GRAM = ৳{gramRate}
                    </span>
                  </div>
                </div>
                <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                  <span className={`text-[11.5px] font-black ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                    {lang === 'bn' ? 'ডিপোজিট' : 'Deposit'}
                  </span>
                  <div
                    style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                    className="w-7 h-7 rounded-full text-white flex items-center justify-center shadow-[0_5px_12px_-4px_rgba(139,92,246,0.55)] group-hover:scale-105 transition-all"
                  >
                    <ArrowRight size={13.5} strokeWidth={2.8} />
                  </div>
                </div>
              </div>
            </div>
          )
        ) : (
        <div className="relative z-10 space-y-2.5 mb-4">
          {/* USDT (On Top!) */}
          <div
            onClick={() => {
              if (isBuy && buyDisabled) {
                const msg = lang === 'bn' ? 'সম্মানিত গ্রাহক, ক্রিপ্টো ক্রয় (Buy) বর্তমানে বন্ধ রয়েছে। আপনি এখন শুধু ক্রিপ্টো বিক্রয় (Sell) করতে পারবেন।' : 'Crypto Buy is currently OFF. Only Crypto Sell is available right now.';
                if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
                else alert(msg);
                return;
              }
              playAppSound('tap');
              onSelectAsset('USDT', mode);
            }}
            className={`relative overflow-hidden p-3.5 rounded-[22px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
              isBuy && buyDisabled ? 'opacity-70' : ''
            } ${
              darkMode
                ? 'bg-[#121A30]/95 border-emerald-400/20 hover:border-emerald-400/45 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.65)]'
                : 'bg-gradient-to-r from-white to-emerald-50/55 border-emerald-200/80 hover:border-emerald-300 shadow-[0_10px_24px_-14px_rgba(16,185,129,0.18)]'
            } group`}
          >
            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <div className={`w-11 h-11 rounded-2xl border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-emerald-100 shadow-2xs'
              }`}>
                <img src={`${import.meta.env.BASE_URL}usdt.svg`} alt="USDT" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`font-black text-[15.5px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>USDT</span>
                  <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                    darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
                  }`}>{isBuy ? 'TON • BEP-20' : 'TON'}</span>
                  {isBuy && buyDisabled && (
                    <span className="px-1.5 py-[1px] rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-500 text-[8.5px] font-black uppercase">
                      OFF
                    </span>
                  )}
                </div>
                <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  1 USDT ≈ ৳{usdtRate} BDT
                </span>
                <span className={`text-[10px] font-medium block mt-0.5 truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isBuy ? 'TON • BEP-20 • Instant On-Chain Transfer' : (lang === 'bn' ? 'নূন্যতম ২ USDT • সরাসরি সেল' : 'Min 2 USDT • Instant Sell')}
                </span>
              </div>
            </div>
            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <span className={`text-[12px] font-black ${isBuy && buyDisabled ? 'text-rose-500' : (darkMode ? 'text-emerald-400' : 'text-emerald-600')}`}>
                {isBuy ? (buyDisabled ? 'OFF' : (lang === 'bn' ? 'কিনুন' : 'Buy')) : (lang === 'bn' ? 'বিক্রি' : 'Sell')}
              </span>
              <div className={`w-8 h-8 rounded-full text-white flex items-center justify-center transition-all ${
                isBuy && buyDisabled
                  ? 'bg-slate-400 dark:bg-slate-700'
                  : 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-[0_6px_14px_-4px_rgba(16,185,129,0.55)] group-hover:scale-105'
              }`}>
                <ArrowRight size={14.5} strokeWidth={2.8} />
              </div>
            </div>
          </div>

          {/* GRAM (Below!) */}
          <div
            onClick={() => {
              if (isBuy && buyDisabled) {
                const msg = lang === 'bn' ? 'সম্মানিত গ্রাহক, ক্রিপ্টো ক্রয় (Buy) বর্তমানে বন্ধ রয়েছে। আপনি এখন শুধু ক্রিপ্টো বিক্রয় (Sell) করতে পারবেন।' : 'Crypto Buy is currently OFF. Only Crypto Sell is available right now.';
                if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
                else alert(msg);
                return;
              }
              playAppSound('tap');
              onSelectAsset('GRAM', mode);
            }}
            className={`relative overflow-hidden p-3.5 rounded-[22px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
              isBuy && buyDisabled ? 'opacity-70' : ''
            } ${
              darkMode
                ? 'bg-[#121A30]/95 border-violet-400/20 hover:border-violet-400/45 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.65)]'
                : 'bg-gradient-to-r from-white to-violet-50/55 border-violet-200/80 hover:border-violet-300 shadow-[0_10px_24px_-14px_rgba(109,40,217,0.18)]'
            } group`}
          >
            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <div className={`w-11 h-11 rounded-2xl border p-2 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                darkMode ? 'bg-white/[0.05] border-white/[0.09]' : 'bg-white border-violet-100 shadow-2xs'
              }`}>
                <img src={`${import.meta.env.BASE_URL}gram.svg`} alt="GRAM" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`font-black text-[15.5px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>GRAM</span>
                  <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase whitespace-nowrap ${
                    darkMode ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-[#6D28D9]'
                  }`}>TON</span>
                  {isBuy && buyDisabled && (
                    <span className="px-1.5 py-[1px] rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-500 text-[8.5px] font-black uppercase">
                      OFF
                    </span>
                  )}
                </div>
                <span className={`inline-block text-[11.5px] font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                  1 GRAM ≈ ৳{gramRate} BDT
                </span>
                <span className={`text-[10px] font-medium block mt-0.5 truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isBuy ? (lang === 'bn' ? 'ইনস্ট্যান্ট অন-চেইন ট্রান্সফার' : 'Instant on-chain transfer') : (lang === 'bn' ? 'নূন্যতম ২ GRAM • ইনস্ট্যান্ট ব্যালেন্স' : 'Min 2 GRAM • Instant BDT credit')}
                </span>
              </div>
            </div>
            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <span className={`text-[12px] font-black ${isBuy && buyDisabled ? 'text-rose-500' : (darkMode ? 'text-violet-300' : 'text-[#6D28D9]')}`}>
                {isBuy ? (buyDisabled ? 'OFF' : (lang === 'bn' ? 'কিনুন' : 'Buy')) : (lang === 'bn' ? 'বিক্রি' : 'Sell')}
              </span>
              <div
                style={!(isBuy && buyDisabled) ? { background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                className={`w-8 h-8 rounded-full text-white flex items-center justify-center transition-all ${
                  isBuy && buyDisabled
                    ? 'bg-slate-400 dark:bg-slate-700'
                    : 'shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)] group-hover:scale-105'
                }`}
              >
                <ArrowRight size={14.5} strokeWidth={2.8} />
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Safety Note */}
        <div className={`p-2.5 rounded-xl border text-center ${
          darkMode ? 'bg-slate-950/40 border-slate-800/80 text-slate-400' : 'bg-slate-50 border-slate-200/70 text-slate-500'
        }`}>
          <p className="text-[10px] font-medium">
            🔒 {lang === 'bn' ? '১০০% বিশ্বস্ত ও নিরাপদ অন-চেইন অটোমেটেড ট্রানজেকশন' : '100% secure automated on-chain transactions'}
          </p>
        </div>
      </div>
    </div>
  );
}

function HomePage({ 
  onGoToLeaderboard,
  balance, 
  balanceLoaded = false, 
  appMarketRates,
  isHomeActive = false,
  user, 
  mbsId,
  fiatWithdrawPending, 
  onGoToClaim, 
  onOpenBuyCrypto, 
  onGoToSell, 
  onGoToAddMoney, 
  onGoToWithdraw,
  onGoToGift,
  onGoToDailyBonus,
  onGoToNftPasses,
  onGoToHistory,
  onGoToTransfer,
  onDismissWithdrawNotice,
  onToggleDarkMode,
  setIsModalOpen,
  darkMode = false, 
  lang = 'en', 
  t = {} 
}) {
  const [hideHomeNftFloat, setHideHomeNftFloat] = useState(() => {
    try {
      return localStorage.getItem('tp_hide_home_nft_float_perm_v1') === '1';
    } catch (_) {
      return false;
    }
  });
  const handleDismissHomeNftFloat = (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); } catch (_) {}
    try { localStorage.setItem('tp_hide_home_nft_float_perm_v1', '1'); } catch (_) {}
    setHideHomeNftFloat(true);
  };
  const [homePayouts, setHomePayouts] = useState(() => {
    try {
      if (typeof window !== 'undefined' && Array.isArray(window.__tpHomePayoutsCache) && window.__tpHomePayoutsCache.length > 0) {
        return window.__tpHomePayoutsCache;
      }
      const raw = localStorage.getItem('tp_home_payouts_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (typeof window !== 'undefined') window.__tpHomePayoutsCache = parsed.slice(0, 3);
          return parsed.slice(0, 3);
        }
      }
    } catch (_) {}
    return [];
  });
  const [homePayoutsLoaded, setHomePayoutsLoaded] = useState(() => homePayouts.length > 0);
  const [homePayoutChannelUrl, setHomePayoutChannelUrl] = useState(() => {
    try {
      return localStorage.getItem('tp_home_payout_url_v1') || 'https://t.me/TrustPay_payout';
    } catch (_) {
      return 'https://t.me/TrustPay_payout';
    }
  });
  useEffect(() => {
    let mounted = true;
    fetchPublicPayouts().then((res) => {
      if (!mounted || !res) return;
      if (res.payoutChannelUrl) {
        setHomePayoutChannelUrl(res.payoutChannelUrl);
        try { localStorage.setItem('tp_home_payout_url_v1', res.payoutChannelUrl); } catch (_) {}
      }
      if (Array.isArray(res.payouts)) {
        const top3 = res.payouts.slice(0, 3);
        setHomePayouts(top3);
        if (typeof window !== 'undefined') window.__tpHomePayoutsCache = top3;
        try { localStorage.setItem('tp_home_payouts_v1', JSON.stringify(top3)); } catch (_) {}
      }
      setHomePayoutsLoaded(true);
    }).catch(() => {
      if (mounted) setHomePayoutsLoaded(true);
    });
    // Silently warm & cache Tasks + inline channel logos in background so Tasks tab opens with instant 0ms logos
    const warmUid = user?.id || '123456789';
    fetchMiniappTasks(warmUid).then((res) => {
      if (res && Array.isArray(res.tasks)) {
        preloadTaskChannelPhotos(res.tasks);
        saveTasksToLocalCache(warmUid, res.tasks);
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const [showBalance, setShowBalance] = useState(() => {
    try {
      const saved = localStorage.getItem('trustpay_show_balance');
      return saved === null ? true : saved !== 'false';
    } catch (_) {
      return true;
    }
  });

  const toggleShowBalance = () => {
    playAppSound('tap');
    setShowBalance(prev => {
      const next = !prev;
      try {
        localStorage.setItem('trustpay_show_balance', String(next));
      } catch (_) {}
      return next;
    });
  };
  const [copiedId, setCopiedId] = useState(false);
  const displayId = mbsId || user?.mbsId || (user?.id ? 'MBS' + String(user.id).slice(-5) : 'MBS00000');

  const handleCopyId = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(displayId);
    }
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const [activeFilter, setActiveFilter] = useState('all');
  const [marketRates, setMarketRates] = useState(() => {
    try {
      const cached = localStorage.getItem('maruf_buyer_rates_v5');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - (parsed.timestamp || 0) < 30 * 1000 && parsed.rates?.USDT) return parsed.rates;
      }
    } catch (_) {}
    return { USDT: 137, GRAM: 135, sellRates: { USDT: 118, GRAM: 80 } };
  });

  useEffect(() => {
    if (!appMarketRates?.buyRates) return;
    setMarketRates(prev => ({
      ...prev,
      USDT: Number(appMarketRates.buyRates.USDT) || 137,
      GRAM: Number(appMarketRates.buyRates.GRAM) || 135,
      sellRates: {
        USDT: Number(appMarketRates.sellRates?.USDT) || 118,
        GRAM: Number(appMarketRates.sellRates?.GRAM) || 80
      }
    }));
  }, [appMarketRates]);

  const numericBal = Number(balance || 0);
  const usdEquiv = (numericBal / 125).toFixed(2);
  const [balInt, balDec] = numericBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');

  // ---- Search state for coin list ----
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [ctaSpin, setCtaSpin] = useState(null);

  const triggerHomeCta = (key, cb) => {
    if (ctaSpin) return;
    playAppSound('tap');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }
    setCtaSpin(key);
    setTimeout(() => {
      setCtaSpin(null);
      if (cb) cb();
    }, 260);
  };

  // ---- Greeting based on local time ----
  const hour = new Date().getHours();
  const greeting = lang === 'bn'
    ? (hour < 5 ? 'শুভ রাত্রি!' : hour < 12 ? 'শুভ সকাল!' : hour < 17 ? 'শুভ দুপুর!' : hour < 20 ? 'শুভ সন্ধ্যা!' : 'শুভ রাত্রি!')
    : (hour < 5 ? 'Good night!' : hour < 12 ? 'Good morning!' : hour < 17 ? 'Good afternoon!' : hour < 20 ? 'Good evening!' : 'Good night!');

  // ---- Real recent transactions (same source/cache as HistoryPage) ----
  const historyUserId = user?.id || 123456789;
  const historyCacheKey = `miniapp_history_cache_${historyUserId}`;
  const [recentHistory, setRecentHistory] = useState(() => {
    if (window.__tpHomeHistoryMemCache && window.__tpHomeHistoryMemCache.uid === historyUserId && Array.isArray(window.__tpHomeHistoryMemCache.list)) {
      return window.__tpHomeHistoryMemCache.list;
    }
    try {
      const cached = localStorage.getItem(historyCacheKey);
      if (cached) {
        const arr = JSON.parse(cached);
        if (Array.isArray(arr)) {
          window.__tpHomeHistoryMemCache = { uid: historyUserId, list: arr, ts: 0 };
          return arr;
        }
      }
    } catch (_) {}
    return [];
  });

  const fetchRecent = (forceFresh = false) => {
    if (!forceFresh && window.__tpHomeHistoryMemCache && window.__tpHomeHistoryMemCache.uid === historyUserId && (Date.now() - (window.__tpHomeHistoryMemCache.ts || 0) < 25000)) {
      return;
    }
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname.includes('192.168');
    const API_URL = isLocal ? 'http://localhost:3000' : 'https://trustpay-bot.com';
    const freshQuery = forceFresh ? '&_nocache=1' : '';
    fetch(`${API_URL}/api/miniapp/history/${historyUserId}?_t=${Date.now()}${freshQuery}`)
      .then(r => r.json())
      .then(data => {
        if (!data?.success || !Array.isArray(data.history)) return;
        window.__tpHomeHistoryMemCache = { uid: historyUserId, list: data.history, ts: Date.now() };
        setRecentHistory(data.history);
        try { localStorage.setItem(historyCacheKey, JSON.stringify(data.history)); } catch (_) {}
      })
      .catch(() => {});
  };

  useEffect(() => {
    window.__reloadHomeHistory = (force = true) => fetchRecent(force);
    const isMemFresh = window.__tpHomeHistoryMemCache && window.__tpHomeHistoryMemCache.uid === historyUserId && (Date.now() - (window.__tpHomeHistoryMemCache.ts || 0) < 25000);
    if (!isMemFresh) {
      fetchRecent(false);
    }
    return () => {
      if (window.__reloadHomeHistory) {
        window.__reloadHomeHistory = null;
      }
    };
  }, [historyUserId]);

  const getTxTs = (tx) => tx?.timestamp?._seconds ? tx.timestamp._seconds * 1000
    : (typeof tx?.timestamp === 'number' ? tx.timestamp : (tx?.timestamp ? new Date(tx.timestamp).getTime() : 0));

  const recentTx = [...recentHistory].sort((a, b) => getTxTs(b) - getTxTs(a)).slice(0, 4);

  const getTxView = (tx) => {
    const type = tx.type;
    const status = String(tx.status || 'pending').toLowerCase();
    const rejected = status === 'rejected' || status === 'failed' || status === 'cancelled';
    let isCredit = false, amount = 0, title = '', subtitle = '', Icon = ArrowRightLeft, iconWrap = '';
    if (type === 'add_money') {
      isCredit = true; amount = parseFloat(tx.amount || tx.totalBdt) || 0;
      title = lang === 'bn' ? 'টাকা যোগ' : 'Deposit';
      subtitle = tx.paymentMethod || 'bKash / Nagad';
      Icon = ArrowDownLeft; iconWrap = 'bg-emerald-500/10 text-emerald-500';
    } else if (type === 'sell') {
      amount = parseFloat(tx.estimatedTk || tx.amount) || 0;
      if (rejected) {
        isCredit = false;
        title = lang === 'bn' ? `${tx.asset || 'TON'} বিক্রয় বাতিল` : `Sold ${tx.asset || 'TON'} (Cancelled)`;
        subtitle = `${tx.amount} ${tx.asset || 'TON'}`;
        Icon = ArrowUpRight; iconWrap = 'bg-rose-500/10 text-rose-500';
      } else {
        isCredit = true;
        title = lang === 'bn' ? `${tx.asset || 'TON'} বিক্রয়` : `Sold ${tx.asset || 'TON'}`;
        subtitle = `${tx.amount} ${tx.asset || 'TON'}`;
        Icon = ArrowUpRight; iconWrap = 'bg-violet-500/10 text-violet-500';
      }
    } else if (type === 'buy') {
      amount = parseFloat(tx.totalBdt || tx.amount) || 0; isCredit = rejected;
      title = rejected ? (lang === 'bn' ? 'ক্রয় রিফান্ড' : 'Buy Refunded') : (lang === 'bn' ? `${tx.asset || 'TON'} ক্রয়` : `Bought ${tx.asset || 'TON'}`);
      subtitle = `${tx.amount} ${tx.asset || 'TON'}`;
      Icon = Coins; iconWrap = 'bg-blue-500/10 text-blue-500';
    } else if (type === 'withdraw') {
      amount = parseFloat(tx.amount) || 0; isCredit = rejected;
      title = rejected ? (lang === 'bn' ? 'উইথড্র রিফান্ড' : 'Withdraw Refunded') : (lang === 'bn' ? 'টাকা উত্তোলন' : 'Withdraw');
      subtitle = tx.method || 'BDT';
      Icon = ArrowUpRight; iconWrap = 'bg-rose-500/10 text-rose-500';
    } else if (type === 'transfer_sent') {
      amount = parseFloat(tx.amount) || 0; isCredit = false;
      title = lang === 'bn' ? 'মানি ট্রান্সফার' : 'Money Sent';
      const toLabel = tx.counterpartyName || tx.counterpartyMbsId || tx.recipientName || tx.recipientMbsId || '';
      subtitle = toLabel ? `To: ${toLabel}` : (lang === 'bn' ? 'ট্রাস্টপে ইউজার' : 'TrustPay Transfer');
      Icon = Send; iconWrap = 'bg-purple-500/10 text-purple-500';
    } else if (type === 'transfer_received') {
      amount = parseFloat(tx.amount) || 0; isCredit = true;
      title = lang === 'bn' ? 'মানি রিসিভড' : 'Money Received';
      const fromLabel = tx.counterpartyName || tx.counterpartyMbsId || tx.senderName || tx.senderMbsId || '';
      subtitle = fromLabel ? `From: ${fromLabel}` : (lang === 'bn' ? 'ট্রাস্টপে ইউজার' : 'TrustPay Transfer');
      Icon = ArrowDownLeft; iconWrap = 'bg-emerald-500/10 text-emerald-500';
    } else if (type === 'gift_claim') {
      isCredit = true; amount = parseFloat(tx.amount) || 0;
      title = lang === 'bn' ? 'গিফট ক্লেইম' : 'Gift Claimed';
      subtitle = tx.creatorName ? `From: ${tx.creatorName}` : (tx.giftCode || 'TrustPay Gift');
      Icon = Gift; iconWrap = 'bg-fuchsia-500/12 text-fuchsia-500';
    } else if (type === 'gift_create') {
      isCredit = false; amount = parseFloat(tx.amount) || 0;
      title = lang === 'bn' ? 'গিফট তৈরি' : 'Gift Created';
      subtitle = tx.giftCode || 'Multi-User Cheque';
      Icon = Gift; iconWrap = 'bg-violet-500/12 text-violet-500';
    } else if (type === 'gift_refund') {
      isCredit = true; amount = parseFloat(tx.amount) || 0;
      title = lang === 'bn' ? 'গিফট রিফান্ড' : 'Gift Refund';
      subtitle = tx.giftCode || 'Unclaimed Balance';
      Icon = RefreshCw; iconWrap = 'bg-emerald-500/10 text-emerald-500';
    } else if (type === 'daily_bonus') {
      isCredit = true; amount = parseFloat(tx.amount) || 0;
      title = lang === 'bn' ? `ডেইলি স্ট্রিক (দিন ${tx.day || ''})` : `Daily Streak (Day ${tx.day || ''})`;
      subtitle = lang === 'bn' ? 'ডেইলি লগইন বোনাস' : 'Daily Check-in Bonus';
      Icon = Flame; iconWrap = 'bg-amber-500/12 text-amber-500';
    } else {
      amount = parseFloat(tx.amount) || 0; title = tx.type || 'Transaction'; subtitle = tx.asset || 'BDT';
      iconWrap = 'bg-slate-500/10 text-slate-500';
    }
    const ts = getTxTs(tx);
    const dateText = ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    const amountText = `${isCredit ? '+' : '−'}৳${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const amountClass = rejected ? 'text-slate-400' : (isCredit ? 'text-emerald-500' : (darkMode ? 'text-slate-200' : 'text-slate-900'));
    return { title, subtitle, Icon, iconWrap, amountText, amountClass, dateText, status };
  };

  // ---- Unique Zero-Duplicate Quick Actions (Withdraw, Streak, Gift, Transfer) ----
  const quickActions = [
    { key: 'withdraw', label: lang === 'bn' ? 'উইথড্র' : 'Withdraw', Icon: Wallet, onClick: onGoToWithdraw },
    { key: 'streak', label: lang === 'bn' ? 'বোনাস' : 'Streak', Icon: Flame, onClick: onGoToDailyBonus },
    { key: 'gift', label: lang === 'bn' ? 'গিফট' : 'Gift', Icon: Gift, onClick: onGoToGift, active: true },
    { key: 'transfer', label: lang === 'bn' ? 'ট্রান্সফার' : 'Transfer', Icon: Users, onClick: onGoToTransfer || onGoToHistory },
  ];

  // ---- Supported coins (only what the bot trades: GRAM and USDT) ----
  const coins = [
    { symbol: 'USDT', name: 'Tether USD • TRC20 / TON', Logo: TetherLogo, buy: marketRates.USDT || 137, sell: marketRates.sellRates?.USDT || 118 },
    { symbol: 'GRAM', name: 'Gram • The Open Network', Logo: GramTokenLogo, buy: marketRates.GRAM || 135, sell: marketRates.sellRates?.GRAM || 80 },
  ];
  const q = searchQuery.trim().toLowerCase();
  const visibleCoins = q ? coins.filter(c => c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)) : coins;

  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-1">
      
      {/* Pending / Completed / Rejected Withdrawal Notice (One-Time Show for Completed/Rejected) */}
      {fiatWithdrawPending && (
          fiatWithdrawPending.status === 'completed' ? (
              Date.now() - (fiatWithdrawPending.completedAt || Date.now()) < 3 * 60 * 60 * 1000 && (
                  <div className={`p-2.5 rounded-2xl flex items-center justify-between gap-2.5 border ${
                    darkMode ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}>
                      <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                          <p className="text-[12px] font-bold truncate">
                              {lang === 'bn' ? 'উইথড্র সফল:' : 'Withdrawal Sent:'} <b>{fiatWithdrawPending.amount} TK</b>
                          </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-500/20 px-2 py-0.5 rounded-full">{t?.completed || 'Success'}</span>
                          {onDismissWithdrawNotice && (
                              <button
                                  type="button"
                                  onClick={onDismissWithdrawNotice}
                                  className="w-6 h-6 rounded-full bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center cursor-pointer active:scale-90"
                                  title="Dismiss"
                              >
                                  <X size={13} />
                              </button>
                          )}
                      </div>
                  </div>
              )
          ) : fiatWithdrawPending.status === 'rejected' ? (
              Date.now() - (fiatWithdrawPending.rejectedAt || Date.now()) < 3 * 60 * 60 * 1000 && (
                  <div className={`p-2.5 rounded-2xl flex items-center justify-between gap-2.5 border ${
                    darkMode ? 'bg-rose-950/40 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}>
                      <div className="flex items-center gap-2 min-w-0">
                          <AlertCircle size={16} className="text-rose-500 shrink-0" />
                          <div className="min-w-0">
                              <p className="text-[12px] font-bold leading-tight">
                                  {lang === 'bn' ? 'উইথড্র বাতিল (রিফান্ড সম্পন্ন):' : 'Withdrawal Rejected (Refunded):'} <b>{fiatWithdrawPending.amount} TK</b>
                              </p>
                              {fiatWithdrawPending.rejectReason && (
                                  <p className="text-[10px] text-rose-400 mt-0.5 font-medium">
                                      {lang === 'bn' ? 'কারণ: ' : 'Reason: '}{fiatWithdrawPending.rejectReason}
                                  </p>
                              )}
                          </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-500/20 px-2 py-0.5 rounded-full shrink-0">
                              {lang === 'bn' ? 'বাতিল' : 'Rejected'}
                          </span>
                          {onDismissWithdrawNotice && (
                              <button
                                  type="button"
                                  onClick={onDismissWithdrawNotice}
                                  className="w-6 h-6 rounded-full bg-rose-500/15 hover:bg-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-center cursor-pointer active:scale-90"
                                  title="Dismiss"
                              >
                                  <X size={13} />
                              </button>
                          )}
                      </div>
                  </div>
              )
          ) : (fiatWithdrawPending.status === 'pending' || fiatWithdrawPending.status === 'waiting') ? (
              <div className={`p-2.5 rounded-2xl flex items-center justify-between gap-2.5 border ${
                darkMode ? 'bg-amber-950/40 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}>
                  <div className="flex items-center gap-2">
                      <Clock size={16} className="text-amber-500 shrink-0" />
                      <p className="text-[12px] font-bold">
                          {lang === 'bn' ? 'উইথড্র প্রক্রিয়াধীন:' : 'Withdrawal Pending:'} <b>{fiatWithdrawPending.amount} TK</b>
                      </p>
                  </div>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-500/20 px-2.5 py-0.5 rounded-full">#{fiatWithdrawPending.serial || '1'}</span>
              </div>
          ) : null
      )}

      {/* =========================================================================
          1. CARD-LESS LUXURY BALANCE HERO STAGE (Unified Royal Violet → Fuchsia)
          ========================================================================= */}
      <style>{`
        @keyframes tpHomeGlint {
          0% { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(300%) skewX(-22deg); }
        }
        .tp-home-glint { animation: tpHomeGlint 4.4s ease-in-out infinite; }
      `}</style>

      <section className="relative pt-1.5 pb-1 px-0.5">
        {/* Signature Lotus Botanical Line-Art on Top-Right (Clean, Zero Radial Stain) */}
        <div
          className="absolute -right-4 -top-6 w-[176px] h-[258px] overflow-hidden pointer-events-none select-none"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 68%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 68%, transparent 100%)'
          }}
        >
          <img
            src={lotusLineArt}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto ${darkMode ? 'opacity-[0.38] brightness-125' : 'opacity-[0.88]'}`}
          />
        </div>

        {/* FLOATING TRANSPARENT 3D TRUSTPAY NFT PASS — Sleek Size + Permanent Close (×) Button */}
        {onGoToNftPasses && !hideHomeNftFloat && (
          <div
            className="absolute right-1.5 top-[34px] z-20 flex flex-col items-center"
            style={{ animation: 'float 3.2s ease-in-out infinite', willChange: 'transform' }}
          >
            {/* Permanent Dismiss (×) Button — Once Closed, Never Returns on Home (Still Accessible in Profile) */}
            <button
              type="button"
              onClick={handleDismissHomeNftFloat}
              aria-label="Hide floating NFT permanently"
              className={`absolute -top-1.5 -right-1 z-30 w-[19px] h-[19px] rounded-full flex items-center justify-center border shadow-md active:scale-90 transition-transform cursor-pointer ${
                darkMode
                  ? 'bg-[#140E26]/95 border-white/25 text-slate-200'
                  : 'bg-white/95 border-slate-300 text-slate-700'
              }`}
            >
              <X size={11} strokeWidth={2.8} />
            </button>

            <button
              type="button"
              onClick={() => {
                try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium'); } catch (_) {}
                onGoToNftPasses();
              }}
              aria-label="TrustPay NFT Passes"
              className="flex flex-col items-center cursor-pointer active:scale-90 transition-transform bg-transparent border-0 p-0 focus:outline-none"
            >
              {/* True Transparent 3D Royal Pass Card Cutout (Zero Black Background!) */}
              <img
                src="/app/nft-royal-floating.png"
                alt="TrustPay NFT"
                draggable={false}
                className="w-[58px] h-[68px] object-contain select-none pointer-events-none"
                style={{
                  filter: darkMode
                    ? 'drop-shadow(0 10px 18px rgba(217, 70, 239, 0.56))'
                    : 'drop-shadow(0 8px 14px rgba(147, 51, 234, 0.4))'
                }}
              />
              {/* Crisp Live NFT Pill Badge */}
              <span
                className="-mt-1.5 px-2 py-[1.5px] rounded-full text-[8.5px] font-black tracking-wider text-white flex items-center gap-1 whitespace-nowrap border border-white/30 shadow-[0_5px_14px_-2px_rgba(217,70,239,0.62)]"
                style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #D946EF 100%)' }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                <span>NFT</span>
              </span>
            </button>
          </div>
        )}

        {/* Left-Aligned Open Balance Stage */}
        <div className="relative z-10 max-w-[74%]">
          {/* Greeting + Live Exchange Status Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
              darkMode
                ? 'bg-violet-500/15 border-violet-400/25 text-violet-200'
                : 'bg-white/90 border-violet-200/90 text-[#6D28D9] shadow-2xs'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="truncate max-w-[165px]">
                {greeting} {user?.first_name ? user.first_name : (lang === 'bn' ? 'গেস্ট' : 'Guest')}
              </span>
            </span>
          </div>

          {/* Label + Eye Toggle */}
          <div className="flex items-center gap-1.5 mt-3">
            <p className={`text-[12px] font-semibold tracking-tight ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'মোট ব্যালেন্স' : 'Total Balance'}
            </p>
            <button
              type="button"
              onClick={toggleShowBalance}
              className={`w-6 h-6 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer ${
                darkMode
                  ? 'bg-white/[0.04] border-white/[0.08] text-violet-300 hover:bg-violet-500/15'
                  : 'bg-white/85 border-violet-200/80 text-[#7C3AED] hover:bg-violet-50'
              }`}
              title={showBalance ? (lang === 'bn' ? 'ব্যালেন্স লুকান' : 'Hide balance') : (lang === 'bn' ? 'ব্যালেন্স দেখুন' : 'Show balance')}
            >
              {showBalance ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          </div>

          {/* Hero Balance Numerals */}
          <h1 className="flex items-baseline leading-none tracking-tight mt-1 tabular-nums">
            {showBalance ? (
              <>
                <span className={`text-[26px] font-bold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                <span className={`text-[44px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{balInt}</span>
                <span className={`text-[23px] font-bold ${darkMode ? 'text-white/40' : 'text-[#1E1B4B]/35'}`}>.{balDec}</span>
              </>
            ) : (
              <span className={`text-[34px] font-bold tracking-[0.2em] ${darkMode ? 'text-white/85' : 'text-[#1E1B4B]/80'}`}>৳••••••</span>
            )}
          </h1>

          {/* TrustPay ID Copy Pill + USD Equivalent Pill */}
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <button
              type="button"
              onClick={handleCopyId}
              className={`flex items-center gap-1.5 h-[26px] px-2.5 rounded-full border text-[11px] transition-all cursor-pointer select-none active:scale-95 ${
                copiedId
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-500 font-bold'
                  : darkMode
                    ? 'bg-violet-500/12 border-violet-400/25 text-violet-200 hover:bg-violet-500/20'
                    : 'bg-white/90 border-violet-200/90 text-[#6D28D9] hover:bg-violet-50 shadow-2xs'
              }`}
              title="Copy TrustPay ID"
            >
              <span className="font-bold font-mono tracking-wide">{displayId}</span>
              {copiedId ? (
                <Check size={11} className="text-emerald-500 animate-in zoom-in" />
              ) : (
                <Copy size={10.5} />
              )}
            </button>

            <span className={`inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
              darkMode
                ? 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                : 'bg-white/75 border-slate-200/80 text-slate-600'
            }`}>
              <span className="opacity-65">≈</span>
              <span className={`font-bold tabular-nums ${darkMode ? 'text-white' : 'text-slate-800'} ${!showBalance ? 'tracking-[0.14em]' : ''}`}>
                {showBalance ? `$${usdEquiv}` : '$••••'}
              </span>
              <span className="text-[10px] opacity-65">USD</span>
            </span>
          </div>
        </div>

        {/* Matched Full-Pill Royal Violet → Fuchsia Primary CTAs (Unified with Tasks / Add Money / Referral) */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5 mt-6">
          {/* 1. Buy Crypto Pill */}
          <div className="relative">
            {appMarketRates?.buyEnabled && <ButtonSnowCap variant="pill" />}
            <button
              type="button"
              disabled={ctaSpin === 'buy'}
              onClick={() => triggerHomeCta('buy', onOpenBuyCrypto)}
              style={appMarketRates?.buyEnabled ? {
                background: 'linear-gradient(100deg, #059669 0%, #10B981 52%, #14B8A6 100%)',
                boxShadow: '0 16px 32px -10px rgba(16, 185, 129, 0.52), inset 0 1px 0 rgba(255,255,255,0.42)'
              } : undefined}
              className={`relative overflow-hidden w-full h-[52px] rounded-full flex items-center ${
                appMarketRates?.buyEnabled ? 'justify-center gap-2 px-2.5' : 'justify-between gap-1 px-2'
              } transition-all active:scale-[0.97] disabled:opacity-65 cursor-pointer select-none touch-manipulation ${
                appMarketRates?.buyEnabled
                  ? 'text-white'
                  : darkMode
                    ? 'bg-[#121A30]/90 border border-white/[0.09] text-slate-300'
                    : 'bg-white/92 border border-violet-200/80 text-slate-600 shadow-[0_8px_20px_-12px_rgba(15,23,42,0.14)]'
              }`}
            >
              <span className={`flex items-center ${appMarketRates?.buyEnabled ? 'gap-2' : 'gap-1.5'} min-w-0`}>
                <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  appMarketRates?.buyEnabled
                    ? 'bg-white/20 border border-white/35 text-white'
                    : darkMode
                      ? 'bg-white/[0.07] border border-white/[0.08] text-slate-400'
                      : 'bg-slate-100 border border-slate-200/70 text-slate-500'
                }`}>
                  {ctaSpin === 'buy'
                    ? <Loader2 size={14} className="animate-spin" />
                    : <ArrowUpRight size={14} strokeWidth={2.5} />}
                </span>
                <span className={`${appMarketRates?.buyEnabled ? 'text-[13px] font-black' : 'text-[12px] font-extrabold'} tracking-tight whitespace-nowrap`}>
                  {ctaSpin === 'buy'
                    ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Opening...')
                    : (lang === 'bn' ? 'ক্রিপ্টো ক্রয়' : 'Buy Crypto')}
                </span>
              </span>
              {!appMarketRates?.buyEnabled && ctaSpin !== 'buy' && (
                <span className={`px-1.5 py-[2px] rounded-full text-[8.5px] font-black uppercase tracking-wider shrink-0 ${
                  darkMode ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-rose-50 text-rose-600 border border-rose-200'
                }`}>
                  OFF
                </span>
              )}
            </button>
          </div>

          {/* 2. Sell Crypto Primary Luminous Pill */}
          <div className="relative">
            <SantaButtonPerch tab="home" align="center" offsetBottom={-22} size={96} />
            <ButtonSnowCap variant="pill" />
            <button
              type="button"
              disabled={ctaSpin === 'sell'}
              onClick={() => triggerHomeCta('sell', onGoToSell)}
              style={{
                background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                boxShadow: '0 16px 32px -10px rgba(139, 92, 246, 0.58), inset 0 1px 0 rgba(255,255,255,0.45)'
              }}
              className="relative overflow-hidden w-full h-[52px] rounded-full text-white flex items-center justify-center gap-2 px-2.5 transition-all active:scale-[0.97] disabled:opacity-65 cursor-pointer select-none touch-manipulation"
            >
              <span className="tp-home-glint pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              <span className="relative z-10 w-7 h-7 rounded-full bg-white/22 border border-white/40 flex items-center justify-center shrink-0 shadow-xs">
                {ctaSpin === 'sell'
                  ? <Loader2 size={14} className="animate-spin text-white" />
                  : <ArrowDownLeft size={14} strokeWidth={2.7} className="text-white" />}
              </span>
              <span className="relative z-10 text-[13px] font-black tracking-tight whitespace-nowrap">
                {ctaSpin === 'sell'
                  ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Opening...')
                  : (lang === 'bn' ? 'ডিপোজিট' : 'Deposit')}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          2. FLOATING AIRY QUICK-ACTION DOCK (Sculpted Medallions)
          ========================================================================= */}
      <div className={`rounded-[26px] p-3 border ${
        darkMode
          ? 'bg-[#0D1322]/92 border-white/[0.07] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.48)]'
          : 'bg-white/95 border-violet-100/90 shadow-[0_12px_28px_-14px_rgba(109,40,217,0.16)]'
      }`}>
        <div className="grid grid-cols-4 gap-2">
          {quickActions.map((qa) => {
            const orbStyle = qa.active
              ? {
                  background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)',
                  boxShadow: '0 10px 20px -6px rgba(139, 92, 246, 0.58), inset 0 1px 0 rgba(255,255,255,0.4)'
                }
              : undefined;
            const iconTint = qa.key === 'withdraw'
              ? (darkMode ? 'bg-emerald-500/14 border-emerald-400/25 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600')
              : qa.key === 'streak'
                ? (darkMode ? 'bg-amber-500/16 border-amber-400/30 text-amber-300' : 'bg-amber-50 border-amber-200/90 text-amber-600')
                : (darkMode ? 'bg-violet-500/14 border-violet-400/25 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-violet-600');

            return (
              <button
                key={qa.key}
                type="button"
                onClick={() => { playAppSound('tap'); qa.onClick && qa.onClick(); }}
                className={`group py-2 px-1 rounded-[20px] flex flex-col items-center justify-center gap-1.5 transition-all active:scale-92 cursor-pointer touch-manipulation ${
                  darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-violet-50/55'
                }`}
              >
                <span
                  style={orbStyle}
                  className={`w-[42px] h-[42px] rounded-2xl flex items-center justify-center border transition-transform duration-200 group-hover:scale-105 ${
                    qa.active ? 'border-white/30 text-white' : iconTint
                  }`}
                >
                  <qa.Icon size={18} strokeWidth={2.1} />
                </span>
                <span className={`text-[11px] font-bold tracking-tight ${
                  qa.active
                    ? (darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]')
                    : (darkMode ? 'text-slate-300' : 'text-slate-700')
                }`}>
                  {qa.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          2B. LIVE PAYOUTS (3 CLEAN GRAM TXs) + TOP 20 LEADERBOARD — RIGHT ABOVE EXCHANGE RATES
          ========================================================================= */}
      <div className={`rounded-[26px] p-3.5 border space-y-2.5 ${
        darkMode
          ? 'bg-[#0D1322] border-white/[0.08] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.5)]'
          : 'bg-white border-violet-100/90 shadow-[0_12px_28px_-14px_rgba(109,40,217,0.14)]'
      }`}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap');
              if (window.Telegram?.WebApp?.openTelegramLink) {
                window.Telegram.WebApp.openTelegramLink(homePayoutChannelUrl);
              } else {
                window.open(homePayoutChannelUrl, '_blank', 'noopener,noreferrer');
              }
            }}
            className="flex items-center gap-2 min-w-0 cursor-pointer active:scale-95 transition"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className={`text-[12.5px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {lang === 'bn' ? 'লাইভ পে-আউট' : 'Live Payouts'}
            </span>
            <ExternalLink size={11.5} className="text-violet-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => { playAppSound('tap'); onGoToLeaderboard?.(); }}
            style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
            className="px-3 py-1.5 rounded-full text-white text-[10.5px] font-black flex items-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0 shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)]"
          >
            <Trophy size={11.5} />
            <span>{lang === 'bn' ? 'লিডারবোর্ড' : 'Leaderboard'}</span>
          </button>
        </div>

        {(homePayouts.length > 0 || !homePayoutsLoaded) && (
          <div className={`rounded-[18px] border divide-y overflow-hidden ${
            darkMode ? 'bg-white/[0.03] border-white/[0.06] divide-white/[0.06]' : 'bg-violet-50/35 border-violet-100 divide-violet-100/80'
          }`}>
            {homePayouts.length > 0 ? (
              homePayouts.slice(0, 3).map((p) => (
                <div key={`hp-${p.id}`} className="flex items-center justify-between gap-2 px-3 py-2 min-h-[38px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                    <span className={`text-[12px] font-black shrink-0 ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      {p.assetText || `${Number(p.gramAmount || 0).toFixed(2)} GRAM`}
                    </span>
                    <span className="text-[10.5px] font-semibold text-slate-400 truncate">
                      · ID {p.maskedUser}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-extrabold text-emerald-500 tabular-nums">
                      ৳{Number(p.amountBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = String(p.explorerUrl || homePayoutChannelUrl || '').trim();
                        if (!/^https?:\/\//i.test(target)) return;
                        if (window.Telegram?.WebApp?.openLink && !target.includes('t.me/')) {
                          window.Telegram.WebApp.openLink(target);
                        } else {
                          window.open(target, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[9.5px] font-black flex items-center gap-0.5 border cursor-pointer ${
                        darkMode ? 'bg-violet-500/20 border-violet-400/35 text-violet-200' : 'bg-white border-violet-200 text-violet-700'
                      }`}
                    >
                      <span>TX</span>
                      <ExternalLink size={9} />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              [0, 1, 2].map((sk) => (
                <div key={`hp-sk-${sk}`} className="flex items-center justify-between gap-2 px-3 py-2 min-h-[38px] animate-pulse">
                  <div className="flex items-center gap-2">
                    <div className={`w-3.5 h-3.5 rounded-full ${darkMode ? 'bg-white/10' : 'bg-violet-200/70'}`} />
                    <div className={`h-3 w-20 rounded-full ${darkMode ? 'bg-white/10' : 'bg-violet-200/70'}`} />
                    <div className={`h-2.5 w-16 rounded-full ${darkMode ? 'bg-white/[0.06]' : 'bg-violet-100'}`} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className={`h-3 w-9 rounded-full ${darkMode ? 'bg-emerald-500/15' : 'bg-emerald-100'}`} />
                    <div className={`h-4.5 w-9 rounded-md ${darkMode ? 'bg-white/10' : 'bg-violet-200/60'}`} />
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* =========================================================================
          3. UNIFIED LIVE MARKET & ACTIVITY SHEET (Matches Tasks & Profile Sheets)
          ========================================================================= */}
      <div className={`rounded-[28px] p-4 border ${
        darkMode
          ? 'bg-[#0D1322] border-white/[0.07] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.45)]'
          : 'bg-white border-violet-100/85 shadow-[0_14px_34px_-14px_rgba(109,40,217,0.14)]'
      }`}>
        {/* Top Segmented Pill Switcher + Search Trigger */}
        <div className="flex items-center justify-between gap-2">
          <div className={`flex items-center gap-1 p-1 rounded-full border ${
            darkMode ? 'bg-white/[0.03] border-white/[0.06]' : 'bg-violet-50/65 border-violet-100/90'
          }`}>
            {[
              { id: 'all', label: lang === 'bn' ? 'সব' : 'All' },
              { id: 'coins', label: lang === 'bn' ? 'মার্কেট' : 'Markets' },
              { id: 'activity', label: lang === 'bn' ? 'লেনদেন' : 'Activity' },
            ].map((tab) => {
              const isAct = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => { playAppSound('tap'); setActiveFilter(tab.id); }}
                  style={isAct ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                  className={`px-3.5 h-7 rounded-full text-[11.5px] font-bold transition-all cursor-pointer touch-manipulation ${
                    isAct
                      ? 'text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)]'
                      : (darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-[#6D28D9]')
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => { playAppSound('tap'); setShowSearch(!showSearch); if (showSearch) setSearchQuery(''); }}
            style={showSearch ? { background: 'linear-gradient(135deg, #6D28D9 0%, #D946EF 100%)' } : undefined}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer touch-manipulation ${
              showSearch
                ? 'text-white border-transparent shadow-md'
                : (darkMode
                    ? 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                    : 'bg-violet-50/70 border-violet-200/70 text-[#6D28D9] hover:bg-violet-100/70')
            }`}
            title={lang === 'bn' ? 'খুঁজুন' : 'Search'}
          >
            {showSearch ? <X size={15} /> : <Search size={15} />}
          </button>
        </div>

        {showSearch && (
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'কয়েন খুঁজুন… (USDT, GRAM)' : 'Search coins… (USDT, GRAM)'}
            className={`w-full mt-3 h-10 px-4 rounded-full text-[12.5px] font-medium outline-none border transition ${
              darkMode
                ? 'bg-[#121A30] border-violet-400/25 text-white placeholder:text-slate-500 focus:border-violet-400'
                : 'bg-violet-50/40 border-violet-200 text-slate-900 placeholder:text-slate-400 focus:border-violet-500'
            }`}
          />
        )}

        {/* Live Market Rates Cards (USDT & GRAM) */}
        {activeFilter !== 'activity' && (
          <div className="mt-3.5 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'লাইভ এক্সচেঞ্জ রেট' : 'Live Exchange Rates'}
                </span>
              </div>
              <span className={`text-[10.5px] font-bold ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                {lang === 'bn' ? 'বিক্রয় চালু' : 'Sell Instant'}
              </span>
            </div>

            {visibleCoins.length === 0 ? (
              <p className="text-center text-[12px] text-slate-400 py-6">{lang === 'bn' ? 'কোনো কয়েন পাওয়া যায়নি' : 'No coins found'}</p>
            ) : visibleCoins.map((c) => (
              <button
                key={c.symbol}
                type="button"
                data-tp-fold="1"
                onClick={() => { playAppSound('tap'); onGoToSell && onGoToSell(c.symbol); }}
                className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[18px] border text-left transition-all active:scale-[0.985] cursor-pointer touch-manipulation ${
                  darkMode
                    ? 'bg-[#121A30]/90 border-violet-400/15 hover:border-violet-400/35 hover:bg-[#15203A]'
                    : 'bg-gradient-to-r from-white to-violet-50/45 border-violet-200/70 hover:border-violet-300 shadow-[0_6px_18px_-12px_rgba(109,40,217,0.18)]'
                }`}
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <div className={`w-[36px] h-[36px] rounded-xl flex items-center justify-center shrink-0 border ${
                    darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-white border-violet-100 shadow-2xs'
                  }`}>
                    <c.Logo size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[13.5px] font-black leading-tight tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {c.symbol}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-nowrap min-w-0">
                      <span className={`px-1.5 py-[1px] rounded-md text-[7.5px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                        darkMode ? 'bg-violet-500/18 text-violet-300' : 'bg-violet-100/80 text-[#6D28D9]'
                      }`}>
                        {c.symbol === 'USDT' ? 'TRC20 / TON' : 'TON'}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 truncate">
                        {c.symbol === 'USDT' ? 'Tether' : 'Gram'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex flex-col items-end gap-0.5 w-[88px]">
                    <span className={`w-full inline-flex items-center justify-center px-2 py-[1.5px] rounded-full text-[10.5px] font-black tabular-nums whitespace-nowrap border ${
                      darkMode
                        ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200/90 text-emerald-700'
                    }`}>
                      {lang === 'bn' ? 'বিক্রয়' : 'Sell'} ৳{c.sell}
                    </span>
                    <span className={`w-full inline-flex items-center justify-center gap-1 px-2 py-[1px] rounded-full text-[9.5px] font-bold tabular-nums whitespace-nowrap border ${
                      appMarketRates?.buyEnabled
                        ? (darkMode
                            ? 'bg-violet-500/14 border-violet-400/30 text-violet-200'
                            : 'bg-violet-50 border-violet-200/85 text-[#6D28D9]')
                        : (darkMode
                            ? 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                            : 'bg-slate-50 border-slate-200/80 text-slate-500')
                    }`}>
                      <span>{lang === 'bn' ? 'ক্রয়' : 'Buy'} ৳{c.buy}</span>
                      {!appMarketRates?.buyEnabled && <span className="text-rose-500 font-black text-[8.5px]">OFF</span>}
                    </span>
                  </div>
                  <ChevronRight size={14} className={`shrink-0 transition-transform group-hover:translate-x-0.5 ${darkMode ? 'text-slate-500' : 'text-violet-400'}`} />
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Recent Transactions */}
        {activeFilter !== 'coins' && (
          <div className={`${activeFilter === 'all' ? `mt-4 pt-4 border-t ${darkMode ? 'border-white/[0.06]' : 'border-violet-100/80'}` : 'mt-3.5'}`}>
            <div className="flex items-center justify-between px-1 mb-2">
              <h4 className={`text-[13.5px] font-extrabold tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'সাম্প্রতিক লেনদেন' : 'Recent Activity'}
              </h4>
              <button
                type="button"
                onClick={() => { playAppSound('tap'); onGoToHistory && onGoToHistory(); }}
                className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition active:scale-95 cursor-pointer ${
                  darkMode
                    ? 'bg-violet-500/12 border-violet-400/25 text-violet-200 hover:bg-violet-500/20'
                    : 'bg-violet-50/80 border-violet-200/80 text-[#6D28D9] hover:bg-violet-100/70'
                }`}
              >
                {lang === 'bn' ? 'সব দেখুন' : 'See all'} <ChevronRight size={13} />
              </button>
            </div>

            {recentTx.length === 0 ? (
              <div className={`flex flex-col items-center justify-center py-6 px-4 rounded-[20px] border text-center ${
                darkMode ? 'bg-white/[0.02] border-white/[0.05]' : 'bg-violet-50/35 border-violet-100/80'
              }`}>
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-2 border ${
                  darkMode ? 'bg-violet-500/12 border-violet-400/25 text-violet-300' : 'bg-white border-violet-200/80 text-[#7C3AED] shadow-2xs'
                }`}>
                  <Clock size={18} />
                </div>
                <p className={`text-[12.5px] font-bold ${darkMode ? 'text-slate-200' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'এখনো কোনো লেনদেন নেই' : 'No transactions yet'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'bn' ? 'আপনার ডিপোজিট, ক্রয়-বিক্রয় এখানে দেখাবে' : 'Your deposits, buys & sells will appear here'}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {recentTx.map((tx, i) => {
                  const d = getTxView(tx);
                  return (
                    <div
                      key={tx.id || i}
                      data-tp-fold="1"
                      onClick={() => { playAppSound('tap'); onGoToHistory && onGoToHistory(); }}
                      className={`flex items-center justify-between px-2.5 py-2.5 rounded-[18px] transition cursor-pointer ${
                        darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-violet-50/45'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${d.iconWrap}`}>
                          <d.Icon size={17} strokeWidth={2.1} />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-[13px] font-bold leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{d.title}</p>
                          <p className="text-[11px] font-medium text-slate-400 mt-0.5 truncate max-w-[155px]">{d.subtitle}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 pl-2">
                        <p className={`text-[13px] font-extrabold leading-tight tabular-nums ${d.amountClass}`}>{d.amountText}</p>
                        <p className="text-[10.5px] font-medium text-slate-400 mt-0.5">
                          {d.status === 'pending' || d.status === 'waiting' ? (lang === 'bn' ? 'প্রক্রিয়াধীন' : 'Pending') : d.dateText}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TASKS & DAILY ADSGRAM PAGE (Executive Clean UI — 5 Daily Ads + Dynamic Admin Tasks)
// ============================================================================
function TasksPage({ user, lang = 'en', darkMode = false, isActive = false, onBalanceChanged, onOpenLeaderboard }) {
  const uid = user?.id || resolveTelegramUser()?.id || GUEST_ID;
  const clickedStorageKey = `tp_tasks_clicked_${uid}`;

  const [adsConfig, setAdsConfig] = useState({
    adsgramBlockId: '64679',
    enabled: true,
    rewardBdt: 0.25,
    dailyLimit: 5,
    todayCount: 0,
    remainingToday: 5,
    cooldownRemainingSec: 0
  });
  const [watchingAd, setWatchingAd] = useState(false);
  const [adFeedback, setAdFeedback] = useState(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [resetSec, setResetSec] = useState(0);

  // Live 8-hour cycle countdown ticker (auto-unlocks when 00:00:00!)
  useEffect(() => {
    if (resetSec <= 0) return;
    const iv = setInterval(() => {
      setResetSec((s) => {
        if (s <= 1) {
          clearInterval(iv);
          setAdsConfig((prev) => ({ ...prev, todayCount: 0, remainingToday: prev.dailyLimit }));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [resetSec > 0]);

  const formatCountdownHMS = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec || 0)));
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${h}:${m}:${r}`;
  };

  const [tasks, setTasks] = useState(() => loadTasksFromLocalCache(uid));
  const [loadingTasks, setLoadingTasks] = useState(() => loadTasksFromLocalCache(uid).length === 0);
  const [activeCategory, setActiveCategory] = useState('all');
  const [clickedTasks, setClickedTasks] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(clickedStorageKey) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (_) {
      return {};
    }
  });
  const [waitTimers, setWaitTimers] = useState({});
  const [claimingId, setClaimingId] = useState(null);
  const [taskFeedback, setTaskFeedback] = useState({});
  const [snowClaimEvent, setSnowClaimEvent] = useState(null);
  const [livePayoutProofs, setLivePayoutProofs] = useState([]);
  const [payoutChannelUrl, setPayoutChannelUrl] = useState('https://t.me/TrustPay_payout');

  const loadTasksAndAds = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoadingTasks(true);
    try {
      const [cfgRes, taskRes, proofRes] = await Promise.all([
        fetchAdsConfig(uid),
        fetchMiniappTasks(uid),
        fetchPublicPayouts().catch(() => null)
      ]);
      if (proofRes) {
        if (proofRes.payoutChannelUrl) setPayoutChannelUrl(proofRes.payoutChannelUrl);
        if (Array.isArray(proofRes.payouts)) setLivePayoutProofs(proofRes.payouts);
      }
      if (cfgRes) {
        const limit = Number(cfgRes.dailyLimit || 5);
        const done = Number(cfgRes.todayCount || 0);
        setAdsConfig({
          adsgramBlockId: String(cfgRes.adsgramBlockId || '').trim(),
          enabled: Boolean(cfgRes.enabled && cfgRes.adsgramBlockId),
          rewardBdt: Number(cfgRes.rewardBdt || 0.25),
          dailyLimit: limit,
          todayCount: done,
          remainingToday: Math.max(0, limit - done),
          cooldownRemainingSec: Number(cfgRes.cooldownRemainingSec || 0)
        });
        if (Number(cfgRes.cooldownRemainingSec || 0) > 0) {
          setCooldownSec(Number(cfgRes.cooldownRemainingSec));
        }
        if (Number(cfgRes.resetRemainingSec || 0) > 0) {
          setResetSec(Number(cfgRes.resetRemainingSec));
        } else if (Math.max(0, limit - done) > 0) {
          setResetSec(0);
        }
      }
      if (taskRes && Array.isArray(taskRes.tasks)) {
        preloadTaskChannelPhotos(taskRes.tasks);
        saveTasksToLocalCache(uid, taskRes.tasks);
        setTasks(taskRes.tasks);
      }
    } catch (_) {
    } finally {
      setLoadingTasks(false);
    }
  }, [uid]);

  const lastTasksFetchRef = useRef(0);
  useEffect(() => {
    if (!isActive) return;
    const now = Date.now();
    // Skip redundant rapid-tab-switch fetches within 6s (keeps fast tab switching 120FPS smooth!)
    if (now - lastTasksFetchRef.current < 6000 && tasks.length > 0) return;
    const timer = setTimeout(() => {
      lastTasksFetchRef.current = Date.now();
      loadTasksAndAds(tasks.length === 0);
    }, 180);
    return () => clearTimeout(timer);
  }, [uid, isActive]);

  // Live cooldown ticker for AdsGram
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setInterval(() => {
      setCooldownSec(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldownSec]);

  // Live short wait countdown for non-join tasks (bot / website / app)
  useEffect(() => {
    const activeIds = Object.keys(waitTimers).filter(k => waitTimers[k] > 0);
    if (activeIds.length === 0) return;
    const t = setInterval(() => {
      setWaitTimers(prev => {
        const next = { ...prev };
        let changed = false;
        for (const k of Object.keys(next)) {
          if (next[k] > 0) {
            next[k] = next[k] - 1;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [waitTimers]);

  const markTaskClicked = (taskId) => {
    setClickedTasks(prev => {
      const next = { ...prev, [taskId]: Date.now() };
      try { localStorage.setItem(clickedStorageKey, JSON.stringify(next)); } catch (_) {}
      return next;
    });
  };

  const openTaskLink = (url) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
    const isTg = /^https?:\/\/(t\.me|telegram\.me)\//i.test(cleanUrl);
    try {
      if (isTg && window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(cleanUrl);
        return;
      }
      if (!isTg && window.Telegram?.WebApp?.openLink) {
        window.Telegram.WebApp.openLink(cleanUrl);
        return;
      }
    } catch (_) {}
    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  };

  const handleTaskStart = (task) => {
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    } catch (_) {}
    setTaskFeedback(prev => ({ ...prev, [task.id]: null }));
    openTaskLink(task.url);
    markTaskClicked(task.id);
    // Channel & Group immediately become Claim so user can verify upon returning; Bot/Website/App wait 4s
    if (task.type !== 'channel' && task.type !== 'group') {
      setWaitTimers(prev => ({ ...prev, [task.id]: 4 }));
    }
  };

  const handleTaskClaim = async (task) => {
    if (claimingId) return;
    setClaimingId(task.id);
    setTaskFeedback(prev => ({ ...prev, [task.id]: null }));
    try {
      const res = await claimMiniappTask(uid, task.id);
      if (res?.success) {
        playAppSound('success');
        try {
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
          }
        } catch (_) {}
        const evtKey = Date.now();
        setSnowClaimEvent({ key: evtKey, palette: 'green', rewardBdt: res.rewardBdt, title: task.title });
        setTimeout(() => {
          setSnowClaimEvent(prev => (prev && prev.key === evtKey ? null : prev));
        }, 3650);
        setTasks(prev => {
          const next = prev.map(t => t.id === task.id ? { ...t, completed: true, completedCount: (t.completedCount || 0) + 1 } : t);
          saveTasksToLocalCache(uid, next);
          return next;
        });
        setTaskFeedback(prev => ({
          ...prev,
          [task.id]: {
            type: 'success',
            text: lang === 'bn'
              ? `+৳${res.rewardBdt} ওয়ালেটে যোগ হয়েছে!`
              : `+৳${res.rewardBdt} added to wallet!`
          }
        }));
        if (typeof onBalanceChanged === 'function') onBalanceChanged();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playAppSound('error');
      if (err?.alreadyClaimed) {
        setTasks(prev => {
          const next = prev.map(t => t.id === task.id ? { ...t, completed: true } : t);
          saveTasksToLocalCache(uid, next);
          return next;
        });
      }
      const localizedText = err?.notJoined
        ? (task.type === 'group'
            ? (lang === 'bn' ? 'আগে গ্রুপে জয়েন করুন।' : 'Join group first to claim.')
            : (lang === 'bn' ? 'আগে চ্যানেলে জয়েন করুন।' : 'Join channel first to claim.'))
        : err?.alreadyClaimed
          ? (lang === 'bn' ? 'ইতিমধ্যেই ক্লেইম করা হয়েছে।' : 'Already claimed!')
          : (lang === 'bn' ? 'ক্লেইম করা যায়নি, আবার চেষ্টা করুন।' : 'Could not claim. Try again.');
      setTaskFeedback(prev => ({
        ...prev,
        [task.id]: {
          type: err?.notJoined ? 'warning' : 'error',
          notJoined: Boolean(err?.notJoined),
          text: localizedText
        }
      }));
    } finally {
      setClaimingId(null);
    }
  };

  const handleWatchAdsgramAd = async () => {
    if (watchingAd || cooldownSec > 0) return;
    playAppSound('tap');
    setWatchingAd(true);
    setAdFeedback(null);
    await new Promise(r => setTimeout(r, 260));
    if (!adsConfig.enabled || !adsConfig.adsgramBlockId) {
      setWatchingAd(false);
      setAdFeedback({
        type: 'info',
        text: lang === 'bn'
          ? 'দৈনিক স্পনসর বোনাস রিফ্রেশ হচ্ছে। কিছুক্ষণ পর আবার চেষ্টা করুন!'
          : 'Daily sponsor bonus is refreshing. Please check back shortly.'
      });
      return;
    }
    if (adsConfig.remainingToday <= 0) {
      setWatchingAd(false);
      setAdFeedback({
        type: 'info',
        text: lang === 'bn'
          ? `আজকের সবগুলো (${adsConfig.dailyLimit}/${adsConfig.dailyLimit}) অ্যাড দেখা সম্পন্ন হয়েছে!`
          : `All ${adsConfig.dailyLimit}/${adsConfig.dailyLimit} daily ads completed!`
      });
      return;
    }
    if (typeof window === 'undefined' || !window.Adsgram || typeof window.Adsgram.init !== 'function') {
      setWatchingAd(false);
      setAdFeedback({
        type: 'info',
        text: lang === 'bn' ? 'অ্যাড নেটওয়ার্ক লোড হচ্ছে, কয়েক সেকেন্ড পর চেষ্টা করুন।' : 'Ad network is loading, please try again shortly.'
      });
      return;
    }
    try {
      const AdController = window.Adsgram.init({ blockId: String(adsConfig.adsgramBlockId) });
      await AdController.show();
      const claimRes = await claimAdsgramReward(uid);
      if (claimRes?.success) {
        playAppSound('success');
        try {
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
          }
        } catch (_) {}
        setAdsConfig(prev => {
          const nextDone = Number(claimRes.todayCount ?? (prev.todayCount + 1));
          const rem = Math.max(0, prev.dailyLimit - nextDone);
          if (rem <= 0) {
            setResetSec(Number(claimRes.resetRemainingSec || (8 * 3600)));
          }
          return {
            ...prev,
            todayCount: nextDone,
            remainingToday: rem
          };
        });
        setCooldownSec(5);
        // Trigger unified soft Emerald-Green Glow SnowClaimCelebration right after WebView settles!
        const adEvtKey = Date.now();
        setTimeout(() => {
          setSnowClaimEvent({
            key: adEvtKey,
            palette: 'green',
            rewardBdt: claimRes.rewardBdt || adsConfig.rewardBdt,
            title: lang === 'bn' ? 'অ্যাড রিওয়ার্ড' : 'Ad Reward'
          });
          setTimeout(() => {
            setSnowClaimEvent(prev => (prev && prev.key === adEvtKey ? null : prev));
          }, 3650);
        }, 180);
        setAdFeedback({
          type: 'success',
          text: lang === 'bn'
            ? `সফল! +৳${claimRes.rewardBdt || adsConfig.rewardBdt} বোনাস ব্যালেন্সে যোগ হয়েছে।`
            : `Success! +৳${claimRes.rewardBdt || adsConfig.rewardBdt} bonus credited.`
        });
        if (typeof onBalanceChanged === 'function') onBalanceChanged();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      const msg = err?.description || err?.message || '';
      setAdFeedback({
        type: 'info',
        text: msg
          ? String(msg)
          : (lang === 'bn' ? 'অ্যাড সম্পূর্ণ দেখা হয়নি অথবা এই মুহূর্তে কোনো অ্যাড নেই।' : 'Ad was closed early or no ad is available right now.')
      });
            } finally {
      setWatchingAd(false);
      // Clean GPU repaint after Android WebView closes full-screen video overlay (prevents white-flash glitch)
      try {
        const bg = darkMode ? '#070B14' : '#F8FAFC';
        document.documentElement.style.backgroundColor = bg;
        document.body.style.backgroundColor = bg;
        if (window.Telegram?.WebApp?.setBackgroundColor) {
          window.Telegram.WebApp.setBackgroundColor(bg);
        }
      } catch (_) {}
    }
  };

  const categoryMeta = {
    channel: {
      labelBn: 'চ্যানেল', labelEn: 'Channel',
      Icon: Send,
      badgeLight: 'bg-sky-50 text-sky-700 border-sky-200/80',
      badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
      iconLight: 'bg-sky-50 text-sky-600 border-sky-100',
      iconDark: 'bg-sky-500/15 text-sky-400 border-sky-500/25',
      ctaBn: 'Join', ctaEn: 'Join'
    },
    group: {
      labelBn: 'গ্রুপ', labelEn: 'Group',
      Icon: Users,
      badgeLight: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
      badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25',
      iconLight: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      iconDark: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25',
      ctaBn: 'Join', ctaEn: 'Join'
    },
    bot: {
      labelBn: 'বট', labelEn: 'Bot',
      Icon: Zap,
      badgeLight: 'bg-violet-50 text-violet-700 border-violet-200/80',
      badgeDark: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
      iconLight: 'bg-violet-50 text-violet-600 border-violet-100',
      iconDark: 'bg-violet-500/15 text-violet-400 border-violet-500/25',
      ctaBn: 'Start', ctaEn: 'Start'
    },
    website: {
      labelBn: 'ওয়েবসাইট', labelEn: 'Website',
      Icon: Globe,
      badgeLight: 'bg-amber-50 text-amber-700 border-amber-200/80',
      badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
      iconLight: 'bg-amber-50 text-amber-600 border-amber-100',
      iconDark: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
      ctaBn: 'Visit', ctaEn: 'Visit'
    },
    app: {
      labelBn: 'অ্যাপ', labelEn: 'App',
      Icon: Sparkles,
      badgeLight: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80',
      badgeDark: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25',
      iconLight: 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-100',
      iconDark: 'bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/25',
      ctaBn: 'Open', ctaEn: 'Open'
    }
  };

  const filterTabs = [
    { id: 'all', label: lang === 'bn' ? 'সব' : 'All' },
    { id: 'channel', label: lang === 'bn' ? 'চ্যানেল' : 'Channel' },
    { id: 'group', label: lang === 'bn' ? 'গ্রুপ' : 'Group' },
    { id: 'bot', label: lang === 'bn' ? 'বট' : 'Bot' },
    { id: 'website', label: lang === 'bn' ? 'ওয়েবসাইট' : 'Website' },
    { id: 'app', label: lang === 'bn' ? 'অ্যাপ' : 'App' }
  ];

  const pendingTasks = tasks.filter(t => !t.completed);
  const filteredTasks = activeCategory === 'all'
    ? pendingTasks
    : pendingTasks.filter(t => t.type === activeCategory);

  const sortedTasks = filteredTasks;
  const pendingCount = pendingTasks.length;
  const totalSlots = Math.max(1, Math.min(10, adsConfig.dailyLimit || 5));
  const watchedClamped = Math.min(adsConfig.todayCount, totalSlots);
  const dailyMaxBdt = roundBdt((adsConfig.rewardBdt || 0.25) * totalSlots);
  const earnedTodayBdt = roundBdt((adsConfig.rewardBdt || 0.25) * watchedClamped);
  const trailProgressPct = totalSlots > 1
    ? Math.min(100, Math.max(0, (watchedClamped / totalSlots) * 100))
    : (watchedClamped > 0 ? 100 : 0);

  const filterIcons = {
    all: Sparkles,
    channel: Send,
    group: Users,
    bot: Zap,
    website: Globe,
    app: Gift
  };

  const taskHubStyles = (
    <style>{`
      @keyframes tpOrbSpin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes tpOrbSpinRev {
        0% { transform: rotate(360deg); }
        100% { transform: rotate(0deg); }
      }
      @keyframes tpGlassBreathe {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-3px) scale(1.02); }
      }
      @keyframes tpStreakPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.36); }
        65% { box-shadow: 0 0 0 7px rgba(217, 70, 239, 0); }
      }
      @keyframes tpBtnGlint {
        0% { transform: translateX(-140%) skewX(-22deg); }
        100% { transform: translateX(300%) skewX(-22deg); }
      }
      @keyframes tpTaskStageIn {
        0% { opacity: 0; transform: translateY(8px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      .tp-orb-spin { animation: tpOrbSpin 26s linear infinite; }
      .tp-orb-spin-rev { animation: tpOrbSpinRev 32s linear infinite; }
      .tp-glass-breathe { animation: tpGlassBreathe 3.8s ease-in-out infinite; }
      .tp-streak-pulse { animation: tpStreakPulse 2.2s ease-out infinite; }
      .tp-btn-glint { animation: tpBtnGlint 4.4s ease-in-out infinite; }
      .tp-task-in { animation: tpTaskStageIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      .tp-task-sheet {
        background: ${darkMode ? '#0D1322' : '#FFFFFF'};
        border: 1px solid ${darkMode ? 'rgba(255, 255, 255, 0.06)' : 'rgba(241, 245, 249, 1)'};
        box-shadow: ${darkMode
          ? '0 10px 30px rgba(0, 0, 0, 0.35)'
          : '0 10px 30px -12px rgba(15, 23, 42, 0.12)'};
      }
      .tp-task-row {
        background: ${darkMode ? 'rgba(255, 255, 255, 0.03)' : 'rgba(248, 250, 252, 0.85)'};
        border: 1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(226, 232, 240, 0.85)'};
      }
    `}</style>
  );

  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (totalSlots > 0 ? watchedClamped / totalSlots : 0));
  const [earnedInt, earnedDec] = earnedTodayBdt.toFixed(2).split('.');

  return (
    <div className="space-y-4 pb-1 tp-task-in max-w-md mx-auto">
      {taskHubStyles}
      <SnowClaimCelebration event={snowClaimEvent} darkMode={darkMode} lang={lang} />

      {/* =========================================================================
          1. CARD-LESS REWARDS STAGE — EXACT HOMEPAGE PALETTE (ROYAL VIOLET-INDIGO + FUCHSIA-PURPLE)
          ========================================================================= */}
      <section className="relative pt-1 px-0.5">
        {/* Signature TrustPay Wisteria Botanical Line-Art (gracefully masked behind top-right hero) */}
        <div
          className="absolute -right-5 -top-7 w-[176px] h-[230px] overflow-hidden pointer-events-none select-none"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 64%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 64%, transparent 100%)'
          }}
        >
          <img
            src={wisteriaCascadeArt}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto ${darkMode ? 'opacity-[0.34] brightness-125' : 'opacity-[0.72]'}`}
          />
        </div>

        {/* Open Top Row: HomePage-Matched Balance Typography Left + Glassmorphic Orbital Play Dial Right */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap border ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-400/25 text-violet-200'
                  : 'bg-white/85 border-violet-200 text-[#6D28D9]'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${adsConfig.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-violet-500'}`} />
                {lang === 'bn' ? 'দৈনিক বোনাস' : 'Daily Bonus'}
              </span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono whitespace-nowrap border ${
                darkMode
                  ? 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-300'
                  : 'bg-fuchsia-50 border-fuchsia-200/80 text-fuchsia-700'
              }`}>
                +৳{adsConfig.rewardBdt}/ad
              </span>
            </div>

            <p className={`text-[12px] font-medium mt-2.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'আজকের অ্যাড রিওয়ার্ড' : 'Daily Ad Rewards'}
            </p>

            {/* Exact HomePage Typography: Violet ৳ + Deep Navy Integer + Soft Muted Decimal */}
            <div className="flex items-baseline leading-none tracking-tight mt-0.5">
              <span className={`text-[22px] font-semibold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[38px] font-bold ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{earnedInt}</span>
              <span className={`text-[20px] font-semibold ${darkMode ? 'text-white/40' : 'text-[#1E1B4B]/35'}`}>.{earnedDec}</span>
              <span className={`ml-2 text-[12px] font-semibold font-mono ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                / ৳{dailyMaxBdt.toFixed(2)}
              </span>
            </div>

            <p className={`text-[11px] font-semibold mt-1.5 ${darkMode ? 'text-violet-300/90' : 'text-[#7C3AED]'}`}>
              {adsConfig.remainingToday > 0
                ? (lang === 'bn'
                    ? `${watchedClamped}/${totalSlots} সম্পন্ন • আর ${adsConfig.remainingToday}টি বাকি`
                    : `${watchedClamped}/${totalSlots} watched • ${adsConfig.remainingToday} left today`)
                : (lang === 'bn' ? 'আজকের সব রিওয়ার্ড সংগ্রহ হয়েছে!' : 'All daily rewards collected!')}
            </p>
          </div>

          {/* SLEEK GLASSMORPHIC ORBITAL PLAY DIAL (EXACT HOMEPAGE VIOLET-INDIGO + FUCHSIA PALETTE) */}
          <div className="relative shrink-0">
            <SantaButtonPerch tab="tasks" align="center" offsetBottom={-20} size={80} />
          <button
            type="button"
            disabled={watchingAd || cooldownSec > 0 || adsConfig.remainingToday <= 0}
            onClick={handleWatchAdsgramAd}
            aria-label="Watch Ad"
            className="tp-glass-breathe relative w-[90px] h-[90px] shrink-0 flex items-center justify-center cursor-pointer active:scale-95 transition touch-manipulation disabled:cursor-default"
          >
            <svg width="90" height="90" viewBox="0 0 90 90" className="absolute inset-0 -rotate-90">
              <defs>
                <linearGradient id="tpBrandOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6D28D9" />
                  <stop offset="50%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#D946EF" />
                </linearGradient>
              </defs>
              <circle
                cx="45"
                cy="45"
                r="42"
                fill="none"
                stroke={darkMode ? 'rgba(167,139,250,0.24)' : 'rgba(124,58,237,0.2)'}
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <circle
                cx="45"
                cy="45"
                r={ringRadius}
                fill={darkMode ? 'rgba(13, 19, 34, 0.78)' : 'rgba(255, 255, 255, 0.94)'}
                stroke={darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(237, 233, 254, 1)'}
                strokeWidth="3.5"
              />
              <circle
                cx="45"
                cy="45"
                r={ringRadius}
                fill="none"
                stroke="url(#tpBrandOrbitGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>

            <div className="tp-orb-spin pointer-events-none absolute inset-0">
              <span
                className="absolute top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
                style={{ background: 'linear-gradient(135deg, #EC4899, #7C3AED)', boxShadow: '0 0 8px rgba(217,70,239,0.6)' }}
              />
            </div>

            <div
              className="relative z-10 w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center text-white shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)] border border-white/35"
              style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
            >
              {watchingAd ? (
                <Loader2 size={22} className="animate-spin text-white" />
              ) : adsConfig.remainingToday <= 0 ? (
                <Check size={24} strokeWidth={2.8} className="text-white" />
              ) : (
                <PlayCircle size={26} strokeWidth={2.2} className="text-white" />
              )}
            </div>
          </button>
          </div>
        </div>

        {/* 5-STEP CONNECTED PRECISION STREAK PATH (EXACT HOMEPAGE VIOLET + FUCHSIA PALETTE) */}
        <div className="relative z-10 mt-3.5 px-1">
          <div className="relative flex items-center justify-between">
            <div className={`absolute left-4 right-4 top-1/2 -translate-y-1/2 h-[3px] rounded-full ${
              darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'
            }`} />
            <div
              className="absolute left-4 top-1/2 -translate-y-1/2 h-[3px] rounded-full transition-all duration-700"
              style={{
                width: `calc((100% - 32px) * ${trailProgressPct / 100})`,
                background: 'linear-gradient(90deg, #7C3AED 0%, #9333EA 55%, #EC4899 100%)',
                boxShadow: '0 0 10px rgba(124, 58, 237, 0.4)'
              }}
            />

            {Array.from({ length: totalSlots }).map((_, idx) => {
              const done = idx < watchedClamped;
              const isNext = idx === watchedClamped && adsConfig.remainingToday > 0;
              const isFinal = idx === totalSlots - 1;
              return (
                <div key={idx} className="relative z-10 flex flex-col items-center">
                  <div
                    style={
                      done
                        ? { background: 'linear-gradient(135deg, #EC4899 0%, #D946EF 50%, #9333EA 100%)' }
                        : isNext
                          ? { background: 'linear-gradient(135deg, #6366F1 0%, #7C3AED 55%, #9333EA 100%)' }
                          : undefined
                    }
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-500 ${
                      done
                        ? 'text-white shadow-[0_6px_14px_rgba(217,70,239,0.4)] border-2 border-white dark:border-slate-900'
                        : isNext
                          ? 'tp-streak-pulse text-white shadow-[0_8px_18px_rgba(124,58,237,0.45)] border-2 border-white dark:border-slate-900 scale-110'
                          : darkMode
                            ? 'bg-[#0D1322] border-[1.5px] border-white/12 text-slate-300'
                            : 'bg-white border-[1.5px] border-violet-200/80 text-slate-500 shadow-2xs'
                    }`}
                  >
                    {done ? (
                      <Check size={15} strokeWidth={3} />
                    ) : isFinal ? (
                      <Award size={16} strokeWidth={2.2} className={isNext ? 'text-white' : (darkMode ? 'text-fuchsia-300' : 'text-fuchsia-600')} />
                    ) : (
                      <span className={`text-[11px] font-black font-mono ${isNext ? 'text-white' : ''}`}>
                        {idx + 1}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between mt-1.5 px-1">
            {Array.from({ length: totalSlots }).map((_, idx) => {
              const done = idx < watchedClamped;
              const isNext = idx === watchedClamped && adsConfig.remainingToday > 0;
              const isFinal = idx === totalSlots - 1;
              return (
                <span
                  key={idx}
                  className={`text-[9.5px] font-bold font-mono text-center w-9 ${
                    done
                      ? (darkMode ? 'text-fuchsia-300' : 'text-fuchsia-600')
                      : isNext
                        ? (darkMode ? 'text-violet-300' : 'text-[#7C3AED]')
                        : isFinal
                          ? (darkMode ? 'text-fuchsia-300' : 'text-fuchsia-600')
                          : (darkMode ? 'text-slate-500' : 'text-slate-400')
                  }`}
                >
                  {isFinal ? `৳${dailyMaxBdt}` : `+${adsConfig.rewardBdt}`}
                </span>
              );
            })}
          </div>
        </div>

        {/* ULTRA-SLEEK LUXURY WATCH AD FULL-PILL CTA (EXACT PROFILE PAGE VIOLET -> FUCHSIA SIGNATURE!) */}
        <div className="relative z-10 flex items-center gap-2.5 mt-4">
          {adsConfig.remainingToday <= 0 ? (
            <div className="relative flex-1">
              <ButtonSnowCap variant="pill" />
              <div
                style={{
                  background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                  boxShadow: darkMode
                    ? '0 14px 28px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.38)'
                    : '0 14px 26px -8px rgba(124, 58, 237, 0.42), inset 0 1px 0 rgba(255,255,255,0.5)'
                }}
                className="relative overflow-hidden w-full h-[52px] px-2.5 rounded-full text-white flex items-center justify-between gap-2 select-none"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                  <Clock size={16} className="text-white" />
                </span>
                <span className="relative z-10 text-[13px] font-black tracking-tight text-white truncate">
                  {lang === 'bn' ? 'পরবর্তী ৫টি অ্যাড' : 'Next 5 Ads'}
                </span>
                <span className="relative z-10 px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 font-mono text-[12.5px] font-black tracking-[0.06em] tabular-nums text-white shrink-0 shadow-inner">
                  {formatCountdownHMS(resetSec || 8 * 3600)}
                </span>
              </div>
            </div>
          ) : (
            <div className="relative flex-1">
              <ButtonSnowCap variant="pill" />
              <button
                type="button"
                disabled={watchingAd || cooldownSec > 0}
                onClick={handleWatchAdsgramAd}
                style={{
                  background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                  boxShadow: darkMode
                    ? '0 14px 28px -8px rgba(139, 92, 246, 0.58), inset 0 1px 0 rgba(255,255,255,0.42)'
                    : '0 14px 26px -8px rgba(124, 58, 237, 0.45), inset 0 1px 0 rgba(255,255,255,0.55)'
                }}
                className="group relative overflow-hidden w-full h-[52px] px-2.5 rounded-full text-white flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer select-none disabled:opacity-65 touch-manipulation"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                {!watchingAd && cooldownSec <= 0 && (
                  <span
                    className="tp-btn-glint pointer-events-none absolute -inset-y-6 left-0 w-24 opacity-30"
                    style={{ background: 'linear-gradient(90deg, transparent, #ffffff, transparent)' }}
                  />
                )}
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                  {watchingAd ? (
                    <Loader2 size={16} className="animate-spin text-white" />
                  ) : cooldownSec > 0 ? (
                    <Clock size={16} className="text-white" />
                  ) : (
                    <PlayCircle size={17} strokeWidth={2.3} className="text-white" />
                  )}
                </span>
                <span className="relative z-10 flex-1 text-center flex items-center justify-center gap-1.5 text-[13.5px] font-black tracking-wide whitespace-nowrap">
                  <span>
                    {watchingAd
                      ? (lang === 'bn' ? 'অ্যাড লোড হচ্ছে...' : 'Loading Ad...')
                      : cooldownSec > 0
                        ? (lang === 'bn' ? `পরবর্তী অ্যাড ${cooldownSec}s` : `Next Ad ${cooldownSec}s`)
                        : (lang === 'bn' ? 'অ্যাড দেখুন' : 'Watch Ad')}
                  </span>
                  {!watchingAd && cooldownSec <= 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-[10.5px] font-black font-mono text-white">
                      +৳{adsConfig.rewardBdt}
                    </span>
                  )}
                </span>
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight size={15} strokeWidth={2.5} />
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              playAppSound('tap');
              loadTasksAndAds(true);
            }}
            aria-label="Refresh Tasks"
            className={`w-[52px] h-[52px] rounded-full flex items-center justify-center border transition active:scale-92 shrink-0 cursor-pointer touch-manipulation ${
              darkMode
                ? 'bg-[#0E1425] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]'
                : 'bg-white border-violet-200/80 text-violet-600 shadow-[0_10px_22px_-10px_rgba(124,58,237,0.22)]'
            }`}
          >
            <RefreshCw size={16} className={loadingTasks ? 'animate-spin text-violet-600' : ''} />
          </button>
        </div>

        {/* Transparent Optional Rewarded Ad Placement Caption (AdsGram Clauses 6 & 10 Compliance) */}
        <p className="relative z-10 mt-2 text-center text-[10px] font-semibold text-slate-400">
          {lang === 'bn'
            ? 'ঐচ্ছিক স্পনসর ভিডিও রিওয়ার্ড • মূল ওয়ালেট ব্যবহারের জন্য অ্যাড বাধ্যতামূলক নয়'
            : 'Optional rewarded video placement · Voluntary bonus, never required for wallet actions'}
        </p>

        {adFeedback && (
          <div className={`relative z-10 mt-2.5 px-3.5 py-2.5 rounded-2xl text-[11.5px] font-bold flex items-center gap-2 border ${
            adFeedback.type === 'success'
              ? (darkMode ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
              : (darkMode ? 'bg-white/[0.05] text-slate-300 border-white/10' : 'bg-white text-slate-600 border-slate-200 shadow-2xs')
          }`}>
            {adFeedback.type === 'success'
              ? <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
              : <Info size={14} className="shrink-0 text-violet-500" />}
            <span>{adFeedback.text}</span>
          </div>
        )}
      </section>

      {/* =========================================================================
          2. MISSION HUB SHEET — EXACT MATCH TO HOMEPAGE WALLET SHEET (ROUNDED-30PX + VIOLET/FUCHSIA)
          ========================================================================= */}
      <div className="tp-task-sheet relative overflow-hidden rounded-[30px] p-4 space-y-3">
        {/* Delicate Corner Sakura Botanical Accent inside Tasks Sheet */}
        <img
          src={sakuraBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -top-3 -right-4 w-32 h-32 object-contain ${
            darkMode ? 'opacity-[0.14] brightness-125' : 'opacity-[0.22]'
          }`}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-[0_6px_14px_-4px_rgba(124,58,237,0.42)]"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #6366F1 55%, #D946EF 100%)' }}
            >
              <Sparkles size={14} strokeWidth={2.4} className="text-white" />
            </span>
            <h3 className={`text-[15px] font-bold tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {lang === 'bn' ? 'অ্যাক্টিভ টাস্কসমূহ' : 'Available Tasks'}
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              darkMode
                ? 'bg-violet-500/20 text-violet-300'
                : 'bg-violet-100 text-violet-700'
            }`}>
              {pendingCount} {lang === 'bn' ? 'বাকি' : 'Left'}
            </span>
          </div>

          <span className={`inline-flex items-center gap-1 text-[10.5px] font-bold ${darkMode ? 'text-violet-300' : 'text-violet-600'}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {lang === 'bn' ? 'ইনস্ট্যান্ট পে' : 'Instant Pay'}
          </span>
        </div>

        {/* HomePage-Matched Rounded Pill Category Rail (`All | Channel | Group | Bot`) */}
        <div className={`flex items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar ${
          darkMode ? 'bg-white/[0.04]' : 'bg-slate-100/80'
        }`}>
          {filterTabs.map(tab => {
            const active = activeCategory === tab.id;
            const TabIcon = filterIcons[tab.id] || Sparkles;
            const tabCount = tab.id === 'all'
              ? tasks.filter(t => !t.completed).length
              : tasks.filter(t => t.type === tab.id && !t.completed).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playAppSound('tap');
                  setActiveCategory(tab.id);
                }}
                className={`shrink-0 px-3 h-[30px] rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 touch-manipulation ${
                  active
                    ? 'bg-violet-600 text-white shadow-[0_4px_12px_-2px_rgba(124,58,237,0.5)]'
                    : (darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                <TabIcon size={11.5} strokeWidth={2.2} className={active ? 'text-white' : (darkMode ? 'text-violet-400' : 'text-violet-500')} />
                <span>{tab.label}</span>
                {tabCount > 0 && (
                  <span className={`px-1.5 rounded-full text-[9px] font-black ${
                    active
                      ? 'bg-white/25 text-white'
                      : (darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-200 text-slate-700')
                  }`}>
                    {tabCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Task List / Sleek Shimmer Skeleton Loading / Precision Glassmorphic Empty State */}
        {loadingTasks && tasks.length === 0 ? (
          <div className="space-y-2.5 pt-1" aria-busy="true">
            {[0, 1, 2].map((sk) => (
              <div
                key={sk}
                className={`relative p-3 rounded-[22px] border overflow-hidden ${
                  darkMode
                    ? 'bg-[#121A30]/85 border-violet-400/15'
                    : 'bg-white border-violet-100/90 shadow-[0_8px_20px_-14px_rgba(109,40,217,0.14)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5 animate-pulse">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className={`w-11 h-11 rounded-[16px] shrink-0 ${
                      darkMode ? 'bg-slate-700/75' : 'bg-violet-100/90'
                    }`} />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <div className={`h-4 w-16 rounded-full ${darkMode ? 'bg-slate-700/70' : 'bg-violet-100/85'}`} />
                        <div className={`h-4 w-10 rounded-full ${darkMode ? 'bg-emerald-900/50' : 'bg-emerald-100/80'}`} />
                      </div>
                      <div className={`h-3.5 w-28 rounded-full ${darkMode ? 'bg-slate-700/80' : 'bg-slate-200/90'}`} />
                      <div className={`h-2.5 w-36 rounded-full ${darkMode ? 'bg-slate-800/80' : 'bg-slate-100'}`} />
                    </div>
                  </div>
                  <div className={`h-[34px] w-[78px] rounded-full shrink-0 ${
                    darkMode ? 'bg-violet-500/25' : 'bg-violet-200/75'
                  }`} />
                </div>
              </div>
            ))}
          </div>
        ) : sortedTasks.length === 0 ? (
          <div className="py-5 px-2 text-center">
            <div className="relative w-[64px] h-[64px] mx-auto mb-3 flex items-center justify-center">
              <div
                className="pointer-events-none absolute inset-0 rounded-full blur-xl opacity-45"
                style={{
                  background: tasks.length > 0 && pendingCount === 0
                    ? 'radial-gradient(circle, rgba(16,185,129,0.55) 0%, transparent 72%)'
                    : 'radial-gradient(circle, rgba(139,92,246,0.55) 0%, transparent 72%)'
                }}
              />
              <div
                className="relative z-10 w-[52px] h-[52px] rounded-full flex items-center justify-center text-white border border-white/35"
                style={{
                  background: tasks.length > 0 && pendingCount === 0
                    ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                    : 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)',
                  boxShadow: tasks.length > 0 && pendingCount === 0
                    ? '0 12px 24px -8px rgba(16,185,129,0.6), inset 0 1px 0 rgba(255,255,255,0.4)'
                    : '0 12px 24px -8px rgba(139,92,246,0.58), inset 0 1px 0 rgba(255,255,255,0.4)'
                }}
              >
                {tasks.length > 0 && pendingCount === 0
                  ? <Check size={24} strokeWidth={3} />
                  : <Gift size={22} strokeWidth={2.2} />}
              </div>
            </div>

            <p className={`text-[14px] font-bold tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {tasks.length > 0 && pendingCount === 0
                ? (lang === 'bn' ? 'সব টাস্ক সম্পন্ন হয়েছে!' : 'All Tasks Completed!')
                : (lang === 'bn' ? 'এই ক্যাটাগরিতে এখনো কোনো টাস্ক নেই' : 'No tasks available right now')}
            </p>
            <p className={`text-[11px] font-medium mt-1 max-w-[248px] mx-auto leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {tasks.length > 0 && pendingCount === 0
                ? (lang === 'bn'
                    ? 'আপনি সব টাস্কের রিওয়ার্ড ক্লেইম করেছেন। নতুন টাস্ক যোগ হলেই এখানে দেখতে পাবেন!'
                    : 'You have claimed every available mission. New partner tasks will appear here soon!')
                : (lang === 'bn'
                    ? 'অ্যাডমিন নতুন টাস্ক যোগ করলেই এখানে সাথে সাথে দেখতে পাবেন'
                    : 'New partner missions appear here instantly once added')}
            </p>

            <button
              type="button"
              onClick={() => {
                playAppSound('tap');
                loadTasksAndAds(true);
              }}
              className={`mt-3.5 inline-flex items-center gap-1.5 px-4 h-9 rounded-full text-[11.5px] font-bold border transition active:scale-95 cursor-pointer touch-manipulation ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-400/25 text-violet-200 hover:bg-violet-500/25'
                  : 'bg-violet-50 border-violet-200/90 text-[#6D28D9] hover:bg-violet-100/70'
              }`}
            >
              <RefreshCw size={12} className={loadingTasks ? 'animate-spin text-violet-600' : ''} />
              <span>{lang === 'bn' ? 'নতুন টাস্ক চেক করুন' : 'Check for New Tasks'}</span>
            </button>
          </div>
        ) : (
          <div key={activeCategory} className="space-y-2.5 tp-task-in">
            {sortedTasks.map((task) => {
              const meta = categoryMeta[task.type] || categoryMeta.channel;
              const TypeIcon = meta.Icon;
              const isJoinType = task.type === 'channel' || task.type === 'group';
              const isClicked = Boolean(clickedTasks[task.id]);
              const waitLeft = Number(waitTimers[task.id] || 0);
              const isClaiming = claimingId === task.id;
              const fb = taskFeedback[task.id];

              return (
                <div
                  key={task.id}
                  className={`relative mt-1.5 p-3 rounded-[22px] transition-all duration-300 ${
                    task.completed
                      ? (darkMode
                          ? 'bg-emerald-950/25 border border-emerald-500/30 opacity-90'
                          : 'bg-emerald-50/55 border border-emerald-200/85 opacity-95')
                      : (darkMode
                          ? 'bg-[#121A30]/92 border border-violet-400/20 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.65)]'
                          : 'bg-gradient-to-b from-white to-violet-50/35 border border-violet-200/75 shadow-[0_10px_24px_-14px_rgba(109,40,217,0.16)]')
                  }`}
                >
                  {/* Delicate Sculpted Snow & Frost Cap Perched on Top of Each Task Card */}
                  <TaskFrostCap completed={task.completed} />

                  {/* Subtle Translucent Ice Crystal Watermark inside Card */}
                  <span className={`pointer-events-none select-none absolute bottom-1.5 right-2.5 ${
                    darkMode ? 'text-sky-300/10' : 'text-violet-400/15'
                  }`}>
                    <SnowflakeIcon size={28} />
                  </span>

                  <div className="relative z-10 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="relative w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0 text-white shadow-[0_8px_16px_-6px_rgba(139,92,246,0.52)] border border-white/30 overflow-hidden"
                        style={{
                          background: task.completed
                            ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                            : 'linear-gradient(115deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)'
                        }}
                      >
                        <TaskChannelAvatar
                          dataUrl={task.channelPhotoDataUrl}
                          src={resolveTaskPhotoUrl(task.channelPhotoUrl)}
                          alt={task.title}
                          darkMode={darkMode}
                        />
                        <span className="absolute inset-0 flex items-center justify-center">
                          {task.completed ? <CheckCircle2 size={18} strokeWidth={2.4} /> : <TypeIcon size={17} strokeWidth={2.3} />}
                        </span>
                        {task.completed && (
                          <span className="absolute -bottom-0.5 -right-0.5 z-20 w-4 h-4 rounded-full bg-emerald-500 border border-white text-white flex items-center justify-center shadow-xs">
                            <Check size={9} strokeWidth={3.5} />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide border ${
                            darkMode
                              ? 'bg-violet-500/18 text-violet-200 border-violet-400/30'
                              : 'bg-violet-50 text-violet-700 border-violet-200/80'
                          }`}>
                            {lang === 'bn' ? meta.labelBn : meta.labelEn}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono border ${
                            darkMode
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200/90'
                          }`}>
                            +৳{Number(task.rewardBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <p className={`text-[13px] font-black leading-snug truncate mt-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                          {task.title}
                        </p>
                        {task.description && (
                          <p className={`text-[10.5px] font-medium truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Smart Action Buttons: Join -> [Small Link Icon] + [Claim] -> Claimed */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {task.completed ? (
                        <div className={`h-8 px-3 rounded-full text-[11px] font-extrabold flex items-center gap-1 border ${
                          darkMode
                            ? 'bg-emerald-500/18 border-emerald-400/35 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}>
                          <CheckCircle2 size={13} strokeWidth={2.5} />
                          <span>{lang === 'bn' ? 'সম্পন্ন' : 'Claimed'}</span>
                        </div>
                      ) : !isClicked ? (
                        <button
                          type="button"
                          onClick={() => handleTaskStart(task)}
                          style={{
                            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                            boxShadow: '0 8px 18px -6px rgba(139, 92, 246, 0.55), inset 0 1px 0 rgba(255,255,255,0.4)'
                          }}
                          className="h-[34px] px-4 rounded-full text-white text-[11.5px] font-black flex items-center gap-1.5 active:scale-92 transition cursor-pointer touch-manipulation"
                        >
                          <span>{lang === 'bn' ? meta.ctaBn : meta.ctaEn}</span>
                          <ExternalLink size={11.5} strokeWidth={2.5} />
                        </button>
                      ) : (
                        <>
                          {/* Small Channel Link Icon Button */}
                          <button
                            type="button"
                            onClick={() => { playAppSound('tap'); openTaskLink(task.url); }}
                            className={`w-[34px] h-[34px] rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer touch-manipulation ${
                              darkMode
                                ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                                : 'bg-white border-violet-200 text-violet-600 hover:bg-violet-50 shadow-2xs'
                            }`}
                            title={lang === 'bn' ? 'চ্যানেল লিংক ওপেন করুন' : 'Open channel link'}
                          >
                            <ExternalLink size={13.5} strokeWidth={2.4} />
                          </button>

                          {/* Claim & Bot-Verify Pill Button */}
                          <button
                            type="button"
                            disabled={isClaiming || waitLeft > 0}
                            onClick={() => handleTaskClaim(task)}
                            style={{
                              background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                              boxShadow: '0 8px 18px -6px rgba(217, 70, 239, 0.52), inset 0 1px 0 rgba(255,255,255,0.4)'
                            }}
                            className="h-[34px] px-3.5 rounded-full text-white text-[11.5px] font-black flex items-center gap-1.5 active:scale-92 transition disabled:opacity-60 cursor-pointer touch-manipulation"
                          >
                            {isClaiming ? (
                              <>
                                <Loader2 size={12} className="animate-spin" />
                                <span>{lang === 'bn' ? 'চেক হচ্ছে...' : 'Checking...'}</span>
                              </>
                            ) : waitLeft > 0 ? (
                              <span className="font-mono">{waitLeft}s</span>
                            ) : (
                              <>
                                <CheckCircle2 size={13} strokeWidth={2.6} />
                                <span>{lang === 'bn' ? 'Claim' : 'Claim'}</span>
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Per-task Inline Feedback */}
                  {fb && (
                    <div className={`mt-2.5 px-3 py-2 rounded-xl text-[10.5px] font-bold flex items-center justify-between gap-2 ${
                      fb.type === 'success'
                        ? (darkMode ? 'bg-emerald-500/18 text-emerald-200 border border-emerald-400/30' : 'bg-emerald-50 text-emerald-700 border border-emerald-200')
                        : (darkMode ? 'bg-violet-500/18 text-violet-200 border border-violet-400/30' : 'bg-violet-50 text-violet-800 border border-violet-200')
                    }`}>
                      <div className="flex items-center gap-1.5 min-w-0">
                        {fb.type === 'success'
                          ? <CheckCircle2 size={13} className="shrink-0" />
                          : <AlertCircle size={13} className="shrink-0" />}
                        <span className="leading-snug">{fb.text}</span>
                      </div>
                      {fb.notJoined && isJoinType && (
                        <button
                          type="button"
                          onClick={() => openTaskLink(task.url)}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-violet-600 text-white text-[10px] font-black active:scale-95 cursor-pointer"
                        >
                          {lang === 'bn' ? 'জয়েন করুন' : 'Join Now'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ClaimPage({ user, onBack }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [network, setNetwork] = useState('TON');
  const userTonAddress = useTonAddress();

  const handleClaim = async () => {
    if (!userTonAddress) return;
    setLoading(true);
    try {
      await submitFreeTonTask({
        userId: user.id || 123456789,
        wallet: userTonAddress,
        network
      });
      setSuccess(true);
    } catch(e) {
      setError('Failed to submit. Please try again.'); setTimeout(() => setError(''), 4000);
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-[var(--color-bg-primary)] z-[100] animate-in slide-in-from-right-full duration-300 flex flex-col h-[100dvh]">
       
       {/* Premium Compact Header */}
       <div className="flex justify-between items-center px-5 pt-6 pb-3">
          <div className="flex items-center gap-3">
              <div className="w-[42px] h-[42px] bg-white rounded-full flex items-center justify-center font-bold text-[var(--color-text-primary)] premium-shadow border border-[var(--color-border)]">
                 {(user?.first_name?.charAt(0)?.toUpperCase() || 'U')}
              </div>
              <div>
                 <h1 className="text-[15px] font-bold text-[var(--color-text-primary)] leading-tight">Trust Pay</h1>
                 <p className="text-[9px] font-semibold text-[var(--color-brand)] uppercase tracking-[0.2em]">Welcome back</p>
              </div>
          </div>
          <div className="scale-90 origin-right">
             <TonConnectButton />
          </div>
       </div>

       {/* Back Button */}
       <div className="px-5 pb-4">
           <button onClick={onBack} className="flex items-center gap-2 bg-white px-4 py-2.5 rounded-[14px] premium-shadow border border-[var(--color-border)] text-[var(--color-text-primary)] active:bg-gray-50 transition-colors">
              <ChevronRight size={18} className="rotate-180 text-[var(--color-text-secondary)]" />
              <span className="text-[13px] font-semibold">Back</span>
           </button>
       </div>

       {/* Main Content Area */}
       <div className="flex-1 overflow-y-auto px-5 pb-8 relative w-full max-w-md mx-auto">
          
          <div className="bg-white rounded-[24px] premium-shadow border border-[var(--color-border)] overflow-hidden flex flex-col">
              
              {/* 3D Treasure Chest Hero */}
              <div className="w-full flex justify-center py-4 bg-gradient-to-b from-[var(--color-bg-primary)] to-white relative">
                  <div className="absolute inset-0 bg-[var(--color-brand)]/5 blur-3xl rounded-full scale-150" />
                  <div className="w-[120px] h-[120px] relative z-10">
                     <PremiumGiftBox />
                  </div>
              </div>

              <div className="px-4 pb-6 text-center flex-1 flex flex-col">
                  <h2 className="text-[15px] font-bold text-[var(--color-text-primary)] mb-1">Claim Free TON</h2>
                  <p className="text-[12px] text-[var(--color-text-secondary)] font-medium leading-relaxed max-w-[250px] mx-auto mb-5">
                      Submit your wallet to receive VIC mining reward
                  </p>

                  <div className="space-y-3 text-left w-full mx-auto">
                      
                      {/* Full Name Field */}
                      <div>
                          <label className="block text-[10px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.1em] mb-1 pl-1">Full Name</label>
                          <div className="relative flex items-center">
                              <div className="absolute left-3 text-[var(--color-text-secondary)]">
                                  <User size={15} />
                              </div>
                              <input 
                                  readOnly 
                                  value={user.first_name} 
                                  className="w-full h-[42px] bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl pl-9 pr-3 text-[12px] font-medium text-[var(--color-text-primary)] outline-none shadow-inner"
                              />
                          </div>
                      </div>

                      {/* Select Network Field */}
                      <div>
                          <label className="block text-[10px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.1em] mb-1 pl-1">Select Network</label>
                          <div className="relative">
                              <select 
                                  value={network} 
                                  onChange={e => setNetwork(e.target.value)}
                                  className="w-full h-[42px] bg-[#E8F8F3] border border-[var(--color-brand)] rounded-xl px-3 text-[12px] font-semibold text-[var(--color-text-primary)] outline-none appearance-none transition-colors focus:ring-2 focus:ring-[var(--color-brand)]/20"
                              >
                                  <option value="TON">TON</option>
                                  <option value="GRAM">GRAM</option>
                              </select>
                              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-brand)] pointer-events-none">
                                  <ChevronRight size={15} className="rotate-90" />
                              </div>
                          </div>
                      </div>

                      {/* Wallet Address Field */}
                      <div>
                          <label className="block text-[10px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.1em] mb-1 pl-1">Wallet Address</label>
                          <div className="relative flex items-center">
                              <div className="absolute left-3 text-[var(--color-text-secondary)]">
                                  <Wallet size={15} />
                              </div>
                              <input 
                                  readOnly 
                                  value={userTonAddress || ''} 
                                  placeholder="UQ..."
                                  className="w-full h-[42px] bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl pl-9 pr-9 text-[12px] font-medium text-[var(--color-text-primary)] outline-none shadow-inner truncate"
                              />
                              <div className="absolute right-3 text-[var(--color-text-secondary)] hover:text-[var(--color-brand)] transition-colors cursor-pointer active:scale-95">
                                  <Copy size={15} />
                              </div>
                          </div>
                      </div>

                  </div>
              </div>
          </div>
       </div>

       {/* Fixed Bottom Action Area */}
       <div className="px-5 pb-6 pt-3 bg-gradient-to-t from-[var(--color-bg-primary)] via-[var(--color-bg-primary)] to-transparent shrink-0 w-full max-w-md mx-auto z-50">
          {!userTonAddress ? (
              <div className="w-full">
                  <TonConnectButton className="w-full !flex !justify-center" />
              </div>
          ) : (
              <button 
                  onClick={handleClaim} 
                  disabled={loading || success} 
                  className="w-full h-[44px] bg-[var(--color-brand)] text-white font-bold text-[12px] rounded-xl premium-shadow active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                  {loading ? 'PROCESSING...' : success ? 'CLAIMED SUCCESSFULLY 🎉' : 'CLAIM FREE TON'}
              </button>
          )}
       </div>

    </div>
  );
}

// ============================================================================
// SMOOTH BOTTOM GRADIENT FADE SYSTEM (NON-INTRUSIVE SCROLL OVERFLOW DISSOLVE)
// ============================================================================
function SmoothBottomFade({ darkMode = false }) {
  const [opacity, setOpacity] = useState(0);

  useEffect(() => {
    let ticking = false;

    const checkOverflow = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
          const windowHeight = window.innerHeight || 0;
          const fullHeight = Math.max(
            document.body.scrollHeight || 0,
            document.documentElement.scrollHeight || 0
          );

          // If the page doesn't have overflow, hide fade completely
          if (fullHeight <= windowHeight + 15) {
            setOpacity(0);
            ticking = false;
            return;
          }

          const remaining = fullHeight - (scrollY + windowHeight);

          // Smooth continuous dissolve as user scrolls near bottom:
          // remaining <= 4px: 0 opacity (completely invisible at bottom)
          // remaining >= 60px: 1 opacity (full gentle fade when more content below)
          // between 4px and 60px: linearly interpolate
          if (remaining <= 4) {
            setOpacity(0);
          } else if (remaining < 60) {
            setOpacity(Math.min(1, Math.max(0, (remaining - 4) / 56)));
          } else {
            setOpacity(1);
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    checkOverflow();

    const t1 = setTimeout(checkOverflow, 80);
    const t2 = setTimeout(checkOverflow, 300);
    const t3 = setTimeout(checkOverflow, 800);

    window.addEventListener('scroll', checkOverflow, { passive: true });
    window.addEventListener('resize', checkOverflow, { passive: true });

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('scroll', checkOverflow);
      window.removeEventListener('resize', checkOverflow);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed bottom-0 left-0 right-0 max-w-md mx-auto pointer-events-none z-20 transition-opacity duration-300 ease-out"
      style={{
        height: '52px',
        opacity: opacity,
        background: darkMode
          ? 'linear-gradient(to top, #070B14 0%, rgba(7, 11, 20, 0.75) 45%, transparent 100%)'
          : 'linear-gradient(to top, #F8FAFC 0%, rgba(248, 250, 252, 0.75) 45%, transparent 100%)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
        maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 100%)',
        WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 100%)',
      }}
    />
  );
}

const BottomScrollCue = SmoothBottomFade;

// ============================================================================
// IOS SPRING SCROLL REVEAL COMPONENT (FLUID APPLE-STYLE SPRING ANIMATION)
// ============================================================================
function IosScrollReveal({ children, className = '', delay = 0, autoRevealTimeout = 1200 }) {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const triggerReveal = () => {
      if (!hasTriggeredRef.current) {
        hasTriggeredRef.current = true;
        setIsVisible(true);
        if (window.Telegram?.WebApp?.HapticFeedback) {
          try {
            window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
          } catch (e) {}
        }
      }
    };

    // If the entire page fits on screen without scrolling, reveal immediately
    const fullHeight = Math.max(
      document.body.scrollHeight || 0,
      document.documentElement.scrollHeight || 0
    );
    if (fullHeight <= window.innerHeight + 25) {
      triggerReveal();
      return;
    }

    // Scroll & Intersection check
    const checkScrollPosition = () => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight || 0;
      // Trigger when element top comes within 35px of viewport bottom
      if (rect.top <= windowHeight - 15) {
        triggerReveal();
      } else if (rect.top > windowHeight + 90) {
        // Reset when user scrolls far back to top so they can experience the smooth spring again
        if (hasTriggeredRef.current) {
          hasTriggeredRef.current = false;
          setIsVisible(false);
        }
      }
    };

    // Initial check
    checkScrollPosition();

    // Auto-reveal fallback timer if user doesn't scroll within timeout
    const autoTimer = setTimeout(() => {
      triggerReveal();
    }, autoRevealTimeout);

    window.addEventListener('scroll', checkScrollPosition, { passive: true });
    window.addEventListener('resize', checkScrollPosition, { passive: true });

    return () => {
      clearTimeout(autoTimer);
      window.removeEventListener('scroll', checkScrollPosition);
      window.removeEventListener('resize', checkScrollPosition);
    };
  }, [autoRevealTimeout]);

  return (
    <div
      ref={ref}
      className={`transform-gpu relative z-30 ${className}`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(42px) scale(0.92)',
        transition: `opacity 400ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, transform 520ms cubic-bezier(0.34, 1.4, 0.64, 1) ${delay}ms`,
        willChange: 'transform, opacity',
      }}
    >
      {children}
    </div>
  );
}

function AddMoneyPage({ 
    user, 
    balance = 0,
    lang = 'en', 
    t, 
    darkMode = false,
    setIsModalOpen,
    currentStep = 1,
    onStepChange,
    onDone, 
    onGoToBuyCrypto, 
    reloadData 
}) {
    const [step, setStep] = useState(currentStep || 1);
    const [showSuccessPopup, setShowSuccessPopup] = useState(false);

    // Sync with Global Top Back Button (e.g. clicking '<' on Step 2 returns to Step 1 cleanly)
    useEffect(() => {
        if (currentStep && currentStep !== step) {
            if (currentStep === 1) {
                clearFlightTimers();
                setDockPhase('idle');
                setFlightTargetRect(null);
            }
            setStep(currentStep);
        }
    }, [currentStep]);

    useEffect(() => {
        if (setIsModalOpen) setIsModalOpen(showSuccessPopup);
    }, [showSuccessPopup, setIsModalOpen]);

    useEffect(() => {
        if (onStepChange) onStepChange(step);
    }, [step, onStepChange]);

    useEffect(() => {
        return () => {
            if (onStepChange) onStepChange(1);
            if (setIsModalOpen) setIsModalOpen(false);
        };
    }, [onStepChange, setIsModalOpen]);

    const [amount, setAmount] = useState('50'); // Default ৳50 selected!
    const [paymentMethod, setPaymentMethod] = useState('bKash'); // 'bKash' | 'Nagad'
    const [brandMorphKey, setBrandMorphKey] = useState(0);
    const [shineWave, setShineWave] = useState(null); // { key, method } for full-screen diagonal shine sweep
    const [dockPhase, setDockPhase] = useState('idle'); // 'idle' | 'popup' | 'flying' | 'impact'
    const [flightTargetRect, setFlightTargetRect] = useState(null);
    const [trxId, setTrxId] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [copied, setCopied] = useState(false);
    const [copyBurstKey, setCopyBurstKey] = useState(0);
    const [hasCopiedOnce, setHasCopiedOnce] = useState(false);
    const [pastedFeedback, setPastedFeedback] = useState(false);
    const [pasteHint, setPasteHint] = useState('');
    const [isTrxFocused, setIsTrxFocused] = useState(false);
    const [adminBkash, setAdminBkash] = useState(() => window.__tpAdminNumbersCache?.bkash || "01xxxxxxxx");
    const [adminNagad, setAdminNagad] = useState(() => window.__tpAdminNumbersCache?.nagad || "01xxxxxxxx");
    const [depositResult, setDepositResult] = useState(null);
    const pageRootRef = useRef(null);
    const pasteInputRef = useRef(null);
    const dockSlotRef = useRef(null);
    const flightTimersRef = useRef([]);

    const clearFlightTimers = useCallback(() => {
        flightTimersRef.current.forEach(id => clearTimeout(id));
        flightTimersRef.current = [];
    }, []);

    useEffect(() => {
        return () => clearFlightTimers();
    }, [clearFlightTimers]);

    // Always snap cleanly to the very top of the page (including #main-app-header inside Telegram WebView)
    const scrollAddMoneyToTop = useCallback(() => {
        try {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
            let el = pageRootRef.current;
            while (el && el !== document.body) {
                if (el.scrollTop > 0) el.scrollTop = 0;
                el = el.parentElement;
            }
            const hdr = document.getElementById('main-app-header');
            if (hdr && typeof hdr.scrollIntoView === 'function') {
                hdr.scrollIntoView({ block: 'start', behavior: 'instant' });
            }
        } catch (_) {}
    }, []);

    useEffect(() => {
        scrollAddMoneyToTop();
        const raf = requestAnimationFrame(scrollAddMoneyToTop);
        return () => cancelAnimationFrame(raf);
    }, [step, scrollAddMoneyToTop]);

    useEffect(() => {
        if (window.__tpAdminNumbersCache && (Date.now() - (window.__tpAdminNumbersCache.ts || 0) < 60000)) {
            return;
        }
        const isLocal = window.location.hostname === 'localhost' || window.location.hostname.includes('192.168');
        const API_URL = isLocal ? 'http://localhost:3000' : 'https://trustpay-bot.com';
        fetch(`${API_URL}/api/settings`)
            .then(res => res.json())
            .then(data => {
                const nextBkash = data.adminBkash || "01xxxxxxxx";
                const nextNagad = (data.adminNagad && data.adminNagad !== '01878580320') ? data.adminNagad : "01xxxxxxxx";
                window.__tpAdminNumbersCache = { bkash: nextBkash, nagad: nextNagad, ts: Date.now() };
                setAdminBkash(nextBkash);
                setAdminNagad(nextNagad);
            }).catch(e => console.log(e));
    }, []);

    const isBkash = paymentMethod === 'bKash';
    const adminNumber = isBkash ? adminBkash : adminNagad;
    const quickAmounts = [20, 50, 100, 200, 500, 1000];
    const numAmt = parseFloat(amount) || 0;
    const isValidAmt = quickAmounts.includes(numAmt);
    const selectedIdx = quickAmounts.indexOf(numAmt);
    const projectedBalance = Number(balance || 0) + (isValidAmt ? numAmt : 0);

    // Unified Profile Page Royal Violet -> Fuchsia Luxury Palette (with signature bKash & Nagad shine waves preserved!)
    const metalTheme = isBkash
        ? {
            shineGrad: 'linear-gradient(120deg, transparent 0%, rgba(217,70,239,0.24) 32%, rgba(255,255,255,0.74) 50%, rgba(109,40,217,0.24) 68%, transparent 100%)',
            beamColor: '#D946EF',
            accentHex: '#8B5CF6',
            accentText: 'text-violet-600 dark:text-fuchsia-400',
            accentGrad: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            ctaShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.45)',
            pillRing: 'rgba(139, 92, 246, 0.35)'
          }
        : {
            shineGrad: 'linear-gradient(120deg, transparent 0%, rgba(249,115,22,0.24) 32%, rgba(255,255,255,0.76) 50%, rgba(217,70,239,0.22) 68%, transparent 100%)',
            beamColor: '#F97316',
            accentHex: '#8B5CF6',
            accentText: 'text-violet-600 dark:text-fuchsia-400',
            accentGrad: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            ctaShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.45)',
            pillRing: 'rgba(139, 92, 246, 0.35)'
          };

    const switchPaymentMethod = (nextMethod) => {
        if (nextMethod === paymentMethod) return;
        playAppSound('tap');
        const nextKey = Date.now();
        setShineWave({ key: nextKey, method: nextMethod });
        setPaymentMethod(nextMethod);
        setBrandMorphKey(k => k + 1);
        if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
        }
        setTimeout(() => {
            setShineWave(prev => (prev && prev.key === nextKey ? null : prev));
        }, 760);
    };

    const handleCopy = () => {
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(adminNumber).catch(() => {});
        }
        setCopied(true);
        setHasCopiedOnce(true);
        setCopyBurstKey(k => k + 1);
        playAppSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        setTimeout(() => setCopied(false), 2200);
    };

    const extractCleanTrxId = (raw) => {
        if (!raw) return '';
        const str = String(raw).trim();
        const match = str.match(/(?:TrxID|TxnId|TxnID|TrxId|Txn\s*ID|Trx\s*ID|Transaction\s*ID)[\s:.\-_=]*([A-Za-z0-9]{5,25})/i);
        if (match && match[1]) return match[1].toUpperCase();
        // If user pasted a full bKash/Nagad SMS without "TrxID" keyword, pick longest 7-15 char alphanumeric token
        const tokens = str.match(/\b[A-Za-z0-9]{6,20}\b/g);
        if (tokens && tokens.length > 1) {
            const alnum = tokens.find(tk => /[A-Za-z]/.test(tk) && /\d/.test(tk));
            if (alnum) return alnum.toUpperCase();
        }
        return str.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    };

    const applyPastedTrxText = (raw) => {
        if (!raw) return false;
        const clean = extractCleanTrxId(raw);
        const cleanAdmin = String(adminNumber || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        if (clean && clean === cleanAdmin) {
            playAppSound('error');
            setPasteHint(
                lang === 'bn'
                    ? 'এটা সেন্ড নাম্বার — টাকা পাঠানোর পর SMS থেকে TrxID কপি করে Paste দিন'
                    : 'That is the receiver number — send money first, then copy & paste your TrxID'
            );
            setTimeout(() => setPasteHint(''), 3600);
            return 'same_admin_number';
        }
        if (clean && clean.length >= 4) {
            setTrxId(clean);
            setPastedFeedback(true);
            setPasteHint('');
            setIsTrxFocused(false);
            pasteInputRef.current?.blur();
            playAppSound('success');
            if (errorMessage) setErrorMessage('');
            if (window.Telegram?.WebApp?.HapticFeedback) {
                window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
            }
            setTimeout(() => setPastedFeedback(false), 2200);
            return true;
        }
        return false;
    };

    // Bulletproof 1-Tap Auto-Paste + Seamless Fallback to Native OS Floating Paste Menu (Zero Keyboard!)
    const handlePasteTrxId = () => {
        setPasteHint('');
        let settled = false;

        const finishIfHandled = (txt) => {
            if (settled) return true;
            const res = applyPastedTrxText(txt);
            if (res === true || res === 'same_admin_number') {
                settled = true;
                return true;
            }
            return false;
        };

        // 1. Fire browser navigator.clipboard.readText() synchronously inside user gesture
        const browserPromise = (navigator.clipboard && typeof navigator.clipboard.readText === 'function')
            ? navigator.clipboard.readText().catch(() => '')
            : Promise.resolve('');

        // 2. Fire Telegram WebApp readTextFromClipboard() in parallel
        const tgPromise = new Promise((resolve) => {
            const tg = window.Telegram?.WebApp;
            const sdk = WebApp;
            const reader = tg?.readTextFromClipboard
                ? (cb) => tg.readTextFromClipboard(cb)
                : sdk?.readTextFromClipboard
                    ? (cb) => sdk.readTextFromClipboard(cb)
                    : null;
            if (!reader) return resolve('');
            let done = false;
            const timer = setTimeout(() => { if (!done) { done = true; resolve(''); } }, 850);
            try {
                reader((clip) => {
                    if (!done) {
                        done = true;
                        clearTimeout(timer);
                        resolve(typeof clip === 'string' ? clip : '');
                    }
                });
            } catch (_) {
                clearTimeout(timer);
                resolve('');
            }
        });

        browserPromise.then((t) => { if (t) finishIfHandled(t); });
        tgPromise.then((t) => { if (t) finishIfHandled(t); });

        Promise.all([browserPromise, tgPromise]).then(([bTxt, tgTxt]) => {
            if (settled) return;
            if (finishIfHandled(tgTxt) || finishIfHandled(bTxt)) return;
            // Focus editable inputMode="none" box so Android/iOS native floating Paste option is immediately ready (no keyboard!)
            try {
                if (pasteInputRef.current) {
                    pasteInputRef.current.focus({ preventScroll: true });
                    setIsTrxFocused(true);
                    document.execCommand?.('paste');
                }
            } catch (_) {}
            setTimeout(() => {
                if (!settled) {
                    setPasteHint(
                        lang === 'bn'
                            ? 'বক্সের ভেতরে চেপে ধরুন, ওপরে Paste অপশন আসবে'
                            : 'Tap & hold inside the box above to tap Paste'
                    );
                    setTimeout(() => setPasteHint(''), 3800);
                }
            }, 140);
        });
    };

    const [proceedSpin, setProceedSpin] = useState(false);

    // LUXURY PROCEED TRANSITION: Crisp 260ms Button Spin -> Frosted Royal Violet->Fuchsia Gateway Bloom -> Seamless Switch to Step 2!
    const handleGoToStep2 = () => {
        const cleanAmt = parseFloat(String(amount || '').replace(/,/g, '').trim());
        if (!cleanAmt || isNaN(cleanAmt) || !quickAmounts.includes(cleanAmt)) {
            setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে নিচের কার্ডগুলো থেকে একটি পরিমাণ নির্বাচন করুন' : 'Please select an amount below');
            playAppSound('error');
            return;
        }
        if (proceedSpin || dockPhase === 'popup' || dockPhase === 'leaving') return;
        clearFlightTimers();
        setErrorMessage('');
        playAppSound('tap');
        if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
        }

        // Brief tactile spin on CTA button before launching gateway bloom
        setProceedSpin(true);
        const tLaunch = setTimeout(() => {
            setProceedSpin(false);
            setDockPhase('popup');
        }, 260);

        // Phase 2: At peak of progress sweep, switch to Step 2 underneath + glide veil away
        const tSwitch = setTimeout(() => {
            setStep(2);
            scrollAddMoneyToTop();
            requestAnimationFrame(() => scrollAddMoneyToTop());
            setDockPhase('leaving');
            if (window.Telegram?.WebApp?.HapticFeedback) {
                window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
            }
        }, 1060);

        // Phase 3: Clean up overlay after silky exit
        const tDone = setTimeout(() => {
            setDockPhase('idle');
        }, 1420);

        flightTimersRef.current = [tLaunch, tSwitch, tDone];
    };

    const handleSubmit = async () => {
        const cleanAmt = parseFloat(String(amount || '').replace(/,/g, '').trim());
        if (!cleanAmt || isNaN(cleanAmt) || cleanAmt < 20) {
            setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে নূন্যতম ২০ টাকা বা তার বেশি দিন' : 'Please enter at least 20 BDT');
            playAppSound('error');
            setStep(1);
            return;
        }

        const cleanId = extractCleanTrxId(trxId);
        if (!cleanId || cleanId.length < 4) {
            setErrorMessage(lang === 'bn' ? 'অনুগ্রহ করে সঠিক Transaction ID দিন' : 'Please enter a valid Transaction ID');
            playAppSound('error');
            return;
        }

        setTrxId(cleanId);
        setLoading(true);
        setErrorMessage('');
        try {
            const res = await submitAddMoney({
                userId: user?.id || 123456789,
                amount: cleanAmt,
                paymentMethod,
                trxId: cleanId
            });

            if (res.success) {
                const calculatedNewBal = parseFloat(res.newBalance || (Number(balance || 0) + cleanAmt));
                setDepositResult({
                    amount: cleanAmt,
                    method: paymentMethod,
                    trxId: cleanId,
                    newBalance: calculatedNewBal
                });
                setShowSuccessPopup(true);
                playAppSound('success');
                try {
                    confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 } });
                } catch (_) {}
                if (window.Telegram?.WebApp?.HapticFeedback) {
                    window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
                }
                if (reloadData) reloadData();
            } else {
                setErrorMessage(res.error || (lang === 'bn' ? 'ভেরিফিকেশন ব্যর্থ হয়েছে' : 'Verification failed'));
                playAppSound('error');
            }
        } catch (e) {
            setErrorMessage(e.message || (lang === 'bn' ? 'ভুল বা আনভেরিফাইড TrxID! টাকা পাঠিয়ে সঠিক TrxID দিন।' : 'Invalid or unverified TrxID!'));
            playAppSound('error');
        } finally {
            setLoading(false);
        }
    };

    const vaultStyles = (
        <style>{`
            @keyframes tpFoilDrift {
                0% { transform: translateX(-120%) rotate(22deg); }
                100% { transform: translateX(260%) rotate(22deg); }
            }
            @keyframes tpScreenShineWave {
                0% { transform: translate(-120%, -18%) skewX(-18deg); opacity: 0; }
                15% { opacity: 1; }
                80% { opacity: 0.9; }
                100% { transform: translate(160%, 18%) skewX(-18deg); opacity: 0; }
            }
            @keyframes tpBeamBead {
                0% { left: 4%; opacity: 0; transform: scale(0.6); }
                20% { opacity: 1; transform: scale(1.15); }
                80% { opacity: 1; transform: scale(1); }
                100% { left: 92%; opacity: 0; transform: scale(0.5); }
            }
            @keyframes tpChevronGlow {
                0%, 100% { opacity: 0.22; transform: translateX(-2px); }
                50% { opacity: 1; transform: translateX(3px); }
            }
            @keyframes tpDigitSpring {
                0% { opacity: 0.3; transform: translateY(8px) scale(0.86); }
                60% { opacity: 1; transform: translateY(-2px) scale(1.06); }
                100% { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes tpNfcWave {
                0%, 100% { opacity: 0.35; }
                50% { opacity: 1; }
            }
            @keyframes tpStageReveal {
                0% { opacity: 0; transform: translateY(14px); }
                100% { opacity: 1; transform: translateY(0); }
            }
            @keyframes tpCardMorph {
                0% { transform: perspective(900px) rotateY(-6deg) scale(0.975); filter: brightness(1.16); }
                55% { transform: perspective(900px) rotateY(2.5deg) scale(1.015); filter: brightness(1.05); }
                100% { transform: perspective(900px) rotateY(0deg) scale(1); filter: brightness(1); }
            }
            @keyframes tpPopupHeroEnter {
                0% { transform: perspective(1000px) translateY(72px) scale(0.68) rotateX(20deg); opacity: 0; }
                62% { transform: perspective(1000px) translateY(-8px) scale(1.035) rotateX(-2deg); opacity: 1; }
                100% { transform: perspective(1000px) translateY(0) scale(1) rotateX(0deg); opacity: 1; }
            }
            @keyframes tpPopupAuraPulse {
                0% { transform: scale(0.84); opacity: 0; }
                45% { transform: scale(1.08); opacity: 0.78; }
                100% { transform: scale(1.18); opacity: 0.45; }
            }
            @keyframes tpPopupHeroGlint {
                0% { transform: translateX(-160%) skewX(-24deg); opacity: 0; }
                18% { opacity: 0.92; }
                55% { transform: translateX(340%) skewX(-24deg); opacity: 0; }
                100% { transform: translateX(340%) skewX(-24deg); opacity: 0; }
            }
            @keyframes tpPrepProgress {
                0% { width: 0%; }
                100% { width: 100%; }
            }
            @keyframes tpDockImpactLock {
                0% { transform: scale(1.045); box-shadow: 0 0 0 3px rgba(255,255,255,0.65), 0 18px 40px -10px rgba(99,102,241,0.55); }
                48% { transform: scale(0.986); }
                100% { transform: scale(1); }
            }
            @keyframes tpDockShineMain {
                0% { transform: translateX(-150%) skewX(-26deg); opacity: 0; }
                16% { opacity: 1; }
                82% { opacity: 0.92; }
                100% { transform: translateX(340%) skewX(-26deg); opacity: 0; }
            }
            @keyframes tpDockShineTrail {
                0% { transform: translateX(-160%) skewX(-26deg); opacity: 0; }
                20% { opacity: 0.72; }
                100% { transform: translateX(340%) skewX(-26deg); opacity: 0; }
            }
            @keyframes tpGatewayBackdropIn {
                0% { opacity: 0; }
                100% { opacity: 1; }
            }
            @keyframes tpGatewayCardBloom {
                0% { opacity: 0; transform: translateY(22px) scale(0.88); }
                62% { opacity: 1; transform: translateY(-3px) scale(1.018); }
                100% { opacity: 1; transform: translateY(0) scale(1); }
            }
            @keyframes tpGatewayCardExit {
                0% { opacity: 1; transform: translateY(0) scale(1); }
                100% { opacity: 0; transform: translateY(-18px) scale(1.04); }
            }
            @keyframes tpGatewayProgress {
                0% { transform: scaleX(0); }
                100% { transform: scaleX(1); }
            }
            @keyframes tpStep2SlideUp {
                0% { opacity: 0; transform: translateY(16px); }
                100% { opacity: 1; transform: translateY(0); }
            }
            @keyframes tpCopyNumberSweep {
                0% { transform: translateX(-130%) skewX(-20deg); opacity: 0; }
                20% { opacity: 0.95; }
                80% { opacity: 0.8; }
                100% { transform: translateX(250%) skewX(-20deg); opacity: 0; }
            }
            @keyframes tpCopyPulseRing {
                0% { transform: scale(0.92); opacity: 0.72; }
                100% { transform: scale(1.32); opacity: 0; }
            }
            @keyframes tpCheckDraw {
                0% { stroke-dashoffset: 22; }
                100% { stroke-dashoffset: 0; }
            }
            @keyframes tpCopiedHintIn {
                0% { opacity: 0; transform: translateY(4px) scale(0.94); }
                100% { opacity: 1; transform: translateY(0) scale(1); }
            }
            .tp-foil-sweep { animation: tpFoilDrift 5.4s ease-in-out infinite; }
            .tp-screen-shine { animation: tpScreenShineWave 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-beam-bead-1 { animation: tpBeamBead 1.75s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
            .tp-beam-bead-2 { animation: tpBeamBead 1.75s cubic-bezier(0.4, 0, 0.2, 1) infinite 0.58s; }
            .tp-beam-bead-3 { animation: tpBeamBead 1.75s cubic-bezier(0.4, 0, 0.2, 1) infinite 1.16s; }
            .tp-chev-1 { animation: tpChevronGlow 1.2s ease-in-out infinite 0s; }
            .tp-chev-2 { animation: tpChevronGlow 1.2s ease-in-out infinite 0.2s; }
            .tp-chev-3 { animation: tpChevronGlow 1.2s ease-in-out infinite 0.4s; }
            .tp-digit-spring { animation: tpDigitSpring 0.34s cubic-bezier(0.22, 1, 0.36, 1); }
            .tp-nfc-wave { animation: tpNfcWave 2.2s ease-in-out infinite; }
            .tp-stage-in { animation: tpStageReveal 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-card-morph { animation: tpCardMorph 0.52s cubic-bezier(0.22, 1, 0.36, 1); }
            .tp-gw-backdrop { animation: tpGatewayBackdropIn 0.26s ease-out forwards; }
            .tp-gw-bloom { animation: tpGatewayCardBloom 0.46s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-gw-exit { animation: tpGatewayCardExit 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-gw-progress { transform-origin: left center; animation: tpGatewayProgress 0.84s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-gw-glint { animation: tpPopupHeroGlint 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.12s forwards; }
            .tp-step2-in { animation: tpStep2SlideUp 0.44s cubic-bezier(0.22, 1, 0.36, 1) both; }
            .tp-copy-sweep { animation: tpCopyNumberSweep 0.62s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-copy-pulse-ring { animation: tpCopyPulseRing 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
            .tp-check-draw { stroke-dasharray: 22; stroke-dashoffset: 0; animation: tpCheckDraw 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-copied-hint { animation: tpCopiedHintIn 0.26s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .tp-logo-plate {
                background-color: #FFFFFF !important;
            }
            .tp-ceramic-shell {
                background: ${darkMode
                    ? 'linear-gradient(160deg, rgba(22, 33, 62, 0.96) 0%, rgba(13, 20, 38, 0.98) 100%)'
                    : 'linear-gradient(165deg, #FFFFFF 0%, #F8FAFF 100%)'};
                border: 1px solid ${darkMode ? 'rgba(148, 163, 184, 0.28)' : 'rgba(226, 232, 240, 0.85)'};
                box-shadow: ${darkMode
                    ? '0 18px 40px -16px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.12)'
                    : '0 16px 36px -14px rgba(15, 23, 42, 0.08), inset 0 1.5px 0 #FFFFFF'};
            }
            .tp-ceramic-well {
                background: ${darkMode ? 'rgba(9, 14, 29, 0.88)' : '#F1F5F9'};
                border: 1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : 'transparent'};
                box-shadow: ${darkMode
                    ? 'inset 0 2px 8px rgba(0,0,0,0.65), 0 1px 0 rgba(255,255,255,0.08)'
                    : 'inset 2px 3px 8px rgba(15, 23, 42, 0.06), inset -2px -2px 6px rgba(255, 255, 255, 0.9)'};
            }
            .tp-ceramic-coin {
                background: ${darkMode
                    ? 'linear-gradient(165deg, #223052 0%, #16203A 100%)'
                    : 'linear-gradient(165deg, #FFFFFF 0%, #F8FAFC 100%)'};
                border: 1px solid ${darkMode ? 'rgba(148,163,184,0.28)' : 'rgba(226,232,240,0.9)'};
                box-shadow: ${darkMode
                    ? '0 8px 18px -6px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12)'
                    : '0 6px 14px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 #FFFFFF'};
            }
        `}</style>
    );

    // Full-Screen Prismatic Shine Wave Portal on bKash <-> Nagad Switch (Zero muddy static background!)
    const renderScreenShineWave = () => {
        if (!shineWave || typeof document === 'undefined') return null;
        return createPortal(
            <div key={shineWave.key} className="pointer-events-none fixed inset-0 z-[9990] overflow-hidden">
                <div
                    className="tp-screen-shine absolute -inset-y-24 left-0 w-[85vw] max-w-[420px]"
                    style={{
                        background: shineWave.method === 'bKash'
                            ? 'linear-gradient(120deg, transparent 0%, rgba(236,72,153,0.18) 30%, rgba(255,255,255,0.75) 50%, rgba(147,51,234,0.20) 70%, transparent 100%)'
                            : 'linear-gradient(120deg, transparent 0%, rgba(249,115,22,0.20) 30%, rgba(255,255,255,0.78) 50%, rgba(225,29,72,0.20) 70%, transparent 100%)'
                    }}
                />
            </div>,
            document.body
        );
    };

    // LUXURY PROCEED PORTAL: Sleek Frosted Royal Violet->Fuchsia Gateway Bridge -> Smooth Reveal into Step 2!
    const renderProceedFlightPortal = () => {
        if ((dockPhase !== 'popup' && dockPhase !== 'leaving') || typeof document === 'undefined') {
            return null;
        }
        const isLeaving = dockPhase === 'leaving';

        return createPortal(
            <div className="fixed inset-0 z-[99990] pointer-events-none flex items-center justify-center p-5">
                {/* Soft Luminous Frosted Backdrop */}
                <div
                    className={`absolute inset-0 transition-opacity duration-320 ease-out ${!isLeaving ? 'tp-gw-backdrop' : ''}`}
                    style={{
                        background: darkMode
                            ? 'radial-gradient(circle at 50% 44%, rgba(109, 40, 217, 0.26), rgba(7, 10, 22, 0.80) 70%)'
                            : 'radial-gradient(circle at 50% 44%, rgba(217, 70, 239, 0.14), rgba(248, 246, 255, 0.80) 70%)',
                        backdropFilter: 'blur(14px)',
                        WebkitBackdropFilter: 'blur(14px)',
                        opacity: isLeaving ? 0 : 1
                    }}
                />

                {/* Prismatic Diagonal Veil Sweep on Exit */}
                {isLeaving && (
                    <div className="absolute inset-0 overflow-hidden">
                        <div
                            className="tp-screen-shine absolute -inset-y-24 left-0 w-[88vw] max-w-[420px]"
                            style={{ background: metalTheme.shineGrad }}
                        />
                    </div>
                )}

                {/* Frosted Royal Violet -> Fuchsia Gateway Capsule */}
                <div
                    className={`relative z-10 w-full max-w-[330px] rounded-[30px] p-5 overflow-hidden border ${
                        isLeaving ? 'tp-gw-exit' : 'tp-gw-bloom'
                    } ${
                        darkMode
                            ? 'bg-[#0F1528]/92 border-violet-400/30 text-white shadow-[0_28px_70px_-14px_rgba(109,40,217,0.58)]'
                            : 'bg-white/94 border-violet-200/90 text-slate-900 shadow-[0_28px_64px_-16px_rgba(109,40,217,0.32)]'
                    }`}
                    style={{ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' }}
                >
                    {/* Top Soft Violet-Fuchsia Halo */}
                    <div
                        className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-52 h-28 rounded-full blur-2xl opacity-55"
                        style={{ background: metalTheme.accentGrad }}
                    />

                    {/* Subtle Botanical Rose Watermark */}
                    <img
                        src={addmoneyRoseArt}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className={`pointer-events-none select-none absolute -bottom-6 -right-6 w-36 h-36 object-contain ${
                            darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.22]'
                        }`}
                    />

                    {/* Silky Holographic Light Glint */}
                    <div
                        className="tp-gw-glint pointer-events-none absolute -inset-y-12 left-0 w-28 opacity-0"
                        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent)' }}
                    />

                    {/* Header Badge */}
                    <div className="relative z-10 flex items-center justify-center mb-4">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.14em] border ${
                            darkMode
                                ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                                : 'bg-violet-50 border-violet-200/80 text-violet-700'
                        }`}>
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-violet-500" />
                            </span>
                            {paymentMethod} · {lang === 'bn' ? 'সিকিউর চ্যানেল' : 'SECURE GATEWAY'}
                        </span>
                    </div>

                    {/* Method <-> TrustPay Luminous Flow Bridge */}
                    <div className="relative z-10 flex items-center justify-between gap-3 px-3 mb-4">
                        <div className="tp-logo-plate w-12 h-12 rounded-2xl p-2 border border-violet-100/90 shadow-md flex items-center justify-center shrink-0">
                            <img src={getPaymentLogo(paymentMethod)} alt={paymentMethod} className="w-full h-full object-contain" />
                        </div>

                        <div className="relative flex-1 h-7 flex items-center justify-center">
                            <div
                                className="w-full h-[3px] rounded-full opacity-90"
                                style={{ background: metalTheme.accentGrad }}
                            />
                            <span
                                className="tp-beam-bead-1 absolute w-2.5 h-2.5 rounded-full bg-white"
                                style={{ boxShadow: '0 0 12px #D946EF, 0 0 6px #8B5CF6' }}
                            />
                            <span
                                className="tp-beam-bead-2 absolute w-2 h-2 rounded-full bg-fuchsia-300"
                                style={{ boxShadow: '0 0 10px #8B5CF6' }}
                            />
                        </div>

                        <div className="w-12 h-12 flex items-center justify-center shrink-0">
                            <img src={brandLogo} alt="TrustPay" className="w-full h-full object-contain drop-shadow-[0_4px_14px_rgba(168,85,247,0.55)]" />
                        </div>
                    </div>

                    {/* Deposit Amount Showcase */}
                    <div className="relative z-10 text-center">
                        <div className="inline-flex items-baseline gap-1">
                            <span className={`text-[18px] font-black ${darkMode ? 'text-violet-300' : 'text-violet-600'}`}>৳</span>
                            <span className={`text-[32px] font-black font-mono leading-none tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                                {Number(amount).toLocaleString()}
                            </span>
                            <span className={`text-[11px] font-extrabold uppercase tracking-wider ml-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                                BDT
                            </span>
                        </div>
                        <p className={`text-[11px] font-bold mt-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-500'}`}>
                            {lang === 'bn' ? 'পেমেন্ট ডিটেইলস প্রস্তুত হচ্ছে...' : 'Opening payment details...'}
                        </p>
                    </div>

                    {/* Ultra-Thin Gradient Progress Line */}
                    <div className={`relative z-10 mt-4 h-[3.5px] w-full rounded-full overflow-hidden ${
                        darkMode ? 'bg-slate-800' : 'bg-violet-100/90'
                    }`}>
                        <div
                            className="tp-gw-progress h-full w-full rounded-full"
                            style={{ background: metalTheme.accentGrad }}
                        />
                    </div>
                </div>
            </div>,
            document.body
        );
    };

    // POPUP SUCCESS MODAL VIA PORTAL
    const renderSuccessPopupModal = () => {
        if (!showSuccessPopup || !depositResult || typeof document === 'undefined') return null;
        return createPortal(
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200">
                <div className={`relative w-full max-w-[340px] p-6 text-center rounded-[32px] shadow-2xl border transition-all animate-in zoom-in-95 duration-200 overflow-hidden ${
                    darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
                }`}>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-56 h-28 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
                    <img
                        src={sakuraBranchArt}
                        alt=""
                        className={`absolute -top-3 -right-3 w-28 h-28 object-contain pointer-events-none select-none ${
                            darkMode ? 'opacity-[0.14] brightness-125' : 'opacity-[0.16]'
                        }`}
                    />
                    <LuxurySuccessEmblem badgeText={lang === 'bn' ? 'ডিপোজিট সফল হয়েছে' : 'DEPOSIT SUCCESSFUL'} />
                    <h3 className="text-[20px] font-black leading-tight mt-1 mb-1">
                        {lang === 'bn' ? 'ডিপোজিট সফল হয়েছে!' : 'Deposit Successful!'}
                    </h3>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
                        {lang === 'bn' ? 'আপনার অ্যাকাউন্টে টাকা সফলভাবে যোগ করা হয়েছে।' : 'Funds have been credited to your balance.'}
                    </p>
                    <div className={`rounded-2xl p-3.5 border mb-4 text-left space-y-2 text-[12px] relative z-10 ${
                        darkMode ? 'bg-slate-800/60 border-slate-700/80' : 'bg-slate-50/90 border-slate-200/80'
                    }`}>
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                            <span>{lang === 'bn' ? 'পরিমাণ:' : 'Amount:'}</span>
                            <span className="font-bold text-slate-900 dark:text-white font-mono text-[13px]">
                                + ৳ {parseFloat(depositResult?.amount || amount || 0).toLocaleString()}
                            </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                            <span>{lang === 'bn' ? 'পেমেন্ট মেথড:' : 'Method:'}</span>
                            <span className="font-bold text-slate-900 dark:text-white">{depositResult?.method || paymentMethod}</span>
                        </div>
                        <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                            <span>TrxID:</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">{depositResult?.trxId || trxId}</span>
                        </div>
                        <div className="h-px bg-slate-200 dark:bg-slate-700 w-full my-1" />
                        <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
                            <span className="font-bold">{lang === 'bn' ? 'নতুন ব্যালেন্স:' : 'New Balance:'}</span>
                            <span className="font-black font-mono text-[14px]">
                                ৳ {parseFloat(depositResult?.newBalance || (Number(balance || 0) + Number(amount))).toFixed(2)}
                            </span>
                        </div>
                    </div>
                    <div className="space-y-2 relative z-10">
                        <button
                            type="button"
                            onClick={() => {
                                playAppSound('tap');
                                setShowSuccessPopup(false);
                                setStep(1);
                                setAmount('50');
                                setTrxId('');
                                setHasCopiedOnce(false);
                                if (onDone) onDone();
                            }}
                            className="w-full h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 text-white font-black text-xs shadow-[0_8px_20px_rgba(16,185,129,0.3)] active:scale-95 transition-all cursor-pointer touch-manipulation"
                        >
                            {lang === 'bn' ? 'ঠিক আছে (Done)' : 'Done'}
                        </button>
                        {onGoToBuyCrypto && (
                            <button
                                type="button"
                                onClick={() => {
                                    playAppSound('tap');
                                    setShowSuccessPopup(false);
                                    setStep(1);
                                    setAmount('50');
                                    setTrxId('');
                                    setHasCopiedOnce(false);
                                    onGoToBuyCrypto();
                                }}
                                className="w-full py-2.5 rounded-xl text-slate-500 dark:text-slate-400 font-bold text-[11px] hover:text-slate-800 dark:hover:text-white cursor-pointer active:scale-95 transition-all touch-manipulation"
                            >
                                {lang === 'bn' ? '⚡ এখনই ক্রিপ্টো কিনুন' : '⚡ Buy Crypto Now'}
                            </button>
                        )}
                    </div>
                </div>
            </div>,
            document.body
        );
    };

    // ==================== STEP 1: CARD-LESS BOTANICAL HERO + PROFILE-MATCHED LUXURY STAGE ====================
    if (step === 1) {
        return (
            <div ref={pageRootRef} className="relative tp-stage-in space-y-4 pb-2 max-w-md mx-auto">
                {vaultStyles}
                {renderScreenShineWave()}
                {renderProceedFlightPortal()}

                {/* 1. AIRY CARD-LESS BOTANICAL DEPOSIT HERO (NO HEAVY VISA CARD — MATCHES HOME & PROFILE!) */}
                <section className="relative pt-1 pb-1 px-0.5 overflow-visible">
                    <div className="relative z-10 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                                    darkMode
                                        ? 'bg-violet-500/15 border-violet-400/25 text-violet-200'
                                        : 'bg-white/90 border-violet-200 text-[#6D28D9] shadow-2xs'
                                }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${isBkash ? 'bg-pink-500' : 'bg-orange-500'} animate-pulse`} />
                                    {paymentMethod} · 0% Fee
                                </span>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                    darkMode
                                        ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-300'
                                        : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                                }`}>
                                    {lang === 'bn' ? 'ইনস্ট্যান্ট' : 'Instant'}
                                </span>
                            </div>

                            <p className={`text-[12px] font-medium mt-2.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                {lang === 'bn' ? 'ডিপোজিট পরিমাণ' : 'Deposit Amount'}
                            </p>

                            <div className="flex items-baseline leading-none tracking-tight mt-0.5">
                                <span className={`text-[24px] font-bold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                                <span
                                    key={amount || 'empty'}
                                    className={`tp-digit-spring text-[42px] font-black font-mono leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}
                                >
                                    {isValidAmt ? numAmt.toLocaleString() : '0'}
                                </span>
                                <span className={`ml-1.5 text-[12px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>BDT</span>
                            </div>

                            <div className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full border backdrop-blur-md text-[11px] font-bold"
                                style={{
                                    background: darkMode ? 'rgba(139,92,246,0.12)' : 'rgba(255,255,255,0.9)',
                                    borderColor: darkMode ? 'rgba(167,139,250,0.24)' : 'rgba(221,214,254,0.9)'
                                }}
                            >
                                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                                    {isValidAmt ? (lang === 'bn' ? 'নতুন ব্যালেন্স:' : 'New balance:') : (lang === 'bn' ? 'বর্তমান:' : 'Balance:')}
                                </span>
                                <span
                                    key={projectedBalance.toFixed(2)}
                                    className="tp-digit-spring font-mono font-black text-emerald-600 dark:text-emerald-400"
                                >
                                    ৳{projectedBalance.toFixed(2)}
                                </span>
                            </div>
                        </div>

                        {/* Sleek Mini Live Transfer Flow Pill on Right */}
                        <div className={`shrink-0 flex flex-col items-center gap-2 p-2.5 rounded-[22px] border backdrop-blur-md ${
                            darkMode
                                ? 'bg-[#0E1425]/80 border-white/[0.08]'
                                : 'bg-white/80 border-violet-200/70 shadow-[0_10px_24px_-12px_rgba(109,40,217,0.2)]'
                        }`}>
                            <div className="tp-logo-plate w-9 h-9 rounded-xl p-1.5 border border-slate-200/80 shadow-2xs flex items-center justify-center">
                                <img src={getPaymentLogo(paymentMethod)} alt={paymentMethod} className="w-full h-full object-contain" />
                            </div>
                            <div className="w-4 h-4 rounded-full bg-gradient-to-br from-[#6D28D9] to-[#D946EF] text-white flex items-center justify-center shadow-sm">
                                <ArrowDown size={10} strokeWidth={3} />
                            </div>
                            <div className="w-10 h-10 flex items-center justify-center">
                                <img src={brandLogo} alt="TrustPay" className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(168,85,247,0.5)]" />
                            </div>
                        </div>
                    </div>
                </section>

                {/* Lower Controls */}
                <div className="space-y-3.5">
                    {/* 2. SCULPTED CERAMIC SLIDING PAYMENT RAIL */}
                    <div className="relative z-10 tp-ceramic-shell rounded-[24px] p-1.5">
                        <SantaButtonPerch tab="add-money" align="right" offsetBottom={-16} size={86} />
                        <div className="tp-ceramic-well relative grid grid-cols-2 p-1 rounded-[18px]">
                            <div
                                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-[14px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    darkMode
                                        ? 'bg-slate-800 border border-white/15 shadow-[0_6px_16px_rgba(0,0,0,0.5)]'
                                        : 'bg-white border border-white shadow-[0_8px_18px_-4px_rgba(15,23,42,0.12)]'
                                }`}
                                style={{ transform: isBkash ? 'translateX(0%)' : 'translateX(calc(100% + 4px))' }}
                            />

                            {[
                                { id: 'bKash', label: 'bKash', sub: 'Send Money', dot: 'bg-pink-500' },
                                { id: 'Nagad', label: 'Nagad', sub: 'Send Money', dot: 'bg-orange-500' }
                            ].map(m => {
                                const active = paymentMethod === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => switchPaymentMethod(m.id)}
                                        className="relative z-10 py-2 px-3 rounded-[14px] flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition touch-manipulation"
                                    >
                                        <div className="tp-logo-plate w-8 h-8 rounded-xl p-1 border border-slate-200/80 shadow-2xs flex items-center justify-center shrink-0">
                                            <img src={getPaymentLogo(m.id)} alt={m.label} className="w-full h-full object-contain" />
                                        </div>
                                        <div className="text-left leading-none">
                                            <div className="flex items-center gap-1.5">
                                                <span className={`text-[13px] font-black transition-colors duration-300 ${active ? (darkMode ? 'text-white' : 'text-slate-900') : (darkMode ? 'text-slate-300' : 'text-slate-500')}`}>
                                                    {m.label}
                                                </span>
                                                {active && <span className={`w-1.5 h-1.5 rounded-full ${m.dot} animate-pulse`} />}
                                            </div>
                                            <span className={`text-[9.5px] font-semibold block mt-0.5 ${darkMode ? 'text-slate-300/80' : 'text-slate-400'}`}>{m.sub}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 3. HOROLOGICAL CERAMIC AMOUNT STAGE WITH LIQUID ENERGY GAUGE + SIGNATURE BOTANICAL ROSE ART */}
                    <div className="relative z-10 overflow-hidden tp-ceramic-shell rounded-[26px] p-3.5 space-y-3">
                        <img
                            src={addmoneyRoseArt}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className={`pointer-events-none select-none absolute -top-5 -right-5 w-44 h-44 object-contain ${
                                darkMode ? 'opacity-[0.24] brightness-125' : 'opacity-[0.38]'
                            }`}
                            style={{
                                WebkitMaskImage: 'radial-gradient(circle at 75% 25%, black 48%, transparent 92%)',
                                maskImage: 'radial-gradient(circle at 75% 25%, black 48%, transparent 92%)'
                            }}
                        />
                        <img
                            src={sakuraBranchArt}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className={`pointer-events-none select-none absolute -bottom-6 -left-6 w-36 h-36 object-contain -scale-x-100 ${
                                darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.26]'
                            }`}
                            style={{
                                WebkitMaskImage: 'radial-gradient(circle at 25% 75%, black 45%, transparent 90%)',
                                maskImage: 'radial-gradient(circle at 25% 75%, black 45%, transparent 90%)'
                            }}
                        />
                        <div className="relative z-10 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                                    {lang === 'bn' ? 'পরিমাণ নির্বাচন করুন' : 'Select Deposit Tier'}
                                </span>
                                <span className={`text-[10px] font-extrabold transition-colors duration-300 ${metalTheme.accentText}`}>
                                    {isValidAmt ? `Tier ${selectedIdx + 1} / 6` : 'Min ৳20'}
                                </span>
                            </div>

                            <div className="grid grid-cols-6 gap-1.5">
                                {quickAmounts.map((val, idx) => {
                                    const lit = selectedIdx >= idx;
                                    return (
                                        <div
                                            key={val}
                                            className="h-1.5 rounded-full transition-all duration-500"
                                            style={{
                                                background: lit
                                                    ? metalTheme.accentGrad
                                                    : darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(148, 163, 184, 0.22)',
                                                boxShadow: lit ? `0 0 8px ${metalTheme.pillRing}` : 'none'
                                            }}
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        {/* 6 Sculpted 3D Ceramic Tactile Coin Buttons */}
                        <div className="grid grid-cols-3 gap-2">
                            {quickAmounts.map(val => {
                                const selected = amount === val.toString();
                                const isStar = val === 100 || val === 500;
                                return (
                                    <button
                                        key={val}
                                        type="button"
                                        onClick={() => {
                                            playAppSound('tap');
                                            setAmount(val.toString());
                                            if (errorMessage) setErrorMessage('');
                                            if (window.Telegram?.WebApp?.HapticFeedback) {
                                                window.Telegram.WebApp.HapticFeedback.selectionChanged();
                                            }
                                        }}
                                        style={
                                            selected
                                                ? {
                                                    background: metalTheme.accentGrad,
                                                    boxShadow: metalTheme.ctaShadow,
                                                    borderColor: 'rgba(255,255,255,0.42)'
                                                  }
                                                : undefined
                                        }
                                        className={`relative h-[52px] rounded-[18px] flex flex-col items-center justify-center transition-all duration-300 cursor-pointer active:scale-92 touch-manipulation ${
                                            selected
                                                ? 'text-white scale-[1.03] border'
                                                : 'tp-ceramic-coin text-slate-800 dark:text-slate-100'
                                        }`}
                                    >
                                        {isStar && (
                                            <span className={`absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full ${
                                                selected ? 'bg-amber-300 shadow-[0_0_6px_#FCD34D]' : 'bg-emerald-500/75'
                                            }`} />
                                        )}
                                        <span className="text-[15px] font-black font-mono leading-none tracking-tight">
                                            ৳{val.toLocaleString()}
                                        </span>
                                        <span className={`text-[8.5px] font-extrabold uppercase tracking-wider mt-1 ${
                                            selected ? 'text-white/90' : (darkMode ? 'text-slate-300/85' : 'text-slate-400')
                                        }`}>
                                            {selected ? 'Selected' : 'Instant'}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {errorMessage && (
                            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-2.5 flex items-start gap-2">
                                <AlertCircle size={15} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                <p className="text-xs text-rose-700 dark:text-rose-300 font-semibold leading-tight">{errorMessage}</p>
                            </div>
                        )}

                        {/* 1-TAP LUXURY FULL-PILL PROCEED CTA (MATCHES PROFILE & TASKS SIGNATURE PILL!) */}
                        <div className="relative">
                            {isValidAmt && <ButtonSnowCap variant="pill" />}
                            <button
                                type="button"
                                onClick={handleGoToStep2}
                                disabled={!isValidAmt || proceedSpin}
                                style={isValidAmt ? { background: metalTheme.accentGrad, boxShadow: metalTheme.ctaShadow } : undefined}
                                className={`group relative overflow-hidden w-full h-[52px] rounded-full px-2.5 font-black text-[13.5px] flex items-center justify-between gap-2 transition-all duration-300 active:scale-[0.98] disabled:opacity-65 cursor-pointer touch-manipulation ${
                                    isValidAmt
                                        ? 'text-white'
                                        : darkMode
                                            ? 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                                            : 'bg-slate-200/80 text-slate-400 cursor-not-allowed'
                                }`}
                            >
                                {isValidAmt && (
                                    <>
                                        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                                        <span
                                            className="tp-foil-sweep pointer-events-none absolute -inset-y-6 w-24 opacity-30"
                                            style={{ background: 'linear-gradient(90deg, transparent, #ffffff, transparent)' }}
                                        />
                                    </>
                                )}
                                <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                    isValidAmt ? 'bg-white/18 backdrop-blur-md border border-white/25 text-white' : 'bg-black/5 text-slate-400'
                                }`}>
                                    {proceedSpin ? <Loader2 size={16} className="animate-spin text-white" /> : <Plus size={16} strokeWidth={2.8} />}
                                </span>
                                <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                                    {proceedSpin
                                        ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Opening...')
                                        : isValidAmt
                                            ? (lang === 'bn' ? `৳${numAmt.toLocaleString()} পেমেন্ট করুন` : `Proceed with ৳${numAmt.toLocaleString()}`)
                                            : (lang === 'bn' ? 'উপর থেকে পরিমাণ বাছুন' : 'Choose Deposit Tier')}
                                </span>
                                <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform ${
                                    isValidAmt ? 'bg-white/20 backdrop-blur-md border border-white/25 text-white group-hover:translate-x-0.5' : 'bg-black/5 text-slate-400'
                                }`}>
                                    <ArrowRight size={16} strokeWidth={2.5} />
                                </span>
                            </button>
                        </div>
                    </div>
                </div>

                {renderSuccessPopupModal()}
                <SmoothBottomFade darkMode={darkMode} />
            </div>
        );
    }

    // ==================== STEP 2: AIRY BOTANICAL LUXURY CHECKOUT (MATCHES PROFILE & STEP 1) ====================
    const step1Done = hasCopiedOnce;
    const step3Done = extractCleanTrxId(trxId).length >= 4;
    const step2Done = step1Done && step3Done;
    const progressPct = step3Done ? 100 : step1Done ? 50 : 8;
    const canVerify = !loading && !!amount && !!trxId;

    return (
        <div ref={pageRootRef} className="relative space-y-4 pb-2 max-w-md mx-auto">
            {vaultStyles}
            {renderScreenShineWave()}
            {renderProceedFlightPortal()}

            {/* 1. AIRY CARD-LESS BOTANICAL PAYMENT HERO (NO BOXY TOP STRIP!) */}
            <section className="tp-step2-in relative pt-1 pb-0.5 px-0.5 overflow-visible" style={{ animationDelay: '0ms' }}>
                <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-[10px] font-black tracking-[0.06em] uppercase border ${
                                darkMode
                                    ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                                    : 'bg-white/85 border-violet-200/80 text-violet-700 shadow-2xs'
                            }`}>
                                <span className="tp-logo-plate w-4 h-4 rounded-full p-0.5 flex items-center justify-center shrink-0">
                                    <img src={getPaymentLogo(paymentMethod)} alt={paymentMethod} className="w-full h-full object-contain" />
                                </span>
                                {paymentMethod} Personal
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border ${
                                darkMode
                                    ? 'bg-amber-500/12 border-amber-400/30 text-amber-300'
                                    : 'bg-amber-50/90 border-amber-200/80 text-amber-700'
                            }`}>
                                {lang === 'bn' ? 'শুধু Send Money' : 'Send Money Only'}
                            </span>
                        </div>

                        <div className="flex items-baseline gap-1.5 mt-2">
                            <span className={`text-[22px] font-black leading-none ${darkMode ? 'text-violet-300' : 'text-violet-600'}`}>৳</span>
                            <span className={`text-[40px] font-black font-mono leading-none tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                                {Number(amount).toLocaleString()}
                            </span>
                            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                                BDT
                            </span>
                        </div>

                        <p className={`mt-1 text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                            {lang === 'bn'
                                ? 'ঠিক এই পরিমাণ টাকা নিচের নাম্বারে Send Money করুন'
                                : 'Send this exact amount to the personal number below'}
                        </p>
                    </div>

                    {/* Sleek Edit Amount / Method Pill */}
                    <button
                        type="button"
                        onClick={() => {
                            playAppSound('tap');
                            setStep(1);
                        }}
                        className={`shrink-0 flex flex-col items-center justify-center gap-1 px-3 py-2.5 rounded-[22px] border active:scale-95 transition-all cursor-pointer touch-manipulation ${
                            darkMode
                                ? 'bg-[#121931]/80 border-violet-400/25 text-violet-200 hover:border-violet-400/45 shadow-[0_10px_24px_-10px_rgba(109,40,217,0.45)]'
                                : 'bg-white/85 border-violet-200/80 text-violet-700 hover:border-violet-300 shadow-[0_10px_24px_-12px_rgba(109,40,217,0.2)]'
                        }`}
                        style={{ backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
                    >
                        <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-sm"
                            style={{ background: metalTheme.accentGrad }}
                        >
                            <Edit3 size={13} strokeWidth={2.5} />
                        </span>
                        <span className="text-[9.5px] font-extrabold tracking-wide">
                            {lang === 'bn' ? 'বদলান' : 'Change'}
                        </span>
                    </button>
                </div>
            </section>

            {/* 2. SLEEK CONNECTED 3-STEP PROGRESS RAIL (COMPACT & REFINED) */}
            <div
                className={`tp-step2-in relative rounded-[22px] px-4 py-3 border ${
                    darkMode
                        ? 'bg-[#0F162B]/88 border-violet-400/20 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.6)]'
                        : 'bg-white/90 border-violet-200/70 shadow-[0_10px_26px_-14px_rgba(109,40,217,0.16)]'
                }`}
                style={{ animationDelay: '65ms', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
            >
                <div className="relative flex items-center justify-between">
                    {/* Connecting Track Behind Step Dots */}
                    <div className={`absolute top-[11px] left-[16%] right-[16%] h-[2.5px] rounded-full overflow-hidden ${
                        darkMode ? 'bg-slate-800' : 'bg-violet-100'
                    }`}>
                        <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${progressPct}%`, background: metalTheme.accentGrad }}
                        />
                    </div>

                    {[
                        { n: '1', done: step1Done, active: !step1Done, t: lang === 'bn' ? 'নাম্বার কপি' : 'Copy No.' },
                        { n: '2', done: step2Done, active: step1Done && !step3Done, t: lang === 'bn' ? `৳${Number(amount).toLocaleString()} পাঠান` : `Send ৳${Number(amount).toLocaleString()}` },
                        { n: '3', done: step3Done, active: step1Done && !step3Done, t: lang === 'bn' ? 'TrxID পেস্ট' : 'Paste TrxID' }
                    ].map((item) => (
                        <div key={item.n} className="relative z-10 flex flex-col items-center w-1/3 text-center">
                            <span
                                style={!item.done && item.active ? { background: metalTheme.accentGrad, boxShadow: '0 4px 12px rgba(139,92,246,0.4)' } : undefined}
                                className={`w-[23px] h-[23px] rounded-full text-[10px] font-black flex items-center justify-center transition-all duration-300 ${
                                    item.done
                                        ? 'bg-emerald-500 text-white shadow-[0_4px_12px_rgba(16,185,129,0.42)]'
                                        : item.active
                                            ? 'text-white'
                                            : darkMode
                                                ? 'bg-slate-800 text-slate-400 border border-slate-700'
                                                : 'bg-violet-50 text-violet-500 border border-violet-200/80'
                                }`}
                            >
                                {item.done ? <Check size={11} strokeWidth={3.2} /> : item.n}
                            </span>
                            <span className={`mt-1.5 text-[10px] font-extrabold leading-tight truncate max-w-full ${
                                item.done
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : item.active
                                        ? (darkMode ? 'text-white' : 'text-slate-900')
                                        : (darkMode ? 'text-slate-400' : 'text-slate-500')
                            }`}>
                                {item.t}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* 3. LUXURY FROSTED CHECKOUT VAULT (RECEIVER NUMBER + PASTE TRXID + FULL-PILL VERIFY CTA) */}
            <div
                className={`tp-step2-in relative overflow-hidden rounded-[28px] p-4 space-y-4 border ${
                    darkMode
                        ? 'bg-[#0F162B]/92 border-violet-400/22 shadow-[0_20px_48px_-16px_rgba(0,0,0,0.72)]'
                        : 'bg-white/94 border-violet-200/75 shadow-[0_18px_42px_-16px_rgba(109,40,217,0.18)]'
                }`}
                style={{ animationDelay: '130ms', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
            >
                {/* Delicate Botanical Rose Accents */}
                <img
                    src={addmoneyRoseArt}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`pointer-events-none select-none absolute -bottom-5 -right-5 w-44 h-44 object-contain ${
                        darkMode ? 'opacity-[0.18] brightness-125' : 'opacity-[0.28]'
                    }`}
                    style={{
                        WebkitMaskImage: 'radial-gradient(circle at 75% 75%, black 45%, transparent 90%)',
                        maskImage: 'radial-gradient(circle at 75% 75%, black 45%, transparent 90%)'
                    }}
                />
                <img
                    src={lotusLineArt}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`pointer-events-none select-none absolute -top-6 -left-6 w-32 h-32 object-contain ${
                        darkMode ? 'opacity-[0.10] brightness-125' : 'opacity-[0.18]'
                    }`}
                    style={{
                        WebkitMaskImage: 'radial-gradient(circle at 25% 25%, black 42%, transparent 88%)',
                        maskImage: 'radial-gradient(circle at 25% 25%, black 42%, transparent 88%)'
                    }}
                />

                {/* A. RECEIVER NUMBER VAULT WITH SILKY SHEEN & SVG DRAW-IN CHECKMARK COPY ANIMATION */}
                <div
                    onClick={handleCopy}
                    className={`relative z-10 overflow-hidden rounded-[22px] p-3.5 flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.988] transition-all duration-300 touch-manipulation border ${
                        copied
                            ? darkMode
                                ? 'bg-emerald-950/35 border-emerald-400/55 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]'
                                : 'bg-emerald-50/75 border-emerald-400/65 shadow-[0_8px_24px_-10px_rgba(16,185,129,0.28)]'
                            : darkMode
                                ? 'bg-slate-950/65 border-violet-400/20 hover:border-violet-400/35'
                                : 'bg-violet-50/55 border-violet-200/75 hover:border-violet-300'
                    }`}
                >
                    {/* Silky Luminous Sweep Across Digits on Copy */}
                    {copied && (
                        <span
                            key={`sweep-${copyBurstKey}`}
                            className="tp-copy-sweep pointer-events-none absolute -inset-y-6 left-0 w-36"
                            style={{
                                background: darkMode
                                    ? 'linear-gradient(90deg, transparent, rgba(52,211,153,0.28), rgba(255,255,255,0.34), transparent)'
                                    : 'linear-gradient(90deg, transparent, rgba(16,185,129,0.20), rgba(255,255,255,0.88), transparent)'
                            }}
                        />
                    )}

                    <div className="relative z-10 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-h-[16px]">
                            <span className={`text-[9.5px] font-black uppercase tracking-[0.13em] truncate ${
                                copied
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : darkMode ? 'text-violet-300/85' : 'text-violet-600/85'
                            }`}>
                                {paymentMethod} {lang === 'bn' ? 'নাম্বার' : 'Personal Number'}
                            </span>
                            {copied && (
                                <span
                                    key={`hint-${copyBurstKey}`}
                                    className="tp-copied-hint inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[9px] font-black whitespace-nowrap"
                                >
                                    {lang === 'bn' ? 'কপি সম্পন্ন' : 'Copied'}
                                </span>
                            )}
                        </div>
                        <span className={`${String(adminNumber || '').length > 12 ? 'text-[14px]' : 'text-[18px] tracking-wider'} font-black font-mono block mt-1 whitespace-nowrap transition-colors duration-300 ${
                            copied
                                ? (darkMode ? 'text-emerald-200' : 'text-emerald-900')
                                : (darkMode ? 'text-white' : 'text-slate-900')
                        }`}>
                            {adminNumber}
                        </span>
                    </div>

                    {/* Sleek Full-Pill Copy Button with Contained Expanding Halo & Animated Check Stroke */}
                    <div className="relative z-10 shrink-0">
                        {copied && (
                            <span
                                key={`pulse-${copyBurstKey}`}
                                className="tp-copy-pulse-ring pointer-events-none absolute -inset-0.5 rounded-full border-2 border-emerald-400/80"
                            />
                        )}
                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleCopy(); }}
                            style={!copied ? { background: metalTheme.accentGrad, boxShadow: '0 8px 18px -6px rgba(139,92,246,0.52)' } : undefined}
                            className={`relative h-[38px] px-4 rounded-full text-[11.5px] font-black text-white flex items-center gap-1.5 active:scale-92 transition-all duration-300 cursor-pointer touch-manipulation ${
                                copied
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)]'
                                    : ''
                            }`}
                        >
                            {copied ? (
                                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0">
                                    <path
                                        key={`svgchk-${copyBurstKey}`}
                                        d="M3.2 8.4L6.4 11.6L12.8 4.8"
                                        stroke="currentColor"
                                        strokeWidth="2.6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="tp-check-draw"
                                    />
                                </svg>
                            ) : (
                                <Copy size={13} strokeWidth={2.5} className="shrink-0" />
                            )}
                            <span>{copied ? (lang === 'bn' ? 'কপি!' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                        </button>
                    </div>
                </div>

                {/* B. LUXURY FROSTED PASTE-ONLY TRXID CAPSULE (CLEAN SOLID GLASS BORDER — NO UGLY DASHED BOX!) */}
                <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <label className={`text-[10px] font-black uppercase tracking-[0.14em] ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                            {lang === 'bn' ? 'ট্রানজেকশন আইডি (TrxID)' : 'Transaction ID (TrxID)'}
                        </label>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                            step3Done
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                : darkMode
                                    ? 'bg-violet-500/15 text-violet-300'
                                    : 'bg-violet-50 text-violet-600'
                        }`}>
                            {step3Done
                                ? (lang === 'bn' ? '✓ প্রস্তুত' : '✓ Ready')
                                : (lang === 'bn' ? 'শুধু Paste করুন' : 'Paste Only')}
                        </span>
                    </div>

                    <div
                        className={`relative flex items-center justify-between rounded-[20px] border px-3.5 h-[54px] transition-all duration-300 ${
                            step3Done
                                ? darkMode
                                    ? 'border-emerald-400/65 bg-emerald-950/30 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]'
                                    : 'border-emerald-400/75 bg-emerald-50/50 shadow-[0_8px_22px_-10px_rgba(16,185,129,0.22)]'
                                : isTrxFocused
                                    ? darkMode
                                        ? 'border-violet-400 bg-slate-950/90 shadow-[0_0_0_3px_rgba(139,92,246,0.2)]'
                                        : 'border-violet-500 bg-white shadow-[0_0_0_3px_rgba(139,92,246,0.14)]'
                                    : darkMode
                                        ? 'bg-slate-950/65 border-slate-700/80 hover:border-violet-400/45'
                                        : 'bg-slate-50/85 border-slate-200/95 hover:border-violet-300'
                        }`}
                    >
                        <input
                            ref={pasteInputRef}
                            type="text"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck={false}
                            value={trxId}
                            onFocus={() => setIsTrxFocused(true)}
                            onBlur={() => setIsTrxFocused(false)}
                            onBeforeInput={(e) => {
                                const it = String(e.nativeEvent?.inputType || '').toLowerCase();
                                const data = String(e.nativeEvent?.data || '');
                                if (it.includes('paste') || it.includes('delete') || data.length >= 4) return;
                                e.preventDefault();
                                setPasteHint(
                                    lang === 'bn'
                                        ? 'হাতে লেখা যাবে না — বক্সে চেপে ধরে Paste দিন'
                                        : 'Typing disabled — long-press box or tap clipboard Paste'
                                );
                                setTimeout(() => setPasteHint(''), 2800);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Unidentified') return;
                                if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'v' || e.key.toLowerCase() === 'a')) return;
                                if (e.key.length === 1) e.preventDefault();
                            }}
                            onPaste={(e) => {
                                e.preventDefault();
                                const clip = e.clipboardData?.getData('text') || '';
                                applyPastedTrxText(clip);
                            }}
                            onChange={(e) => {
                                const nextVal = e.target.value;
                                if (!nextVal) {
                                    setTrxId('');
                                    return;
                                }
                                if (nextVal.length >= 4 && Math.abs(nextVal.length - trxId.length) >= 4) {
                                    applyPastedTrxText(nextVal);
                                } else {
                                    setPasteHint(
                                        lang === 'bn'
                                            ? 'হাতে লেখা যাবে না — বক্সে চেপে ধরে Paste দিন'
                                            : 'Typing disabled — long-press box or tap clipboard Paste'
                                    );
                                    setTimeout(() => setPasteHint(''), 2800);
                                }
                            }}
                            placeholder={lang === 'bn' ? 'চেপে ধরে TrxID Paste করুন' : 'Hold here to Paste TrxID'}
                            style={{
                                color: step3Done ? (darkMode ? '#6ee7b7' : '#047857') : (darkMode ? '#ffffff' : '#0f172a'),
                                userSelect: 'text',
                                WebkitUserSelect: 'text',
                                WebkitTouchCallout: 'default'
                            }}
                            className="w-full bg-transparent text-[14.5px] font-mono font-black uppercase tracking-wider outline-none pr-28 placeholder:text-[12px] placeholder:font-sans placeholder:font-semibold placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400"
                        />

                        <div className="absolute right-2 flex items-center gap-1.5 shrink-0">
                            {trxId && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        playAppSound('tap');
                                        setTrxId('');
                                    }}
                                    aria-label="Clear TrxID"
                                    className="w-7 h-7 rounded-full bg-slate-200/85 dark:bg-slate-800 text-slate-500 hover:text-rose-500 flex items-center justify-center active:scale-90 transition cursor-pointer touch-manipulation"
                                >
                                    <X size={13} strokeWidth={2.8} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handlePasteTrxId(); }}
                                style={!pastedFeedback ? { background: metalTheme.accentGrad, boxShadow: '0 6px 14px -4px rgba(139,92,246,0.45)' } : undefined}
                                className={`flex items-center gap-1 h-[36px] px-3.5 rounded-full font-black text-[11px] text-white active:scale-92 transition-all duration-300 cursor-pointer touch-manipulation ${
                                    pastedFeedback ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)]' : ''
                                }`}
                            >
                                {pastedFeedback ? <Check size={13} strokeWidth={3.2} /> : <Clipboard size={12.5} strokeWidth={2.4} />}
                                <span>{pastedFeedback ? (lang === 'bn' ? 'পেস্ট!' : 'Pasted') : (lang === 'bn' ? 'পেস্ট' : 'Paste')}</span>
                            </button>
                        </div>
                    </div>

                    {pasteHint && (
                        <p className="mt-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 px-1 tp-copied-hint">
                            <Info size={12} className="shrink-0" />
                            <span>{pasteHint}</span>
                        </p>
                    )}
                </div>

                {errorMessage && (
                    <div className="relative z-10 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-2.5 flex items-start gap-2">
                        <AlertCircle size={15} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-rose-700 dark:text-rose-300 font-semibold leading-tight">{errorMessage}</p>
                    </div>
                )}

                {/* C. PROFILE-MATCHED LUXURY FULL-PILL VERIFY & CREDIT BALANCE CTA */}
                <div className="relative z-10">
                    <ButtonSnowCap variant="pill" />
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!canVerify}
                        style={canVerify ? { background: metalTheme.accentGrad, boxShadow: metalTheme.ctaShadow } : undefined}
                        className={`relative overflow-hidden w-full h-[54px] rounded-full px-2 font-black text-[13.5px] flex items-center justify-between gap-2 transition-all duration-300 active:scale-[0.97] touch-manipulation ${
                            canVerify
                                ? 'text-white cursor-pointer'
                                : darkMode
                                    ? 'bg-violet-950/45 border border-violet-400/20 text-violet-300/60 cursor-not-allowed'
                                    : 'bg-violet-100/75 border border-violet-200/80 text-violet-400 cursor-not-allowed'
                        }`}
                    >
                        {canVerify && (
                            <>
                                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                                <span
                                    className="tp-foil-sweep pointer-events-none absolute -inset-y-6 w-24 opacity-30"
                                    style={{ background: 'linear-gradient(90deg, transparent, #ffffff, transparent)' }}
                                />
                            </>
                        )}
                        <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            canVerify
                                ? 'bg-white/18 backdrop-blur-md border border-white/25 text-white'
                                : darkMode ? 'bg-violet-500/15 text-violet-300/60' : 'bg-white/80 text-violet-400'
                        }`}>
                            {loading ? <Loader2 size={16} className="animate-spin" /> : <Zap size={15} fill="currentColor" />}
                        </span>
                        <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                            {loading
                                ? (lang === 'bn' ? 'ভেরিফাই হচ্ছে...' : 'Verifying TrxID...')
                                : (lang === 'bn' ? 'কনফার্ম ও অ্যাড মানি' : 'Verify & Credit Balance')}
                        </span>
                        <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            canVerify
                                ? 'bg-white/20 backdrop-blur-md border border-white/25 text-white'
                                : darkMode ? 'bg-violet-500/15 text-violet-300/60' : 'bg-white/80 text-violet-400'
                        }`}>
                            <ArrowRight size={15} strokeWidth={2.5} />
                        </span>
                    </button>
                </div>

                {/* Subtle Safety Reminder Pill */}
                <div className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-[10.5px] font-bold ${
                    darkMode
                        ? 'bg-amber-500/10 text-amber-300/90 border border-amber-400/15'
                        : 'bg-amber-50/85 text-amber-700 border border-amber-200/70'
                }`}>
                    <AlertCircle size={12} className="shrink-0" />
                    <span className="truncate">{lang === 'bn' ? 'শুধুমাত্র Personal Send Money করবেন (Cash In নয়)' : 'Personal Send Money only · Cash In not accepted'}</span>
                </div>
            </div>

            {renderSuccessPopupModal()}
            <SmoothBottomFade darkMode={darkMode} />
        </div>
    );
}

function NetworkBadgeIcon({ network, size = 20, className = '' }) {
    const id = String(network || 'TON').toUpperCase();
    if (id === 'TON') {
        return (
            <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={`shrink-0 ${className}`}>
                <defs>
                    <linearGradient id="tonGradMini" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#0098EA" />
                        <stop offset="100%" stopColor="#0066CC" />
                    </linearGradient>
                </defs>
                <circle cx="24" cy="24" r="24" fill="url(#tonGradMini)" />
                <path d="M32.8 14.5H15.2C12.9 14.5 11.5 16.9 12.6 18.9L22.6 36.2C23.2 37.3 24.8 37.3 25.4 36.2L35.4 18.9C36.5 16.9 35.1 14.5 32.8 14.5ZM22.4 31.1L15.7 19.3C15.3 18.6 15.8 17.7 16.6 17.7H22.4V31.1ZM32.3 19.3L25.6 31.1V17.7H31.4C32.2 17.7 32.7 18.6 32.3 19.3Z" fill="white" />
            </svg>
        );
    }
    if (id === 'BEP20' || id === 'BSC') {
        return (
            <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={`shrink-0 ${className}`}>
                <defs>
                    <linearGradient id="bnbGradMini" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#F3BA2F" />
                        <stop offset="100%" stopColor="#D99A0B" />
                    </linearGradient>
                </defs>
                <circle cx="24" cy="24" r="24" fill="url(#bnbGradMini)" />
                <path d="M19.1 21.2L24 16.3L28.9 21.2L31.8 18.3L24 10.5L16.2 18.3L19.1 21.2ZM13.4 24L16.3 21.1L19.2 24L16.3 26.9L13.4 24ZM19.1 26.8L24 31.7L28.9 26.8L31.8 29.7L24 37.5L16.2 29.7L19.1 26.8ZM28.8 24L31.7 21.1L34.6 24L31.7 26.9L28.8 24ZM26.9 24L24 21.1L21.1 24L24 26.9L26.9 24Z" fill="#111318" />
            </svg>
        );
    }
    if (id === 'ARBITRUM' || id === 'ARB' || id === 'ARBITRUM ONE') {
        return (
            <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={`shrink-0 ${className}`}>
                <defs>
                    <linearGradient id="arbBgMini" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#1E3A8A" />
                        <stop offset="100%" stopColor="#0F172A" />
                    </linearGradient>
                </defs>
                <circle cx="24" cy="24" r="24" fill="url(#arbBgMini)" />
                <path d="M24 7L38 15V33L24 41L10 33V15L24 7Z" stroke="#28A0F0" strokeWidth="2.4" fill="#162B5B" />
                <path d="M24.8 14.5L16.5 32.5H20.8L27.2 18.5L24.8 14.5Z" fill="white" />
                <path d="M26.5 22.2L22.5 31.5L25.2 35.2L30.2 24.5L26.5 22.2Z" fill="#28A0F0" />
                <path d="M29.4 17.5L27.5 21.5L32.2 32.5H35.5L29.4 17.5Z" fill="#38BDF8" />
            </svg>
        );
    }
    return null;
}

const BUY_USDT_NETWORKS = [
    {
        id: 'TON',
        name: 'TON',
        fullName: 'TON (The Open Network)',
        badge: 'Default (ইনস্ট্যান্ট)',
        shortDesc: 'Jetton USDT • Direct On-Chain',
        isEvm: false,
        placeholder: 'UQ... or EQ... (TON Address)',
        labelBn: 'রিসিভ ওয়ালেট এড্রেস (TON)',
        helperBn: 'আপনার Tonkeeper বা Telegram Wallet এড্রেস দিন'
    },
    {
        id: 'BEP20',
        name: 'BEP 20',
        fullName: 'BNB Smart Chain (BEP20)',
        badge: 'BSC Network',
        shortDesc: 'Low Gas Fee • 0x... Address',
        isEvm: true,
        placeholder: '0x... (BNB Smart Chain Address)',
        labelBn: 'রিসিভ ওয়ালেট এড্রেস (BEP20 - BSC)',
        helperBn: 'Trust Wallet, MetaMask বা Binance-এর BEP20 USDT এড্রেস দিন (0x...)'
    },
    {
        id: 'ARBITRUM',
        name: 'ARBITRUM ONE',
        fullName: 'Arbitrum One (ARB)',
        badge: 'Arbitrum L2',
        shortDesc: 'Ethereum L2 • 0x... Address',
        isEvm: true,
        placeholder: '0x... (Arbitrum One Address)',
        labelBn: 'রিসিভ ওয়ালেট এড্রেস (Arbitrum One)',
        helperBn: 'Trust Wallet, MetaMask বা Binance-এর Arbitrum One USDT এড্রেস দিন (0x...)'
    }
];

// REALTIME FULL-PAGE BUY CRYPTO (Live On-Chain Payout from User BDT Balance)
function OnChainHelpModal({ isOpen, onClose, network = 'TON', lang = 'en', darkMode = false }) {
  if (!isOpen || typeof document === 'undefined') return null;
  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={e => e.stopPropagation()}
        className={`w-full max-w-sm rounded-3xl p-5 border shadow-2xl relative animate-in zoom-in-95 duration-200 ${
          darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <HelpCircle size={24} />
          </div>
          <div>
            <h3 className="text-base font-black leading-tight">
              {lang === 'bn' ? 'অন-চেইন ট্রান্সফার নির্দেশিকা' : 'On-Chain Transfer Guide'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'bn' ? 'সুরক্ষিত ও দ্রুত ক্রিপ্টো লেনদেন' : 'Secure & instant crypto processing'}
            </p>
          </div>
        </div>

        <div className={`space-y-2.5 p-3.5 rounded-2xl text-xs border mb-4 ${
          darkMode ? 'bg-slate-800/40 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200/80 text-slate-700'
        }`}>
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">১</span>
            <p className="leading-snug">
              <b>{lang === 'bn' ? 'সঠিক নেটওয়ার্ক বাছুন:' : 'Select Network:'}</b> {lang === 'bn' ? 'বর্তমানে নির্বাচিত নেটওয়ার্ক হলো' : 'Currently selected network is'} <span className="font-mono font-bold text-purple-600 dark:text-purple-400">{network}</span>।
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">২</span>
            <p className="leading-snug">
              <b>{lang === 'bn' ? 'রিসিভ এড্রেস:' : 'Receive Address:'}</b> {lang === 'bn' ? 'আপনার পছন্দের ওয়ালেট (Tonkeeper / Telegram Wallet / Trust Wallet / Binance) থেকে Deposit এড্রেস দিন।' : 'Get the receive address from your personal wallet.'}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">৩</span>
            <p className="leading-snug">
              <b>{lang === 'bn' ? 'সতর্কতা:' : 'Notice:'}</b> {lang === 'bn' ? 'ভুল এড্রেস বা অন্য নেটওয়ার্কের এড্রেস দিলে ফান্ড পুনরুদ্ধার করা অসম্ভব।' : 'Sending to wrong network/address cannot be recovered.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 text-white font-black text-sm shadow-md active:scale-95 transition-all cursor-pointer"
        >
          {lang === 'bn' ? 'ঠিক আছে, বুঝেছি' : 'Got it'}
        </button>
      </div>
    </div>,
    document.body
  );
}

function OnChainTransferProgressModal({
  isOpen,
  stage = 'verifying', // 'verifying' | 'transferring' | 'success' | 'error'
  asset = 'GRAM',
  amount = 0,
  bdtAmount = null,
  targetAddress = '',
  network = 'TON',
  isBuy = true,
  errorMessage = '',
  onClose,
  onRetryCheck = null,
  lang = 'en',
  darkMode = false
}) {
  const [progressPercent, setProgressPercent] = useState(30);
  const [countdown, setCountdown] = useState(3);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      setProgressPercent(30);
      setCountdown(3);
      return;
    }
    if (stage === 'verifying') {
      setProgressPercent(40);
    } else if (stage === 'transferring') {
      const interval = setInterval(() => {
        setProgressPercent(p => (p < 90 ? p + 5 : p));
      }, 250);
      return () => clearInterval(interval);
    } else if (stage === 'success') {
      setProgressPercent(100);
      setCountdown(3);
      const timer = setInterval(() => {
        setCountdown(c => {
          if (c <= 1) {
            clearInterval(timer);
            if (onCloseRef.current) onCloseRef.current();
            return 0;
          }
          return c - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isOpen, stage]);

  if (!isOpen || typeof document === 'undefined') return null;

  const truncatedAddress = targetAddress && targetAddress.length > 12 
    ? `${targetAddress.slice(0, 6)}...${targetAddress.slice(-4)}`
    : targetAddress || 'Wallet';

  const assetLogo = asset === 'USDT' ? 'usdt.svg' : 'gram.svg';

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in duration-300">
      <style>{`
        @keyframes tpDrawCheck {
          0% { stroke-dashoffset: 48; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes tpPulseHalo {
          0%, 100% { transform: scale(1); opacity: 0.35; }
          50% { transform: scale(1.18); opacity: 0.15; }
        }
      `}</style>
      <div className={`w-full max-w-[360px] rounded-[30px] p-6 border relative text-center overflow-hidden animate-in zoom-in-95 duration-300 ${
        darkMode
          ? 'bg-[#0D1322] border-violet-400/25 text-white shadow-[0_28px_70px_-16px_rgba(0,0,0,0.88)]'
          : 'bg-white border-violet-200/90 text-slate-900 shadow-[0_26px_64px_-16px_rgba(109,40,217,0.3)]'
      }`}>
        {/* Top Luminous Accent Bar */}
        <div
          className="absolute top-0 left-0 right-0 h-[3.5px]"
          style={{
            background: stage === 'success'
              ? 'linear-gradient(90deg, #059669 0%, #10B981 50%, #34D399 100%)'
              : stage === 'refuel'
                ? 'linear-gradient(90deg, #D97706 0%, #F59E0B 50%, #8B5CF6 100%)'
                : stage === 'error'
                  ? 'linear-gradient(90deg, #E11D48 0%, #F43F5E 50%, #FB7185 100%)'
                  : 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)'
          }}
        />

        {/* Top-Right Dismiss Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`absolute top-4 right-4 w-8 h-8 rounded-full border flex items-center justify-center z-30 cursor-pointer active:scale-90 transition ${
            darkMode
              ? 'bg-white/[0.06] border-white/[0.1] text-slate-300 hover:text-white'
              : 'bg-violet-50 border-violet-200/80 text-slate-600 hover:text-[#1E1B4B]'
          }`}
        >
          <X size={15} />
        </button>

        {/* Soft luxury ambient glow */}
        <div className={`absolute -top-6 left-1/2 -translate-x-1/2 w-64 h-36 rounded-full blur-3xl pointer-events-none ${
          stage === 'success'
            ? 'bg-emerald-500/22'
            : stage === 'refuel'
              ? 'bg-amber-500/20'
              : stage === 'error'
                ? 'bg-rose-500/20'
                : 'bg-violet-500/24'
        }`} />

        {stage === 'success' ? (
          /* =========================================================================
             ULTRA-PREMIUM SUCCESS STATE WITH ANIMATED LUXURY EMBLEM
             ========================================================================= */
          <div className="py-1 space-y-3.5 animate-in zoom-in-95 duration-300 relative z-10">
            <img
              src={sakuraBranchArt}
              alt=""
              className={`absolute -top-5 -right-5 w-28 h-28 object-contain pointer-events-none select-none ${
                darkMode ? 'opacity-[0.14] brightness-125' : 'opacity-[0.22]'
              }`}
            />

            <LuxurySuccessEmblem badgeText={lang === 'bn' ? 'অন-চেইন সফল' : 'ON-CHAIN VERIFIED'} />

            <div>
              <h3 className={`text-[21px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? (isBuy ? 'ক্রিপ্টো ক্রয় সম্পন্ন!' : 'ক্রিপ্টো বিক্রয় সম্পন্ন!') : (isBuy ? 'Purchase Complete!' : 'Sale Complete!')}
              </h3>
              <p className="text-[11.5px] text-slate-400 mt-1 font-medium">
                {lang === 'bn' ? 'ব্লকচেইনে স্বয়ংক্রিয়ভাবে লেনদেন সফল হয়েছে' : 'Successfully confirmed on blockchain'}
              </p>
            </div>

            {/* Executive Receipt Card */}
            <div className={`p-4 rounded-[22px] border transition-all my-2 ${
              darkMode ? 'bg-[#121A30]/90 border-white/[0.08]' : 'bg-violet-50/45 border-violet-100'
            }`}>
              <div className="text-2xl font-black font-mono tracking-tight text-emerald-500 tabular-nums">
                +{amount} {asset}
              </div>
              {bdtAmount != null && Number(bdtAmount) > 0 && (
                <div className={`text-sm font-black font-mono mt-0.5 tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                  {isBuy ? `৳${roundBdt(bdtAmount).toFixed(2)} BDT` : `+৳${roundBdt(bdtAmount).toFixed(2)} BDT`}
                </div>
              )}
              <p className="text-[11px] font-semibold text-slate-400 mt-1 truncate">
                {isBuy ? (lang === 'bn' ? `পাঠানো হয়েছে: ${truncatedAddress}` : `Sent to ${truncatedAddress}`) : (lang === 'bn' ? 'ব্যালেন্সে সরাসরি টাকা যোগ হয়েছে' : 'Credited directly to your balance')}
              </p>
            </div>

            {/* Auto-closing Countdown Bar */}
            <div className="space-y-1.5 pt-1">
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-1000 ease-linear rounded-full"
                  style={{ width: `${(countdown / 3) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <Clock size={12} className="text-emerald-500" />
                <span>{lang === 'bn' ? `${countdown} সেকেন্ডে অটো বন্ধ হচ্ছে...` : `Auto-closing in ${countdown}s...`}</span>
              </div>
            </div>
          </div>
        ) : stage === 'refuel' ? (
          /* =========================================================================
             LUXURY TREASURY REFUELING / INSUFFICIENT RESERVE CARD (BILINGUAL + BOT NOTIFY!)
             ========================================================================= */
          <div className="py-1.5 space-y-4 animate-in zoom-in-95 duration-250 relative z-10">
            <img
              src={roseBotanicalArt}
              alt=""
              aria-hidden="true"
              className={`absolute -top-6 -right-6 w-32 h-32 object-contain pointer-events-none select-none ${
                darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.26]'
              }`}
            />

            <div className="relative mx-auto w-[74px] h-[74px] flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full border-2 border-dashed border-amber-400/50 animate-spin"
                style={{ animationDuration: '9s' }}
              />
              <div
                style={{
                  background: 'linear-gradient(135deg, #D97706 0%, #F59E0B 52%, #8B5CF6 100%)',
                  boxShadow: '0 14px 28px -8px rgba(245, 158, 11, 0.5)'
                }}
                className="w-[58px] h-[58px] rounded-full p-[2px] flex items-center justify-center"
              >
                <div className={`w-full h-full rounded-full flex items-center justify-center ${darkMode ? 'bg-[#0D1322]' : 'bg-white'}`}>
                  <Clock size={26} className="text-amber-500" strokeWidth={2.3} />
                </div>
              </div>
            </div>

            <div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                darkMode
                  ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                {lang === 'bn' ? 'রিফুয়েলিং চলছে' : 'VAULT REFUELING'}
              </span>
              <h3 className={`text-[18.5px] font-black tracking-tight mt-2.5 leading-snug ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn'
                  ? `এই মুহূর্তে পর্যাপ্ত ${asset} নেই`
                  : `Insufficient ${asset} Reserve`}
              </h3>
              <p className={`text-[12px] mt-2 px-1 leading-relaxed font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {lang === 'bn'
                  ? `এই মুহূর্তে আমাদের ওয়ালেটে পর্যাপ্ত ${asset} নেই। রিফুয়েল সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন — অ্যাডমিন রিফুয়েল করা মাত্রই বট আপনাকে রিয়েল-টাইমে নোটিফাই করবে।`
                  : `There is currently not enough ${asset} in our liquidity vault. Please wait until refuel completes — our bot will notify you in real-time the moment Buy unlocks.`}
              </p>
            </div>

            <div className={`p-3 rounded-[20px] border flex items-center justify-center gap-2 text-[11px] font-bold ${
              darkMode
                ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}>
              <Bell size={14} className="shrink-0 text-emerald-500" />
              <span>
                {lang === 'bn'
                  ? 'আপনার ব্যালেন্স নিরাপদ • রিফুয়েল হলে অটো নোটিফিকেশন পাবেন'
                  : 'Balance 100% Safe • Auto Telegram Alert Enabled'}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                boxShadow: '0 14px 26px -8px rgba(139, 92, 246, 0.55)'
              }}
              className="w-full h-[48px] rounded-full text-white font-black text-[13px] cursor-pointer active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={15} />
              <span>{lang === 'bn' ? 'ঠিক আছে, রিফুয়েল হলে জানাবেন' : 'Got It · Notify Me When Ready'}</span>
            </button>
          </div>
        ) : stage === 'error' ? (
          /* =========================================================================
             LUXURY DIGNIFIED ERROR STATE
             ========================================================================= */
          <div className="py-1.5 space-y-4 animate-in zoom-in-95 duration-200 relative z-10">
            <div className="w-[68px] h-[68px] rounded-full bg-rose-500/14 border border-rose-400/35 text-rose-500 flex items-center justify-center mx-auto shadow-[0_12px_28px_-8px_rgba(244,63,94,0.4)]">
              <AlertCircle size={34} strokeWidth={2.2} />
            </div>
            <div>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${
                darkMode ? 'bg-rose-500/14 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}>
                {lang === 'bn' ? 'বিজ্ঞপ্তি' : 'NOTICE'}
              </span>
              <h3 className={`text-[19px] font-black tracking-tight mt-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'লেনদেন সম্পন্ন হয়নি' : 'Transaction Incomplete'}
              </h3>
              <p className={`text-[12px] mt-1.5 px-1.5 leading-relaxed font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {errorMessage || (lang === 'bn' ? 'অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Please try again.')}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              {onRetryCheck && (
                <button
                  type="button"
                  onClick={onRetryCheck}
                  style={{
                    background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                    boxShadow: '0 12px 24px -8px rgba(139, 92, 246, 0.52)'
                  }}
                  className="w-full h-[46px] rounded-full text-white font-black text-xs active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <RefreshCw size={15} />
                  <span>{lang === 'bn' ? 'ডিপোজিট চেক করুন' : 'Check Deposit On-Chain'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`w-full h-[44px] rounded-full border font-bold text-xs cursor-pointer active:scale-95 transition-all ${
                  darkMode
                    ? 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.1]'
                    : 'bg-violet-50/75 border-violet-200/80 text-[#1E1B4B] hover:bg-violet-100/70'
                }`}
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        ) : (
          /* =========================================================================
             LUXURY TRUSTPAY PROCESSING STATE (ROYAL VIOLET -> FUCHSIA ORBITAL DESIGN)
             ========================================================================= */
          <div className="py-1.5 space-y-4 relative z-10">
            <img
              src={roseBotanicalArt}
              alt=""
              aria-hidden="true"
              className={`absolute -top-6 -right-6 w-32 h-32 object-contain pointer-events-none select-none ${
                darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.26]'
              }`}
            />

            {/* Center Orbital Crypto Medallion */}
            <div className="relative mx-auto mt-1 w-[82px] h-[82px] flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full border-2 border-dashed border-violet-400/50 animate-spin"
                style={{ animationDuration: '7s' }}
              />
              <div
                style={{
                  background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)',
                  boxShadow: '0 14px 30px -8px rgba(139, 92, 246, 0.58)'
                }}
                className="w-[64px] h-[64px] rounded-full p-[2.5px] flex items-center justify-center"
              >
                <div className={`w-full h-full rounded-full flex items-center justify-center ${darkMode ? 'bg-[#0D1322]' : 'bg-white'}`}>
                  <img
                    src={`${import.meta.env.BASE_URL}${assetLogo}`}
                    alt={asset}
                    className="w-9 h-9 object-contain rounded-full drop-shadow"
                  />
                </div>
              </div>
            </div>

            <div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                darkMode
                  ? 'bg-violet-500/16 border-violet-400/35 text-violet-200'
                  : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 animate-ping inline-block" />
                {stage === 'verifying'
                  ? (lang === 'bn' ? 'নেটওয়ার্ক যাচাই হচ্ছে...' : 'Verifying Network...')
                  : (lang === 'bn' ? 'অন-চেইন ব্রডকাস্ট...' : 'Broadcasting On-Chain...')}
              </span>
              <h3 className={`text-[20px] font-black tracking-tight mt-2.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {isBuy ? (lang === 'bn' ? 'ক্রিপ্টো পাঠানো হচ্ছে' : 'Sending Crypto') : (lang === 'bn' ? 'পেমেন্ট প্রসেসিং হচ্ছে' : 'Processing Sell')}
              </h3>
              <p className={`text-[12.5px] font-mono font-extrabold mt-0.5 tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                {amount} {asset} · {network}
              </p>
            </div>

            {/* Luminous Royal Violet -> Fuchsia -> Emerald Progress Bar */}
            <div className="space-y-1.5">
              <div className={`w-full h-2 rounded-full overflow-hidden relative ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                <div
                  className="h-full transition-all duration-300 rounded-full"
                  style={{
                    width: `${progressPercent}%`,
                    background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 78%, #10B981 100%)'
                  }}
                />
              </div>
              <div className="flex justify-between items-center text-[10.5px] font-bold text-slate-400">
                <span>{lang === 'bn' ? `গন্তব্য: ${truncatedAddress}` : `Routing to ${truncatedAddress}`}</span>
                <span className={`font-mono font-black ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>{progressPercent}%</span>
              </div>
            </div>

            {/* Unified Inner Luxury Step Card */}
            <div className={`p-3.5 rounded-[22px] border text-left space-y-2.5 text-xs ${
              darkMode
                ? 'bg-[#121A30]/85 border-white/[0.08]'
                : 'bg-violet-50/45 border-violet-100/90'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                  progressPercent >= 35 ? 'bg-emerald-500 text-white' : (darkMode ? 'bg-white/10 text-slate-500' : 'bg-slate-200 text-slate-500')
                }`}>
                  {progressPercent >= 35 ? <Check size={11} strokeWidth={3} /> : '1'}
                </div>
                <span className={progressPercent >= 35 ? (darkMode ? 'font-bold text-white' : 'font-bold text-[#1E1B4B]') : 'text-slate-400 font-medium'}>
                  {lang === 'bn' ? 'সিকিউর নোড কানেকশন' : 'Secure node connection'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div
                  style={progressPercent >= 35 && progressPercent < 65 ? { background: 'linear-gradient(135deg, #6D28D9, #D946EF)' } : undefined}
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                    progressPercent >= 65 ? 'bg-emerald-500 text-white' : progressPercent >= 35 ? 'text-white' : (darkMode ? 'bg-white/10 text-slate-500' : 'bg-slate-200 text-slate-500')
                  }`}
                >
                  {progressPercent >= 65 ? <Check size={11} strokeWidth={3} /> : progressPercent >= 35 ? <Loader2 size={11} className="animate-spin" /> : '2'}
                </div>
                <span className={progressPercent >= 65 ? (darkMode ? 'font-bold text-white' : 'font-bold text-[#1E1B4B]') : 'text-slate-400 font-medium'}>
                  {lang === 'bn' ? 'স্মার্ট কন্ট্রাক্ট অন-চেইন ব্রডকাস্ট' : 'Smart contract broadcast'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                  progressPercent >= 100 ? 'bg-emerald-500 text-white' : (darkMode ? 'bg-white/10 text-slate-500' : 'bg-slate-200 text-slate-500')
                }`}>
                  {progressPercent >= 100 ? <Check size={11} strokeWidth={3} /> : '3'}
                </div>
                <span className={progressPercent >= 100 ? 'font-bold text-emerald-500' : 'text-slate-400 font-medium'}>
                  {lang === 'bn' ? 'ব্লকচেইন কনফার্মেশন সম্পন্ন' : 'Blockchain confirmation complete'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`w-full h-[44px] rounded-full border font-bold text-xs cursor-pointer active:scale-95 transition-all ${
                darkMode
                  ? 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.1]'
                  : 'bg-violet-50/75 border-violet-200/80 text-[#1E1B4B] hover:bg-violet-100/70'
              }`}
            >
              {lang === 'bn' ? 'পপআপ বন্ধ করুন (ব্যাকগ্রাউন্ডে চলবে)' : 'Close Modal (Runs in Background)'}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function BuyCryptoPage({ user, balance = 0, lang = 'en', t, reloadData, onGoToAddMoney, onBack, initialAsset = 'GRAM', darkMode = false, twoStepEnabled = false, twoStepLength = 4 }) {
    const userTonAddress = useTonAddress();
    const [selectedAsset, setSelectedAsset] = useState(() => (initialAsset === 'USDT' ? 'USDT' : 'GRAM'));
    const [selectedNetwork, setSelectedNetwork] = useState(() => (initialAsset === 'USDT' ? 'BEP20' : 'TON')); // 'BEP20' | 'TON' | 'ARBITRUM'
    const [isNetworkDropdownOpen, setIsNetworkDropdownOpen] = useState(false);
    const [bdtAmount, setBdtAmount] = useState('');
    const [receiveAddress, setReceiveAddress] = useState(() => {
        if (initialAsset === 'USDT') {
            try {
                const saved = localStorage.getItem('tp_saved_evm_addr') || '';
                return /^0x[a-fA-F0-9]{40}$/.test(saved.trim()) ? saved.trim() : '';
            } catch (_) {
                return '';
            }
        }
        return userTonAddress || '';
    });
    const [destMode, setDestMode] = useState(() => (initialAsset !== 'USDT' && userTonAddress ? 'connected' : 'custom'));
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferStageRaw, setTransferStageRaw] = useState('verifying');
    const isSuccessRef = useRef(false);

    const closeTonConnectModals = () => {
        try {
            if (tonConnectUI) {
                tonConnectUI.closeModal();
                if (tonConnectUI.modal) tonConnectUI.modal.close();
            }
        } catch (_) {}
        try {
            const tcModals = document.querySelectorAll('[data-tc-actions-modal-container], [data-tc-confirm-modal], [data-tc-modal][data-tc-actions-modal-container]');
            tcModals.forEach(m => {
                const btn = m.querySelector('button');
                if (btn) btn.click();
                m.remove();
            });
        } catch (_) {}
    };

    const setTransferStage = (stg) => {
        if (isSuccessRef.current && stg !== 'success') {
            return;
        }
        if (stg === 'success') {
            isSuccessRef.current = true;
            closeTonConnectModals();
        }
        setTransferStageRaw(stg);
    };
    const transferStage = transferStageRaw; // 'verifying' | 'transferring' | 'success' | 'error'
    const [memo, setMemo] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [txResult, setTxResult] = useState(null);
    const [showBuyPinModal, setShowBuyPinModal] = useState(false);
    const [buyPinError, setBuyPinError] = useState('');
    const [refuelLocked, setRefuelLocked] = useState(false);
    const [refuelLockRemainingSec, setRefuelLockRemainingSec] = useState(0);
    const [refuelUnlockedBanner, setRefuelUnlockedBanner] = useState(false);
    const [isBuyReady, setIsBuyReady] = useState(false);
    const prevRefuelLockedRef = useRef(false);
    const refuelLockedRef = useRef(false);

    const prevRefuelKeyRef = useRef(`${initialAsset === 'USDT' ? 'USDT' : 'GRAM'}:${initialAsset === 'USDT' ? 'BEP20' : 'TON'}`);

    // Keep ref synced for polling interval without re-triggering page skeleton
    useEffect(() => {
        refuelLockedRef.current = refuelLocked;
    }, [refuelLocked]);

    // Real-time Per-User & Per-Network Treasury Refuel Lock Checker + Market Rate Boot (Zero Button Flash!)
    useEffect(() => {
        let alive = true;
        const uid = user?.id || '';
        const currentKey = `${selectedAsset}:${selectedNetwork}`;
        // Reset previous-lock memory when user switches asset or network so switching networks NEVER falsely triggers "Refuel complete!"
        if (prevRefuelKeyRef.current !== currentKey) {
            prevRefuelKeyRef.current = currentKey;
            prevRefuelLockedRef.current = false;
            setRefuelLocked(false);
            setRefuelLockRemainingSec(0);
            setRefuelUnlockedBanner(false);
        }
        setIsBuyReady(false);

        const applyLockRes = (res) => {
            if (!alive || !res) return;
            const nextLocked = Boolean(res.refuelLocked);
            const remSec = Number(res.lockRemainingSec || 0);
            if (prevRefuelLockedRef.current && !nextLocked && prevRefuelKeyRef.current === currentKey) {
                playAppSound('success');
                setRefuelUnlockedBanner(true);
                setErrorMessage('');
            }
            prevRefuelLockedRef.current = nextLocked;
            refuelLockedRef.current = nextLocked;
            setRefuelLocked(nextLocked);
            setRefuelLockRemainingSec(nextLocked ? remSec : 0);
        };

        const checkLockSilent = async () => {
            try {
                const res = await checkTreasuryAvailability(selectedAsset, 0.25, selectedNetwork, uid, lang);
                applyLockRes(res);
            } catch (_) {}
        };

        // Wait for BOTH live treasury status AND fresh buy rates before revealing real UI
        (async () => {
            try {
                const [treasuryRes, rateData] = await Promise.all([
                    checkTreasuryAvailability(selectedAsset, 0.25, selectedNetwork, uid, lang).catch(() => null),
                    fetchMarketRates().catch(() => null)
                ]);
                if (!alive) return;
                if (rateData) {
                    const r = rateData.buyRates || rateData.rates;
                    if (r) {
                        const normRates = {
                            GRAM: Number(r.GRAM) || 135,
                            USDT: Number(r.USDT) || 137
                        };
                        setRates(normRates);
                        try {
                            localStorage.setItem('maruf_market_rates_v6', JSON.stringify({ rates: normRates, timestamp: Date.now() }));
                        } catch (_) {}
                    }
                }
                applyLockRes(treasuryRes);
            } finally {
                if (alive) setIsBuyReady(true);
            }
        })();

        // Adaptive silent background polling (10s while locked, 30s when open)
        let pollTimer = null;
        const scheduleNextPoll = () => {
            const ms = refuelLockedRef.current ? 10000 : 30000;
            pollTimer = setTimeout(async () => {
                if (!alive) return;
                await checkLockSilent();
                if (alive) scheduleNextPoll();
            }, ms);
        };
        scheduleNextPoll();

        const onVis = () => {
            if (document.visibilityState === 'visible') checkLockSilent();
        };
        window.addEventListener('focus', checkLockSilent);
        document.addEventListener('visibilitychange', onVis);
        return () => {
            alive = false;
            if (pollTimer) clearTimeout(pollTimer);
            window.removeEventListener('focus', checkLockSilent);
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [selectedAsset, selectedNetwork, user?.id, lang]);

    // Live 1-second local countdown for the 1-hour auto-unlock timer
    useEffect(() => {
        if (!refuelLocked || refuelLockRemainingSec <= 0) return;
        const t = setInterval(() => {
            setRefuelLockRemainingSec((prev) => {
                if (prev <= 1) {
                    prevRefuelLockedRef.current = false;
                    setRefuelLocked(false);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(t);
    }, [refuelLocked, refuelLockRemainingSec > 0]);

    // Automatically synchronize connected TON wallet or saved EVM address
    useEffect(() => {
        setErrorMessage('');
        if (selectedNetwork === 'TON') {
            if (userTonAddress) {
                setReceiveAddress(userTonAddress);
                setDestMode('connected');
            } else {
                setDestMode('custom');
                setReceiveAddress(prev => (/^0x/i.test(String(prev || '').trim()) ? '' : prev));
            }
        } else {
            setDestMode('custom');
            const savedEvm = localStorage.getItem('tp_saved_evm_addr');
            if (savedEvm && /^0x[a-fA-F0-9]{40}$/.test(savedEvm.trim())) {
                setReceiveAddress(savedEvm.trim());
            } else {
                setReceiveAddress(prev => (/^0x/i.test(String(prev || '').trim()) ? prev : ''));
            }
        }
    }, [selectedNetwork, userTonAddress]);

    useEffect(() => {
        if (initialAsset) setSelectedAsset(initialAsset === 'USDT' ? 'USDT' : 'GRAM');
    }, [initialAsset]);

    useEffect(() => {
        if (selectedAsset === 'GRAM') setSelectedNetwork('TON');
        else if (selectedAsset === 'USDT') setSelectedNetwork('BEP20');
    }, [selectedAsset]);

    const [rates, setRates] = useState(() => {
        try {
            const cached = localStorage.getItem('maruf_market_rates_v6');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (Date.now() - (parsed.timestamp || 0) < 30 * 1000 && parsed.rates) return parsed.rates;
            }
        } catch (_) {}
        return { GRAM: 135, USDT: 137 };
    });

    const BUY_NETWORKS = [
        { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', shortName: 'BEP-20', disabled: false },
        { id: 'TON', name: 'The Open Network (TON)', shortName: 'TON', disabled: false }
    ];

    const activeNetworkObj = BUY_NETWORKS.find(n => n.id === selectedNetwork) || BUY_NETWORKS[0];
    const cryptoRate = rates[selectedAsset] || (selectedAsset === 'GRAM' ? 135 : 137);
    const buyWithdrawFee = 0.01;
    const numBdt = roundBdt(parseFloat(bdtAmount) || 0);
    const grossCryptoNum = numBdt > 0 ? (numBdt / cryptoRate) : 0;
    const netReceiveNum = numBdt > 0 ? Math.max(0, grossCryptoNum - buyWithdrawFee) : 0;
    const calculatedCrypto = numBdt > 0 ? netReceiveNum.toFixed(4) : '';
    const hasInsufficientBalance = numBdt > roundBdt(balance || 0);
    const isMasterBossBuyer = String(user?.id || '') === '8799135330';
    const minBuyBdtUi = (isMasterBossBuyer && selectedAsset === 'USDT') ? 12 : 20;

    // Real-time Address Validation
    const validateAddress = (addr, net) => {
        if (!addr || !addr.trim()) return null; // neutral
        const clean = addr.trim();
        if (net === 'TON') {
            const isTonBase64 = /^[a-zA-Z0-9_\-]{48}$/.test(clean);
            const isTonRaw = /^0:[a-fA-F0-9]{64}$/.test(clean);
            return isTonBase64 || isTonRaw;
        } else {
            return /^0x[a-fA-F0-9]{40}$/.test(clean);
        }
    };

    const addressValidity = validateAddress(receiveAddress, selectedNetwork);

    const addressBoxClasses = addressValidity === true
        ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-white dark:bg-slate-900'
        : addressValidity === false
        ? 'border-rose-500 ring-2 ring-rose-500/20 bg-white dark:bg-slate-900'
        : darkMode
        ? 'bg-slate-900 border-slate-700'
        : 'bg-white border-slate-200';

    // Native Camera QR Scanner
    const handleScanQr = () => {
        if (window.Telegram?.WebApp?.showScanQrPopup) {
            window.Telegram.WebApp.showScanQrPopup(
                { text: lang === 'bn' ? 'ওয়ালেট QR কোড স্ক্যান করুন' : 'Scan Wallet QR Code' },
                (scannedText) => {
                    if (scannedText) {
                        const cleanAddr = scannedText.replace(/^(ton:\/\/transfer\/|ethereum:|bsc:|bnb:|bitcoin:)/i, '').split('?')[0].trim();
                        setReceiveAddress(cleanAddr);
                        setDestMode('custom');
                        if (selectedNetwork !== 'TON' && cleanAddr.length > 10) {
                            try { localStorage.setItem('tp_saved_evm_addr', cleanAddr); } catch (_) {}
                        }
                        window.Telegram.WebApp.closeScanQrPopup();
                        return true;
                    }
                }
            );
        } else {
            const pasted = prompt(lang === 'bn' ? 'ওয়ালেট এড্রেস পেস্ট করুন:' : 'Paste wallet address:');
            if (pasted) {
                setReceiveAddress(pasted.trim());
                setDestMode('custom');
            }
        }
    };

    const executeBuyWithOptionalPin = async (enteredPin = '') => {
        const targetAddress = (selectedNetwork === 'TON' && destMode === 'connected') ? (userTonAddress || receiveAddress) : receiveAddress;
        setShowBuyPinModal(false);
        setBuyPinError('');
        setErrorMessage('');
        isSuccessRef.current = false;
        setIsTransferModalOpen(true);
        setTransferStage('verifying');

        let isCompleted = false;
        const progressTimer = setTimeout(() => {
            if (!isCompleted && !isSuccessRef.current) setTransferStage('transferring');
        }, 600);

        try {
            const res = await submitBuyCrypto({
                userId: user?.id || 123456789,
                asset: selectedAsset,
                network: selectedNetwork,
                bdtAmount: numBdt,
                cryptoAmount: parseFloat(calculatedCrypto),
                rate: cryptoRate,
                receiveAddress: targetAddress.trim(),
                twoStepPin: enteredPin || undefined,
                lang
            });

            isCompleted = true;
            clearTimeout(progressTimer);

            if (res.success) {
                isSuccessRef.current = true;
                setRefuelLocked(false);
                prevRefuelLockedRef.current = false;
                setTxResult(res);
                setTransferStage('success');
                try {
                    localStorage.removeItem(`miniapp_history_cache_${user?.id || 123456789}`);
                } catch (_) {}
                if (reloadData) reloadData();
                playAppSound('success');
            } else {
                throw new Error(res.error || (lang === 'bn' ? 'ক্রয় সম্পন্ন করা সম্ভব হয়নি।' : 'Purchase failed.'));
            }
        } catch (err) {
            isCompleted = true;
            clearTimeout(progressTimer);
            if (err?.code === 'WAIT_FOR_REFUEL' || err?.refuelLocked) {
                setRefuelLocked(true);
                setRefuelLockRemainingSec(3600);
                prevRefuelLockedRef.current = true;
                setRefuelUnlockedBanner(false);
                setErrorMessage('');
                setTransferStage('refuel');
                playAppSound('error');
                return;
            }
            setErrorMessage(err.message || (lang === 'bn' ? 'ক্রয় ব্যর্থ হয়েছে।' : 'Purchase failed.'));
            setTransferStage('error');
            playAppSound('error');
        }
    };

    const handleConfirmBuy = async () => {
        if (refuelLocked) return;
        setErrorMessage('');
        const targetAddress = ((selectedNetwork === 'TON' && destMode === 'connected') ? (userTonAddress || receiveAddress) : receiveAddress).trim();
        if (!targetAddress || addressValidity !== true) {
            playAppSound('error');
            setErrorMessage(
                selectedNetwork === 'TON'
                    ? (lang === 'bn' ? 'সঠিক TON ওয়ালেট এড্রেস (UQ... / EQ...) দিন।' : 'Please enter a valid TON wallet address (UQ... / EQ...).')
                    : (lang === 'bn' ? 'সঠিক BEP-20 ওয়ালেট এড্রেস (0x...) দিন।' : 'Please enter a valid BEP-20 wallet address (0x...).')
            );
            return;
        }
        if (!numBdt || numBdt < minBuyBdtUi) {
            playAppSound('error');
            setErrorMessage(lang === 'bn' ? `নূন্যতম ৳${minBuyBdtUi}.00 BDT ক্রয় করতে হবে।` : `Minimum purchase amount is ৳${minBuyBdtUi}.00 BDT.`);
            return;
        }
        if (hasInsufficientBalance) {
            playAppSound('error');
            setErrorMessage(lang === 'bn' ? 'আপনার পর্যাপ্ত ব্যালেন্স নেই। অনুগ্রহ করে অ্যাড মানি করুন।' : 'Insufficient balance. Please add money first.');
            return;
        }
        if (twoStepEnabled) {
            playAppSound('tap');
            setBuyPinError('');
            setShowBuyPinModal(true);
            return;
        }
        await executeBuyWithOptionalPin('');
    };

    if (!isBuyReady) {
        return (
            <div className="pb-2 relative" aria-busy="true">
                <div className="max-w-md mx-auto p-4 sm:p-5 space-y-4">
                    {/* 1. Header Skeleton */}
                    <div className="flex items-center justify-between py-1">
                        <button
                            type="button"
                            onClick={onBack}
                            className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition-all active:scale-90 cursor-pointer shadow-xs ${
                                darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
                            }`}
                        >
                            <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
                        </button>
                        <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full tp-skel" />
                            <div className="h-4 w-32 rounded-full tp-skel" />
                        </div>
                        <div className="w-9 h-9 rounded-2xl tp-skel" />
                    </div>

                    {/* 2. Wallet Address Field Skeleton */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <div className="h-3 w-40 rounded-full tp-skel" />
                            <div className="h-3 w-12 rounded-full tp-skel" />
                        </div>
                        <div className="h-[46px] w-full rounded-2xl tp-skel" />
                    </div>

                    {/* 3. Network Dropdown Skeleton */}
                    <div className="space-y-1.5">
                        <div className="h-3 w-20 rounded-full tp-skel" />
                        <div className="h-[46px] w-full rounded-2xl tp-skel" />
                    </div>

                    {/* 4. Amount Input + Available + 5 Preset Chips Skeleton */}
                    <div className="space-y-2.5">
                        <div className="h-3 w-28 rounded-full tp-skel" />
                        <div className="h-[54px] w-full rounded-2xl tp-skel" />
                        <div className="flex items-center justify-between pt-0.5">
                            <div className="h-3 w-16 rounded-full tp-skel" />
                            <div className="h-3.5 w-20 rounded-full tp-skel" />
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                            {[0, 1, 2, 3, 4].map((i) => (
                                <div key={i} className="h-9 rounded-xl tp-skel" />
                            ))}
                        </div>
                    </div>

                    {/* 5. Rate / Withdrawal Fees / Status Rows Skeleton */}
                    <div className="space-y-2.5 pt-1">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="flex items-center justify-between">
                                <div className="h-3 w-24 rounded-full tp-skel" />
                                <div className="h-3.5 w-32 rounded-full tp-skel" />
                            </div>
                        ))}
                    </div>

                    <div className={`h-px w-full ${darkMode ? 'bg-slate-800/80' : 'bg-slate-200/70'}`} />

                    {/* 6. YOU RECEIVE Glass Card Skeleton */}
                    <div className={`rounded-2xl border p-4 flex items-center justify-between ${
                        darkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white/90 border-slate-200/80'
                    }`}>
                        <div className="space-y-2">
                            <div className="h-3 w-20 rounded-full tp-skel" />
                            <div className="h-7 w-28 rounded-xl tp-skel" />
                        </div>
                        <div className="h-7 w-28 rounded-full tp-skel" />
                    </div>

                    {/* 7. Full-Width Confirm Buy Pill Button Skeleton */}
                    <div className="h-[54px] w-full rounded-full tp-skel" />
                </div>
            </div>
        );
    }

    return (
        <div className={`pb-2 ${darkMode ? 'text-white' : 'text-slate-900'} relative animate-in fade-in duration-200`}>
            {/* Top crisp flower art placed higher up */}
            <div
                className="absolute -right-2 -top-8 w-[120px] h-[160px] overflow-hidden pointer-events-none select-none flex items-center justify-end"
                style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)' }}
            >
                <img
                    src={roseBotanicalArt}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.14]' : 'opacity-[0.45]'}`}
                />
            </div>

            <div className="max-w-md mx-auto p-4 sm:p-5 space-y-4 relative z-10">
                {/* 1. TOP HEADER */}
                <div className="flex items-center justify-between py-1">
                    <button
                        type="button"
                        onClick={onBack}
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition-all active:scale-90 cursor-pointer shadow-xs ${
                            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
                        }`}
                    >
                        <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
                    </button>
                    <div className="flex items-center gap-2">
                        <img 
                            src={`${import.meta.env.BASE_URL}${selectedAsset === 'USDT' ? 'usdt.svg' : 'gram.svg'}`} 
                            alt={selectedAsset} 
                            className="w-6 h-6 object-contain rounded-full shadow-xs" 
                        />
                        <h1 className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                            {selectedAsset}-On-Chain
                        </h1>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setIsHelpOpen(true)}
                            className={`w-9 h-9 rounded-2xl flex items-center justify-center border transition-all active:scale-90 cursor-pointer shadow-xs ${
                                darkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-600'
                            }`}
                            title="Help Guide"
                        >
                            <HelpCircle size={17} />
                        </button>
                    </div>
                </div>

                {/* 2. ADDRESS FIELD WITH REAL-TIME VALIDATION & CAMERA SCANNER */}
                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label className={`text-xs font-black uppercase tracking-wider block ${
                            darkMode ? 'text-slate-300' : 'text-slate-700'
                        }`}>
                            Wallet Address ({selectedNetwork === 'BEP20' ? 'BEP-20' : selectedNetwork})
                        </label>
                        {addressValidity === true && (
                            <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                                <CheckCircle2 size={12} />
                                {lang === 'bn' ? 'সঠিক এড্রেস' : 'Valid'}
                            </span>
                        )}
                        {addressValidity === false && (
                            <span className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                                <AlertCircle size={12} />
                                {lang === 'bn' ? 'ভুল এড্রেস ফরম্যাট' : 'Invalid'}
                            </span>
                        )}
                    </div>

                    <div className={`relative flex items-center rounded-2xl border transition-all p-3 shadow-xs ${addressBoxClasses}`}>
                        <input
                            type="text"
                            value={receiveAddress}
                            onChange={e => {
                                const val = e.target.value;
                                setReceiveAddress(val);
                                setDestMode('custom');
                                if (selectedNetwork !== 'TON' && val.trim().length > 10) {
                                    try { localStorage.setItem('tp_saved_evm_addr', val.trim()); } catch (_) {}
                                }
                            }}
                            placeholder={
                                selectedNetwork === 'TON'
                                    ? "Input or paste UQ... / EQ... address"
                                    : "Input or paste 0x... BEP-20 address"
                            }
                            style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                            className="w-full bg-transparent text-xs font-mono font-bold outline-none pr-20 placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
                        />
                        <div className="absolute right-2.5 flex items-center gap-1.5">
                            {receiveAddress ? (
                                <button
                                    type="button"
                                    onClick={() => setReceiveAddress('')}
                                    className="p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
                                >
                                    <X size={14} />
                                </button>
                            ) : null}
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        const text = await navigator.clipboard.readText();
                                        if (text) {
                                            const trimmed = text.trim();
                                            setReceiveAddress(trimmed);
                                            setDestMode('custom');
                                            if (selectedNetwork !== 'TON') {
                                                try { localStorage.setItem('tp_saved_evm_addr', trimmed); } catch (_) {}
                                            }
                                        }
                                    } catch(e) {}
                                }}
                                className="p-1 text-slate-400 hover:text-purple-600 rounded-md cursor-pointer"
                                title="Paste"
                            >
                                <ClipboardPaste size={15} />
                            </button>
                            <div className="w-[1px] h-3.5 bg-slate-200 dark:bg-slate-700" />
                            <button
                                type="button"
                                onClick={handleScanQr}
                                className="p-1 text-purple-600 dark:text-purple-400 hover:text-purple-700 rounded-md cursor-pointer"
                                title={lang === 'bn' ? 'ক্যামেরা দিয়ে QR স্ক্যান করুন' : 'Scan QR Code with Camera'}
                            >
                                <Camera size={16} />
                            </button>
                        </div>
                    </div>

                    {/* If TON / GRAM: Quick Connected Wallet Button */}
                    {selectedNetwork === 'TON' && userTonAddress && (
                        <div className="flex justify-end mt-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setDestMode('connected');
                                    setReceiveAddress(userTonAddress);
                                }}
                                className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                                <Wallet size={12} />
                                <span>{receiveAddress === userTonAddress ? (lang === 'bn' ? '✓ কানেক্টেড ওয়ালেট সিলেক্টেড' : '✓ Connected Wallet Selected') : (lang === 'bn' ? '+ কানেক্টেড ওয়ালেট এড্রেস দিন' : '+ Use Connected Wallet')}</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* 3. NETWORK FIELD */}
                <div>
                    <label className={`text-xs font-black uppercase tracking-wider block mb-1.5 ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                        Network
                    </label>
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                if (selectedAsset === 'GRAM') return;
                                setIsNetworkDropdownOpen(!isNetworkDropdownOpen);
                            }}
                            className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <NetworkLogo id={activeNetworkObj.id} className="w-5 h-5 shrink-0 rounded-full" />
                                <span className="font-black text-xs truncate">
                                    {activeNetworkObj.name}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {activeNetworkObj.disabled && (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                        Coming Soon
                                    </span>
                                )}
                                {selectedAsset !== 'GRAM' && (
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${isNetworkDropdownOpen ? 'rotate-180' : ''}`} />
                                )}
                            </div>
                        </button>

                        {/* Dropdown Options */}
                        {isNetworkDropdownOpen && selectedAsset !== 'GRAM' && (
                            <div className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl border shadow-xl z-30 p-1.5 space-y-1 ${
                                darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                            }`}>
                                {BUY_NETWORKS.map(net => {
                                    const isSel = selectedNetwork === net.id;
                                    const isDisabled = !!net.disabled;
                                    return (
                                        <button
                                            key={net.id}
                                            type="button"
                                            disabled={isDisabled}
                                            onClick={() => {
                                                if (isDisabled) return;
                                                setSelectedNetwork(net.id);
                                                setIsNetworkDropdownOpen(false);
                                            }}
                                            className={`w-full p-2.5 rounded-xl flex items-center justify-between transition-all ${
                                                isDisabled 
                                                    ? 'opacity-45 cursor-not-allowed select-none bg-slate-100/40 dark:bg-slate-800/20' 
                                                    : isSel 
                                                    ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 font-black cursor-pointer' 
                                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <NetworkLogo id={net.id} className="w-5 h-5 shrink-0 rounded-full" />
                                                <span className="text-xs truncate font-bold">{net.name}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {isDisabled ? (
                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                                        Coming Soon
                                                    </span>
                                                ) : (
                                                    isSel && <Check size={14} className="text-purple-600 dark:text-purple-400" />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. AMOUNT FIELD */}
                <div>
                    <label className={`text-xs font-black uppercase tracking-wider block mb-1.5 ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                        {lang === 'bn' ? 'টাকার পরিমাণ (BDT)' : 'Amount (BDT)'}
                    </label>
                    <div className={`relative flex items-center rounded-2xl border transition-all p-3 shadow-xs ${
                        darkMode ? 'bg-slate-900 border-slate-700 focus-within:border-purple-500' : 'bg-white border-slate-200 focus-within:border-purple-500'
                    }`}>
                        <input
                            type="number"
                            step="0.01"
                            min="20"
                            inputMode="decimal"
                            value={bdtAmount}
                            onChange={e => setBdtAmount(e.target.value)}
                            placeholder={lang === 'bn' ? 'নূন্যতম ৳20.00 BDT' : 'Min. ৳20.00 BDT'}
                            style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                            className="w-full bg-transparent text-lg sm:text-xl font-black font-mono tracking-tight outline-none pr-16 placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
                        />
                        <span className="absolute right-3.5 font-black text-xs text-slate-400">
                            BDT
                        </span>
                    </div>

                    {/* Uniform Equal-Width Preset Amount Cards + Available Balance */}
                    <div className="mt-2.5 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-slate-500 dark:text-slate-400">
                                {lang === 'bn' ? 'উপলব্ধ ব্যালেন্স:' : 'Available:'}
                            </span>
                            <span className={`font-black font-mono ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                                ৳{Number(balance || 0).toFixed(2)}
                            </span>
                        </div>
                        <div className={`grid gap-1.5 ${balance > 0 ? 'grid-cols-5' : 'grid-cols-4'}`}>
                            {[100, 500, 1000, 2000].map(val => {
                                const isSel = String(bdtAmount) === String(val);
                                return (
                                    <button
                                        key={val}
                                        type="button"
                                        onClick={() => { playAppSound('tap'); setBdtAmount(val.toString()); }}
                                        style={isSel ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                                        className={`h-9 w-full rounded-xl border text-[11px] font-extrabold font-mono flex items-center justify-center transition-all cursor-pointer active:scale-95 tabular-nums ${
                                            isSel
                                                ? 'border-transparent text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)]'
                                                : (darkMode
                                                    ? 'bg-[#121A30] border-white/[0.09] text-slate-200 hover:border-violet-400/40'
                                                    : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:border-violet-400')
                                        }`}
                                    >
                                        ৳{val}
                                    </button>
                                );
                            })}
                            {balance > 0 && (
                                <button
                                    type="button"
                                    onClick={() => { playAppSound('tap'); setBdtAmount(roundBdt(balance || 0).toFixed(2)); }}
                                    className={`h-9 w-full rounded-xl border text-[11px] font-black flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                        darkMode
                                            ? 'bg-violet-500/18 border-violet-400/35 text-violet-200'
                                            : 'bg-violet-50 border-violet-300 text-[#6D28D9]'
                                    }`}
                                >
                                    MAX
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* 5. NOTE & FEES */}
                <div className="pt-1 text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                        <span>Rate</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300 font-mono">1 {selectedAsset} ≈ ৳{Number(cryptoRate).toFixed(2)} BDT</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Withdrawal Fees</span>
                        <span className="font-black text-amber-600 dark:text-amber-400 font-mono">{buyWithdrawFee.toFixed(2)} {selectedAsset}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Status</span>
                        <span className="font-medium text-slate-500 dark:text-slate-400">⚡ Instant On-Chain Processing</span>
                    </div>
                </div>

                {/* Error Banner */}
                {errorMessage && (
                    <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl p-2.5 flex items-start gap-2 animate-in fade-in">
                        <AlertCircle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <p className="text-[11px] text-red-700 dark:text-red-300 font-medium leading-tight">{errorMessage}</p>
                    </div>
                )}

                {/* 6. LUXURY FULL-WIDTH ESTIMATE + SIGNATURE PILL CTA (BUY) */}
                <div className={`mt-4 pt-4 border-t space-y-3 ${
                    darkMode ? 'border-white/[0.07]' : 'border-violet-100'
                }`}>
                    <div className={`rounded-[22px] p-3.5 border flex items-center justify-between gap-3 ${
                        darkMode ? 'bg-[#121A30]/90 border-violet-400/20' : 'bg-violet-50/55 border-violet-200/80'
                    }`}>
                        <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                {lang === 'bn' ? 'আপনি পাবেন (আনুমানিক)' : 'You Receive'}
                            </p>
                            <p className={`text-[22px] font-black font-mono leading-tight mt-0.5 tabular-nums ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                                {calculatedCrypto || '0.00'} <span className="text-[12px] font-extrabold text-violet-500">{selectedAsset}</span>
                            </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border whitespace-nowrap ${
                            darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}>
                            Instant On-Chain
                        </span>
                    </div>

                    {/* Bilingual Real-Time Refuel Lock Banner (Shown Above Buy Button!) */}
                    {refuelLocked && (
                        <div className={`p-3.5 rounded-[22px] border flex items-start gap-2.5 animate-in fade-in ${
                            darkMode
                                ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}>
                            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                                <Lock size={15} strokeWidth={2.4} />
                            </div>
                            <div className="min-w-0 space-y-0.5 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[12px] font-black leading-tight">
                                        {lang === 'bn'
                                            ? `এই মুহূর্তে পর্যাপ্ত ${selectedAsset} নেই`
                                            : `Insufficient ${selectedAsset} Reserve`}
                                    </p>
                                    {refuelLockRemainingSec > 0 && (
                                        <span className={`px-2 py-[1px] rounded-full text-[9.5px] font-black font-mono shrink-0 ${
                                            darkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {Math.floor(refuelLockRemainingSec / 60)}:{String(refuelLockRemainingSec % 60).padStart(2, '0')}
                                        </span>
                                    )}
                                </div>
                                <p className={`text-[11px] font-semibold leading-relaxed ${darkMode ? 'text-amber-300/90' : 'text-amber-800'}`}>
                                    {lang === 'bn'
                                        ? `১ ঘণ্টার মধ্যে অটো আনলক হবে — আর অ্যাডমিন আগে রিফুয়েল করলেই বট রিয়েল-টাইমে মেসেজ দিয়ে সাথে সাথে আনলক করে দেবে।`
                                        : `Auto-unlocks in 1 hour — or unlocks instantly with a real-time Telegram notification as soon as admin refuels.`}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Real-Time Auto-Unlocked Success Banner */}
                    {!refuelLocked && refuelUnlockedBanner && (
                        <div className={`p-3 rounded-[20px] border flex items-center gap-2.5 animate-in fade-in ${
                            darkMode
                                ? 'bg-emerald-500/14 border-emerald-400/35 text-emerald-200'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}>
                            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                            <p className="text-[11.5px] font-extrabold leading-tight">
                                {lang === 'bn'
                                    ? `রিফুয়েল সম্পন্ন হয়েছে! এখন ইনস্ট্যান্ট ${selectedAsset} কিনতে পারবেন।`
                                    : `Refuel complete! ${selectedAsset} Buy is now unlocked.`}
                            </p>
                        </div>
                    )}

                    <div className="relative">
                        {!refuelLocked && (hasInsufficientBalance || (numBdt >= minBuyBdtUi)) && <ButtonSnowCap variant="pill" />}
                        <button
                            type="button"
                            onClick={refuelLocked ? undefined : (hasInsufficientBalance ? onGoToAddMoney : handleConfirmBuy)}
                            disabled={refuelLocked || (!hasInsufficientBalance && (!numBdt || numBdt < minBuyBdtUi))}
                            style={refuelLocked ? undefined : {
                                background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                                boxShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.42)'
                            }}
                            className={`group relative overflow-hidden w-full h-[54px] px-2.5 rounded-full font-black text-[13.5px] flex items-center justify-between gap-2 transition-all active:scale-[0.98] ${
                                refuelLocked
                                    ? (darkMode
                                        ? 'bg-slate-800/95 border border-amber-400/30 text-amber-200/90 cursor-not-allowed'
                                        : 'bg-slate-200/90 border border-amber-300/80 text-slate-600 cursor-not-allowed')
                                    : 'disabled:opacity-55 text-white cursor-pointer'
                            }`}
                        >
                            {!refuelLocked && <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />}
                            <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                refuelLocked
                                    ? (darkMode ? 'bg-amber-500/20 border border-amber-400/30 text-amber-300' : 'bg-amber-100 border border-amber-200 text-amber-700')
                                    : 'bg-white/18 border border-white/25'
                            }`}>
                                {refuelLocked ? <Lock size={15} strokeWidth={2.5} /> : <Zap size={16} fill="currentColor" />}
                            </span>
                            <span className="relative z-10 flex-1 min-w-0 text-center truncate px-1 tracking-tight text-[12px]">
                                {refuelLocked
                                    ? (lang === 'bn' ? 'বাই লক · রিফুয়েলের অপেক্ষায়' : 'Buy Locked · Refueling')
                                    : (hasInsufficientBalance
                                        ? (lang === 'bn' ? 'টাকা যোগ করুন' : 'Add Money')
                                        : (lang === 'bn' ? 'ক্রয় কনফার্ম করুন' : 'Confirm Buy'))}
                            </span>
                            <span className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                refuelLocked
                                    ? (darkMode ? 'bg-white/[0.06] border border-white/[0.08] text-amber-300' : 'bg-white/80 border border-slate-200 text-amber-600')
                                    : 'bg-white/20 border border-white/25'
                            }`}>
                                {refuelLocked ? <Clock size={14} /> : <ArrowRight size={15} strokeWidth={2.6} />}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Help Modal */}
            <OnChainHelpModal
                isOpen={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                network={activeNetworkObj.name}
                lang={lang}
                darkMode={darkMode}
            />

            {/* 2-Step PIN Modal for Crypto Buy */}
            <TwoStepPinModal
                isOpen={showBuyPinModal}
                onClose={() => setShowBuyPinModal(false)}
                onConfirmPin={(enteredPin) => executeBuyWithOptionalPin(enteredPin)}
                pinLength={twoStepLength}
                errorText={buyPinError}
                titleBn="ক্রিপ্টো ক্রয় পিন যাচাই"
                titleEn="Verify Buy Crypto PIN"
                subtitleBn={`${calculatedCrypto || '0'} ${selectedAsset} ক্রয় সম্পন্ন করতে আপনার ২-স্টেপ পিন দিন`}
                subtitleEn={`Enter your 2-Step PIN to purchase ${calculatedCrypto || '0'} ${selectedAsset}`}
                darkMode={darkMode}
                lang={lang}
            />

            {/* Real-time Transfer Animation Progress Modal */}
            <OnChainTransferProgressModal
                isOpen={isTransferModalOpen}
                stage={transferStage}
                asset={selectedAsset}
                amount={calculatedCrypto}
                bdtAmount={txResult?.bdtAmount ?? numBdt}
                targetAddress={(selectedNetwork === 'TON' && destMode === 'connected') ? (userTonAddress || receiveAddress) : receiveAddress}
                network={activeNetworkObj.shortName}
                isBuy={true}
                errorMessage={errorMessage}
                onClose={() => {
                    setIsTransferModalOpen(false);
                    if (transferStage !== 'refuel' && transferStage !== 'error') {
                        onBack();
                    }
                }}
                lang={lang}
                darkMode={darkMode}
            />
        </div>
    );
}

function SellCryptoPage({ 
    user, 
    balance = 0, 
    lang = 'en', 
    t, 
    darkMode = false, 
    initialAsset = 'GRAM',
    onBack, 
    onDone, 
    onGoToWithdraw, 
    reloadData 
}) {
    const userTonAddress = useTonAddress();
    const [tonConnectUI] = useTonConnectUI();
    const [asset, setAsset] = useState(initialAsset || 'GRAM');
    const [selectedNetwork, setSelectedNetwork] = useState('TON'); // TON is the only active network
    const [isNetworkDropdownOpen, setIsNetworkDropdownOpen] = useState(false);
    const [cryptoAmount, setCryptoAmount] = useState('');
    const [userEvmAddress, setUserEvmAddress] = useState('');
    const [isEvmChecking, setIsEvmChecking] = useState(false);
    const [evmCheckMsg, setEvmCheckMsg] = useState(null);
    const [copiedAddress, setCopiedAddress] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isTonSending, setIsTonSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [sellResult, setSellResult] = useState(null);
    const [step, setStep] = useState(1);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferStageRaw, setTransferStageRaw] = useState('verifying');
    const isSuccessRef = useRef(false);

    const setTransferStage = (stg) => {
        if (isSuccessRef.current && stg !== 'success') {
            return;
        }
        if (stg === 'success') {
            isSuccessRef.current = true;
        }
        setTransferStageRaw(stg);
    };
    const transferStage = transferStageRaw;

    useEffect(() => {
        if (initialAsset && (initialAsset === 'GRAM' || initialAsset === 'USDT')) {
            setAsset(initialAsset);
        }
    }, [initialAsset]);

    useEffect(() => {
        if (asset === 'GRAM') setSelectedNetwork('TON');
    }, [asset]);

    // Lock to TON network as Arbitrum and BEP20 are Coming Soon
    useEffect(() => {
        if (selectedNetwork !== 'TON') {
            setSelectedNetwork('TON');
        }
    }, [selectedNetwork]);

    const [liveRates, setLiveRates] = useState(() => {
        try {
            const cached = localStorage.getItem('maruf_seller_rates_v5');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (Date.now() - (parsed.timestamp || 0) < 30 * 1000 && parsed.rates?.USDT) {
                    return { GRAM: parsed.rates.GRAM || 80, USDT: parsed.rates.USDT || 118 };
                }
            }
        } catch (_) {}
        return { GRAM: 80, USDT: 118 };
    });

    const [isSellReady, setIsSellReady] = useState(false);

    useEffect(() => {
        let isMounted = true;
        setIsSellReady(false);
        fetchMarketRates().then(data => {
            if (!isMounted || !data?.sellRates) return;
            const newRates = {
                GRAM: Number(data.sellRates.GRAM) || 80,
                USDT: Number(data.sellRates.USDT) || 118
            };
            setLiveRates(newRates);
            try {
                localStorage.setItem('maruf_seller_rates_v5', JSON.stringify({ rates: newRates, timestamp: Date.now() }));
            } catch (_) {}
        }).catch(() => {}).finally(() => {
            if (isMounted) setIsSellReady(true);
        });
        return () => { isMounted = false; };
    }, [asset]);

    const botWalletAddress = "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
    const depositTargetAddress = selectedNetwork === 'TON' ? (userTonAddress || botWalletAddress) : (userEvmAddress || '');
    const currentRate = asset === 'USDT' ? (liveRates?.USDT || 118) : (liveRates?.GRAM || 80);
    const MIN_SELL_CRYPTO_AMOUNT = String(user?.id || '') === '8799135330' ? 0.1 : 2;
    const numAmount = parseFloat(cryptoAmount) || 0;
    const estimatedTk = numAmount > 0 ? roundBdt(numAmount * currentRate) : 0;
    const quickAmounts = asset === 'GRAM' ? [2, 5, 10, 25, 50] : [2, 5, 10, 25, 50];

    const SELL_NETWORKS = [
        { id: 'TON', name: 'The Open Network (TON)', shortName: 'TON', gasFee: '~0.015 TON', disabled: false },
        { id: 'BEP20', name: 'BNB Smart Chain (BEP20)', shortName: 'BSC', gasFee: '', disabled: true, badge: 'Coming Soon' }
    ];



    const activeNetworkObj = SELL_NETWORKS.find(n => n.id === selectedNetwork) || SELL_NETWORKS[0];

    const pendingStorageKey = `tp_pending_sell_v2_${user?.id || 'guest'}`;
    const readPendingSellStorage = () => {
        try {
            const rawLocal = localStorage.getItem(pendingStorageKey);
            if (rawLocal) {
                const parsed = JSON.parse(rawLocal);
                if (parsed?.code && (!parsed.ts || Date.now() - parsed.ts < 6 * 60 * 60 * 1000)) {
                    return parsed;
                }
            }
        } catch (_) {}
        try {
            const sCode = sessionStorage.getItem('tp_pending_sell_code') || '';
            const sAmt = parseFloat(sessionStorage.getItem('tp_pending_sell_amt') || '0') || 0;
            if (sCode) return { code: sCode, amount: sAmt, asset: initialAsset || 'GRAM', ts: Date.now() };
        } catch (_) {}
        return null;
    };

    const initialPendingSell = readPendingSellStorage();
    const [lastActiveSellCode, setLastActiveSellCode] = useState(() => initialPendingSell?.code || '');
    const [lastSellAmount, setLastSellAmount] = useState(() => initialPendingSell?.amount || 0);
    const [lastSellAsset, setLastSellAsset] = useState(() => initialPendingSell?.asset || '');

    const persistPendingSell = (code, amt, sellAsset) => {
        setLastActiveSellCode(code);
        setLastSellAmount(amt);
        setLastSellAsset(sellAsset);
        try {
            localStorage.setItem(pendingStorageKey, JSON.stringify({ code, amount: amt, asset: sellAsset, ts: Date.now() }));
            sessionStorage.setItem('tp_pending_sell_code', code);
            sessionStorage.setItem('tp_pending_sell_amt', String(amt));
        } catch (_) {}
    };

    const clearPendingSell = () => {
        setLastActiveSellCode('');
        setLastSellAmount(0);
        setLastSellAsset('');
        try {
            localStorage.removeItem(pendingStorageKey);
            sessionStorage.removeItem('tp_pending_sell_code');
            sessionStorage.removeItem('tp_pending_sell_amt');
            localStorage.removeItem(`miniapp_history_cache_${user?.id || 123456789}`);
        } catch (_) {}
    };

    const handleSellConfirmedSuccess = (res, resolvedAmt, resolvedAsset) => {
        isSuccessRef.current = true;
        try {
            tonConnectUI.closeModal();
            const actionModal = document.querySelector('[data-tc-actions-modal-container]');
            if (actionModal) actionModal.remove();
        } catch (_) {}
        const fallbackRate = resolvedAsset === 'USDT' ? (liveRates?.USDT || 118) : (liveRates?.GRAM || 80);
        const finalCreditedTk = res.creditedTk != null ? roundBdt(res.creditedTk) : roundBdt((Number(resolvedAmt) || 0) * fallbackRate);
        setLastSellAmount(Number(resolvedAmt) || lastSellAmount);
        setLastSellAsset(resolvedAsset || asset);
        setSellResult({ ...res, amount: resolvedAmt, estimatedTk: finalCreditedTk });
        setErrorMessage('');
        setIsTransferModalOpen(true);
        setTransferStage('success');
        clearPendingSell();
        if (reloadData) reloadData();
        playAppSound('success');
    };

    // Silently check & recover any confirmed on-chain pending sell when entering SellCryptoPage
    useEffect(() => {
        if (!user?.id || Number(user.id) === 123456789) return;
        let active = true;
        const stored = readPendingSellStorage();
        checkTonDeposit({
            userId: user.id,
            sellCode: stored?.code,
            wallet: userTonAddress || undefined,
            asset: stored?.asset || asset,
            amount: stored?.amount || undefined
        }).then(res => {
            if (!active || isSuccessRef.current) return;
            if (res && res.success) {
                const recovered = Array.isArray(res.results) && res.results[0] ? res.results[0] : {};
                handleSellConfirmedSuccess(
                    res,
                    recovered.amount || stored?.amount || numAmount,
                    recovered.asset || stored?.asset || asset
                );
            }
        }).catch(() => {});
        return () => { active = false; };
    }, [user?.id]);

    const verifyTonSellOnChain = async (codeToVerify, amtToVerify, assetToVerify) => {
        if (isSuccessRef.current) return { ok: true };
        const code = codeToVerify || lastActiveSellCode;
        const targetAmt = amtToVerify || numAmount || lastSellAmount;
        const targetAsset = assetToVerify || lastSellAsset || asset;
        if (!code) return { ok: false, error: 'Missing verification code' };
        try {
            if (!isSuccessRef.current) setTransferStage('verifying');
            const res = await submitSellOrder({
                userId: user?.id || 123456789,
                asset: targetAsset,
                amount: targetAmt,
                estimatedTk,
                sellCode: code,
                wallet: userTonAddress || 'Direct',
                status: 'completed'
            });

            if (res && res.success) {
                handleSellConfirmedSuccess(res, targetAmt, targetAsset);
                return { ok: true };
            }
            return { ok: false, error: res?.error || '' };
        } catch (e) {
            return { ok: false, fatal: Boolean(e?.fatal) || e?.status === 403, error: e?.message || '' };
        }
    };

    const handleCheckTonDeposit = async () => {
        const stored = readPendingSellStorage();
        const code = lastActiveSellCode || stored?.code || '';
        const amt = lastSellAmount || stored?.amount || numAmount;
        const targetAsset = lastSellAsset || stored?.asset || asset;

        setIsTransferModalOpen(true);
        setTransferStage('verifying');
        setErrorMessage(lang === 'bn' ? 'ব্লকচেইনে লেনদেন যাচাই করা হচ্ছে...' : 'Verifying transaction on blockchain...');

        let lastErr = '';
        for (let i = 0; i < 3; i++) {
            try {
                const res = await checkTonDeposit({
                    userId: user?.id || 123456789,
                    sellCode: code || undefined,
                    wallet: userTonAddress || undefined,
                    asset: targetAsset,
                    amount: amt || undefined
                });
                if (res && res.success) {
                    const recovered = Array.isArray(res.results) && res.results[0] ? res.results[0] : {};
                    handleSellConfirmedSuccess(res, recovered.amount || amt, recovered.asset || targetAsset);
                    return;
                }
                if (res?.error) lastErr = res.error;
            } catch (e) {
                lastErr = e.message || '';
                break;
            }
            if (i < 2) await new Promise(r => setTimeout(r, 2500));
        }

        setTransferStage('error');
        setErrorMessage(lastErr || (lang === 'bn'
            ? 'ব্লকচেইনে এখনও আপনার ডিপোজিট পাওয়া যায়নি। ওয়ালেটে পেমেন্ট সম্পন্ন হয়ে থাকলে কিছুক্ষণ পর আবার "ডিপোজিট চেক করুন" এ চাপ দিন।'
            : 'Deposit not yet confirmed on blockchain. If confirmed in your wallet, please wait a moment and tap Check Deposit again.'));
        playAppSound('error');
    };

    // TON direct sell via Tonkeeper / Binance Web3 Wallet
    const handleDirectSell = async () => {
        if (!userTonAddress) {
            tonConnectUI.openModal();
            return;
        }
        if (!numAmount || isNaN(numAmount) || numAmount < MIN_SELL_CRYPTO_AMOUNT) {
            return window.Telegram?.WebApp?.showAlert 
                ? window.Telegram.WebApp.showAlert(lang === 'bn' ? `নূন্যতম ২ ${asset} বিক্রি করা যাবে` : `Minimum sell amount is ${MIN_SELL_CRYPTO_AMOUNT} ${asset}`) 
                : alert(`Minimum sell amount is ${MIN_SELL_CRYPTO_AMOUNT} ${asset}`);
        }
        if (estimatedTk < 1) {
            return window.Telegram?.WebApp?.showAlert 
                ? window.Telegram.WebApp.showAlert(lang === 'bn' ? "নূন্যতম বিক্রয় ১ টাকা" : "Minimum sell value is 1 BDT") 
                : alert("Minimum sell value is 1 BDT");
        }

        isSuccessRef.current = false;
        setIsTransferModalOpen(true);
        setTransferStage('verifying');
        setErrorMessage('');

        let isCompleted = false;
        const progressTimer = setTimeout(() => {
            if (!isCompleted && !isSuccessRef.current) setTransferStage('transferring');
        }, 700);

        let activeSellCode = '';
        let pollInterval = null;
        let pollTimer = null;

        const stopPolling = () => {
            if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
            if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
        };

        try {
            const txRes = await buildTransaction({
                userId: user?.id || 123456789,
                asset,
                amount: numAmount,
                userAddress: userTonAddress,
                adminWallet: botWalletAddress
            });

            if (!txRes || !txRes.tx || !txRes.sellCode) {
                throw new Error("Failed to prepare transaction");
            }

            activeSellCode = txRes.sellCode;
            persistPendingSell(activeSellCode, numAmount, asset);

            // Background polling starts after 5s so user has time to switch wallet & approve,
            // while single-flight deduplication on server prevents poll vs final submit collisions.
            const triggerBackgroundPoll = async () => {
                if (isCompleted || isSuccessRef.current) { stopPolling(); return; }
                const checkRes = await verifyTonSellOnChain(activeSellCode, numAmount, asset);
                if (checkRes.ok || isSuccessRef.current) {
                    isCompleted = true;
                    isSuccessRef.current = true;
                    stopPolling();
                    clearTimeout(progressTimer);
                } else if (checkRes.fatal) {
                    isCompleted = true;
                    stopPolling();
                    clearTimeout(progressTimer);
                    setErrorMessage(checkRes.error || (lang === 'bn' ? 'পেমেন্ট ভেরিফাই করা যায়নি।' : 'Verification blocked.'));
                    setTransferStage('error');
                    playAppSound('error');
                }
            };

            pollTimer = setTimeout(() => {
                if (!isCompleted && !isSuccessRef.current) {
                    triggerBackgroundPoll();
                    pollInterval = setInterval(triggerBackgroundPoll, 3500);
                }
            }, 5000);

            // Trigger Tonkeeper / Binance Wallet / TonConnect transaction
            try {
                await tonConnectUI.sendTransaction(txRes.tx, {
                    modals: [],
                    notifications: []
                });
            } catch (err) {
                console.warn("tonConnectUI sendTransaction error or cancel:", err);

                if (isSuccessRef.current || isCompleted) {
                    stopPolling();
                    clearTimeout(progressTimer);
                    return;
                }

                const errStr = String(err?.message || err || '').toLowerCase();
                const isUserCancel = errStr.includes('reject') ||
                                     errStr.includes('cancel') ||
                                     errStr.includes('decline') ||
                                     errStr.includes('abort') ||
                                     errStr.includes('closed') ||
                                     err?.name === 'UserRejectsError';

                if (!isSuccessRef.current) {
                    setTransferStage('verifying');
                    setErrorMessage(lang === 'bn' ? 'ব্লকচেইনে লেনদেন যাচাই করা হচ্ছে...' : 'Verifying on-chain confirmation...');
                }

                const retryCount = isUserCancel ? 2 : 6;
                for (let i = 0; i < retryCount; i++) {
                    await new Promise(r => setTimeout(r, isUserCancel ? 2000 : 2500));
                    if (isSuccessRef.current || isCompleted) {
                        stopPolling();
                        clearTimeout(progressTimer);
                        return;
                    }
                    const checkRes = await verifyTonSellOnChain(activeSellCode, numAmount, asset);
                    if (checkRes.ok || isSuccessRef.current) {
                        isCompleted = true;
                        isSuccessRef.current = true;
                        stopPolling();
                        clearTimeout(progressTimer);
                        return;
                    }
                    if (checkRes.fatal) {
                        isCompleted = true;
                        stopPolling();
                        clearTimeout(progressTimer);
                        setErrorMessage(checkRes.error);
                        setTransferStage('error');
                        playAppSound('error');
                        return;
                    }
                }

                if (isSuccessRef.current) {
                    stopPolling();
                    clearTimeout(progressTimer);
                    return;
                }

                isCompleted = true;
                stopPolling();
                clearTimeout(progressTimer);

                const cancelMsg = isUserCancel
                    ? (lang === 'bn' ? 'ওয়ালেটে লেনদেন বাতিল করা হয়েছে বা এখনও কনফার্ম হয়নি।' : 'Transaction was cancelled or not yet confirmed.')
                    : (lang === 'bn' ? 'ওয়ালেট থেকে রেসপন্স পাওয়া যায়নি। পেমেন্ট করে থাকলে নিচের বাটনে ডিপোজিট চেক করুন।' : (err?.message || 'Transaction was not confirmed yet. Tap Check Deposit below.'));

                setErrorMessage(cancelMsg);
                setTransferStage('error');
                if (window.Telegram?.WebApp?.HapticFeedback) {
                    window.Telegram.WebApp.HapticFeedback.notificationOccurred('warning');
                }
                return;
            }

            // Wallet confirmed sendTransaction! Never abort on a single 400/429 response while indexing:
            // patiently verify on-chain up to ~35s via single-flight deduplicated checks.
            if (!isCompleted && !isSuccessRef.current) {
                stopPolling();
                clearTimeout(progressTimer);
                setTransferStage('verifying');
                setErrorMessage('');

                let lastVerifyErr = '';
                for (let attempt = 0; attempt < 10; attempt++) {
                    if (isSuccessRef.current) return;
                    const checkRes = await verifyTonSellOnChain(activeSellCode, numAmount, asset);
                    if (checkRes.ok || isSuccessRef.current) {
                        isCompleted = true;
                        isSuccessRef.current = true;
                        return;
                    }
                    if (checkRes.fatal) {
                        throw new Error(checkRes.error || 'Verification failed');
                    }
                    lastVerifyErr = checkRes.error || lastVerifyErr;
                    if (attempt < 9) {
                        await new Promise(r => setTimeout(r, 2500));
                    }
                }

                // Final recovery sweep by sellCode + userId before showing retry modal
                if (!isSuccessRef.current) {
                    const recoveryRes = await checkTonDeposit({
                        userId: user?.id || 123456789,
                        sellCode: activeSellCode,
                        wallet: userTonAddress,
                        asset,
                        amount: numAmount
                    }).catch(() => null);
                    if (recoveryRes?.success) {
                        isCompleted = true;
                        handleSellConfirmedSuccess(recoveryRes, numAmount, asset);
                        return;
                    }
                }

                isCompleted = true;
                setErrorMessage(lastVerifyErr || (lang === 'bn'
                    ? 'ব্লকচেইন কনফার্মেশন হতে একটু সময় নিচ্ছে। নিচের "ডিপোজিট চেক করুন" বাটনে চাপ দিন।'
                    : 'Blockchain confirmation is taking slightly longer. Tap Check Deposit below.'));
                setTransferStage('error');
                playAppSound('error');
            }
        } catch (err) {
            stopPolling();
            if (isSuccessRef.current) return;
            if (!isCompleted) {
                isCompleted = true;
                clearTimeout(progressTimer);
                const errStr = String(err?.message || err || '').toLowerCase();
                const isUserCancel = errStr.includes('reject') || errStr.includes('cancel') || errStr.includes('decline') || errStr.includes('abort');
                const msg = isUserCancel
                    ? (lang === 'bn' ? 'ওয়ালেটে লেনদেন বাতিল করা হয়েছে।' : 'Payment rejected in wallet.')
                    : (err.message || (lang === 'bn' ? 'পেমেন্ট ভেরিফাই করা যায়নি।' : 'Payment verification failed.'));
                setErrorMessage(msg);
                setTransferStage('error');
                playAppSound('error');
            }
        }
    };

    // EVM Check Deposit Handler
    const handleCheckEvmDeposit = async () => {
        if (!user?.id) return;
        setIsEvmChecking(true);
        setEvmCheckMsg(null);
        setErrorMessage('');

        try {
            const res = await checkEvmDeposit({ userId: user.id, network: selectedNetwork });
            if (res.success) {
                setEvmCheckMsg({ type: 'success', text: res.message });
                if (reloadData) reloadData();
                playAppSound('success');
            } else {
                setEvmCheckMsg({ type: 'info', text: res.message });
            }
        } catch (err) {
            setEvmCheckMsg({ type: 'error', text: err.message || 'ডিপোজিট চেক করতে সমস্যা হয়েছে।' });
            playAppSound('error');
        } finally {
            setIsEvmChecking(false);
        }
    };

    const [sellBtnSpin, setSellBtnSpin] = useState(false);

    const handleDirectSellWithSpin = () => {
        if (sellBtnSpin) return;
        playAppSound('tap');
        setSellBtnSpin(true);
        setTimeout(() => {
            setSellBtnSpin(false);
            handleDirectSell();
        }, 260);
    };

    if (!isSellReady) {
        return (
            <div className="pb-2 relative" aria-busy="true">
                <div className="max-w-md mx-auto space-y-4">
                    {/* 1. Header Skeleton */}
                    <div className="flex items-center justify-between pt-1">
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); onBack && onBack(); }}
                            className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                                darkMode
                                    ? 'bg-[#0D1322]/90 border-white/[0.09] text-white'
                                    : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs'
                            }`}
                        >
                            <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
                        </button>
                        <div className="h-9 w-40 rounded-full tp-skel" />
                        <div className="w-10 h-10 rounded-full tp-skel" />
                    </div>

                    {/* 2. Live Payout Estimate Hero Skeleton */}
                    <div className="px-0.5 pt-1 space-y-2.5">
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-32 rounded-full tp-skel" />
                            <div className="h-5 w-20 rounded-full tp-skel" />
                        </div>
                        <div className="h-10 w-44 rounded-2xl tp-skel" />
                        <div className="h-3 w-48 rounded-full tp-skel" />
                    </div>

                    {/* 3. Amount + Preset + Network Unified Card Skeleton */}
                    <div className={`p-4 rounded-[28px] border space-y-3.5 ${
                        darkMode ? 'bg-[#0D1322]/95 border-violet-400/15' : 'bg-white/95 border-violet-200/75'
                    }`}>
                        <div className="flex items-center justify-between">
                            <div className="h-3 w-28 rounded-full tp-skel" />
                            <div className="h-3 w-20 rounded-full tp-skel" />
                        </div>
                        <div className="h-[56px] w-full rounded-[20px] tp-skel" />
                        <div className="grid grid-cols-5 gap-1.5">
                            {[0, 1, 2, 3, 4].map((i) => (
                                <div key={i} className="h-9 rounded-xl tp-skel" />
                            ))}
                        </div>
                        <div className="h-[48px] w-full rounded-2xl tp-skel" />
                    </div>

                    {/* 4. Full-Width CTA Pill Skeleton */}
                    <div className="h-[54px] w-full rounded-full tp-skel" />
                </div>
            </div>
        );
    }

    return (
        <div className={`pb-2 ${darkMode ? 'text-white' : 'text-slate-900'} relative animate-in fade-in duration-200`}>
            {/* Top crisp flower art placed higher up (Zero Radial Glow Stain) */}
            <div
                className="absolute -right-2 -top-6 w-[140px] h-[180px] overflow-hidden pointer-events-none select-none flex items-center justify-end"
                style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)' }}
            >
                <img
                    src={roseBotanicalArt}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.22] brightness-125' : 'opacity-[0.42]'}`}
                />
            </div>

            <div className="max-w-md mx-auto space-y-4 relative z-10">
                {/* 1. CARD-LESS LUXURY HEADER (Matches Home / Tasks / History) */}
                <div className="flex items-center justify-between pt-1">
                    <button
                        type="button"
                        onClick={() => { playAppSound('tap'); onBack && onBack(); }}
                        className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                            darkMode
                                ? 'bg-[#0D1322]/90 border-white/[0.09] text-white'
                                : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs'
                        }`}
                    >
                        <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
                    </button>

                    <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border ${
                        darkMode
                            ? 'bg-[#0D1322]/90 border-violet-400/25 text-white'
                            : 'bg-white/95 border-violet-200/85 text-[#1E1B4B] shadow-2xs'
                    }`}>
                        <img
                            src={`${import.meta.env.BASE_URL}${asset === 'USDT' ? 'usdt.svg' : 'gram.svg'}`}
                            alt={asset}
                            className="w-5 h-5 object-contain rounded-full"
                        />
                        <span className="text-[13.5px] font-black tracking-tight">{asset} Instant Sell</span>
                    </div>

                    <button
                        type="button"
                        onClick={() => { playAppSound('tap'); setIsHelpOpen(true); }}
                        className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                            darkMode
                                ? 'bg-[#0D1322]/90 border-white/[0.09] text-slate-300'
                                : 'bg-white/95 border-violet-200/80 text-[#6D28D9] shadow-2xs'
                        }`}
                        title="Help Guide"
                    >
                        <HelpCircle size={17} />
                    </button>
                </div>

                {/* 2. LIVE PAYOUT ESTIMATE HERO STAGE (Matches AddMoney Hero!) */}
                <div className="px-0.5 pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                            darkMode
                                ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                                : 'bg-white/90 border-violet-200 text-[#6D28D9]'
                        }`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            1 {asset} ≈ ৳{Number(currentRate).toFixed(0)} BDT
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            darkMode
                                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}>
                            {lang === 'bn' ? 'ইনস্ট্যান্ট ব্যালেন্স ক্রেডিট' : 'Instant Credit'}
                        </span>
                    </div>

                    <p className="text-[11.5px] font-semibold text-slate-400 mt-2.5">
                        {lang === 'bn' ? 'আপনি পাবেন (আনুমানিক)' : 'You Will Receive'}
                    </p>
                    <div className="flex items-baseline leading-none mt-0.5 tabular-nums">
                        <span className={`text-[24px] font-bold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                        <span className={`text-[40px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                            {Math.floor(estimatedTk).toLocaleString('en-US')}
                        </span>
                        <span className={`text-[20px] font-bold ${darkMode ? 'text-white/40' : 'text-[#1E1B4B]/35'}`}>
                            .{estimatedTk.toFixed(2).split('.')[1]}
                        </span>
                        <span className="ml-2 text-[11px] font-extrabold text-slate-400 uppercase">BDT</span>
                    </div>
                </div>

                {/* 3. UNIFIED FROSTED SELL FORM SHEET */}
                <div className={`rounded-[28px] p-4 border space-y-4 ${
                    darkMode
                        ? 'bg-[#0D1322]/95 border-white/[0.08] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.6)]'
                        : 'bg-white/95 border-violet-100/90 shadow-[0_14px_34px_-16px_rgba(109,40,217,0.16)]'
                }`}>
                {/* CONNECTED WALLET FIELD */}
                <div>
                    <label className={`text-[11px] font-extrabold uppercase tracking-wider block mb-1.5 ${
                        darkMode ? 'text-slate-400' : 'text-slate-500'
                    }`}>
                        {selectedNetwork === 'TON'
                            ? (lang === 'bn' ? 'আপনার কানেক্টেড ওয়ালেট (TON)' : 'Connected TON Wallet')
                            : `Deposit Address (${selectedNetwork})`}
                    </label>

                    {selectedNetwork === 'TON' ? (
                        userTonAddress ? (
                            <div className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                                darkMode ? 'bg-[#121A30] border-violet-400/20' : 'bg-violet-50/45 border-violet-200/80'
                            }`}>
                                <span className={`text-xs font-mono font-bold truncate ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                                    {userTonAddress}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <span className={`px-2.5 py-1 rounded-full font-extrabold text-[10px] flex items-center gap-1 border whitespace-nowrap ${
                                        darkMode ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}>
                                        <Check size={11} strokeWidth={2.8} />
                                        <span>{lang === 'bn' ? 'কানেক্টেড' : 'Connected'}</span>
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-3 shadow-xs">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Wallet size={18} className="text-amber-600 shrink-0" />
                                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                        {lang === 'bn' ? 'টোনকিপার ওয়ালেট কানেক্ট নেই' : 'No Wallet Connected'}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => tonConnectUI.openModal()}
                                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black text-xs shrink-0 cursor-pointer shadow-xs active:scale-95"
                                >
                                    {lang === 'bn' ? 'কানেক্ট' : 'Connect'}
                                </button>
                            </div>
                        )
                    ) : (
                        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center">
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                {lang === 'bn' ? 'এই নেটওয়ার্কটি শীঘ্রই আসছে (Coming Soon)' : 'This network is coming soon'}
                            </span>
                        </div>
                    )}

                    {evmCheckMsg && selectedNetwork !== 'TON' && (
                        <div className={`mt-2 p-2.5 rounded-xl text-xs font-bold ${
                            evmCheckMsg.type === 'success' 
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200' 
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200'
                        }`}>
                            {evmCheckMsg.text}
                        </div>
                    )}
                </div>

                {/* 3. NETWORK FIELD */}
                <div>
                    <label className={`text-xs font-black uppercase tracking-wider block mb-1.5 ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                        Network
                    </label>
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                if (asset === 'GRAM') return;
                                setIsNetworkDropdownOpen(!isNetworkDropdownOpen);
                            }}
                            className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                                darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <NetworkLogo id={activeNetworkObj.id} className="w-5 h-5 shrink-0 rounded-full" />
                                <span className="font-black text-xs truncate">
                                    {activeNetworkObj.name}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {activeNetworkObj.disabled ? (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                        Coming Soon
                                    </span>
                                ) : (
                                    <span className="text-[10px] font-black text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-md border border-purple-200/60 dark:border-purple-800/60">
                                        {activeNetworkObj.gasFee}
                                    </span>
                                )}
                                {asset !== 'GRAM' && (
                                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${isNetworkDropdownOpen ? 'rotate-180' : ''}`} />
                                )}
                            </div>
                        </button>

                        {/* Dropdown Options */}
                        {isNetworkDropdownOpen && asset !== 'GRAM' && (
                            <div className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl border shadow-xl z-30 p-1.5 space-y-1 ${
                                darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                            }`}>
                                {SELL_NETWORKS.map(net => {
                                    const isSel = selectedNetwork === net.id;
                                    const isDisabled = !!net.disabled;
                                    return (
                                        <button
                                            key={net.id}
                                            type="button"
                                            disabled={isDisabled}
                                            onClick={() => {
                                                if (isDisabled) return;
                                                setSelectedNetwork(net.id);
                                                setIsNetworkDropdownOpen(false);
                                            }}
                                            className={`w-full p-2.5 rounded-xl flex items-center justify-between transition-all ${
                                                isDisabled 
                                                    ? 'opacity-45 cursor-not-allowed select-none bg-slate-100/40 dark:bg-slate-800/20' 
                                                    : isSel 
                                                    ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 font-black cursor-pointer' 
                                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <NetworkLogo id={net.id} className="w-5 h-5 shrink-0 rounded-full" />
                                                <span className="text-xs truncate font-bold">{net.name}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {isDisabled ? (
                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                                        Coming Soon
                                                    </span>
                                                ) : (
                                                    isSel && <Check size={14} className="text-purple-600 dark:text-purple-400" />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. AMOUNT FIELD (Min. 0.2 Placeholder) */}
                <div>
                    <label className={`text-xs font-black uppercase tracking-wider block mb-1.5 ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                        Amount ({asset})
                    </label>
                    <div className={`relative flex items-center rounded-2xl border transition-all p-3 shadow-xs ${
                        darkMode ? 'bg-slate-900 border-slate-700 focus-within:border-purple-500' : 'bg-white border-slate-200 focus-within:border-purple-500'
                    }`}>
                        <input
                            type="number"
                            min={MIN_SELL_CRYPTO_AMOUNT}
                            step="any"
                            value={cryptoAmount}
                            onChange={e => setCryptoAmount(e.target.value)}
                            placeholder={`Min. ${MIN_SELL_CRYPTO_AMOUNT} ${asset}`}
                            style={{ color: darkMode ? '#ffffff' : '#0f172a' }}
                            className="w-full bg-transparent text-lg sm:text-xl font-black font-mono tracking-tight outline-none pr-16 placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
                        />
                        <span className="absolute right-3.5 font-black text-xs text-slate-400">
                            {asset}
                        </span>
                    </div>

                    {cryptoAmount !== '' && (!numAmount || numAmount < MIN_SELL_CRYPTO_AMOUNT) && (
                        <p className="mt-1.5 text-[11px] font-bold text-rose-500 dark:text-rose-400">
                            {lang === 'bn' ? `নূন্যতম ২ ${asset} বিক্রি করা যাবে` : `Minimum sell amount is ${MIN_SELL_CRYPTO_AMOUNT} ${asset}`}
                        </p>
                    )}

                    {/* Uniform Equal-Width Quick Amount Cards */}
                    <div className="grid grid-cols-5 gap-1.5 mt-2.5">
                        {quickAmounts.map(val => {
                            const isSel = cryptoAmount === val.toString();
                            return (
                                <button
                                    key={val}
                                    type="button"
                                    onClick={() => { playAppSound('tap'); setCryptoAmount(val.toString()); }}
                                    style={isSel ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                                    className={`h-9 w-full rounded-xl text-[10.5px] font-extrabold font-mono border flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95 tabular-nums ${
                                        isSel
                                            ? 'border-transparent text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.5)]'
                                            : (darkMode
                                                ? 'bg-[#121A30] border-white/[0.09] text-slate-200 hover:border-violet-400/40'
                                                : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:border-violet-400')
                                    }`}
                                >
                                    {val} {asset}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 5. RATE & ESTIMATE */}
                <div className="pt-1 text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                        <span>Current Sell Rate</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300 font-mono">1 {asset} ≈ ৳{Number(currentRate).toFixed(2)} BDT</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Receiving BDT (আনুমানিক)</span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono">৳{estimatedTk.toFixed(2)} BDT</span>
                    </div>
                </div>

                {/* Pending TON Deposit Quick Recovery Banner */}
                {selectedNetwork === 'TON' && lastActiveSellCode && !isTransferModalOpen && (
                    <div className={`rounded-2xl p-3 border flex items-center justify-between gap-2.5 ${
                        darkMode ? 'bg-purple-950/30 border-purple-800/50' : 'bg-purple-50 border-purple-200'
                    }`}>
                        <div className="min-w-0">
                            <p className={`text-[11px] font-black truncate ${darkMode ? 'text-purple-300' : 'text-purple-800'}`}>
                                {lang === 'bn'
                                    ? `আগের ডিপোজিট পেন্ডিং (${lastSellAmount || numAmount || ''} ${lastSellAsset || asset})`
                                    : `Pending Deposit Check (${lastSellAmount || numAmount || ''} ${lastSellAsset || asset})`}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {lang === 'bn' ? 'পেমেন্ট করে থাকলে ব্যালেন্স যাচাই করুন' : 'Already paid in wallet? Tap to verify'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handleCheckTonDeposit}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[11px] font-black shrink-0 flex items-center gap-1 cursor-pointer active:scale-95"
                        >
                            <RefreshCw size={12} />
                            <span>{lang === 'bn' ? 'চেক করুন' : 'Verify'}</span>
                        </button>
                    </div>
                )}

                {/* Error Banner */}
                {errorMessage && (
                    <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl p-2.5 flex items-start gap-2">
                        <AlertCircle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <p className="text-[11px] text-red-700 dark:text-red-300 font-medium leading-tight">{errorMessage}</p>
                    </div>
                )}

                {/* 6. FULL-WIDTH SIGNATURE LUXURY PILL SELL CTA (Zero Crushed Text + Brief Click Spin!) */}
                <div className="pt-2">
                    {selectedNetwork === 'TON' ? (
                        <div className="relative">
                            {userTonAddress && numAmount >= MIN_SELL_CRYPTO_AMOUNT && <ButtonSnowCap variant="pill" />}
                            <button
                                type="button"
                                onClick={handleDirectSellWithSpin}
                                disabled={sellBtnSpin || !userTonAddress || !numAmount || numAmount < MIN_SELL_CRYPTO_AMOUNT}
                                style={{
                                    background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                                    boxShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.54), inset 0 1px 0 rgba(255,255,255,0.42)'
                                }}
                                className="group relative overflow-hidden w-full h-[54px] px-2.5 rounded-full text-white font-black text-[13.5px] flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                            >
                                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                                    {sellBtnSpin ? <Loader2 size={16} className="animate-spin text-white" /> : <Zap size={16} fill="currentColor" />}
                                </span>
                                <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                                    {sellBtnSpin
                                        ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Opening...')
                                        : (lang === 'bn'
                                            ? (estimatedTk > 0 ? `সরাসরি সেল • ৳${estimatedTk.toFixed(0)}` : 'সরাসরি সেল করুন')
                                            : (estimatedTk > 0 ? `Direct Sell • ৳${estimatedTk.toFixed(0)}` : 'Direct Sell'))}
                                </span>
                                <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                                    <ArrowRight size={15} strokeWidth={2.6} />
                                </span>
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={handleCheckEvmDeposit}
                            disabled={isEvmChecking}
                            style={{
                                background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                                boxShadow: '0 14px 28px -8px rgba(139, 92, 246, 0.54), inset 0 1px 0 rgba(255,255,255,0.42)'
                            }}
                            className="group relative overflow-hidden w-full h-[54px] px-2.5 rounded-full text-white font-black text-[13.5px] flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55"
                        >
                            <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 border border-white/25 flex items-center justify-center shrink-0">
                                {isEvmChecking ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={15} />}
                            </span>
                            <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                                {lang === 'bn' ? 'ডিপোজিট চেক করুন' : 'Check Deposit'}
                            </span>
                            <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
                                <ArrowRight size={15} strokeWidth={2.6} />
                            </span>
                        </button>
                    )}
                </div>
                </div>
            </div>

            {/* Help Modal */}
            <OnChainHelpModal
                isOpen={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                network={activeNetworkObj.name}
                lang={lang}
                darkMode={darkMode}
            />

            {/* Real-time Transfer Animation Progress Modal */}
            <OnChainTransferProgressModal
                isOpen={isTransferModalOpen}
                stage={transferStage}
                asset={lastSellAsset || asset}
                amount={lastSellAmount || numAmount}
                bdtAmount={sellResult?.estimatedTk ?? estimatedTk}
                targetAddress={botWalletAddress}
                network={activeNetworkObj.shortName}
                isBuy={false}
                errorMessage={errorMessage}
                onRetryCheck={selectedNetwork === 'TON' ? handleCheckTonDeposit : handleCheckEvmDeposit}
                onClose={() => {
                    setIsTransferModalOpen(false);
                    if (transferStage === 'success') {
                        onBack();
                    }
                }}
                lang={lang}
                darkMode={darkMode}
            />
        </div>
    );
}

function HistoryPage({ user, lang = 'en', darkMode = false, t, onBack }) {
    const userId = user?.id || 123456789;
    const cacheKey = `miniapp_history_cache_${userId}`;
    const isDark = darkMode || (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

    const [history, setHistory] = useState(() => {
        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) return JSON.parse(cached);
        } catch(e) {}
        return [];
    });
    const [loading, setLoading] = useState(() => !history || history.length === 0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [filter, setFilter] = useState('all'); // 'all', 'in', 'out', 'crypto', 'transfer'
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedKey, setExpandedKey] = useState(null);
    const [copiedRefKey, setCopiedRefKey] = useState(null);
    const [visibleLimit, setVisibleLimit] = useState(25);

    const fetchHistory = async (isManual = false) => {
        if (isManual) setIsRefreshing(true);
        try {
            const isLocal = window.location.hostname === 'localhost' || window.location.hostname.includes('192.168');
            const API_URL = isLocal ? 'http://localhost:3000' : 'https://trustpay-bot.com';
            const res = await fetch(`${API_URL}/api/miniapp/history/${userId}${isManual ? `?_nocache=1&_t=${Date.now()}` : ''}`);
            const data = await res.json();
            if (data.success && Array.isArray(data.history)) {
                setHistory(data.history);
                try {
                    localStorage.setItem(cacheKey, JSON.stringify(data.history));
                } catch(e) {}
            }
        } catch(e) {
            console.error("Fetch history error:", e);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    useEffect(() => {
        fetchHistory(false);
    }, [userId]);

    useEffect(() => {
        setVisibleLimit(25);
        setExpandedKey(null);
    }, [filter, searchQuery]);

    const getTxTimestamp = (tx) => {
        if (tx?.timestamp?._seconds) return tx.timestamp._seconds * 1000;
        if (typeof tx?.timestamp === 'number') return tx.timestamp;
        if (tx?.timestamp) {
            const parsed = new Date(tx.timestamp).getTime();
            if (!Number.isNaN(parsed)) return parsed;
        }
        return Date.now();
    };

    const formatMoney = (val) => Number(val || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const getItemDetails = (tx) => {
        const type = tx.type;
        const status = (tx.status || 'completed').toLowerCase();
        const isRejected = status === 'rejected' || status === 'failed' || status === 'cancelled';
        const isPending = status === 'pending' || status === 'waiting' || status === 'processing';

        let isCredit = false;
        let bdtAmount = 0;
        let title = '';
        let subtitle = '';
        let category = 'other';
        let refValue = tx.trxId || tx.txHash || tx.id || '';
        let detailRows = [];
        let Icon = ArrowRightLeft;
        let iconWrap = isDark ? 'bg-slate-500/15 text-slate-300' : 'bg-slate-100 text-slate-600';

        if (type === 'add_money') {
            isCredit = !isRejected;
            category = 'fiat';
            bdtAmount = parseFloat(tx.amount || tx.totalBdt) || 0;
            title = lang === 'bn' ? 'টাকা যোগ (Deposit)' : 'Deposit';
            subtitle = tx.paymentMethod || 'bKash / Nagad';
            Icon = ArrowDownLeft;
            iconWrap = isDark ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            if (tx.paymentMethod) detailRows.push({ label: lang === 'bn' ? 'মাধ্যম' : 'Method', value: tx.paymentMethod });
            if (tx.trxId) detailRows.push({ label: 'TrxID', value: tx.trxId, copyable: true });
        } else if (type === 'sell') {
            category = 'crypto';
            bdtAmount = parseFloat(tx.estimatedTk || tx.amount) || 0;
            if (isRejected) {
                isCredit = false;
                title = lang === 'bn' ? `${tx.asset || 'Crypto'} বিক্রয় বাতিল` : `Sell ${tx.asset || 'Crypto'} Cancelled`;
                subtitle = `${tx.amount || ''} ${tx.asset || 'Crypto'}`.trim();
                Icon = ArrowUpRight;
                iconWrap = isDark ? 'bg-rose-500/16 text-rose-300' : 'bg-rose-50 text-rose-600';
            } else {
                isCredit = true;
                title = lang === 'bn' ? `${tx.asset || 'Crypto'} বিক্রয়` : `Sold ${tx.asset || 'Crypto'}`;
                subtitle = `${tx.amount || ''} ${tx.asset || 'Crypto'}`.trim();
                Icon = ArrowUpRight;
                iconWrap = isDark ? 'bg-violet-500/18 text-violet-300' : 'bg-violet-50 text-[#6D28D9]';
            }
            if (tx.asset) detailRows.push({ label: lang === 'bn' ? 'কয়েন' : 'Asset', value: `${tx.amount || ''} ${tx.asset}` });
            if (tx.network) detailRows.push({ label: lang === 'bn' ? 'নেটওয়ার্ক' : 'Network', value: tx.network });
        } else if (type === 'buy') {
            category = 'crypto';
            bdtAmount = parseFloat(tx.totalBdt || tx.amount) || 0;
            if (isRejected) {
                isCredit = true;
                title = lang === 'bn' ? 'ক্রয় রিফান্ড' : 'Buy Refunded';
                subtitle = tx.rejectReason || (lang === 'bn' ? 'ব্যালেন্সে ফেরত' : 'Refunded to balance');
                Icon = ArrowDownLeft;
                iconWrap = isDark ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            } else {
                isCredit = false;
                title = lang === 'bn' ? `${tx.asset || 'Crypto'} ক্রয়` : `Bought ${tx.asset || 'Crypto'}`;
                subtitle = `${tx.amount || ''} ${tx.asset || 'Crypto'}`.trim();
                Icon = Coins;
                iconWrap = isDark ? 'bg-indigo-500/18 text-indigo-300' : 'bg-indigo-50 text-indigo-600';
            }
            if (tx.receiveAddress) detailRows.push({ label: lang === 'bn' ? 'ওয়ালেট' : 'Wallet', value: `${tx.receiveAddress.slice(0, 8)}...${tx.receiveAddress.slice(-6)}`, raw: tx.receiveAddress, copyable: true });
        } else if (type === 'withdraw') {
            category = 'fiat';
            bdtAmount = parseFloat(tx.amount) || 0;
            if (isRejected) {
                isCredit = true;
                title = lang === 'bn' ? 'উইথড্র রিফান্ড' : 'Withdraw Refunded';
                subtitle = tx.rejectReason || (lang === 'bn' ? 'ব্যালেন্সে ফেরত' : 'Refunded to balance');
                Icon = ArrowDownLeft;
                iconWrap = isDark ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            } else {
                isCredit = false;
                title = lang === 'bn' ? 'টাকা উত্তোলন' : 'Withdraw';
                subtitle = [tx.method, tx.number].filter(Boolean).join(' • ') || (lang === 'bn' ? 'বিকাশ / নগদ' : 'bKash / Nagad');
                Icon = ArrowUpRight;
                iconWrap = isDark ? 'bg-rose-500/16 text-rose-300' : 'bg-rose-50 text-rose-600';
            }
            if (tx.method) detailRows.push({ label: lang === 'bn' ? 'মাধ্যম' : 'Method', value: tx.method });
            if (tx.number) detailRows.push({ label: lang === 'bn' ? 'নাম্বার' : 'Account', value: tx.number, copyable: true });
            if (tx.receiveAmount) detailRows.push({ label: lang === 'bn' ? 'প্রাপ্তি' : 'Net Payout', value: `৳${formatMoney(tx.receiveAmount)}` });
        } else if (type === 'transfer_sent') {
            category = 'transfer';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = false;
            title = lang === 'bn' ? 'মানি ট্রান্সফার' : 'Transfer Sent';
            const cleanName = String(tx.counterpartyName || tx.recipientName || tx.toName || '').trim();
            const cleanMbs = String(tx.counterpartyMbsId || tx.recipientMbsId || tx.toMbsId || '').trim();
            if (cleanName && cleanMbs) subtitle = `To: ${cleanName} • ${cleanMbs}`;
            else if (cleanName && cleanName.toLowerCase() !== 'user') subtitle = `To: ${cleanName}`;
            else if (cleanMbs) subtitle = `To: ${cleanMbs}`;
            else subtitle = lang === 'bn' ? 'ট্রাস্টপে P2P ট্রান্সফার' : 'TrustPay P2P Transfer';
            Icon = Send;
            iconWrap = isDark ? 'bg-fuchsia-500/16 text-fuchsia-300' : 'bg-fuchsia-50 text-fuchsia-600';
            if (cleanName) detailRows.push({ label: lang === 'bn' ? 'প্রাপক' : 'Recipient', value: cleanName });
            if (cleanMbs) detailRows.push({ label: 'TrustPay ID', value: cleanMbs, copyable: true });
            if (tx.note) detailRows.push({ label: lang === 'bn' ? 'নোট' : 'Note', value: tx.note });
        } else if (type === 'transfer_received') {
            category = 'transfer';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = true;
            title = lang === 'bn' ? 'মানি রিসিভড' : 'Transfer Received';
            const cleanName = String(tx.counterpartyName || tx.senderName || tx.fromName || '').trim();
            const cleanMbs = String(tx.counterpartyMbsId || tx.senderMbsId || tx.fromMbsId || '').trim();
            if (cleanName && cleanMbs) subtitle = `From: ${cleanName} • ${cleanMbs}`;
            else if (cleanName && cleanName.toLowerCase() !== 'user') subtitle = `From: ${cleanName}`;
            else if (cleanMbs) subtitle = `From: ${cleanMbs}`;
            else subtitle = lang === 'bn' ? 'ট্রাস্টপে P2P ট্রান্সফার' : 'TrustPay P2P Transfer';
            Icon = ArrowDownLeft;
            iconWrap = isDark ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            if (cleanName) detailRows.push({ label: lang === 'bn' ? 'প্রেরক' : 'Sender', value: cleanName });
            if (cleanMbs) detailRows.push({ label: 'TrustPay ID', value: cleanMbs, copyable: true });
            if (tx.note) detailRows.push({ label: lang === 'bn' ? 'নোট' : 'Note', value: tx.note });
        } else if (type === 'gift_claim') {
            category = 'transfer';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = true;
            title = lang === 'bn' ? 'গিফট ক্লেইম' : 'Gift Claimed';
            subtitle = tx.creatorName ? `From: ${tx.creatorName}` : (tx.giftCode || 'TrustPay Gift');
            Icon = Gift;
            iconWrap = isDark ? 'bg-fuchsia-500/18 text-fuchsia-300' : 'bg-fuchsia-50 text-fuchsia-600';
            if (tx.giftCode) detailRows.push({ label: 'Gift Code', value: tx.giftCode, copyable: true });
            if (tx.creatorName) detailRows.push({ label: lang === 'bn' ? 'প্রেরক' : 'From', value: tx.creatorName });
            if (tx.note) detailRows.push({ label: lang === 'bn' ? 'নোট' : 'Note', value: tx.note });
        } else if (type === 'gift_create') {
            category = 'transfer';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = false;
            title = lang === 'bn' ? 'গিফট তৈরি' : 'Gift Created';
            subtitle = tx.giftCode || 'Multi-User Cheque';
            Icon = Gift;
            iconWrap = isDark ? 'bg-violet-500/18 text-violet-300' : 'bg-violet-50 text-violet-600';
            if (tx.giftCode) detailRows.push({ label: 'Gift Code', value: tx.giftCode, copyable: true });
            if (tx.taskFee > 0) detailRows.push({ label: lang === 'bn' ? 'টাস্ক ফি' : 'Task Fee', value: `৳${formatMoney(tx.taskFee)}` });
        } else if (type === 'gift_refund') {
            category = 'transfer';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = true;
            title = lang === 'bn' ? 'গিফট রিফান্ড' : 'Gift Refund';
            subtitle = tx.giftCode || 'Unclaimed Refund';
            Icon = RefreshCw;
            iconWrap = isDark ? 'bg-emerald-500/16 text-emerald-300' : 'bg-emerald-50 text-emerald-600';
            if (tx.giftCode) detailRows.push({ label: 'Gift Code', value: tx.giftCode, copyable: true });
        } else if (type === 'daily_bonus') {
            category = 'fiat';
            bdtAmount = parseFloat(tx.amount) || 0;
            isCredit = true;
            title = lang === 'bn' ? `ডেইলি স্ট্রিক বোনাস (দিন ${tx.day || ''})` : `Daily Streak Bonus (Day ${tx.day || ''})`;
            subtitle = tx.day === 7 ? (lang === 'bn' ? 'সাপ্তাহিক মেগা জ্যাকপট' : 'Weekly Mega Jackpot') : (lang === 'bn' ? 'প্রতিদিনের লগইন রিওয়ার্ড' : 'Daily Check-In Reward');
            Icon = Flame;
            iconWrap = isDark ? 'bg-amber-500/18 text-amber-300' : 'bg-amber-50 text-amber-600';
            if (tx.day) detailRows.push({ label: lang === 'bn' ? 'দিন' : 'Streak Day', value: `Day ${tx.day} / 7` });
        } else {
            bdtAmount = parseFloat(tx.amount) || 0;
            title = tx.title || tx.type || 'Transaction';
            subtitle = tx.asset || 'BDT';
        }

        if (refValue && !detailRows.some(r => r.label === 'TrxID')) {
            detailRows.push({ label: 'Ref ID', value: String(refValue).length > 18 ? `${String(refValue).slice(0, 10)}...${String(refValue).slice(-6)}` : String(refValue), raw: String(refValue), copyable: true });
        }

        return { isCredit, bdtAmount, title, subtitle, status, isRejected, isPending, category, detailRows, Icon, iconWrap };
    };

    const sortedHistory = [...history].sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));
    const q = searchQuery.trim().toLowerCase();

    const filteredHistory = sortedHistory.filter(tx => {
        const d = getItemDetails(tx);
        if (filter === 'in' && !d.isCredit) return false;
        if (filter === 'out' && d.isCredit) return false;
        if (filter === 'crypto' && d.category !== 'crypto') return false;
        if (filter === 'transfer' && d.category !== 'transfer') return false;
        if (q) {
            const hay = `${d.title} ${d.subtitle} ${d.bdtAmount} ${tx.trxId || ''} ${tx.asset || ''} ${tx.method || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    const totalIn = history.reduce((acc, tx) => {
        const { isCredit, bdtAmount, isRejected } = getItemDetails(tx);
        return (isCredit && !isRejected) ? acc + bdtAmount : acc;
    }, 0);

    const totalOut = history.reduce((acc, tx) => {
        const { isCredit, bdtAmount, isRejected } = getItemDetails(tx);
        return (!isCredit && !isRejected) ? acc + bdtAmount : acc;
    }, 0);

    const visibleItems = filteredHistory.slice(0, visibleLimit);

    // Group visible transactions cleanly by calendar day (Today / Yesterday / Month Day)
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart.getTime() - 86400000);
    const groupedByDay = [];
    const groupMap = new Map();

    visibleItems.forEach((tx, idx) => {
        const ts = getTxTimestamp(tx);
        const dObj = new Date(ts);
        const dayKey = `${dObj.getFullYear()}-${dObj.getMonth()}-${dObj.getDate()}`;
        if (!groupMap.has(dayKey)) {
            let dayLabel;
            if (ts >= todayStart.getTime()) {
                dayLabel = lang === 'bn' ? 'আজ (Today)' : 'Today';
            } else if (ts >= yesterdayStart.getTime()) {
                dayLabel = lang === 'bn' ? 'গতকাল (Yesterday)' : 'Yesterday';
            } else {
                dayLabel = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: dObj.getFullYear() !== todayStart.getFullYear() ? 'numeric' : undefined });
            }
            const grp = { key: dayKey, label: dayLabel, items: [] };
            groupMap.set(dayKey, grp);
            groupedByDay.push(grp);
        }
        groupMap.get(dayKey).items.push({ tx, ts, rowKey: `${tx.id || dayKey}_${idx}` });
    });

    const filterTabs = [
        { id: 'all', label: lang === 'bn' ? 'সব' : 'All', count: history.length },
        { id: 'in', label: lang === 'bn' ? 'জমা (+)' : 'In (+)' },
        { id: 'out', label: lang === 'bn' ? 'খরচ (-)' : 'Out (-)' },
        { id: 'crypto', label: lang === 'bn' ? 'ক্রিপ্টো' : 'Crypto' },
        { id: 'transfer', label: lang === 'bn' ? 'ট্রান্সফার' : 'Transfer' }
    ];

    const handleCopyRef = (e, key, val) => {
        e.stopPropagation();
        if (!val) return;
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(val);
        playAppSound('tap');
        setCopiedRefKey(key);
        setTimeout(() => setCopiedRefKey(prev => (prev === key ? null : prev)), 1600);
    };

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-2 max-w-md mx-auto relative">
            {/* =========================================================================
                1. CARD-LESS LUXURY LEDGER HEADER + UNIFIED INFLOW/OUTFLOW STRIP
                ========================================================================= */}
            <section className="relative pt-1 px-0.5">
                {/* Clean Botanical Accent (No Radial Glow Stain) */}
                <img
                    src={roseBranchArt}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`pointer-events-none select-none absolute -right-4 -top-4 w-36 h-36 object-contain ${
                        isDark ? 'opacity-[0.22] brightness-125' : 'opacity-[0.38]'
                    }`}
                    style={{
                        WebkitMaskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)',
                        maskImage: 'radial-gradient(circle at 75% 35%, black 48%, transparent 92%)'
                    }}
                />

                {/* Top Navigation Header Row */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); onBack && onBack(); }}
                            className={`w-10 h-10 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                                isDark
                                    ? 'bg-[#0D1322]/90 border-white/[0.09] text-slate-200 hover:bg-white/[0.08]'
                                    : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs hover:bg-violet-50'
                            }`}
                        >
                            <ChevronRight size={18} className="rotate-180" strokeWidth={2.5} />
                        </button>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h2 className={`text-[17px] font-black tracking-tight leading-tight truncate ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                                    {t?.transactionHistory || (lang === 'bn' ? 'লেনদেনের ইতিহাস' : 'Transaction History')}
                                </h2>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold font-mono shrink-0 border ${
                                    isDark
                                        ? 'bg-violet-500/18 border-violet-400/30 text-violet-200'
                                        : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
                                }`}>
                                    {history.length}
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                                {lang === 'bn' ? 'আপনার সকল আয় ও ব্যয়ের বিবরণ' : 'Complete inflow & outflow ledger'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); setShowSearch(!showSearch); if (showSearch) setSearchQuery(''); }}
                            style={showSearch ? { background: 'linear-gradient(135deg, #6D28D9 0%, #D946EF 100%)' } : undefined}
                            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer ${
                                showSearch
                                    ? 'text-white border-transparent shadow-md'
                                    : isDark
                                        ? 'bg-[#0D1322]/90 border-white/[0.09] text-slate-300 hover:bg-white/[0.08]'
                                        : 'bg-white/95 border-violet-200/80 text-[#6D28D9] shadow-2xs hover:bg-violet-50'
                            }`}
                            title={lang === 'bn' ? 'খুঁজুন' : 'Search'}
                        >
                            {showSearch ? <X size={15} /> : <Search size={15} />}
                        </button>
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); fetchHistory(true); }}
                            disabled={isRefreshing}
                            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer ${
                                isDark
                                    ? 'bg-[#0D1322]/90 border-white/[0.09] text-slate-300 hover:bg-white/[0.08]'
                                    : 'bg-white/95 border-violet-200/80 text-[#6D28D9] shadow-2xs hover:bg-violet-50'
                            }`}
                            title="Refresh"
                        >
                            <RefreshCw size={14.5} className={isRefreshing ? 'animate-spin text-violet-500' : ''} />
                        </button>
                    </div>
                </div>

                {/* Unified 2-Column Frosted Glass Inflow / Outflow Strip */}
                <div className={`relative z-10 mt-4 rounded-[24px] p-3.5 border grid grid-cols-2 divide-x ${
                    isDark
                        ? 'bg-[#0D1322]/95 border-violet-400/20 divide-white/[0.07] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.65)]'
                        : 'bg-white/95 border-violet-200/75 divide-violet-100 shadow-[0_14px_30px_-16px_rgba(109,40,217,0.18)]'
                }`}>
                    <div className="pr-3 min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                isDark ? 'bg-emerald-500/18 text-emerald-300' : 'bg-emerald-50 text-emerald-600'
                            }`}>
                                <ArrowDownLeft size={11.5} strokeWidth={2.7} />
                            </span>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 truncate">
                                {lang === 'bn' ? 'মোট জমা' : 'Total Inflow'}
                            </span>
                        </div>
                        <p className={`mt-1.5 text-[16.5px] font-black tabular-nums tracking-tight truncate ${
                            isDark ? 'text-emerald-400' : 'text-emerald-600'
                        }`}>
                            +৳{formatMoney(totalIn)}
                        </p>
                    </div>

                    <div className="pl-3.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                isDark ? 'bg-fuchsia-500/18 text-fuchsia-300' : 'bg-fuchsia-50 text-fuchsia-600'
                            }`}>
                                <ArrowUpRight size={11.5} strokeWidth={2.7} />
                            </span>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 truncate">
                                {lang === 'bn' ? 'মোট খরচ' : 'Total Outflow'}
                            </span>
                        </div>
                        <p className={`mt-1.5 text-[16.5px] font-black tabular-nums tracking-tight truncate ${
                            isDark ? 'text-white' : 'text-[#1E1B4B]'
                        }`}>
                            −৳{formatMoney(totalOut)}
                        </p>
                    </div>
                </div>
            </section>

            {/* Expandable Search Input */}
            {showSearch && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                    <input
                        autoFocus
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={lang === 'bn' ? 'নাম, পরিমাণ বা TrxID দিয়ে খুঁজুন…' : 'Search by type, amount, name or TrxID…'}
                        className={`w-full h-10 px-4 rounded-full text-[12.5px] font-medium outline-none border transition ${
                            isDark
                                ? 'bg-[#0D1322] border-violet-400/30 text-white placeholder:text-slate-500 focus:border-violet-400'
                                : 'bg-white border-violet-200 text-slate-900 placeholder:text-slate-400 focus:border-violet-500 shadow-2xs'
                        }`}
                    />
                </div>
            )}

            {/* =========================================================================
                2. ROYAL VIOLET -> FUCHSIA SEGMENTED FILTER PILLS
                ========================================================================= */}
            <div className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-full border ${
                isDark ? 'bg-[#0D1322]/90 border-white/[0.07]' : 'bg-white/90 border-violet-100 shadow-2xs'
            }`}>
                {filterTabs.map((tab) => {
                    const active = filter === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => { playAppSound('tap'); setFilter(tab.id); }}
                            style={active ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                            className={`h-8 px-3.5 rounded-full text-[11.5px] font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                                active
                                    ? 'text-white shadow-[0_6px_14px_-4px_rgba(139,92,246,0.55)]'
                                    : isDark
                                        ? 'text-slate-400 hover:text-white'
                                        : 'text-slate-500 hover:text-[#6D28D9]'
                            }`}
                        >
                            <span>{tab.label}</span>
                            {tab.count !== undefined && (
                                <span className={`text-[10px] font-mono px-1.5 py-[1px] rounded-full ${
                                    active
                                        ? 'bg-white/20 text-white'
                                        : isDark ? 'bg-white/[0.06] text-slate-400' : 'bg-violet-50 text-violet-600'
                                }`}>
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* =========================================================================
                3. DATE-GROUPED EDITORIAL LEDGER CARDS (ZERO CLUTTER!)
                ========================================================================= */}
            {loading ? (
                <div className={`rounded-[26px] border py-14 flex flex-col items-center justify-center gap-2.5 ${
                    isDark ? 'bg-[#0D1322] border-white/[0.07]' : 'bg-white border-violet-100'
                }`}>
                    <Loader2 size={22} className="animate-spin text-violet-500" />
                    <span className="text-[12px] font-semibold text-slate-400">
                        {lang === 'bn' ? 'লেনদেন লোড হচ্ছে...' : 'Loading ledger...'}
                    </span>
                </div>
            ) : groupedByDay.length === 0 ? (
                <div className={`rounded-[26px] border py-12 px-6 text-center flex flex-col items-center ${
                    isDark ? 'bg-[#0D1322] border-white/[0.07]' : 'bg-white border-violet-100'
                }`}>
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-2.5 border ${
                        isDark ? 'bg-violet-500/14 border-violet-400/25 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
                    }`}>
                        <Clock size={20} />
                    </div>
                    <p className={`font-black text-[14px] ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {lang === 'bn' ? 'কোনো লেনদেন পাওয়া যায়নি' : 'No Transactions Found'}
                    </p>
                    <p className="text-[11.5px] text-slate-400 mt-1 max-w-[230px]">
                        {lang === 'bn' ? 'নির্বাচিত ফিল্টারে কোনো লেনদেনের রেকর্ড নেই।' : 'No transactions match your current filter or search.'}
                    </p>
                </div>
            ) : (
                <div className="space-y-3.5">
                    {groupedByDay.map((group) => (
                        <div key={group.key} className="space-y-1.5">
                            {/* Clean Editorial Day Divider */}
                            <div className="flex items-center justify-between px-1.5">
                                <span className={`text-[10.5px] font-extrabold uppercase tracking-wider ${
                                    isDark ? 'text-violet-300/80' : 'text-[#6D28D9]/80'
                                }`}>
                                    {group.label}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400">
                                    {group.items.length} {group.items.length === 1 ? (lang === 'bn' ? 'টি' : 'entry') : (lang === 'bn' ? 'টি' : 'entries')}
                                </span>
                            </div>

                            {/* Frosted Day Sheet */}
                            <div className={`rounded-[24px] border overflow-hidden divide-y ${
                                isDark
                                    ? 'bg-[#0D1322] border-white/[0.07] divide-white/[0.05] shadow-[0_10px_28px_-12px_rgba(0,0,0,0.55)]'
                                    : 'bg-white border-violet-100/90 divide-violet-50 shadow-[0_10px_26px_-14px_rgba(109,40,217,0.14)]'
                            }`}>
                                {group.items.map(({ tx, ts, rowKey }) => {
                                    const d = getItemDetails(tx);
                                    const isOpen = expandedKey === rowKey;
                                    const timeStr = new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                    const fullDateStr = new Date(ts).toLocaleString('en-US', {
                                        month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
                                    });

                                    return (
                                        <div key={rowKey}>
                                            <button
                                                type="button"
                                                onClick={() => { playAppSound('tap'); setExpandedKey(isOpen ? null : rowKey); }}
                                                className={`w-full flex items-center justify-between px-3.5 py-3 text-left transition-colors cursor-pointer ${
                                                    isOpen
                                                        ? (isDark ? 'bg-violet-500/[0.08]' : 'bg-violet-50/55')
                                                        : (isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-violet-50/35')
                                                }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0 pr-2">
                                                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${d.iconWrap}`}>
                                                        <d.Icon size={17} strokeWidth={2.2} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className={`font-bold text-[13px] leading-tight truncate ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                                                                {d.title}
                                                            </p>
                                                            {d.isPending && (
                                                                <span className="px-1.5 py-[1px] rounded-full text-[8.5px] font-black uppercase bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                                                                    {lang === 'bn' ? 'পেন্ডিং' : 'Pending'}
                                                                </span>
                                                            )}
                                                            {d.isRejected && (
                                                                <span className="px-1.5 py-[1px] rounded-full text-[8.5px] font-black uppercase bg-rose-500/15 text-rose-500 border border-rose-500/30 shrink-0">
                                                                    {lang === 'bn' ? 'বাতিল' : 'Rejected'}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                                                            {d.subtitle}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <p className={`font-extrabold text-[13.5px] tabular-nums leading-tight ${
                                                        d.isRejected
                                                            ? 'text-slate-400 line-through'
                                                            : d.isCredit
                                                                ? 'text-emerald-500'
                                                                : (isDark ? 'text-white' : 'text-[#1E1B4B]')
                                                    }`}>
                                                        {d.isCredit ? `+৳${formatMoney(d.bdtAmount)}` : `−৳${formatMoney(d.bdtAmount)}`}
                                                    </p>
                                                    <p className="text-[10px] font-medium text-slate-400 mt-0.5 tabular-nums">
                                                        {timeStr}
                                                    </p>
                                                </div>
                                            </button>

                                            {/* Tap-to-Expand Inline Mini Receipt */}
                                            {isOpen && (
                                                <div className={`px-3.5 pb-3 pt-2 border-t text-[11px] space-y-1.5 animate-in fade-in duration-150 ${
                                                    isDark ? 'bg-[#090E1B]/80 border-white/[0.05]' : 'bg-violet-50/35 border-violet-100/70'
                                                }`}>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-slate-400 font-semibold">{lang === 'bn' ? 'সময়' : 'Timestamp'}</span>
                                                        <span className={`font-bold tabular-nums ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{fullDateStr}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-slate-400 font-semibold">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</span>
                                                        <span className={`font-extrabold uppercase text-[10px] px-2 py-0.5 rounded-full ${
                                                            d.isRejected
                                                                ? 'bg-rose-500/15 text-rose-500'
                                                                : d.isPending
                                                                    ? 'bg-amber-500/15 text-amber-500'
                                                                    : 'bg-emerald-500/15 text-emerald-500'
                                                        }`}>
                                                            {d.status}
                                                        </span>
                                                    </div>
                                                    {d.detailRows.map((row, rIdx) => {
                                                        const copyKey = `${rowKey}_${rIdx}`;
                                                        const isCopied = copiedRefKey === copyKey;
                                                        return (
                                                            <div key={rIdx} className="flex items-center justify-between gap-3">
                                                                <span className="text-slate-400 font-semibold shrink-0">{row.label}</span>
                                                                {row.copyable ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => handleCopyRef(e, copyKey, row.raw || row.value)}
                                                                        className={`inline-flex items-center gap-1 font-mono font-bold text-[10.5px] px-2 py-0.5 rounded-full border cursor-pointer transition active:scale-95 ${
                                                                            isCopied
                                                                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500'
                                                                                : isDark
                                                                                    ? 'bg-white/[0.05] border-white/[0.09] text-violet-200'
                                                                                    : 'bg-white border-violet-200 text-[#6D28D9]'
                                                                        }`}
                                                                    >
                                                                        <span className="truncate max-w-[155px]">{row.value}</span>
                                                                        {isCopied ? <Check size={10} /> : <Copy size={10} />}
                                                                    </button>
                                                                ) : (
                                                                    <span className={`font-bold truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{row.value}</span>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* Clean Load More Pill (Smooth Pagination) */}
                    {filteredHistory.length > visibleLimit && (
                        <div className="pt-1 flex justify-center">
                            <button
                                type="button"
                                onClick={() => { playAppSound('tap'); setVisibleLimit(prev => prev + 25); }}
                                className={`h-10 px-5 rounded-full text-[12px] font-extrabold border transition active:scale-95 cursor-pointer flex items-center gap-2 ${
                                    isDark
                                        ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                                        : 'bg-white border-violet-200 text-[#6D28D9] shadow-2xs hover:bg-violet-50'
                                }`}
                            >
                                <span>
                                    {lang === 'bn'
                                        ? `আরো দেখুন (${filteredHistory.length - visibleLimit} টি বাকি)`
                                        : `Load More (${filteredHistory.length - visibleLimit} remaining)`}
                                </span>
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function SantaSettingsOrSnowfallRow({ snowfallEnabled, onToggleSnowfall, twoStepEnabled = false, twoStepLength = 4, darkMode = false, lang = 'en' }) {
  const santaCtx = useSantaCompanion();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const pendingActionRef = useRef(null);

  const handleRequestPin = (onVerified) => {
    pendingActionRef.current = onVerified;
    setPinError('');
    setPinModalOpen(true);
  };

  const handleConfirmPin = async (enteredPin) => {
    setPinSubmitting(true);
    setPinError('');
    try {
      const uid = window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 123456789;
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (!isLocal) {
        const res = await fetch('/api/two-step/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: uid, pin: enteredPin })
        }).then(r => r.json()).catch(() => null);
        if (res && res.success === false) {
          setPinError(res.error || (lang === 'bn' ? 'পিন সঠিক নয়!' : 'Incorrect PIN!'));
          setPinSubmitting(false);
          return;
        }
      }
      setPinModalOpen(false);
      if (typeof pendingActionRef.current === 'function') {
        pendingActionRef.current();
        pendingActionRef.current = null;
      }
    } catch (_) {
      setPinError(lang === 'bn' ? 'যাচাই করতে সমস্যা হয়েছে' : 'Verification failed');
    } finally {
      setPinSubmitting(false);
    }
  };

  // If not enabled for this user (Boss-only live preview) or user permanently deleted Santa -> show classic Snowfall card!
  if (!santaCtx || !santaCtx.previewAllowed || santaCtx.permanentlyDeleted) {
    return (
      <div
        onClick={onToggleSnowfall}
        className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
            snowfallEnabled
              ? (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-fuchsia-300' : 'bg-violet-50 border-violet-200/80 text-violet-600')
              : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-400')
          }`}>
            <SnowflakeIcon size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-nowrap">
              <span className="font-extrabold text-slate-900 dark:text-white text-[12.5px] leading-tight truncate">
                {lang === 'bn' ? 'স্নোফল ইফেক্ট' : 'Snowfall Effect'}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${
                snowfallEnabled
                  ? 'bg-violet-500/12 text-violet-600 dark:text-fuchsia-300 border-violet-500/25'
                  : 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/20'
              }`}>
                {snowfallEnabled ? (lang === 'bn' ? 'চালু (ON)' : 'ON') : (lang === 'bn' ? 'বন্ধ (OFF)' : 'OFF')}
              </span>
            </div>
            <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
              {lang === 'bn' ? 'উইন্টার স্নো অ্যানিমেশন চালু বা বন্ধ করুন' : 'Toggle winter snowfall physics animation'}
            </span>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={snowfallEnabled}
          aria-label="Toggle Snowfall Effect"
          onClick={(e) => { e.stopPropagation(); onToggleSnowfall?.(); }}
          style={snowfallEnabled ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' } : undefined}
          className={`relative w-[44px] h-[24px] rounded-full shrink-0 transition-all duration-300 cursor-pointer touch-manipulation ${
            snowfallEnabled
              ? 'shadow-[0_4px_12px_rgba(139,92,246,0.45)]'
              : (darkMode ? 'bg-slate-700' : 'bg-slate-200')
          }`}
        >
          <span
            className={`absolute top-[3px] left-[3px] w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
              snowfallEnabled ? 'translate-x-[20px]' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    );
  }

  return (
    <>
      <SantaSettingsCard
        snowfallEnabled={snowfallEnabled}
        onToggleSnowfall={onToggleSnowfall}
        twoStepEnabled={twoStepEnabled}
        onRequestTwoStepPin={handleRequestPin}
        darkMode={darkMode}
        lang={lang}
      />
      <TwoStepPinModal
        isOpen={pinModalOpen}
        onClose={() => !pinSubmitting && setPinModalOpen(false)}
        onConfirmPin={handleConfirmPin}
        pinLength={twoStepLength}
        isSubmitting={pinSubmitting}
        errorText={pinError}
        titleBn="স্থায়ী সান্তা ডিলিট যাচাই"
        titleEn="Verify Permanent Santa Delete"
        subtitleBn="সান্তা চিরতরে মুছে ফেলতে আপনার ২-স্টেপ পিন দিন"
        subtitleEn="Enter your 2-Step Security PIN to permanently remove Santa"
        darkMode={darkMode}
        lang={lang}
      />
    </>
  );
}

function ProfilePage({ onGoToLeaderboard, user, balance, mbsId, lang = 'en', t, onSetLang, darkMode = false, onToggleDarkMode, snowfallEnabled = true, onToggleSnowfall, fiatWallet, fiatWithdrawPending, withdrawConfig, twoStepEnabled = false, twoStepLength = 4, onGoToTwoStep, onGoToSettings, onGoToNftPasses, onGoToSupport, onGoToTransfer, onGoToWithdraw, onGoToHistory, onGoToReferral, onOpenTrustPage, setFiatWallet, setIsModalOpen, reloadData }) {
  const [withdrawing, setWithdrawing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [gramProofs, setGramProofs] = useState([]);
  const [payoutChannelUrl, setPayoutChannelUrl] = useState('https://t.me/TrustPay_payout');

  useEffect(() => {
    let mounted = true;
    fetchPublicPayouts().then(res => {
      if (!mounted || !res) return;
      if (res.payoutChannelUrl) setPayoutChannelUrl(res.payoutChannelUrl);
      if (Array.isArray(res.payouts)) {
        setGramProofs(res.payouts.filter(p => String(p.asset || 'GRAM').toUpperCase() === 'GRAM'));
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const handleOpenLiveProofs = () => {
    const url = payoutChannelUrl || 'https://t.me/TrustPay_payout';
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(url);
        return;
      }
    } catch (_) {}
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const displayId = mbsId || user?.mbsId || (user?.id ? 'MBS' + String(user.id).slice(-5) : 'MBS00000');

  const isWithdrawGloballyEnabled = withdrawConfig?.withdrawEnabled !== false;
  const isBkashAllowed = withdrawConfig?.bkashWithdrawEnabled !== false;
  const isNagadAllowed = withdrawConfig?.nagadWithdrawEnabled !== false;
  const isSavedWalletBkash = String(fiatWallet?.method || '').toLowerCase() === 'bkash';
  const isSavedWalletNagad = String(fiatWallet?.method || '').toLowerCase() === 'nagad';
  const isSavedMethodDisabled = (isSavedWalletBkash && !isBkashAllowed) || (isSavedWalletNagad && !isNagadAllowed);

  const handleCopyId = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(displayId);
    }
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  // Dual-Wallet Helpers (bKash & Nagad stored independently so neither overwrites the other)
  const savedBkashNum = fiatWallet?.bkashNumber || (String(fiatWallet?.method || '').toLowerCase() === 'bkash' ? fiatWallet?.number : '') || '';
  const savedNagadNum = fiatWallet?.nagadNumber || (String(fiatWallet?.method || '').toLowerCase() === 'nagad' ? fiatWallet?.number : '') || '';
  const savedHolderName = fiatWallet?.name || fiatWallet?.bkashName || fiatWallet?.nagadName || '';

  // Inline Wallet Setup Drawer State (Replaces old clunky popup modal)
  const [isEditingWallet, setIsEditingWallet] = useState(false);
  const [walletMethod, setWalletMethod] = useState(() => fiatWallet?.method || (isNagadAllowed && !isBkashAllowed ? 'Nagad' : 'bKash'));
  const [bkashInputNumber, setBkashInputNumber] = useState(() => savedBkashNum);
  const [nagadInputNumber, setNagadInputNumber] = useState(() => savedNagadNum);
  const [walletName, setWalletName] = useState(() => savedHolderName);
  const [isSaving, setIsSaving] = useState(false);
  const [txStatus, setTxStatus] = useState(null);
  const [txMessage, setTxMessage] = useState('');

  const activeInputNumber = walletMethod === 'bKash' ? bkashInputNumber : nagadInputNumber;

  useEffect(() => {
    if (setIsModalOpen) {
      setIsModalOpen(showLanguageModal || !!txStatus);
    }
  }, [showLanguageModal, txStatus, setIsModalOpen]);

  const openInlineWalletEditor = (preferredMethod) => {
    playAppSound('tap');
    const nextMethod = (preferredMethod === 'bKash' || preferredMethod === 'Nagad')
      ? preferredMethod
      : (fiatWallet?.method || (isNagadAllowed && !isBkashAllowed ? 'Nagad' : 'bKash'));
    setWalletMethod(nextMethod);
    setBkashInputNumber(savedBkashNum);
    setNagadInputNumber(savedNagadNum);
    setWalletName(savedHolderName || user?.first_name || '');
    setIsEditingWallet(true);
  };

  const handleQuickSwitchSavedMethod = async (targetMethod) => {
    const targetNum = targetMethod === 'bKash' ? savedBkashNum : savedNagadNum;
    if (!targetNum) {
      openInlineWalletEditor(targetMethod);
      return;
    }
    if (fiatWallet?.method === targetMethod && fiatWallet?.number === targetNum) return;
    playAppSound('tap');
    const nextWalletObj = {
      ...fiatWallet,
      method: targetMethod,
      number: targetNum,
      name: savedHolderName || user?.first_name || 'User',
      bkashNumber: savedBkashNum,
      nagadNumber: savedNagadNum
    };
    setFiatWallet(nextWalletObj);
    try {
      const res = await saveFiatWallet({
        userId: user?.id || 123456789,
        method: targetMethod,
        number: targetNum,
        name: nextWalletObj.name,
        bkashNumber: savedBkashNum,
        nagadNumber: savedNagadNum
      });
      if (res?.fiatWallet) setFiatWallet(res.fiatWallet);
    } catch (_) {}
  };

  const triggerWithdrawNav = (afterFn) => {
    if (withdrawing) return;
    playAppSound('tap');
    setWithdrawing(true);
    setTimeout(() => {
      setWithdrawing(false);
      if (afterFn) afterFn();
    }, 260);
  };

  const handleWithdrawClick = () => {
    if (withdrawing) return;
    if (!fiatWallet) {
      triggerWithdrawNav(openInlineWalletEditor);
      return;
    }
    if (!isWithdrawGloballyEnabled) {
      playAppSound('error');
      const msg = withdrawConfig?.withdrawDisabledNotice || (lang === 'bn'
        ? 'উইথড্র সিস্টেম সাময়িকভাবে রক্ষণাবেক্ষণের জন্য বন্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
        : 'Withdrawal system is temporarily paused for maintenance.');
      if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
      else alert(msg);
      return;
    }
    if (isSavedWalletBkash && !isBkashAllowed) {
      if (isNagadAllowed && savedNagadNum) {
        triggerWithdrawNav(() => { handleQuickSwitchSavedMethod('Nagad'); onGoToWithdraw(); });
        return;
      }
      playAppSound('error');
      const msg = lang === 'bn'
        ? '⚠️ বর্তমানে বিকাশের (bKash) মাধ্যমে উইথড্র বন্ধ রয়েছে! আপনি বিকাশ নাম্বার সেভ করে রাখতে পারবেন, তবে এখন টাকা উত্তোলন (Withdraw) করতে হলে অনুগ্রহ করে নগদ (Nagad) ওয়ালেট ব্যবহার করুন।'
        : '⚠️ Withdrawals via bKash are currently disabled! Your bKash wallet is saved, but to withdraw funds right now please switch to Nagad.';
      if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
      else alert(msg);
      return;
    }
    if (isSavedWalletNagad && !isNagadAllowed) {
      if (isBkashAllowed && savedBkashNum) {
        triggerWithdrawNav(() => { handleQuickSwitchSavedMethod('bKash'); onGoToWithdraw(); });
        return;
      }
      playAppSound('error');
      const msg = lang === 'bn'
        ? '⚠️ বর্তমানে নগদের (Nagad) মাধ্যমে উইথড্র বন্ধ রয়েছে! আপনি নগদ নাম্বার সেভ করে রাখতে পারবেন, তবে এখন টাকা উত্তোলন (Withdraw) করতে হলে অনুগ্রহ করে বিকাশ (bKash) ওয়ালেট ব্যবহার করুন।'
        : '⚠️ Withdrawals via Nagad are currently disabled! Your Nagad wallet is saved, but to withdraw funds right now please switch to bKash.';
      if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
      else alert(msg);
      return;
    }
    triggerWithdrawNav(onGoToWithdraw);
  };

  const handleSaveWallet = async () => {
    const cleanBkash = String(bkashInputNumber || '').trim();
    const cleanNagad = String(nagadInputNumber || '').trim();
    const cleanHolder = String(walletName || '').trim();
    const currentTabNum = walletMethod === 'bKash' ? cleanBkash : cleanNagad;
    if ((!cleanBkash && !cleanNagad) || !cleanHolder) return;

    const chosenMethod = currentTabNum ? walletMethod : (cleanBkash ? 'bKash' : 'Nagad');
    const chosenNumber = chosenMethod === 'bKash' ? cleanBkash : cleanNagad;

    setIsSaving(true);
    try {
      const res = await saveFiatWallet({
        userId: user?.id || 123456789,
        method: chosenMethod,
        number: chosenNumber,
        name: cleanHolder,
        bkashNumber: cleanBkash,
        nagadNumber: cleanNagad
      });
      const updatedObj = res?.fiatWallet || {
        method: chosenMethod,
        number: chosenNumber,
        name: cleanHolder,
        bkashNumber: cleanBkash,
        bkashName: cleanHolder,
        nagadNumber: cleanNagad,
        nagadName: cleanHolder
      };
      setFiatWallet(updatedObj);
      setIsEditingWallet(false);
      playAppSound('success');
      if (chosenMethod === 'bKash' && !isBkashAllowed) {
        const msg = lang === 'bn'
          ? '✅ আপনার বিকাশ (bKash) ওয়ালেট সফলভাবে সেভ হয়েছে! তবে বর্তমানে বিকাশ উইথড্র সাময়িকভাবে বন্ধ থাকায় এখন বিকাশের মাধ্যমে টাকা উত্তোলন করা যাবে না।'
          : '✅ Your bKash wallet has been saved! Note: bKash withdrawal is currently disabled, so you cannot withdraw via bKash until it reopens.';
        if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
      } else if (chosenMethod === 'Nagad' && !isNagadAllowed) {
        const msg = lang === 'bn'
          ? '✅ আপনার নগদ (Nagad) ওয়ালেট সফলভাবে সেভ হয়েছে! তবে বর্তমানে নগদ উইথড্র সাময়িকভাবে বন্ধ থাকায় এখন নগদের মাধ্যমে টাকা উত্তোলন করা যাবে না।'
          : '✅ Your Nagad wallet has been saved! Note: Nagad withdrawal is currently disabled, so you cannot withdraw via Nagad until it reopens.';
        if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
      }
    } catch (e) {
      playAppSound('error');
      WebApp.showAlert(e.message || 'Failed to save wallet');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-md mx-auto pb-1 relative">
      {/* =========================================================================
          1. CARD-LESS LUXURY IDENTITY HERO STAGE (Matches HomePage & TasksPage!)
          ========================================================================= */}
      <div className="relative pt-1 pb-1 px-0.5 overflow-visible">
        {/* Signature Botanical Rose Branch Line-Art on Right */}
        <img
          src={roseBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -right-4 -top-5 w-44 h-44 object-contain ${
            darkMode ? 'opacity-[0.26] brightness-125' : 'opacity-[0.45]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 75% 35%, black 52%, transparent 94%)',
            maskImage: 'radial-gradient(circle at 75% 35%, black 52%, transparent 94%)'
          }}
        />

        <div className="relative z-10 flex items-center gap-3.5">
          {/* Sculpted Avatar with Luminous Violet-Fuchsia Halo Ring + Top-Left Santa Hat */}
          <div className="relative shrink-0 overflow-visible">
            <style>{`
              @keyframes tpSantaHatSway {
                0%, 100% { transform: rotate(-16deg) translateY(0px); }
                50% { transform: rotate(-13.5deg) translateY(-1px); }
              }
              .tp-santa-hat-sway { animation: tpSantaHatSway 4.6s ease-in-out infinite; }
            `}</style>
            <TrustPaySantaHat className="absolute -top-[18px] -left-[15px] w-[42px] h-[36px] z-20" />
            <div
              className="p-[2.5px] rounded-[22px] shadow-[0_10px_24px_-6px_rgba(124,58,237,0.45)]"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #A855F7 52%, #EC4899 100%)' }}
            >
              <div className={`rounded-[19.5px] overflow-hidden ${darkMode ? 'bg-[#0B1020]' : 'bg-white'}`}>
                <UserAvatarBox
                  userId={user?.id}
                  photoUrl={user?.photo_url}
                  name={user?.first_name}
                  sizeClass="w-[62px] h-[62px] rounded-[19.5px] text-xl"
                />
              </div>
            </div>
            <div className={`absolute -bottom-1 -right-1 w-[22px] h-[22px] rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 border-2 flex items-center justify-center text-[10px] text-white font-black shadow-md ${
              darkMode ? 'border-[#070B14]' : 'border-[#F7F6FF]'
            }`}>
              ✓
            </div>
          </div>

          {/* Identity Details + Copyable ID & Balance Strip */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className={`text-[19px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {user?.first_name || 'User'}
              </h2>
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold inline-flex items-center gap-1 shrink-0 border ${
                darkMode
                  ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{lang === 'bn' ? 'ভেরিফাইড' : 'Verified'}</span>
              </span>
            </div>

            <p className={`text-[12px] font-semibold truncate mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              @{user?.username || 'user'}
            </p>

            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              <button
                type="button"
                onClick={handleCopyId}
                className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold px-2.5 py-1 rounded-full cursor-pointer transition-all select-none active:scale-95 border backdrop-blur-md ${
                  copiedId
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35'
                    : darkMode
                      ? 'bg-white/[0.06] text-violet-200 border-white/[0.1] hover:bg-white/[0.1]'
                      : 'bg-white/90 text-violet-700 border-violet-200/80 shadow-2xs hover:bg-violet-50'
                }`}
                title="Copy ID"
              >
                <span>{displayId}</span>
                {copiedId ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} className="opacity-70" />}
              </button>

              <span className={`inline-flex items-center gap-1 text-[10.5px] font-mono font-extrabold px-2.5 py-1 rounded-full border backdrop-blur-md ${
                darkMode
                  ? 'bg-violet-500/12 text-fuchsia-200 border-violet-400/25'
                  : 'bg-white/90 text-slate-800 border-slate-200/90 shadow-2xs'
              }`}>
                <span className="text-violet-500 font-sans font-black">৳</span>
                <span>{Number(balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Withdraw moved to Home Quick Actions for 1-Tap Access */}

      {/* Official TrustPay TON NFT Passes Showcase Card (Permanent Access Even If Home Float Dismissed) */}
      <div className="relative">
      <SantaButtonPerch tab="profile" align="right" offsetBottom={-16} size={86} />
      <button
        type="button"
        onClick={onGoToNftPasses}
        className={`w-full relative overflow-hidden text-left p-3.5 rounded-[24px] border transition-all active:scale-[0.98] cursor-pointer group ${
          darkMode
            ? 'bg-gradient-to-r from-[#160B2B] via-[#120A24] to-[#0E1425] border-fuchsia-500/35 hover:border-fuchsia-400/60 shadow-[0_14px_30px_-14px_rgba(217,70,239,0.4)]'
            : 'bg-gradient-to-r from-purple-50 via-white to-fuchsia-50 border-fuchsia-200/90 shadow-[0_12px_26px_-12px_rgba(168,85,247,0.25)]'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center p-1 border shrink-0 ${
            darkMode
              ? 'bg-[#0B0618] border-fuchsia-400/45 shadow-[0_8px_18px_-4px_rgba(217,70,239,0.55)]'
              : 'bg-purple-100/70 border-fuchsia-300/70 shadow-[0_8px_16px_-4px_rgba(168,85,247,0.3)]'
          }`}>
            <img src="/app/nft-royal-floating.png" alt="NFT Passes" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-nowrap">
              <p className={`text-[14px] font-black leading-tight whitespace-nowrap shrink-0 ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'bn' ? 'NFT পাস' : 'NFT Passes'}
              </p>
              <span
                className="px-2 py-0.5 rounded-full text-[8.5px] font-black tracking-wide text-white whitespace-nowrap shrink-0 shadow-sm"
                style={{ background: 'linear-gradient(135deg, #9333EA 0%, #D946EF 100%)' }}
              >
                {lang === 'bn' ? 'লিমিটেড এডিশন' : 'LIMITED EDITION'}
              </span>
            </div>
            <p className={`text-[10.5px] font-semibold mt-0.5 truncate ${darkMode ? 'text-fuchsia-200/80' : 'text-purple-700/85'}`}>
              {lang === 'bn' ? '১০ রেফারে ফ্রি Pioneer · ৳২০-তে Royal VIP' : 'Free at 10 Referrals · Royal Elite ৳20'}
            </p>
          </div>
          <ChevronRight size={17} className={darkMode ? 'text-fuchsia-300 shrink-0' : 'text-purple-600 shrink-0'} />
        </div>
      </button>
      </div>

      {/* =========================================================================
          3. 2-COLUMN BENTO QUICK HIGHLIGHTS (Refer & Earn + 2-Step Security)
          ========================================================================= */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Bento 1: Refer Friends & Earn */}
        <button
          type="button"
          onClick={onGoToReferral}
          className={`relative overflow-hidden text-left p-3.5 rounded-[24px] border transition-all active:scale-[0.97] cursor-pointer group ${
            darkMode
              ? 'bg-[#0E1425]/92 border-white/[0.08] hover:border-fuchsia-500/40'
              : 'bg-white/95 border-fuchsia-200/70 shadow-[0_10px_24px_-12px_rgba(217,70,239,0.2)] hover:border-fuchsia-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-2.5">
            <div
              className="w-9 h-9 rounded-2xl text-white flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(217,70,239,0.55)]"
              style={{ background: 'linear-gradient(135deg, #D946EF 0%, #9333EA 100%)' }}
            >
              <Gift size={16} />
            </div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 border border-fuchsia-500/25">
              +৳5 / REF
            </span>
          </div>
          <p className={`text-[12.5px] font-black leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            {lang === 'bn' ? 'রেফার ও আয়' : 'Refer & Earn'}
          </p>
          <p className={`text-[10px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'bn' ? 'প্রতি রেফারে ৳৫ বোনাস' : 'Instant ৳5 per friend'}
          </p>
        </button>

        {/* Bento 2: 2-Step Security */}
        <button
          type="button"
          onClick={onGoToTwoStep}
          className={`relative overflow-hidden text-left p-3.5 rounded-[24px] border transition-all active:scale-[0.97] cursor-pointer group ${
            darkMode
              ? 'bg-[#0E1425]/92 border-white/[0.08] hover:border-emerald-500/40'
              : 'bg-white/95 border-emerald-200/70 shadow-[0_10px_24px_-12px_rgba(16,185,129,0.18)] hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-2.5">
            <div
              className="w-9 h-9 rounded-2xl text-white flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)]"
              style={{ background: 'linear-gradient(135deg, #10B981 0%, #0D9488 100%)' }}
            >
              <ShieldCheck size={16} />
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${
              twoStepEnabled
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/25'
            }`}>
              {twoStepEnabled ? (lang === 'bn' ? `${twoStepLength} পিন ON` : `${twoStepLength}-PIN ON`) : (lang === 'bn' ? 'বন্ধ' : 'OFF')}
            </span>
          </div>
          <p className={`text-[12.5px] font-black leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            {lang === 'bn' ? 'TPK লক' : 'TPK Security'}
          </p>
          <p className={`text-[10px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'bn' ? 'TrustPay Key ও 2FA' : 'TrustPay Key & 2FA'}
          </p>
        </button>
      </div>

      {/* =========================================================================
          4. SCULPTED ACCOUNT & SUPPORT SUITE (Clean Modern Rows + Sakura Accent)
          ========================================================================= */}
      <div className={`relative overflow-hidden p-2 rounded-[26px] border transition-all ${
        darkMode
          ? 'bg-[#0E1425]/92 border-white/[0.08] text-white'
          : 'bg-white/95 border-slate-200/80 text-slate-900 shadow-[0_10px_28px_-14px_rgba(79,70,229,0.12)]'
      }`}>
        <img
          src={sakuraBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -top-4 -right-4 w-28 h-28 object-contain ${
            darkMode ? 'opacity-[0.12] brightness-125' : 'opacity-[0.18]'
          }`}
        />

        <div className={`relative z-10 divide-y ${darkMode ? 'divide-white/[0.05]' : 'divide-slate-100'}`}>
          {/* Settings (Haptic, Sound & Apps Shortcut) */}
          <div
            onClick={onGoToSettings}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-violet-600'
              }`}>
                <Settings size={16} strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <span className="font-extrabold text-slate-900 dark:text-white text-[12.5px] leading-tight truncate">
                    {lang === 'bn' ? 'সেটিংস' : 'Settings'}
                  </span>
                </div>
                <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                  {lang === 'bn' ? 'হ্যাপটিক, সাউন্ড ও হোম স্ক্রিন অ্যাপ' : 'Haptic, Sound & Apps shortcut'}
                </span>
              </div>
            </div>
            <ChevronRight size={15} className="text-slate-400 group-hover:text-violet-500 transition-colors shrink-0" />
          </div>

          {/* 0. Santa Settings (Replaces Standalone Snowfall Card; restores classic Snowfall if Santa Permanently Deleted!) */}
          <SantaSettingsOrSnowfallRow
            snowfallEnabled={snowfallEnabled}
            onToggleSnowfall={onToggleSnowfall}
            twoStepEnabled={twoStepEnabled}
            twoStepLength={twoStepLength}
            darkMode={darkMode}
            lang={lang}
          />

          {/* 1. Language Setting */}
          <div
            onClick={() => setShowLanguageModal(true)}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                darkMode ? 'bg-blue-500/12 border-blue-500/25 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'
              }`}>
                <Globe size={16} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <span className="font-extrabold text-slate-900 dark:text-white text-[12.5px] leading-tight truncate">
                    {lang === 'bn' ? 'ভাষা পরিবর্তন' : 'Language Setting'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 bg-blue-500/12 text-blue-600 dark:text-blue-300 border-blue-500/25">
                    {lang === 'bn' ? '🇧🇩 বাংলা' : '🇺🇸 English'}
                  </span>
                </div>
                <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                  {lang === 'bn' ? 'বাংলা অথবা English নির্বাচন করুন' : 'Switch Bengali or English UI'}
                </span>
              </div>
            </div>
            <ChevronRight size={15} className="text-slate-400 group-hover:text-violet-500 transition-colors shrink-0" />
          </div>

          {/* 2. Transaction History */}
          <div
            onClick={onGoToHistory}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                darkMode ? 'bg-violet-500/12 border-violet-500/25 text-violet-400' : 'bg-violet-50 border-violet-100 text-violet-600'
              }`}>
                <Clock size={16} />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-slate-900 dark:text-white block text-[12.5px] leading-tight">
                  {lang === 'bn' ? 'ট্রানজ্যাকশন হিস্ট্রি' : 'Transaction History'}
                </span>
                <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                  {lang === 'bn' ? 'সকল লেনদেন ও উইথড্রয়ের বিবরণ' : 'All buys, sells & withdrawals'}
                </span>
              </div>
            </div>
            <ChevronRight size={15} className="text-slate-400 group-hover:text-violet-500 transition-colors shrink-0" />
          </div>

          {/* 3. Customer Support */}
          <div
            onClick={onGoToSupport}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                darkMode ? 'bg-indigo-500/12 border-indigo-500/25 text-indigo-400' : 'bg-indigo-50 border-indigo-100 text-indigo-600'
              }`}>
                <Headphones size={16} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-slate-900 dark:text-white text-[12.5px] leading-tight">
                    {lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Customer Support'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-black bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    24/7
                  </span>
                </div>
                <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                  {lang === 'bn' ? 'হেল্পলাইন ও টিকেট সেন্টার' : 'Live helpline & ticket center'}
                </span>
              </div>
            </div>
            <ChevronRight size={15} className="text-slate-400 group-hover:text-indigo-500 transition-colors shrink-0" />
          </div>

          {/* 4. Video Guide */}
          <div
            onClick={() => {
              if (window.Telegram?.WebApp?.openLink) {
                window.Telegram.WebApp.openLink('https://youtu.be/n1yri5vWLWE');
              } else {
                window.open('https://youtu.be/n1yri5vWLWE', '_blank');
              }
            }}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                darkMode ? 'bg-rose-500/12 border-rose-500/25 text-rose-400' : 'bg-rose-50 border-rose-100 text-rose-600'
              }`}>
                <PlayCircle size={16} />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-slate-900 dark:text-white block text-[12.5px] leading-tight">
                  {lang === 'bn' ? 'কীভাবে কেনাবেচা করবেন?' : 'How to Buy & Sell?'}
                </span>
                <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                  {lang === 'bn' ? 'ভিডিও টিউটোরিয়াল দেখে সহজে শিখুন' : 'Watch step-by-step video guide'}
                </span>
              </div>
            </div>
            <ChevronRight size={15} className="text-slate-400 group-hover:text-rose-500 transition-colors shrink-0" />
          </div>
        </div>
      </div>

      {/* Trust, Referral Leaderboard (৳11,000), About Us, Privacy Policy & Terms — Each Opens Its Own Full-Screen Page! */}
      <div className={`relative rounded-[28px] border overflow-hidden transition-all ${
        darkMode
          ? 'bg-[#0D1322]/95 border-violet-400/20 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-violet-200/80 shadow-[0_12px_30px_-16px_rgba(109,40,217,0.16)]'
      }`}>
        <div
          className="h-[3px] w-full"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />
        <div className={`divide-y ${darkMode ? 'divide-white/[0.06]' : 'divide-violet-100/80'}`}>
          {[
            {
              key: 'referral-leaderboard',
              icon: Trophy,
              color: darkMode ? 'bg-amber-500/15 border-amber-400/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-600',
              title: lang === 'bn' ? 'টপ রেফারেল লিডারবোর্ড' : 'Top Referral Leaderboard',
              sub: lang === 'bn' ? 'মাসিক ৳১১,০০০ গিভঅ্যাওয়ে • টপ ১–২০' : 'Monthly ৳11,000 Giveaway · Top 1–20',
              onClick: () => onOpenTrustPage?.('referral-leaderboard')
            },
            {
              key: 'legal-about',
              icon: Info,
              color: darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-violet-600',
              title: lang === 'bn' ? 'আমাদের সম্পর্কে ও ডেভেলপার' : 'About Us & Founder',
              sub: lang === 'bn' ? 'Maruf Dev </> (@DevByMaruf)' : 'Meet Founder Maruf Dev </> & TrustPay',
              onClick: () => onOpenTrustPage?.('legal-about')
            },
            {
              key: 'legal-privacy',
              icon: Lock,
              color: darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-600',
              title: lang === 'bn' ? 'প্রাইভেসি পলিসি' : 'Privacy Policy',
              sub: lang === 'bn' ? 'ডেটা সুরক্ষা ও অ্যাকাউন্ট নিরাপত্তা নীতি' : 'Data security & privacy policy',
              onClick: () => onOpenTrustPage?.('legal-privacy')
            },
            {
              key: 'legal-terms',
              icon: FileText,
              color: darkMode ? 'bg-sky-500/15 border-sky-400/30 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-600',
              title: lang === 'bn' ? 'টার্মস অব সার্ভিস ও রিফান্ড' : 'Terms & Refund Policy',
              sub: lang === 'bn' ? 'লেনদেন, রিফান্ড ও ফেয়ার ইউজ নিয়ম' : 'Transactions, refunds & fair use rules',
              onClick: () => onOpenTrustPage?.('legal-terms')
            },
            {
              key: 'legal-security',
              icon: ShieldCheck,
              color: darkMode ? 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-300' : 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-600',
              title: lang === 'bn' ? 'অন-চেইন সিকিউরিটি ও স্বচ্ছতা' : 'On-Chain Security & Transparency',
              sub: lang === 'bn' ? 'অ্যাডমিন ট্রেজারি Tonviewer-এ যাচাই করুন' : 'Inspect public TON treasury & 2-Step Vault',
              onClick: () => onOpenTrustPage?.('legal-security')
            }
          ].map((item) => {
            const RowIcon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer active:scale-[0.99] ${
                  darkMode ? 'hover:bg-white/[0.03]' : 'hover:bg-violet-50/40'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 ${item.color}`}>
                    <RowIcon size={16} strokeWidth={2.3} />
                  </div>
                  <div className="min-w-0">
                    <span className={`font-extrabold block text-[12.5px] leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {item.title}
                    </span>
                    <span className="text-[10.5px] text-slate-400 font-medium block truncate mt-0.5">
                      {item.sub}
                    </span>
                  </div>
                </div>
                <ChevronRight size={15} className="text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Verified Payment Proofs — Clean 3 GRAM Payouts + Channel Button */}
      <div className={`relative rounded-[28px] p-4 border overflow-hidden transition-all ${
        darkMode
          ? 'bg-[#0D1322]/95 border-violet-400/20 shadow-[0_16px_36px_-14px_rgba(0,0,0,0.65)]'
          : 'bg-white/95 border-violet-200/80 shadow-[0_14px_34px_-16px_rgba(109,40,217,0.18)]'
      }`}>
        {/* Subtle Luminous Royal Violet -> Fuchsia Top Accent Bar */}
        <div
          className="absolute top-0 left-0 right-0 h-[3px]"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />

        {/* Header Strip */}
        <div className="flex items-center justify-between gap-2 pt-0.5 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)' }}
              className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]"
            >
              <ShieldCheck size={19} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h4 className={`text-[14px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'লাইভ পেমেন্ট প্রুফ' : 'Live Payment Proofs'}
              </h4>
              <p className="text-[10.5px] text-slate-400 font-medium truncate mt-0.5">
                {lang === 'bn' ? 'ভেরিফায়েড রিয়েল-টাইম পে-আউট ও লেনদেন' : 'Verified real-time payouts & settlements'}
              </p>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9.5px] font-black uppercase tracking-wider border shrink-0 ${
            darkMode
              ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            LIVE
          </span>
        </div>

        {/* Clean Unified Airy Ledger (Single Inner Surface with Subtle Hairlines) */}
        {gramProofs.length > 0 ? (
          <div className={`rounded-[22px] border divide-y overflow-hidden mb-3.5 ${
            darkMode
              ? 'bg-[#121A30]/75 border-white/[0.07] divide-white/[0.06]'
              : 'bg-violet-50/35 border-violet-100/90 divide-violet-100/80'
          }`}>
            {gramProofs.slice(0, 3).map((p) => {
              const isWithdraw = p.type === 'withdraw';
              const isSell = p.type === 'sell';
              const isUsdt = String(p.asset || '').toUpperCase() === 'USDT';
              const timeStr = p.ts
                ? new Date(p.ts).toLocaleString('en-US', { month: 'short', day: 'numeric' })
                : '';
              const rowTitle = isWithdraw
                ? `${p.asset || 'bKash'} Payout`
                : isSell
                  ? `${p.asset || 'GRAM'} Sell`
                  : `${p.asset || 'GRAM'} Payout`;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2.5 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border ${
                      darkMode ? 'bg-[#0D1322] border-white/[0.08]' : 'bg-white border-violet-100 shadow-2xs'
                    }`}>
                      {isWithdraw ? (
                        <Wallet size={17} className="text-emerald-500" />
                      ) : isUsdt ? (
                        <UsdtTokenLogo size={24} />
                      ) : (
                        <GramTokenLogo size={24} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[12px] font-extrabold truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          {rowTitle}
                        </span>
                        <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5 tabular-nums">
                        ID {p.maskedUser}{timeStr ? ` · ${timeStr}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p className={`text-[12px] font-black leading-tight tabular-nums ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                        {p.assetText || `${Number(p.gramAmount || 0).toFixed(2)} ${p.asset || 'GRAM'}`}
                      </p>
                      <span className={`inline-block mt-0.5 px-1.5 py-[1px] rounded-md text-[9.5px] font-extrabold tabular-nums ${
                        darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        ৳{Number(p.amountBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {p.explorerUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = p.explorerUrl;
                          if (window.Telegram?.WebApp?.openLink && !target.includes('t.me/')) {
                            window.Telegram.WebApp.openLink(target);
                          } else if (window.Telegram?.WebApp?.openTelegramLink && target.includes('t.me/')) {
                            window.Telegram.WebApp.openTelegramLink(target);
                          } else {
                            window.open(target, '_blank', 'noopener,noreferrer');
                          }
                        }}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-black flex items-center gap-1 border active:scale-95 transition cursor-pointer ${
                          darkMode
                            ? 'bg-violet-500/20 border-violet-400/35 text-violet-200'
                            : 'bg-white border-violet-200 text-violet-700 shadow-2xs'
                        }`}
                      >
                        <span>{p.verifiedOnChain ? 'TX' : 'Proof'}</span>
                        <ExternalLink size={9.5} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`text-center py-4 px-3 rounded-[20px] border text-[11px] font-medium mb-3.5 ${
            darkMode ? 'bg-white/[0.03] border-white/[0.06] text-slate-400' : 'bg-violet-50/40 border-violet-100 text-slate-500'
          }`}>
            {lang === 'bn'
              ? 'সকল লাইভ পেমেন্ট প্রুফ দেখতে নিচের বাটনে ক্লিক করুন (@TrustPay_payout)'
              : 'Tap below to inspect live verified payouts on @TrustPay_payout'}
          </div>
        )}

        {/* Signature Royal Violet -> Fuchsia Full-Width Channel Pill CTA */}
        <button
          type="button"
          onClick={handleOpenLiveProofs}
          style={{
            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            boxShadow: '0 12px 24px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.35)'
          }}
          className="w-full h-[46px] px-4 rounded-full text-white font-black text-[12.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
        >
          <CheckCircle2 size={15} strokeWidth={2.4} />
          <span>{lang === 'bn' ? 'অফিশিয়াল পে-আউট চ্যানেল দেখুন' : 'View All on @TrustPay_payout'}</span>
          <ExternalLink size={13} />
        </button>
      </div>

      {/* Interactive Language Selector Popup Modal (Portal to document.body for edge-to-edge full screen backdrop) */}
      {showLanguageModal && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setShowLanguageModal(false)}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={e => e.stopPropagation()}
            className={`relative w-full max-w-[340px] p-5 rounded-3xl shadow-2xl border transition-all animate-in zoom-in-95 slide-in-from-bottom-4 overflow-hidden ${
              darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-800/60 shadow-2xs">
                  <Globe size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                    {lang === 'bn' ? 'ভাষা নির্বাচন করুন' : 'Select Language'}
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                    {lang === 'bn' ? 'আপনার পছন্দের ভাষা বেছে নিন' : 'Choose your preferred language'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLanguageModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  if (onSetLang) onSetLang('bn');
                  if (window.Telegram?.WebApp?.HapticFeedback) {
                    window.Telegram.WebApp.HapticFeedback.selectionChanged();
                  }
                  setShowLanguageModal(false);
                }}
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-blue-500/10 border-blue-500/50 shadow-xs ring-1 ring-blue-500/30'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl select-none leading-none">🇧🇩</span>
                  <div className="text-left">
                    <span className={`text-sm font-black block leading-tight ${
                      lang === 'bn' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-800 dark:text-slate-200'
                    }`}>
                      বাংলা
                    </span>
                    <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium">
                      Bengali Language
                    </span>
                  </div>
                </div>

                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                  lang === 'bn'
                    ? 'border-blue-600 dark:border-blue-500 bg-blue-600 dark:bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.35)]'
                    : 'border-slate-300 dark:border-slate-600 bg-transparent'
                }`}>
                  {lang === 'bn' && (
                    <div className="w-2 h-2 rounded-full bg-white animate-in zoom-in-75 duration-150" />
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onSetLang) onSetLang('en');
                  if (window.Telegram?.WebApp?.HapticFeedback) {
                    window.Telegram.WebApp.HapticFeedback.selectionChanged();
                  }
                  setShowLanguageModal(false);
                }}
                className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                  lang === 'en'
                    ? 'bg-blue-500/10 border-blue-500/50 shadow-xs ring-1 ring-blue-500/30'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl select-none leading-none">🇺🇸</span>
                  <div className="text-left">
                    <span className={`text-sm font-black block leading-tight ${
                      lang === 'en' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-800 dark:text-slate-200'
                    }`}>
                      English
                    </span>
                    <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium">
                      ইংরেজি ভাষা
                    </span>
                  </div>
                </div>

                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                  lang === 'en'
                    ? 'border-blue-600 dark:border-blue-500 bg-blue-600 dark:bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.35)]'
                    : 'border-slate-300 dark:border-slate-600 bg-transparent'
                }`}>
                  {lang === 'en' && (
                    <div className="w-2 h-2 rounded-full bg-white animate-in zoom-in-75 duration-150" />
                  )}
                </div>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {txStatus && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
           <div className={`relative w-full max-w-[320px] p-6 flex flex-col items-center text-center rounded-3xl shadow-2xl border transition-all animate-in zoom-in-95 slide-in-from-bottom-4 overflow-hidden ${
             darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900'
           }`}>
              <div className="relative z-10 w-full flex flex-col items-center">
                  {txStatus === 'success' ? (
                     <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mb-4 border border-emerald-200 dark:border-emerald-800/60">
                        <CheckCircle2 size={32} />
                     </div>
                  ) : (
                     <div className="w-16 h-16 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center mb-4 border border-rose-200 dark:border-rose-800/60">
                        <AlertCircle size={32} />
                     </div>
                  )}
                  <h3 className={`text-xl font-black mb-2 ${txStatus === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                     {txStatus === 'success' ? (lang === 'bn' ? 'সফল হয়েছে!' : 'Success!') : (lang === 'bn' ? 'ব্যর্থ হয়েছে' : 'Error')}
                  </h3>
                  <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mb-6">{txMessage}</p>
                  <button
                     type="button"
                     onClick={() => setTxStatus(null)}
                     className="w-full h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 text-white font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer"
                  >
                     {lang === 'bn' ? 'ঠিক আছে' : 'Close'}
                  </button>
              </div>
           </div>
        </div>,
        document.body
      )}
    </div>
  );
}




function ReferralPage({ user, lang = 'en', darkMode = false, onBack, reloadData }) {
  const userId = user?.id || 123456789;
  const defaultBotLink = `https://t.me/TrustPay_app?start=ref_${userId}`;
  const [refData, setRefData] = useState({
    botReferralLink: defaultBotLink,
    referralLink: defaultBotLink,
    miniAppReferralLink: `https://t.me/TrustPay_app/app?startapp=ref_${userId}`,
    sharePreviewUrl: `${window.location.origin}/invite/${userId}`,
    bannerUrl: `${window.location.origin}/app/trustpay-official-banner.jpg?v=4`,
    rewardPerReferral: 5,
    minVolumeBdt: 20,
    totalReferrals: 0,
    activeReferrals: 0,
    pendingReferrals: 0,
    referralEarnings: 0,
    referrals: []
  });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyBurstKey, setCopyBurstKey] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareToast, setShareToast] = useState('');
  const [visibleRefCount, setVisibleRefCount] = useState(25);
  const refSentinelRef = useRef(null);

  useEffect(() => {
    const total = refData.referrals?.length || 0;
    if (visibleRefCount >= total) return;
    const el = refSentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleRefCount((prev) => Math.min(total, prev + 25));
        }
      },
      { rootMargin: '240px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visibleRefCount, refData.referrals?.length]);

  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';
  const brandCtaShadow = '0 14px 28px -8px rgba(139, 92, 246, 0.52), inset 0 1px 0 rgba(255,255,255,0.45)';

  useEffect(() => {
    let mounted = true;
    const loadRef = async () => {
      setLoading(true);
      try {
        const data = await fetchReferralData(userId);
        if (mounted && data && !data.error) {
          setRefData(prev => ({
            ...prev,
            ...data,
            botReferralLink: data.botReferralLink || data.referralLink || prev.botReferralLink,
            totalReferrals: data.totalReferrals ?? data.stats?.totalReferrals ?? 0,
            activeReferrals: data.activeReferrals ?? data.stats?.activeReferrals ?? 0,
            pendingReferrals: data.pendingReferrals ?? data.stats?.pendingReferrals ?? 0,
            referralEarnings: data.referralEarnings ?? data.stats?.totalEarned ?? 0
          }));
        }
      } catch (e) {
        console.error('Failed to load referral data:', e);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadRef();
    return () => { mounted = false; };
  }, [userId]);

  const activeReferralLink = refData.botReferralLink || refData.referralLink || defaultBotLink;
  const rewardAmt = refData.rewardPerReferral || 5;
  const minVolAmt = refData.minVolumeBdt || 20;

  if (loading) {
    return (
      <div className="space-y-4 max-w-md mx-auto pb-2 relative" aria-busy="true">
        {/* 1. Botanical Hero + Floating Emblem Skeleton */}
        <div className="flex items-center justify-between gap-3 pt-1.5 pb-1 px-0.5">
          <div className="flex-1 space-y-2.5">
            <div className="h-5 w-32 rounded-full tp-skel" />
            <div className="h-8 w-44 rounded-xl tp-skel" />
            <div className="h-3 w-52 rounded-full tp-skel" />
            <div className="h-3 w-40 rounded-full tp-skel" />
          </div>
          <div className="w-[82px] h-[82px] rounded-full tp-skel shrink-0" />
        </div>

        {/* 3. Unified 3-Metric Glass Stats Strip Skeleton */}
        <div className={`rounded-[26px] p-3 border grid grid-cols-3 gap-3 ${
          darkMode ? 'bg-[#0F162B]/90 border-violet-400/18' : 'bg-white/92 border-violet-200/75'
        }`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 py-1">
              <div className="w-7 h-7 rounded-full tp-skel" />
              <div className="h-5 w-10 rounded-lg tp-skel" />
              <div className="h-2.5 w-12 rounded-full tp-skel" />
            </div>
          ))}
        </div>

        {/* 4. Invite Link Vault + Share CTA Card Skeleton */}
        <div className={`rounded-[28px] p-4 space-y-3.5 border ${
          darkMode ? 'bg-[#0F162B]/92 border-violet-400/18' : 'bg-white/95 border-violet-200/75'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full tp-skel shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-3.5 w-36 rounded-full tp-skel" />
              <div className="h-2.5 w-48 rounded-full tp-skel" />
            </div>
          </div>
          <div className="h-[56px] w-full rounded-[22px] tp-skel" />
          <div className="h-[54px] w-full rounded-full tp-skel" />
        </div>

        {/* 5. 3-Step Journey + Invited Friends Card Skeleton */}
        <div className={`rounded-[28px] p-4 space-y-3 border ${
          darkMode ? 'bg-[#0F162B]/90 border-violet-400/18' : 'bg-white/92 border-violet-200/75'
        }`}>
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 rounded-full tp-skel" />
            <div className="h-5 w-16 rounded-full tp-skel" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2.5 flex-1">
                <div className="w-9 h-9 rounded-full tp-skel shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3 w-32 rounded-full tp-skel" />
                  <div className="h-2.5 w-24 rounded-full tp-skel" />
                </div>
              </div>
              <div className="h-5 w-14 rounded-full tp-skel shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const handleCopyLink = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(activeReferralLink).catch(() => {});
    }
    setCopied(true);
    setCopyBurstKey(k => k + 1);
    playAppSound('success');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
    setTimeout(() => setCopied(false), 2200);
  };

  const handleShareRichMessage = async () => {
    if (sharing) return;
    setSharing(true);
    setShareToast('');
    playAppSound('tap');
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
      }

      const res = await prepareReferralShare({
        userId,
        sendToBotChat: false
      });

      const tg = window.Telegram?.WebApp;

      // 1. If Telegram supports native prepared inline message sharing (Photo + Caption + Inline Join Button)
      if (res?.preparedMessageId && typeof tg?.shareMessage === 'function') {
        tg.shareMessage(res.preparedMessageId, (sent) => {
          if (sent) {
            setShareToast(lang === 'bn' ? 'রেফারেল মেসেজ সফলভাবে শেয়ার হয়েছে!' : 'Referral message shared successfully!');
          }
        });
      } else {
        const fallbackShareText =
          `💎 TrustPay — Instant Crypto Exchange\n` +
          `Sell USDT & GRAM at top rates with fast bKash & Nagad payouts. Join now 👇`;
        const shareUrl =
          res?.telegramShareUrl ||
          `https://t.me/share/url?url=${encodeURIComponent(refData.sharePreviewUrl || activeReferralLink)}&text=${encodeURIComponent(fallbackShareText)}`;

        if (tg?.openTelegramLink) {
          tg.openTelegramLink(shareUrl);
        } else {
          window.open(shareUrl, '_blank');
        }
      }
    } catch (err) {
      console.error('Share error:', err);
      const fallbackUrl = `https://t.me/share/url?url=${encodeURIComponent(refData.sharePreviewUrl || activeReferralLink)}&text=${encodeURIComponent('💎 TrustPay — Instant Crypto Exchange. Sell USDT & GRAM with fast bKash & Nagad payouts. Join now 👇')}`;
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(fallbackUrl);
      } else {
        window.open(fallbackUrl, '_blank');
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-4 max-w-md mx-auto pb-2 relative">
      <style>{`
        @keyframes tpRefFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-4px) rotate(2deg); }
        }
        @keyframes tpRefOrbitSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes tpRefCopySweep {
          0% { transform: translateX(-130%) skewX(-20deg); opacity: 0; }
          20% { opacity: 0.95; }
          80% { opacity: 0.8; }
          100% { transform: translateX(250%) skewX(-20deg); opacity: 0; }
        }
        @keyframes tpRefPulseRing {
          0% { transform: scale(0.92); opacity: 0.72; }
          100% { transform: scale(1.32); opacity: 0; }
        }
        @keyframes tpRefCheckDraw {
          0% { stroke-dashoffset: 22; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes tpRefFoil {
          0% { transform: translateX(-130%) rotate(22deg); }
          100% { transform: translateX(270%) rotate(22deg); }
        }
        @keyframes tpRefFadeUp {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .tp-ref-float { animation: tpRefFloat 3.6s ease-in-out infinite; }
        .tp-ref-orbit { animation: tpRefOrbitSpin 16s linear infinite; }
        .tp-ref-copy-sweep { animation: tpRefCopySweep 0.62s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-ref-pulse-ring { animation: tpRefPulseRing 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .tp-ref-check-draw { stroke-dasharray: 22; stroke-dashoffset: 0; animation: tpRefCheckDraw 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-ref-foil { animation: tpRefFoil 5.2s ease-in-out infinite; }
        .tp-ref-in { animation: tpRefFadeUp 0.42s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>

      {/* 1. AIRY CARD-LESS BOTANICAL HERO + FLOATING VECTOR REWARD EMBLEM (NO BANNER IMAGE!) */}
      <section className="tp-ref-in relative pt-1.5 pb-1 px-0.5 overflow-visible" style={{ animationDelay: '50ms' }}>
        {/* Delicate Botanical Rose Art Behind Hero */}
        <img
          src={addmoneyRoseArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -top-6 -right-5 w-44 h-44 object-contain ${
            darkMode ? 'opacity-[0.20] brightness-125' : 'opacity-[0.30]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 70% 45%, black 42%, transparent 88%)',
            maskImage: 'radial-gradient(circle at 70% 45%, black 42%, transparent 88%)'
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-[0.14em] border ${
              darkMode
                ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                : 'bg-white/85 border-violet-200/80 text-violet-700 shadow-2xs'
            }`}>
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-fuchsia-500" />
              </span>
              {lang === 'bn' ? 'রেফারেল রিওয়ার্ড প্রোগ্রাম' : 'REFERRAL REWARDS'}
            </span>

            <h2 className={`mt-2 text-[25px] sm:text-[27px] font-black leading-[1.12] tracking-tight ${
              darkMode ? 'text-white' : 'text-slate-900'
            }`}>
              {lang === 'bn' ? (
                <>
                  বন্ধু ইনভাইটে{' '}
                  <span
                    className="bg-clip-text text-transparent"
                    style={{ backgroundImage: brandGrad }}
                  >
                    +৳{rewardAmt}
                  </span>{' '}
                  বোনাস
                </>
              ) : (
                <>
                  Invite & Earn{' '}
                  <span
                    className="bg-clip-text text-transparent"
                    style={{ backgroundImage: brandGrad }}
                  >
                    +৳{rewardAmt}
                  </span>
                </>
              )}
            </h2>

            <p className={`mt-1.5 text-[11.5px] font-semibold leading-relaxed max-w-[235px] ${
              darkMode ? 'text-slate-300/85' : 'text-slate-500'
            }`}>
              {lang === 'bn'
                ? 'বন্ধু প্রথম লেনদেন করলেই অটোমেটিক আপনার মেইন ব্যালেন্সে ইনস্ট্যান্ট বোনাস।'
                : 'Instant cash reward credited straight to your main balance per active friend.'}
            </p>
          </div>

          {/* Floating High-DPI Vector Glass Reward Emblem (Replaces Static Banner Photo!) */}
          <div className="relative shrink-0 w-[86px] h-[86px] flex items-center justify-center">
            {/* Rotating Dashed Orbital Halo */}
            <svg viewBox="0 0 96 96" className="tp-ref-orbit absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <linearGradient id="tpRefRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#D946EF" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="42" fill="none" stroke="url(#tpRefRingGrad)" strokeWidth="1.8" strokeDasharray="6 6" />
              <circle cx="48" cy="6" r="3" fill="#D946EF" />
              <circle cx="90" cy="48" r="2.2" fill="#8B5CF6" />
            </svg>

            {/* Floating Frosted Gradient Orb */}
            <div
              className="tp-ref-float relative w-[62px] h-[62px] rounded-[22px] flex items-center justify-center text-white border border-white/35"
              style={{
                background: brandGrad,
                boxShadow: '0 16px 32px -8px rgba(139, 92, 246, 0.58), inset 0 1.5px 0 rgba(255,255,255,0.45)'
              }}
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-t-[22px] bg-gradient-to-b from-white/25 to-transparent" />
              <Gift size={26} strokeWidth={2.2} className="relative z-10 drop-shadow-sm" />
              {/* Micro Floating Bonus Tag */}
              <span className={`absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full text-[9.5px] font-black font-mono border shadow-md ${
                darkMode
                  ? 'bg-[#0F162B] border-violet-400/45 text-fuchsia-300'
                  : 'bg-white border-violet-200 text-violet-700'
              }`}>
                +৳{rewardAmt}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. UNIFIED FROSTED 3-METRIC GLASS STATS STRIP (NO BORING SEPARATE BOXES!) */}
      <div
        className={`tp-ref-in relative rounded-[26px] p-1.5 border ${
          darkMode
            ? 'bg-[#0F162B]/90 border-violet-400/22 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.68)]'
            : 'bg-white/92 border-violet-200/75 shadow-[0_12px_30px_-14px_rgba(109,40,217,0.18)]'
        }`}
        style={{ animationDelay: '100ms', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
      >
        <div className="grid grid-cols-3 divide-x divide-violet-200/60 dark:divide-violet-400/15">
          {/* Total Joined */}
          <div className="py-2.5 px-2 text-center flex flex-col items-center">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center mb-1.5 ${
              darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-600'
            }`}>
              <Users size={13} strokeWidth={2.4} />
            </span>
            <span className={`text-[18px] font-black font-mono leading-none ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {loading ? '—' : refData.totalReferrals}
            </span>
            <span className={`mt-1 text-[9.5px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'মোট জয়েন' : 'Joined'}
            </span>
          </div>

          {/* Active Refs */}
          <div className="py-2.5 px-2 text-center flex flex-col items-center">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center mb-1.5 ${
              darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-600'
            }`}>
              <CheckCircle2 size={13} strokeWidth={2.5} />
            </span>
            <span className="text-[18px] font-black font-mono leading-none text-emerald-600 dark:text-emerald-400">
              {loading ? '—' : refData.activeReferrals}
            </span>
            <span className={`mt-1 text-[9.5px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'অ্যাক্টিভ' : 'Active'}
            </span>
          </div>

          {/* Total Earned */}
          <div className="py-2.5 px-2 text-center flex flex-col items-center">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center mb-1.5 text-white shadow-xs"
              style={{ background: brandGrad }}
            >
              <Coins size={13} strokeWidth={2.4} />
            </span>
            <span
              className="text-[18px] font-black font-mono leading-none bg-clip-text text-transparent"
              style={{ backgroundImage: brandGrad }}
            >
              ৳{loading ? '—' : refData.referralEarnings}
            </span>
            <span className={`mt-1 text-[9.5px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'মোট আয়' : 'Earned'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. SIGNATURE INVITE LINK VAULT + SILKY COPY SWEEP + FULL-PILL SHARE CTA */}
      <div
        className={`tp-ref-in relative overflow-hidden rounded-[28px] p-4 space-y-3.5 border ${
          darkMode
            ? 'bg-[#0F162B]/92 border-violet-400/22 shadow-[0_20px_46px_-16px_rgba(0,0,0,0.72)]'
            : 'bg-white/95 border-violet-200/75 shadow-[0_18px_40px_-16px_rgba(109,40,217,0.18)]'
        }`}
        style={{ animationDelay: '150ms', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
      >
        {/* Soft Lotus Corner Watermark */}
        <img
          src={lotusLineArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -top-6 -right-5 w-32 h-32 object-contain ${
            darkMode ? 'opacity-[0.12] brightness-125' : 'opacity-[0.20]'
          }`}
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 75% 25%, black 42%, transparent 88%)',
            maskImage: 'radial-gradient(circle at 75% 25%, black 42%, transparent 88%)'
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 shadow-md"
              style={{ background: brandGrad }}
            >
              <Share2 size={15} strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <h3 className={`text-[13px] font-black leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'bn' ? 'পার্সোনাল ইনভাইট লিংক' : 'Personal Invite Link'}
              </h3>
              <p className={`text-[10.5px] font-medium truncate mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'কপি করুন অথবা ১-ট্যাপে টেলিগ্রামে শেয়ার করুন' : 'Tap to copy or share instantly on Telegram'}
              </p>
            </div>
          </div>
        </div>

        {/* Link Capsule with Silky Sweep & Animated SVG Checkmark Copy */}
        <div
          onClick={handleCopyLink}
          className={`relative z-10 overflow-hidden rounded-[22px] p-2 pl-3.5 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.988] transition-all duration-300 touch-manipulation border ${
            copied
              ? darkMode
                ? 'bg-emerald-950/35 border-emerald-400/55 shadow-[0_0_0_3px_rgba(16,185,129,0.12)]'
                : 'bg-emerald-50/75 border-emerald-400/65 shadow-[0_8px_22px_-10px_rgba(16,185,129,0.28)]'
              : darkMode
                ? 'bg-slate-950/65 border-violet-400/20 hover:border-violet-400/40'
                : 'bg-violet-50/55 border-violet-200/75 hover:border-violet-300'
          }`}
        >
          {copied && (
            <span
              key={`ref-sweep-${copyBurstKey}`}
              className="tp-ref-copy-sweep pointer-events-none absolute -inset-y-6 left-0 w-36"
              style={{
                background: darkMode
                  ? 'linear-gradient(90deg, transparent, rgba(52,211,153,0.28), rgba(255,255,255,0.34), transparent)'
                  : 'linear-gradient(90deg, transparent, rgba(16,185,129,0.20), rgba(255,255,255,0.88), transparent)'
              }}
            />
          )}

          <div className="relative z-10 flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`text-[9px] font-black uppercase tracking-[0.13em] ${
                copied ? 'text-emerald-600 dark:text-emerald-400' : darkMode ? 'text-violet-300/80' : 'text-violet-600/80'
              }`}>
                {copied ? (lang === 'bn' ? 'লিংক কপি সম্পন্ন' : 'Copied to Clipboard') : (lang === 'bn' ? 'রেফার লিংক' : 'Invite URL')}
              </span>
            </div>
            <span className={`text-[11.5px] font-mono font-bold block truncate mt-0.5 select-all transition-colors ${
              copied
                ? (darkMode ? 'text-emerald-200' : 'text-emerald-900')
                : (darkMode ? 'text-slate-200' : 'text-slate-700')
            }`}>
              {activeReferralLink}
            </span>
          </div>

          <div className="relative z-10 shrink-0">
            {copied && (
              <span
                key={`ref-pulse-${copyBurstKey}`}
                className="tp-ref-pulse-ring pointer-events-none absolute -inset-0.5 rounded-full border-2 border-emerald-400/80"
              />
            )}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleCopyLink(); }}
              style={!copied ? { background: brandGrad, boxShadow: '0 8px 18px -6px rgba(139,92,246,0.52)' } : undefined}
              className={`relative h-[38px] px-4 rounded-full text-[11.5px] font-black text-white flex items-center gap-1.5 active:scale-92 transition-all duration-300 cursor-pointer touch-manipulation ${
                copied ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]' : ''
              }`}
            >
              {copied ? (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0">
                  <path
                    key={`ref-chk-${copyBurstKey}`}
                    d="M3.2 8.4L6.4 11.6L12.8 4.8"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="tp-ref-check-draw"
                  />
                </svg>
              ) : (
                <Copy size={13} strokeWidth={2.5} className="shrink-0" />
              )}
              <span>{copied ? (lang === 'bn' ? 'কপি!' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
            </button>
          </div>
        </div>

        {/* Profile-Matched Luxury Full-Pill Share CTA */}
        <div className="relative z-10">
          <ButtonSnowCap variant="pill" />
          <button
            type="button"
            onClick={handleShareRichMessage}
            disabled={sharing}
            style={{ background: brandGrad, boxShadow: brandCtaShadow }}
            className="group relative overflow-hidden w-full h-[54px] rounded-full px-2 font-black text-[13.5px] text-white flex items-center justify-between gap-2 transition-all active:scale-[0.97] cursor-pointer touch-manipulation disabled:opacity-65"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/22 to-transparent rounded-t-full" />
            <span
              className="tp-ref-foil pointer-events-none absolute -inset-y-6 w-24 opacity-30"
              style={{ background: 'linear-gradient(90deg, transparent, #ffffff, transparent)' }}
            />
            <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              {sharing ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} strokeWidth={2.4} />}
            </span>
            <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
              {sharing
                ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Preparing Share...')
                : (lang === 'bn' ? 'বন্ধুদের ইনভাইট শেয়ার করুন' : 'Share Referral Link')}
            </span>
            <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5">
              <ArrowRight size={15} strokeWidth={2.6} />
            </span>
          </button>
        </div>

        {shareToast && (
          <div className="relative z-10 py-2 px-3 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold flex items-center justify-center gap-1.5 text-center">
            <CheckCircle2 size={14} className="shrink-0" />
            <span>{shareToast}</span>
          </div>
        )}
      </div>

      {/* 4. SLEEK CONNECTED 3-STEP REWARD JOURNEY (REPLACES BULKY STACKED BOXES!) */}
      <div
        className={`tp-ref-in relative overflow-hidden rounded-[28px] p-4 space-y-3.5 border ${
          darkMode
            ? 'bg-[#0F162B]/90 border-violet-400/20 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.62)]'
            : 'bg-white/92 border-violet-200/75 shadow-[0_12px_30px_-14px_rgba(109,40,217,0.16)]'
        }`}
        style={{ animationDelay: '200ms', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center ${
              darkMode ? 'bg-violet-500/15 text-fuchsia-300' : 'bg-violet-50 text-violet-600'
            }`}>
              <Sparkles size={13} />
            </span>
            <h3 className={`text-[12.5px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {lang === 'bn' ? `কীভাবে +৳${rewardAmt} বোনাস আনলক হবে` : `How +৳${rewardAmt} Unlocks`}
            </h3>
          </div>
          <span className={`text-[9.5px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
            darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-600'
          }`}>
            {lang === 'bn' ? '৩টি ধাপ' : '3 Steps'}
          </span>
        </div>

        {/* Vertical Connected Icon Timeline */}
        <div className="relative pl-1 space-y-3">
          <div
            className="pointer-events-none absolute left-[19px] top-5 bottom-5 w-[2px] rounded-full opacity-45"
            style={{ background: brandGrad }}
          />
          {[
            {
              icon: <Send size={13} strokeWidth={2.5} />,
              title: lang === 'bn' ? 'লিংকে ক্লিক করে জয়েন' : 'Join via Invite Link',
              desc: lang === 'bn'
                ? 'বন্ধু আপনার রেফার লিংক বা শেয়ার বাটনে ক্লিক করে বট স্টার্ট করবে।'
                : 'Your friend starts TrustPay using your invite link or share card.'
            },
            {
              icon: <Wallet size={13} strokeWidth={2.5} />,
              title: lang === 'bn' ? 'ওয়ালেট কানেক্ট / সেভ' : 'Connect Wallet or bKash/Nagad',
              desc: lang === 'bn'
                ? 'TON Wallet কানেক্ট করবে অথবা bKash/Nagad নম্বর সেভ করবে।'
                : 'Connects a TON wallet or saves a bKash/Nagad payout number.'
            },
            {
              icon: <Zap size={13} strokeWidth={2.5} fill="currentColor" />,
              highlight: true,
              title: lang === 'bn' ? `৳${minVolAmt}+ অ্যাড মানি বা সেল → +৳${rewardAmt}` : `৳${minVolAmt}+ Add Money or Sell → +৳${rewardAmt}`,
              desc: lang === 'bn'
                ? `কমপক্ষে ৳${minVolAmt} লেনদেন সম্পন্ন হলেই সাথে সাথে আপনার ব্যালেন্সে +৳${rewardAmt} যোগ হবে!`
                : `Once they complete ৳${minVolAmt}+ Add Money or Sell, +৳${rewardAmt} credits instantly!`
            }
          ].map((stepItem, i) => (
            <div key={i} className="relative z-10 flex items-start gap-3">
              <div
                style={{ background: stepItem.highlight ? 'linear-gradient(135deg, #10B981, #059669)' : brandGrad }}
                className="w-8 h-8 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5 ring-4 ring-white dark:ring-[#0F162B]"
              >
                {stepItem.icon}
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <span className={`text-[12px] font-black block leading-tight ${
                  stepItem.highlight
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : darkMode ? 'text-white' : 'text-slate-900'
                }`}>
                  {stepItem.title}
                </span>
                <span className={`text-[10.5px] font-medium block mt-0.5 leading-snug ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  {stepItem.desc}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Compact Anti-Clone Security Capsule */}
        <div className={`flex items-start gap-2 px-3 py-2.5 rounded-2xl border text-[10px] font-semibold leading-relaxed ${
          darkMode
            ? 'bg-violet-950/35 border-violet-400/20 text-violet-200/85'
            : 'bg-violet-50/75 border-violet-200/70 text-violet-900/85'
        }`}>
          <ShieldCheck size={14} className="text-violet-500 dark:text-fuchsia-400 shrink-0 mt-0.5" />
          <span>
            <strong className="font-black">{lang === 'bn' ? 'সিকিউরিটি: ' : 'Anti-Clone Guard: '}</strong>
            {lang === 'bn'
              ? 'একই ফোনে Clone App বা একাধিক আইডি দিয়ে নিজে রেফার করলে অটো-ব্লক হয়ে যাবে।'
              : 'Self-referrals via Clone Apps or duplicate devices are automatically blocked.'}
          </span>
        </div>
      </div>

      {/* 5. CARD-LESS FREE-FLOWING REFERRED FRIENDS LIST (Compact Individual 3D-Fold Cards + End-of-List Notice) */}
      <div className="space-y-2.5 pb-6">
        <div className="flex items-center justify-between px-1 pt-1">
          <div className="flex items-center gap-2">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center ${
              darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-100/80 text-violet-600'
            }`}>
              <Users size={13} strokeWidth={2.5} />
            </span>
            <h3 className={`text-[12.5px] font-black uppercase tracking-wider ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {lang === 'bn' ? 'ইনভাইট করা বন্ধুরা' : 'Invited Friends'}
            </h3>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black border ${
            darkMode ? 'bg-violet-500/15 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-700'
          }`}>
            {refData.referrals?.length || 0} {lang === 'bn' ? 'জন' : 'Friends'}
          </span>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center text-violet-600 dark:text-fuchsia-400 gap-2">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-[11px] font-bold">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading friends...'}</span>
          </div>
        ) : !refData.referrals || refData.referrals.length === 0 ? (
          <div data-tp-fold="1" className={`py-7 px-4 text-center rounded-[22px] flex flex-col items-center border ${
            darkMode
              ? 'bg-[#0F162B]/85 border-violet-400/15'
              : 'bg-white border-violet-100/90 shadow-xs'
          }`}>
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md mb-2.5"
              style={{ background: brandGrad, boxShadow: '0 10px 22px -8px rgba(139,92,246,0.55)' }}
            >
              <Users size={20} strokeWidth={2.2} />
            </div>
            <p className={`text-[12.5px] font-black ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {lang === 'bn' ? 'এখনো কোনো বন্ধু জয়েন করেনি' : 'No invited friends yet'}
            </p>
            <p className={`text-[10.5px] mt-1 max-w-[240px] leading-relaxed font-medium ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              {lang === 'bn'
                ? `উপরের শেয়ার বাটনে ক্লিক করে ইনভাইট পাঠান এবং প্রতি অ্যাক্টিভ বন্ধুতে +৳${rewardAmt} আয় করুন!`
                : `Share your invite link above and earn +৳${rewardAmt} for every active friend!`}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {refData.referrals.slice(0, visibleRefCount).map((item, idx) => {
              const isAct = item.status === 'active';
              const isBlocked = item.status === 'rejected_clone' || item.status === 'blocked_clone';
              const initial = String(item.name || item.username || 'U').trim().charAt(0).toUpperCase();
              return (
                <div
                  key={item.userId || item.id || idx}
                  data-tp-fold="1"
                  className={`px-3 py-2.5 rounded-[20px] border flex items-center justify-between gap-2.5 ${
                    darkMode
                      ? 'bg-[#0F162B]/92 border-violet-400/18 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.65)]'
                      : 'bg-white border-violet-100/90 shadow-[0_6px_18px_-12px_rgba(109,40,217,0.16)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      style={isAct ? { background: 'linear-gradient(135deg, #10B981, #059669)' } : { background: brandGrad }}
                      className="w-9 h-9 rounded-full text-white text-[12px] font-black flex items-center justify-center shrink-0 shadow-xs"
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[12.5px] font-black truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                          {item.name || 'Telegram User'}
                        </span>
                        {item.username && (
                          <span className="text-[10px] text-slate-400 font-medium truncate">
                            @{item.username}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                          ✓ Joined
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold ${
                          item.walletConnected
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : darkMode ? 'bg-slate-800/90 text-slate-400' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {item.walletConnected ? '✓ Wallet' : '• Wallet'}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold ${
                          item.qualifyingTxDone
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : darkMode ? 'bg-slate-800/90 text-slate-400' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {item.qualifyingTxDone ? `✓ ৳${minVolAmt}+` : `• ৳${minVolAmt}+`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {isAct ? (
                      <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[10px] font-black shadow-xs block">
                        +৳{item.rewardAmount || item.bonusAmount || rewardAmt}
                      </span>
                    ) : isBlocked ? (
                      <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[9.5px] font-black block">
                        Blocked
                      </span>
                    ) : (
                      <span className={`px-2.5 py-1 rounded-full text-[9.5px] font-black block ${
                        darkMode ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-violet-700'
                      }`}>
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Progressive Auto-Load Sentinel OR End-of-List Notice */}
            {visibleRefCount < refData.referrals.length ? (
              <div ref={refSentinelRef} className="py-4 flex items-center justify-center gap-2 text-slate-400 text-[11px] font-bold">
                <Loader2 size={14} className="animate-spin text-violet-500" />
                <span>{lang === 'bn' ? 'আরও রেফারেল লোড হচ্ছে...' : 'Loading more referrals...'}</span>
              </div>
            ) : (
              <div className="pt-4 pb-3 flex items-center gap-3 px-2">
                <div className={`h-[1px] flex-1 ${darkMode ? 'bg-white/10' : 'bg-violet-200/80'}`} />
                <span className={`text-[11px] font-bold text-center whitespace-nowrap ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'সব রেফারেল শেষ · আর কোনো রেফারেল নেই' : 'All referrals shown · No more referrals'}
                </span>
                <div className={`h-[1px] flex-1 ${darkMode ? 'bg-white/10' : 'bg-violet-200/80'}`} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}



function WithdrawFiatPage({ user, balance, lang = 'en', t, darkMode = false, twoStepEnabled = false, twoStepLength = 4, fiatWallet, setFiatWallet, withdrawConfig = {}, fiatWithdrawPending, antiAbuseData = {}, setIsModalOpen, onBack, reloadData }) {
    const [amount, setAmount] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [timeLeft, setTimeLeft] = useState('');
    const [showEditWalletModal, setShowEditWalletModal] = useState(false);
    const [showConfirmWithdrawModal, setShowConfirmWithdrawModal] = useState(false);
    const [pendingConfirmData, setPendingConfirmData] = useState(null);
    const [showWithdrawPinModal, setShowWithdrawPinModal] = useState(false);
    const [withdrawPinError, setWithdrawPinError] = useState('');
    const [showFlowerModal, setShowFlowerModal] = useState(false);
    const [withdrawDetails, setWithdrawDetails] = useState(null);
    const [isWithdrawReady, setIsWithdrawReady] = useState(false);

    // Fetch fresh user balance, bKash/Nagad status, and pending payout before showing UI
    useEffect(() => {
        let alive = true;
        setIsWithdrawReady(false);
        const safetyTimer = setTimeout(() => {
            if (alive) setIsWithdrawReady(true);
        }, 2200);
        Promise.resolve(reloadData ? reloadData() : null)
            .catch(() => {})
            .finally(() => {
                clearTimeout(safetyTimer);
                if (alive) setIsWithdrawReady(true);
            });
        return () => {
            alive = false;
            clearTimeout(safetyTimer);
        };
    }, [user?.id]);

    const isWithdrawGloballyEnabled = withdrawConfig?.withdrawEnabled !== false;
    const isBkashAllowed = Boolean(withdrawConfig?.bkashWithdrawEnabled);
    const isNagadAllowed = withdrawConfig?.nagadWithdrawEnabled !== false;

    const [selectedMethod, setSelectedMethod] = useState(() => {
        if (isBkashAllowed && !isNagadAllowed) return 'bKash';
        if (isNagadAllowed && !isBkashAllowed) return 'Nagad';
        return 'bKash';
    });
    const [methodDropdownOpen, setMethodDropdownOpen] = useState(false);
    const [receiverNumber, setReceiverNumber] = useState('');

    // Auto-select available gateway when config refreshes
    useEffect(() => {
        if (selectedMethod === 'bKash' && !isBkashAllowed && isNagadAllowed) {
            setSelectedMethod('Nagad');
        } else if (selectedMethod === 'Nagad' && !isNagadAllowed && isBkashAllowed) {
            setSelectedMethod('bKash');
        }
    }, [isBkashAllowed, isNagadAllowed, selectedMethod]);

    const isBkashSelected = selectedMethod === 'bKash';
    const isNagadSelected = selectedMethod === 'Nagad';
    const isCurrentMethodDisabled = (isBkashSelected && !isBkashAllowed) || (isNagadSelected && !isNagadAllowed);
    const cleanReceiverNumber = String(receiverNumber || '').replace(/\D/g, '').slice(0, 11);
    const isNumberValid = /^01[3-9]\d{8}$/.test(cleanReceiverNumber);

    const savedBkashNum = '';
    const savedNagadNum = '';
    const savedHolderName = user?.first_name || 'User';
    const [editMethod, setEditMethod] = useState('bKash');
    const [editBkashNumber, setEditBkashNumber] = useState('');
    const [editNagadNumber, setEditNagadNumber] = useState('');
    const [editName, setEditName] = useState(savedHolderName);
    const [isSavingWallet, setIsSavingWallet] = useState(false);
    const activeEditNumber = '';
    const openEditModalForMethod = () => {};
    const handleQuickSwitchWithdrawMethod = (targetMethod) => {
        playAppSound('tap');
        setSelectedMethod(targetMethod);
        setMethodDropdownOpen(false);
    };

    const hasSell = Boolean(antiAbuseData?.hasSellBalance);
    const isDepositUser = Boolean(antiAbuseData?.hasDepositWithoutTrade) && !hasSell;
    const spentSinceLastDeposit = parseFloat(antiAbuseData?.spentSinceLastDeposit) || 0;
    const minAmount = 25;
    const maxAmount = 5000;

    useEffect(() => {
        if (setIsModalOpen) {
            setIsModalOpen(showEditWalletModal || showConfirmWithdrawModal || showWithdrawPinModal || showFlowerModal);
        }
    }, [showEditWalletModal, showConfirmWithdrawModal, showWithdrawPinModal, showFlowerModal, setIsModalOpen]);

    const handleSaveEditedWallet = async () => {
        const cleanBkash = String(editBkashNumber || '').trim();
        const cleanNagad = String(editNagadNumber || '').trim();
        const cleanHolder = String(editName || '').trim();
        const currentTabNum = editMethod === 'bKash' ? cleanBkash : cleanNagad;
        if ((!cleanBkash && !cleanNagad) || !cleanHolder) return;

        const chosenMethod = currentTabNum ? editMethod : (cleanBkash ? 'bKash' : 'Nagad');
        const chosenNumber = chosenMethod === 'bKash' ? cleanBkash : cleanNagad;

        setIsSavingWallet(true);
        try {
            const res = await saveFiatWallet({
                userId: user?.id || 123456789,
                method: chosenMethod,
                number: chosenNumber,
                name: cleanHolder,
                bkashNumber: cleanBkash,
                nagadNumber: cleanNagad
            });
            const updatedObj = res?.fiatWallet || {
                method: chosenMethod,
                number: chosenNumber,
                name: cleanHolder,
                bkashNumber: cleanBkash,
                bkashName: cleanHolder,
                nagadNumber: cleanNagad,
                nagadName: cleanHolder
            };
            if (setFiatWallet) setFiatWallet(updatedObj);
            setShowEditWalletModal(false);
            if (setIsModalOpen) setIsModalOpen(false);
            playAppSound('success');
            const savedDisabledMsg = (chosenMethod === 'bKash' && !isBkashAllowed)
                ? (lang === 'bn' ? "✅ আপনার বিকাশ ওয়ালেট সেভ করা হয়েছে! তবে বর্তমানে বিকাশ উইথড্র বন্ধ থাকায় এখন বিকাশের মাধ্যমে উইথড্র দেওয়া যাবে না।" : "✅ bKash wallet saved! Note: bKash withdrawal is currently disabled.")
                : (chosenMethod === 'Nagad' && !isNagadAllowed)
                    ? (lang === 'bn' ? "✅ আপনার নগদ ওয়ালেট সেভ করা হয়েছে! তবে বর্তমানে নগদ উইথড্র বন্ধ থাকায় এখন নগদের মাধ্যমে উইথড্র দেওয়া যাবে না।" : "✅ Nagad wallet saved! Note: Nagad withdrawal is currently disabled.")
                    : (lang === 'bn' ? "ওয়ালেট সফলভাবে আপডেট করা হয়েছে!" : "Wallet updated successfully!");
            if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(savedDisabledMsg);
        } catch (e) {
            playAppSound('error');
            if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(e.message || "Failed to update wallet");
            else alert(e.message || "Failed to update wallet");
        } finally {
            setIsSavingWallet(false);
        }
    };

    useEffect(() => {
        if (!fiatWithdrawPending || fiatWithdrawPending.status !== 'waiting' || !fiatWithdrawPending.endTime) return;
        const interval = setInterval(() => {
            const now = Date.now();
            const diff = fiatWithdrawPending.endTime - now;
            if (diff <= 0) {
                setTimeLeft('Processing soon...');
                clearInterval(interval);
            } else {
                const h = Math.floor(diff / 3600000);
                const m = Math.floor((diff % 3600000) / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                if (h > 0) setTimeLeft(`${h}h ${m}m ${s}s`);
                else setTimeLeft(`${m}m ${s}s`);
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [fiatWithdrawPending]);

    const handleMax = () => setAmount(roundBdt(Math.min(Number(balance) || 0, maxAmount)).toFixed(2));

    // Step 1: Validate & Open Permission / Confirmation Modal
    const handleSubmit = () => {
        if (!isWithdrawGloballyEnabled) {
            playAppSound('error');
            const msg = withdrawConfig?.withdrawDisabledNotice || (lang === 'bn'
                ? "উইথড্র সিস্টেম সাময়িকভাবে রক্ষণাবেক্ষণের জন্য বন্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।"
                : "Withdrawal system is temporarily suspended for maintenance. Please try again later.");
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        if (isBkashSelected && !isBkashAllowed) {
            playAppSound('error');
            const msg = withdrawConfig?.bkashDisabledNotice || (lang === 'bn' 
                ? "বিকাশ লিমিট সাময়িকভাবে শেষ! অনুগ্রহ করে নগদ (Nagad) সিলেক্ট করে উইথড্র দিন।" 
                : "bKash limit exhausted! Currently withdrawals are available ONLY via Nagad.");
            if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
            else alert(msg);
            if (isNagadAllowed) setSelectedMethod('Nagad');
            return;
        }

        if (isNagadSelected && !isNagadAllowed) {
            playAppSound('error');
            const msg = withdrawConfig?.nagadDisabledNotice || (lang === 'bn' 
                ? "নগদ লিমিট সাময়িকভাবে শেষ! অনুগ্রহ করে বিকাশ (bKash) সিলেক্ট করে উইথড্র দিন।" 
                : "Nagad limit exhausted! Currently withdrawals are available ONLY via bKash.");
            if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(msg);
            else alert(msg);
            if (isBkashAllowed) setSelectedMethod('bKash');
            return;
        }

        if (!isNumberValid) {
            playAppSound('error');
            const msg = lang === 'bn'
                ? `সঠিক ১১ ডিজিটের ${selectedMethod} নাম্বার দিন (যেমন: 017XXXXXXXX)`
                : `Please enter a valid 11-digit ${selectedMethod} number (e.g. 017XXXXXXXX)`;
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        const amt = parseFloat(amount);
        if (!amount || isNaN(amt) || amt <= 0) {
            playAppSound('error');
            const msg = lang === 'bn' ? "সঠিক পরিমাণ লিখুন" : "Invalid amount";
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        // Anti-Abuse: Deposit users must spend at least 20 TK on crypto before withdrawing
        if (isDepositUser && spentSinceLastDeposit < 20) {
            playAppSound('error');
            const remaining = (20 - spentSinceLastDeposit).toFixed(0);
            const msg = lang === 'bn' 
                ? `অ্যাড মানি করার পর সাথে সাথে ক্যাশআউট করা যাবে না। নূন্যতম ২০ টাকার ক্রিপ্টো ক্রয়/ট্রেড করতে হবে (বাকি আছে ৳${remaining} টাকা)।` 
                : `After adding money, you must purchase at least 20 BDT crypto before withdrawing (Remaining: ৳${remaining} BDT).`;
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        if (amt < minAmount) {
            playAppSound('error');
            const msg = lang === 'bn' ? "সর্বনিম্ন উত্তোলন ২৫ টাকা (Minimum withdraw is 25 BDT)" : "Minimum withdraw amount is 25 BDT";
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        if (amt > maxAmount) {
            playAppSound('error');
            const msg = lang === 'bn' ? "সর্বোচ্চ উত্তোলন ৫,০০০ টাকা! ৫,০০০ টাকার বেশি একসাথে উইথড্র দেওয়া যাবে না।" : "Maximum withdraw limit is 5,000 BDT per request.";
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        if (amt > balance) {
            playAppSound('error');
            const msg = lang === 'bn' ? "অপর্যাপ্ত ব্যালেন্স" : "Insufficient balance";
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        const fee = calculateSendMoneyFee(amt);
        const receiveAmount = amt - fee;
        if (receiveAmount <= 0) {
            playAppSound('error');
            const msg = lang === 'bn' ? "সেন্ড মানি ফি বাদ দিলে প্রাপ্য টাকার পরিমাণ শূন্য বা কম হয়" : "Amount after fee must be greater than zero";
            return window.Telegram?.WebApp?.showAlert ? window.Telegram.WebApp.showAlert(msg) : alert(msg);
        }

        playAppSound('confirm');

        setPendingConfirmData({
            amount: amt,
            fee: fee,
            receiveAmount: receiveAmount,
            method: selectedMethod,
            number: cleanReceiverNumber,
            name: user?.first_name || 'User'
        });
        setShowConfirmWithdrawModal(true);
    };

    // Step 2: Execute Withdrawal when User Clicks Confirm in Permission Modal (or enters 2-Step PIN)
    const executeWithdrawalRequest = async (enteredPin = '') => {
        if (!pendingConfirmData || isSubmitting) return;
        const { amount: amt, fee, receiveAmount, method, number, name } = pendingConfirmData;
        setIsSubmitting(true);
        setWithdrawPinError('');
        try {
            await withdrawFiat({
                userId: user?.id || 123456789,
                amount: amt,
                fee: fee,
                receiveAmount: receiveAmount,
                method: method,
                number: number,
                name: name,
                twoStepPin: enteredPin || undefined
            });
            setShowConfirmWithdrawModal(false);
            setShowWithdrawPinModal(false);
            setPendingConfirmData(null);
            setWithdrawDetails({
                amount: amt,
                fee: fee,
                receiveAmount: receiveAmount,
                method: method,
                number: number
            });
            playAppSound('success');
            setShowFlowerModal(true);
            setAmount('');
            reloadData();
        } catch (e) {
            playAppSound('error');
            if (showWithdrawPinModal) {
                setWithdrawPinError(e.message || (lang === 'bn' ? 'ভুল পিন কোড!' : 'Invalid PIN!'));
            } else if (window.Telegram?.WebApp?.showAlert) {
                window.Telegram.WebApp.showAlert(e.message || "Withdrawal failed");
            } else {
                alert(e.message || "Withdrawal failed");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleConfirmWithdrawExecute = async () => {
        if (!pendingConfirmData || isSubmitting) return;
        if (twoStepEnabled) {
            playAppSound('confirm');
            setShowConfirmWithdrawModal(false);
            setWithdrawPinError('');
            setShowWithdrawPinModal(true);
            return;
        }
        await executeWithdrawalRequest('');
    };

    const getLogo = () => {
        return getPaymentLogo(fiatWallet?.method);
    };

    const currentFee = amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 ? calculateSendMoneyFee(parseFloat(amount)) : 0;
    const currentReceive = amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 ? Math.max(0, parseFloat(amount) - currentFee) : 0;

    const [withdrawBtnSpin, setWithdrawBtnSpin] = useState(false);

    const handleWithdrawSubmitWithSpin = () => {
        if (withdrawBtnSpin || isSubmitting) return;
        playAppSound('tap');
        setWithdrawBtnSpin(true);
        setTimeout(() => {
            setWithdrawBtnSpin(false);
            handleSubmit();
        }, 260);
    };

    const [balInt, balDec] = Number(balance || 0).toFixed(2).split('.');
    const usdBal = (Number(balance || 0) / 125).toFixed(2);
    const parsedWithdrawAmt = parseFloat(amount) || 0;

    if (!isWithdrawReady) {
        return (
            <div className="space-y-3 max-w-md mx-auto pb-2 relative" aria-busy="true">
                <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); onBack && onBack(); }}
                            className={`w-8.5 h-8.5 rounded-full flex items-center justify-center border shrink-0 cursor-pointer ${
                                darkMode ? 'bg-[#0D1322]/90 border-white/[0.09] text-white' : 'bg-white border-violet-200 text-[#1E1B4B]'
                            }`}
                        >
                            <ChevronRight size={17} className="rotate-180" strokeWidth={2.5} />
                        </button>
                        <div className="h-4 w-28 rounded-full tp-skel" />
                    </div>
                    <div className="h-6 w-16 rounded-full tp-skel" />
                </div>

                <div className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between ${
                    darkMode ? 'bg-[#0D1322]/90 border-white/[0.08]' : 'bg-white border-violet-200/75'
                }`}>
                    <div className="space-y-1.5">
                        <div className="h-2.5 w-20 rounded-full tp-skel" />
                        <div className="h-6 w-28 rounded-lg tp-skel" />
                    </div>
                    <div className="h-5 w-28 rounded-full tp-skel" />
                </div>

                <div className={`p-3.5 rounded-[24px] border space-y-3 ${
                    darkMode ? 'bg-[#0D1322]/95 border-violet-400/18' : 'bg-white border-violet-200/75'
                }`}>
                    <div className="h-10.5 w-full rounded-xl tp-skel" />
                    <div className="h-10.5 w-full rounded-xl tp-skel" />
                    <div className="h-11 w-full rounded-xl tp-skel" />
                    <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-7.5 rounded-lg tp-skel" />)}
                    </div>
                    <div className="h-14 w-full rounded-xl tp-skel" />
                </div>

                <div className="h-[48px] w-full rounded-full tp-skel" />
            </div>
        );
    }

    return (
        <div className="space-y-3 animate-in fade-in duration-200 max-w-md mx-auto pb-2 relative">
            {/* 1. COMPACT SINGLE-ROW HEADER + AVAILABLE BALANCE STRIP (ZERO SCROLL!) */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-2 min-w-0">
                    <button
                        type="button"
                        onClick={() => { playAppSound('tap'); onBack && onBack(); }}
                        className={`w-8.5 h-8.5 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                            darkMode
                                ? 'bg-[#0D1322]/90 border-white/[0.09] text-white'
                                : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-2xs'
                        }`}
                    >
                        <ChevronRight size={17} className="rotate-180" strokeWidth={2.5} />
                    </button>
                    <h2 className={`text-[15.5px] font-black tracking-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {lang === 'bn' ? 'টাকা উত্তোলন' : 'Withdraw Funds'}
                    </h2>
                </div>

                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border shrink-0 whitespace-nowrap ${
                    isWithdrawGloballyEnabled
                        ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                        : (darkMode ? 'bg-amber-500/15 border-amber-400/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700')
                }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isWithdrawGloballyEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    {isWithdrawGloballyEnabled ? (lang === 'bn' ? 'সচল' : 'Instant') : (lang === 'bn' ? 'বন্ধ' : 'Paused')}
                </span>
            </div>

            {/* Compact Balance Summary Strip */}
            <div className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                darkMode
                    ? 'bg-[#0D1322]/92 border-violet-400/20'
                    : 'bg-white/95 border-violet-200/80 shadow-2xs'
            }`}>
                <div>
                    <span className={`text-[10px] font-bold block leading-none ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        {lang === 'bn' ? 'উত্তোলনযোগ্য ব্যালেন্স' : 'Available Balance'}
                    </span>
                    <div className="flex items-baseline leading-none mt-1">
                        <span className={`text-[16px] font-bold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                        <span className={`text-[22px] font-black tabular-nums ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{balInt}</span>
                        <span className={`text-[13px] font-bold tabular-nums ${darkMode ? 'text-white/45' : 'text-[#1E1B4B]/40'}`}>.{balDec}</span>
                        <span className="ml-1.5 text-[9.5px] font-extrabold text-violet-400">BDT</span>
                    </div>
                </div>
                <div className="text-right space-y-1">
                    <span className={`inline-block px-2 py-0.5 rounded-full border text-[9.5px] font-bold whitespace-nowrap ${
                        darkMode ? 'bg-violet-500/12 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
                    }`}>
                        {lang === 'bn' ? '৳২৫ – ৳৫,০০০' : 'Min ৳25 • Max ৳5k'}
                    </span>
                    <span className="block text-[10px] font-semibold text-slate-400 font-mono">≈ ${usdBal} USD</span>
                </div>
            </div>

            {/* Compact Pending / Policy / Disabled Banners (only when active) */}
            {fiatWithdrawPending && fiatWithdrawPending.status === 'pending' && (
                <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-[11px] ${
                    darkMode ? 'bg-amber-500/12 border-amber-400/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                    <span className="font-bold truncate">
                        ⏳ {lang === 'bn' ? 'পেন্ডিং:' : 'Pending:'} ৳{fiatWithdrawPending.amount} ({fiatWithdrawPending.method} {fiatWithdrawPending.number})
                    </span>
                </div>
            )}

            {isDepositUser && spentSinceLastDeposit < 20 && (
                <div className={`px-3 py-2 rounded-xl border text-[10.5px] font-bold flex items-center gap-2 ${
                    darkMode ? 'bg-amber-500/12 border-amber-400/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                    <AlertTriangle size={13} className="text-amber-500 shrink-0" />
                    <span className="leading-snug">
                        {lang === 'bn'
                            ? `উইথড্র চালু করতে আরও ৳${Math.max(0, 20 - spentSinceLastDeposit)} ক্রিপ্টো ক্রয় করুন।`
                            : `Buy ৳${Math.max(0, 20 - spentSinceLastDeposit)} more crypto to unlock withdrawals.`}
                    </span>
                </div>
            )}

            {!isWithdrawGloballyEnabled && (
                <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                    darkMode ? 'bg-amber-500/12 border-amber-400/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}>
                    <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                    <span>{withdrawConfig?.withdrawDisabledNotice || (lang === 'bn' ? 'উইথড্র সাময়িকভাবে বন্ধ রয়েছে।' : 'Withdrawals temporarily paused.')}</span>
                </div>
            )}

            {/* 2. SINGLE COMPACT UNIFIED WITHDRAW CARD (Dropdown + Number + Amount + Fee) */}
            <div className={`p-3.5 rounded-[24px] border space-y-2.5 ${
                darkMode
                    ? 'bg-[#0D1322]/95 border-violet-400/20 shadow-[0_14px_32px_-14px_rgba(0,0,0,0.62)]'
                    : 'bg-white/95 border-violet-200/80 shadow-[0_12px_30px_-16px_rgba(109,40,217,0.16)]'
            }`}>
                {/* Method Dropdown + Receiver Number Row */}
                <div className="space-y-2">
                    {/* Payment Method Dropdown */}
                    <div className="relative">
                        <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">
                            {lang === 'bn' ? 'পেমেন্ট মেথড নির্বাচন করুন' : 'Payment Method'}
                        </label>
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); setMethodDropdownOpen((v) => !v); }}
                            className={`w-full h-10.5 px-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                                darkMode
                                    ? 'bg-[#121A30] border-white/[0.1] text-white'
                                    : 'bg-violet-50/40 border-violet-200/80 text-[#1E1B4B]'
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <div className="tp-payment-logo-box w-7 h-7 rounded-full p-1 flex items-center justify-center border border-slate-200/80 shrink-0 shadow-xs">
                                    <img src={getPaymentLogo(selectedMethod)} alt={selectedMethod} className="w-full h-full object-contain" />
                                </div>
                                <span className="text-[12.5px] font-black">{selectedMethod}</span>
                                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                                    !isCurrentMethodDisabled
                                        ? 'bg-emerald-500/15 text-emerald-500'
                                        : 'bg-rose-500/15 text-rose-500'
                                }`}>
                                    {!isCurrentMethodDisabled ? (lang === 'bn' ? 'চালু' : 'Active') : (lang === 'bn' ? 'বন্ধ' : 'Off')}
                                </span>
                            </div>
                            <ChevronDown size={15} className={`text-slate-400 transition-transform ${methodDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {methodDropdownOpen && (
                            <div className={`absolute left-0 right-0 top-full mt-1 rounded-xl border shadow-xl z-30 p-1 space-y-1 ${
                                darkMode ? 'bg-[#0F172A] border-slate-700' : 'bg-white border-violet-200'
                            }`}>
                                {[
                                    { id: 'bKash', allowed: isBkashAllowed },
                                    { id: 'Nagad', allowed: isNagadAllowed }
                                ].map((opt) => {
                                    const active = selectedMethod === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => handleQuickSwitchWithdrawMethod(opt.id)}
                                            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between transition cursor-pointer ${
                                                active
                                                    ? (darkMode ? 'bg-violet-500/20 text-white' : 'bg-violet-50 text-[#6D28D9]')
                                                    : (darkMode ? 'hover:bg-white/[0.06] text-slate-300' : 'hover:bg-slate-50 text-slate-700')
                                            }`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <div className="tp-payment-logo-box w-7 h-7 rounded-full p-1 flex items-center justify-center border border-slate-200/80 shrink-0 shadow-xs">
                                                    <img src={getPaymentLogo(opt.id)} alt={opt.id} className="w-full h-full object-contain" />
                                                </div>
                                                <span className="text-[12.5px] font-black">{opt.id}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                                                    opt.allowed ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                                                }`}>
                                                    {opt.allowed ? (lang === 'bn' ? 'চালু' : 'Active') : (lang === 'bn' ? 'বন্ধ' : 'Off')}
                                                </span>
                                                {active && <Check size={13} className="text-violet-500" />}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Direct Mobile Number Input */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                                {lang === 'bn' ? `${selectedMethod} নাম্বার` : `${selectedMethod} Number`}
                            </label>
                            {cleanReceiverNumber.length > 0 && (
                                <span className={`text-[9.5px] font-bold ${isNumberValid ? 'text-emerald-500' : 'text-rose-400'}`}>
                                    {isNumberValid ? (lang === 'bn' ? '✓ সঠিক নাম্বার' : '✓ Valid') : `${cleanReceiverNumber.length}/11`}
                                </span>
                            )}
                        </div>
                        <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={11}
                            value={receiverNumber}
                            onChange={(e) => setReceiverNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                            placeholder="01XXXXXXXXX"
                            style={{ color: darkMode ? '#ffffff' : '#1e1b4b' }}
                            className={`w-full h-10.5 rounded-xl px-3 font-mono font-bold text-[13.5px] outline-none border transition placeholder:text-slate-400 ${
                                darkMode
                                    ? 'bg-[#121A30] border-white/[0.1] focus:border-violet-400'
                                    : 'bg-violet-50/40 border-violet-200/80 focus:border-violet-500 focus:bg-white'
                            }`}
                        />
                    </div>
                </div>

                {/* Withdraw Amount Input + MAX */}
                <div>
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                            {lang === 'bn' ? 'উত্তোলনের পরিমাণ' : 'Withdraw Amount'}
                        </span>
                        <span className={`text-[10px] font-bold ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                            {currentFee === 0 ? (lang === 'bn' ? 'ফি ৳০' : 'Fee ৳0') : `Fee ৳${currentFee.toFixed(0)}`}
                        </span>
                    </div>

                    <div className="relative flex items-center">
                        <span className={`absolute left-3 font-black text-lg select-none ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                        <input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            min="25"
                            max="5000"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="25.00"
                            style={{ color: darkMode ? '#ffffff' : '#1e1b4b' }}
                            className={`w-full h-11 rounded-xl pl-8 pr-16 font-black font-mono text-[18px] outline-none border transition placeholder:text-slate-400 ${
                                darkMode
                                    ? 'bg-[#121A30] border-white/[0.1] focus:border-violet-400'
                                    : 'bg-violet-50/40 border-violet-200/80 focus:border-violet-500 focus:bg-white'
                            }`}
                        />
                        <button
                            type="button"
                            onClick={() => { playAppSound('tap'); handleMax(); }}
                            style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' }}
                            className="absolute right-2 px-3 py-1 text-white font-black text-[10px] rounded-full active:scale-95 transition cursor-pointer"
                        >
                            MAX
                        </button>
                    </div>
                </div>

                {/* Compact 5-Column Preset Chips */}
                <div className="grid grid-cols-5 gap-1.5">
                    {[50, 100, 200, 500, 1000].map((val) => {
                        const isSel = String(amount) === String(val);
                        return (
                            <button
                                key={val}
                                type="button"
                                onClick={() => { playAppSound('tap'); setAmount(String(val)); }}
                                style={isSel ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 52%, #D946EF 100%)' } : undefined}
                                className={`h-7.5 w-full rounded-lg border text-[10.5px] font-extrabold font-mono flex items-center justify-center transition cursor-pointer active:scale-95 tabular-nums ${
                                    isSel
                                        ? 'border-transparent text-white'
                                        : (darkMode
                                            ? 'bg-[#121A30] border-white/[0.08] text-slate-200'
                                            : 'bg-white border-violet-200/80 text-[#1E1B4B]')
                                }`}
                            >
                                ৳{val}
                            </button>
                        );
                    })}
                </div>

                {/* Compact Live Payout Breakdown */}
                <div className={`rounded-xl px-3 py-2 border space-y-1 text-[11px] ${
                    darkMode ? 'bg-[#121A30]/80 border-white/[0.07]' : 'bg-violet-50/45 border-violet-100/90'
                }`}>
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-semibold">{lang === 'bn' ? 'সেন্ড মানি ফি' : 'Send Money Fee'}</span>
                        <span className="font-extrabold text-emerald-500 tabular-nums">
                            {currentFee === 0 ? (lang === 'bn' ? 'ফ্রি (৳০)' : 'FREE (৳0.00)') : `- ৳${currentFee.toFixed(2)}`}
                        </span>
                    </div>
                    <div className={`h-px w-full ${darkMode ? 'bg-white/[0.06]' : 'bg-violet-100'}`} />
                    <div className="flex justify-between items-center">
                        <span className={`font-black text-[11.5px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                            {t?.youReceive || (lang === 'bn' ? 'আপনি পাবেন' : 'You Receive')}
                        </span>
                        <span className="font-black text-emerald-500 text-[14.5px] font-mono tabular-nums">
                            ৳{(parsedWithdrawAmt > 0 ? currentReceive : 0).toFixed(2)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Compact Full-Pill Withdraw CTA */}
            <div className="pt-0.5 relative">
                {isWithdrawGloballyEnabled && !isCurrentMethodDisabled && amount && isNumberValid && <ButtonSnowCap variant="pill" />}
                <button
                    type="button"
                    onClick={handleWithdrawSubmitWithSpin}
                    disabled={!isWithdrawGloballyEnabled || isCurrentMethodDisabled || !amount || !isNumberValid || isSubmitting || withdrawBtnSpin}
                    style={
                        !isWithdrawGloballyEnabled
                            ? { background: 'linear-gradient(100deg, #D97706 0%, #EA580C 100%)' }
                            : isCurrentMethodDisabled
                                ? { background: 'linear-gradient(100deg, #E11D48 0%, #F59E0B 100%)' }
                                : {
                                    background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                                    boxShadow: '0 12px 24px -8px rgba(139, 92, 246, 0.54), inset 0 1px 0 rgba(255,255,255,0.4)'
                                }
                    }
                    className="group relative overflow-hidden w-full h-[48px] px-2.5 rounded-full text-white font-black text-[13px] flex items-center justify-between gap-2 transition-all active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                >
                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                    <span className="relative z-10 w-8 h-8 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                        {isSubmitting || withdrawBtnSpin ? (
                            <Loader2 size={15} className="animate-spin text-white" />
                        ) : !isWithdrawGloballyEnabled || isCurrentMethodDisabled ? (
                            <AlertTriangle size={15} className="text-white" />
                        ) : (
                            <Wallet size={15} strokeWidth={2.4} className="text-white" />
                        )}
                    </span>
                    <span className="relative z-10 flex-1 text-center whitespace-nowrap tracking-wide">
                        {withdrawBtnSpin
                            ? (lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Preparing...')
                            : !isWithdrawGloballyEnabled
                                ? (lang === 'bn' ? 'উইথড্র বন্ধ' : 'Withdrawals Paused')
                                : isCurrentMethodDisabled
                                    ? (lang === 'bn' ? `${selectedMethod} বন্ধ` : `${selectedMethod} Closed`)
                                    : (t?.withdrawFunds || (lang === 'bn' ? 'টাকা উত্তোলন করুন' : 'Withdraw Funds'))}
                    </span>
                    <span className="relative z-10 w-8 h-8 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                        <ArrowRight size={14} strokeWidth={2.6} />
                    </span>
                </button>
            </div>

            {/* Withdrawal Permission / Confirmation Modal */}
            {showConfirmWithdrawModal && pendingConfirmData && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="relative bg-white dark:bg-slate-900 w-full max-w-[350px] p-6 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 animate-in zoom-in-95 duration-200 overflow-hidden text-slate-900 dark:text-white">
                        {/* Top Accent Glow */}
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600/15 to-indigo-600/15 border border-purple-500/30 flex items-center justify-center mx-auto mb-3 shadow-xs">
                            <ShieldCheck size={28} className="text-purple-600 dark:text-purple-400" />
                        </div>

                        <div className="text-center mb-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20 text-[10px] font-black uppercase tracking-wider mb-1">
                                {lang === 'bn' ? 'পারমিশন ও যাচাইকরণ' : 'CONFIRMATION REQUIRED'}
                            </span>
                            <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight">
                                {lang === 'bn' ? 'উত্তোলন নিশ্চিত করুন' : 'Confirm Withdrawal'}
                            </h3>
                            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                {lang === 'bn' ? 'অনুগ্রহ করে আপনার নাম্বার এবং টাকার পরিমাণ যাচাই করুন' : 'Please review your account number and payout summary'}
                            </p>
                        </div>

                        {/* Wallet & Amount Review Box */}
                        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700/80 p-3.5 space-y-2.5 text-xs mb-5">
                            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/80 dark:border-slate-700/80">
                                <span className="text-slate-500 dark:text-slate-400 font-bold">
                                    {lang === 'bn' ? 'প্রাপক ওয়ালেট:' : 'Receiving Wallet:'}
                                </span>
                                <div className="flex items-center gap-2">
                                    <div
                                        style={{ backgroundColor: '#ffffff' }}
                                        className="w-6 h-6 rounded-lg tp-payment-logo-box bg-white p-0.5 border border-slate-200 flex items-center justify-center shrink-0"
                                    >
                                        <img src={getPaymentLogo(pendingConfirmData.method)} alt={pendingConfirmData.method} className="w-full h-full object-contain" />
                                    </div>
                                    <span className="font-black text-slate-900 dark:text-white">{pendingConfirmData.method}</span>
                                </div>
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 font-bold">
                                    {lang === 'bn' ? 'অ্যাকাউন্ট নাম্বার:' : 'Account Number:'}
                                </span>
                                <span className="font-mono font-black text-[13px] text-purple-600 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-lg border border-purple-500/20">
                                    {pendingConfirmData.number}
                                </span>
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 font-bold">
                                    {lang === 'bn' ? 'উত্তোলনের পরিমাণ:' : 'Withdraw Amount:'}
                                </span>
                                <span className="font-bold font-mono text-slate-900 dark:text-white">
                                    ৳{Number(pendingConfirmData.amount).toFixed(2)} BDT
                                </span>
                            </div>

                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 font-bold">
                                    {lang === 'bn' ? 'সেন্ড মানি ফি:' : 'Send Money Fee:'}
                                </span>
                                <span className="font-bold font-mono text-rose-500">
                                    - ৳{Number(pendingConfirmData.fee).toFixed(2)} BDT
                                </span>
                            </div>

                            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
                                <span className="font-black text-slate-900 dark:text-white text-[13px]">
                                    {lang === 'bn' ? 'আপনি পাবেন (Net):' : 'You Will Receive:'}
                                </span>
                                <span className="font-black font-mono text-base text-emerald-600 dark:text-emerald-400">
                                    ৳{Number(pendingConfirmData.receiveAmount).toFixed(2)} BDT
                                </span>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => {
                                    setShowConfirmWithdrawModal(false);
                                    setPendingConfirmData(null);
                                }}
                                className="h-[46px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black text-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                            >
                                {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
                            </button>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleConfirmWithdrawExecute}
                                className="h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white font-black text-xs shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        <span>{lang === 'bn' ? 'পাঠানো হচ্ছে...' : 'Sending...'}</span>
                                    </>
                                ) : (
                                    <>
                                        <Check size={16} strokeWidth={3} />
                                        <span>{lang === 'bn' ? 'হ্যাঁ, কনফার্ম' : 'Confirm'}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 2-Step PIN Verification Modal for Withdrawal */}
            <TwoStepPinModal
                isOpen={showWithdrawPinModal}
                onClose={() => {
                    if (!isSubmitting) {
                        setShowWithdrawPinModal(false);
                        setPendingConfirmData(null);
                    }
                }}
                onConfirmPin={(enteredPin) => executeWithdrawalRequest(enteredPin)}
                pinLength={twoStepLength}
                isSubmitting={isSubmitting}
                errorText={withdrawPinError}
                titleBn="উইথড্র ২-স্টেপ পিন যাচাই"
                titleEn="Verify Withdrawal PIN"
                subtitleBn={`৳${pendingConfirmData?.amount || 0} টাকা উত্তোলন নিশ্চিত করতে আপনার গোপন পিন দিন`}
                subtitleEn={`Enter your 2-Step PIN to confirm ৳${pendingConfirmData?.amount || 0} withdrawal`}
                darkMode={darkMode}
                lang={lang}
            />

            {/* Blooming Flower Withdrawal Success Modal */}
            <WithdrawFlowerModal 
                isOpen={showFlowerModal}
                onClose={() => setShowFlowerModal(false)}
                details={withdrawDetails}
                lang={lang}
            />

            {/* Edit Wallet Modal (Executive Rounded-3xl with 3D Button) */}
            {showEditWalletModal && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="relative bg-white dark:bg-slate-900 w-full max-w-[340px] p-6 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 animate-in zoom-in-95 duration-200 overflow-hidden text-slate-900 dark:text-white">
                        <div className="flex justify-between items-center mb-5 relative z-10">
                            <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                {lang === 'bn' ? 'ওয়ালেট পরিবর্তন' : 'Edit Wallet'}
                            </h3>
                            <button 
                                type="button"
                                onClick={() => setShowEditWalletModal(false)} 
                                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
                            >
                                <X size={16} strokeWidth={2.5} />
                            </button>
                        </div>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Select Method</label>
                                <div className="flex gap-2">
                                    {/* bKash Selection */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            playAppSound('tap');
                                            setEditMethod('bKash');
                                        }}
                                        className={`flex-1 py-2.5 px-3 rounded-2xl border flex items-center justify-center gap-1.5 font-bold text-xs transition-all cursor-pointer ${
                                            editMethod === 'bKash'
                                                ? 'border-pink-500 bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 shadow-xs font-black'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                                        }`}
                                    >
                                        <div style={{ backgroundColor: '#ffffff' }} className="w-6 h-6 rounded-lg tp-payment-logo-box bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 shadow-2xs">
                                            <img src={getPaymentLogo('bKash')} alt="bKash" className="w-full h-full object-contain" />
                                        </div>
                                        <span>bKash</span>
                                        <span className={`text-[8.5px] font-black px-1 py-0.2 rounded-md ${
                                            isBkashAllowed 
                                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                                                : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                                        }`}>
                                            {isBkashAllowed ? 'চালু' : 'বন্ধ'}
                                        </span>
                                    </button>

                                    {/* Nagad Selection */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            playAppSound('tap');
                                            setEditMethod('Nagad');
                                        }}
                                        className={`flex-1 py-2.5 px-3 rounded-2xl border flex items-center justify-center gap-1.5 font-bold text-xs transition-all cursor-pointer ${
                                            editMethod === 'Nagad'
                                                ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 shadow-xs font-black'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                                        }`}
                                    >
                                        <div style={{ backgroundColor: '#ffffff' }} className="w-6 h-6 rounded-lg tp-payment-logo-box bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 shadow-2xs">
                                            <img src={getPaymentLogo('Nagad')} alt="Nagad" className="w-full h-full object-contain" />
                                        </div>
                                        <span>Nagad</span>
                                        <span className={`text-[8.5px] font-black px-1 py-0.2 rounded-md ${
                                            isNagadAllowed 
                                                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                                                : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                                        }`}>
                                            {isNagadAllowed ? 'চালু' : 'বন্ধ'}
                                        </span>
                                    </button>
                                </div>

                                {((editMethod === 'bKash' && !isBkashAllowed) || (editMethod === 'Nagad' && !isNagadAllowed)) && (
                                    <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-[11px] leading-snug text-amber-900 dark:text-amber-300 font-semibold">
                                        <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                        <span>
                                            {editMethod === 'bKash'
                                                ? (lang === 'bn'
                                                    ? 'বর্তমানে বিকাশ (bKash) উইথড্র বন্ধ রয়েছে। আপনি আপনার বিকাশ নাম্বার সেভ করে রাখতে পারবেন, তবে এখন বিকাশের মাধ্যমে উইথড্র দিতে পারবেন না।'
                                                    : 'bKash withdrawal is currently disabled. You can save your bKash wallet, but cannot withdraw via bKash right now.')
                                                : (lang === 'bn'
                                                    ? 'বর্তমানে নগদ (Nagad) উইথড্র বন্ধ রয়েছে। আপনি আপনার নগদ নাম্বার সেভ করে রাখতে পারবেন, তবে এখন নগদের মাধ্যমে উইথড্র দিতে পারবেন না।'
                                                    : 'Nagad withdrawal is currently disabled. You can save your Nagad wallet, but cannot withdraw via Nagad right now.')}
                                        </span>
                                    </div>
                                )}
                            </div>
                            
                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">
                                    {editMethod} Number
                                </label>
                                <input 
                                    type="tel" 
                                    placeholder={lang === 'bn' ? `${editMethod} নাম্বার (যেমন: 017XXXXXXXX)` : `${editMethod} Number (e.g. 017XXXXXXXX)`} 
                                    value={activeEditNumber} 
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (editMethod === 'bKash') setEditBkashNumber(val);
                                        else setEditNagadNumber(val);
                                    }} 
                                    className="w-full h-[50px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 font-bold text-slate-900 dark:text-white outline-none focus:border-purple-500 focus:bg-white dark:focus:bg-slate-800 transition-all text-sm" 
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">Account Name</label>
                                <input 
                                    type="text" 
                                    placeholder="Enter Full Name" 
                                    value={editName} 
                                    onChange={(e) => setEditName(e.target.value)} 
                                    className="w-full h-[50px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 font-bold text-slate-900 dark:text-white outline-none focus:border-purple-500 focus:bg-white dark:focus:bg-slate-800 transition-all text-sm" 
                                />
                            </div>
                        </div>

                        <div className="mt-6">
                            <button
                                type="button"
                                onClick={handleSaveEditedWallet}
                                disabled={(!editBkashNumber.trim() && !editNagadNumber.trim()) || !editName.trim() || isSavingWallet}
                                className="w-full h-[50px] rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 text-white font-black text-xs flex items-center justify-center gap-2 border-t border-purple-300/40 shadow-[0_4px_0_#3730a3,0_10px_20px_rgba(79,70,229,0.3)] active:translate-y-1 active:shadow-[0_1px_0_#3730a3] transition-all disabled:opacity-50 disabled:shadow-none disabled:translate-y-0 cursor-pointer"
                            >
                                {isSavingWallet ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                                <span>{lang === 'bn' ? 'আপডেট করুন' : 'UPDATE WALLET'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <SmoothBottomFade darkMode={darkMode} />
        </div>
    );
}
