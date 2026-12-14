import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ExternalLink,
  ShieldCheck,
  XCircle,
  Users,
  Hand
} from 'lucide-react';
import {
  inspectGiftCheque,
  verifyGiftTaskJoin,
  claimGiftCheque
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import brandLogo from '../assets/trustpaylogo.webp?inline';
import lotusLineArt from '../assets/lotus-line-art.webp';

function playSound(type) {
  try {
    if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
      window.playAppSound(type);
    }
  } catch (_) {}
}

function openTelegramTarget(url) {
  const clean = String(url || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return;
  try {
    if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(clean) && window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(clean);
      return;
    }
    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(clean);
      return;
    }
  } catch (_) {}
  window.open(clean, '_blank', 'noopener,noreferrer');
}

// Real Telegram Channel Logo with Dark Shimmer Skeleton + Clean Fallback
function TaskChannelLogo({ task, isDone, isLocked }) {
  const cleanUser = String(task?.username || '').replace(/^@/, '').trim();
  const chatRef = cleanUser ? `@${cleanUser}` : String(task?.chatId || '').trim();
  const sources = [];
  if (chatRef) sources.push(`/api/miniapp/channel-photo/${encodeURIComponent(chatRef)}`);
  if (cleanUser) sources.push(`https://t.me/i/userpic/160/${encodeURIComponent(cleanUser)}.jpg`);

  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = step < sources.length ? sources[step] : '';

  useEffect(() => {
    setStep(0);
    setLoaded(false);
  }, [chatRef]);

  const initial = String(task?.title || cleanUser || 'C')
    .replace(/^[^a-zA-Z0-9\u0980-\u09FF]+/, '')
    .slice(0, 2)
    .toUpperCase() || 'CH';

  return (
    <div className="relative w-[36px] h-[36px] shrink-0">
      <div className={`w-full h-full rounded-full overflow-hidden border ${
        isDone
          ? 'border-emerald-400/60'
          : isLocked
            ? 'border-white/10'
            : 'border-fuchsia-400/40'
      } bg-[#141B30]`}>
        {src ? (
          <>
            {!loaded && (
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-900/60 via-fuchsia-800/40 to-slate-800 animate-pulse" />
            )}
            <img
              key={src}
              src={src}
              alt={task?.title || 'Channel'}
              onLoad={() => setLoaded(true)}
              onError={() => {
                setLoaded(false);
                setStep((s) => s + 1);
              }}
              className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
          </>
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-[11px] font-black text-white"
            style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #D946EF 100%)' }}
          >
            {initial}
          </div>
        )}
      </div>

      {isDone ? (
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#080C18] flex items-center justify-center text-white">
          <Check size={9} strokeWidth={3.5} />
        </span>
      ) : isLocked ? (
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-700 border-2 border-[#080C18] flex items-center justify-center text-slate-300">
          <Lock size={8} />
        </span>
      ) : null}
    </div>
  );
}

/**
 * Interactive 3D Gift Box with Generous Unclipped ViewBox + Rising Money Reveal!
 * mode: 'closed' | 'ready' | 'opening' | 'opened'
 */
function AnimatedGiftBox({
  mode = 'closed',
  compact = false,
  revealedAmount = null,
  onTapOpen
}) {
  const isReady = mode === 'ready';
  const isOpening = mode === 'opening';
  const isOpened = mode === 'opened';
  const isOpenOrOpening = isOpening || isOpened;

  const wrapCls = compact ? 'w-[104px] h-[104px]' : 'w-[190px] h-[196px]';
  const svgCls = compact ? 'w-[104px] h-[104px]' : 'w-[186px] h-[186px]';

  const content = (
    <div className={`relative ${wrapCls} mx-auto flex items-center justify-center select-none`}>
      {/* Soft Ambient Aura Halo */}
      <div
        className={`pointer-events-none absolute inset-2 rounded-full blur-2xl transition-all duration-700 ${
          isOpenOrOpening ? 'scale-125 opacity-95' : isReady ? 'scale-115 opacity-95' : 'scale-100 opacity-80'
        }`}
        style={{
          background: isOpenOrOpening
            ? 'radial-gradient(circle, rgba(253,224,71,0.56) 0%, rgba(217,70,239,0.36) 48%, rgba(16,185,129,0.22) 72%, transparent 82%)'
            : isReady
              ? 'radial-gradient(circle, rgba(250,204,21,0.44) 0%, rgba(217,70,239,0.48) 52%, transparent 78%)'
              : 'radial-gradient(circle, rgba(217,70,239,0.46) 0%, rgba(124,58,237,0.28) 54%, transparent 76%)'
        }}
      />

      {/* Interactive Pulsing Rings When Waiting for User "Tap to Open" */}
      {isReady && (
        <>
          <span className="tp-tap-ring-1 pointer-events-none absolute inset-5 rounded-full border-2 border-fuchsia-400/55" />
          <span className="tp-tap-ring-2 pointer-events-none absolute inset-5 rounded-full border border-amber-300/45" />
        </>
      )}

      {/* Volumetric Golden Light Cone Rising Out of Open Box */}
      {isOpenOrOpening && (
        <div
          className="tp-light-cone pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[170px] h-[126px] blur-xl"
          style={{
            background: 'conic-gradient(from 180deg at 50% 100%, transparent 118deg, rgba(254,240,138,0.62) 162deg, rgba(244,114,182,0.48) 198deg, transparent 242deg)'
          }}
        />
      )}

      {/* Money Floating UP Directly Out of the Open Gift Box! */}
      {isOpenOrOpening && revealedAmount !== null && (
        <div className="tp-money-float-out pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center whitespace-nowrap">
          <div
            className="px-4 py-1.5 rounded-full border border-amber-200/55 flex items-baseline gap-1 shadow-[0_12px_32px_-4px_rgba(250,204,21,0.65)]"
            style={{
              background: 'linear-gradient(110deg, rgba(16,185,129,0.95) 0%, rgba(5,150,105,0.96) 55%, rgba(13,148,136,0.96) 100%)'
            }}
          >
            <span className="text-[28px] font-black font-mono tracking-tight text-white leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]">
              +৳{Number(revealedAmount).toFixed(2)}
            </span>
            <span className="text-[11px] font-black text-amber-200 uppercase">BDT</span>
          </div>
        </div>
      )}

      {/* Sparkles */}
      {isOpenOrOpening ? (
        <>
          {[
            { tx: '-64px', ty: '-82px', d: '0.05s', c: '#FEF08A', s: 7 },
            { tx: '66px', ty: '-78px', d: '0.14s', c: '#F472B6', s: 7 },
            { tx: '-30px', ty: '-102px', d: '0.22s', c: '#6EE7B7', s: 6 },
            { tx: '34px', ty: '-98px', d: '0.1s', c: '#FDE047', s: 6 },
            { tx: '0px', ty: '-112px', d: '0.28s', c: '#FFFFFF', s: 5 },
            { tx: '-76px', ty: '-42px', d: '0.2s', c: '#C084FC', s: 5 },
            { tx: '78px', ty: '-44px', d: '0.3s', c: '#FDBA74', s: 5 }
          ].map((sp, idx) => (
            <span
              key={idx}
              className="tp-unbox-spark pointer-events-none absolute top-1/2 left-1/2 rounded-full"
              style={{
                width: sp.s,
                height: sp.s,
                backgroundColor: sp.c,
                boxShadow: `0 0 12px ${sp.c}`,
                '--tx': sp.tx,
                '--ty': sp.ty,
                '--delay': sp.d
              }}
            />
          ))}
        </>
      ) : (
        <>
          <span className="tp-gift-spark-1 pointer-events-none absolute top-3 left-5 w-1.5 h-1.5 rounded-full bg-fuchsia-300" />
          <span className="tp-gift-spark-2 pointer-events-none absolute top-4 right-5 w-1.5 h-1.5 rounded-full bg-amber-300" />
        </>
      )}

      {/* Multi-Layer 3D Gift Box SVG — Generous ViewBox + overflow="visible" so Lid NEVER Clips! */}
      <svg
        viewBox="-26 -42 172 178"
        overflow="visible"
        className={`relative z-10 ${svgCls} ${
          isOpening
            ? 'tp-box-unbox-body'
            : isOpened
              ? 'tp-box-opened-idle'
              : isReady
                ? 'tp-box-ready-wiggle'
                : 'tp-gift-float'
        }`}
        style={{ filter: 'drop-shadow(0 16px 26px rgba(168,85,247,0.48))' }}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="tpGBody" x1="20" y1="54" x2="100" y2="114" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id="tpGLid" x1="14" y1="36" x2="106" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0ABFC" />
            <stop offset="48%" stopColor="#D946EF" />
            <stop offset="100%" stopColor="#9333EA" />
          </linearGradient>
          <linearGradient id="tpGRibbon" x1="60" y1="16" x2="60" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="52%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#F43F5E" />
          </linearGradient>
          <radialGradient id="tpGInnerGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#FEF08A" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Inner Radiant Glow Visible When Lid Opens */}
        {isOpenOrOpening && (
          <ellipse cx="60" cy="58" rx="36" ry="16" fill="url(#tpGInnerGlow)" />
        )}

        {/* Gift Box Base */}
        <rect x="20" y="58" width="80" height="54" rx="16" fill="url(#tpGBody)" />
        <rect x="20" y="58" width="80" height="7" fill="rgba(0,0,0,0.2)" />
        {/* Base Vertical Ribbon */}
        <rect x="52" y="58" width="16" height="54" rx="3" fill="url(#tpGRibbon)" />

        {/* Animated Lid + Ribbon Bow Group (Never Clipped!) */}
        <g
          className={isOpening ? 'tp-lid-open' : isOpened ? 'tp-lid-rest-open' : ''}
          style={{ transformOrigin: '24px 52px' }}
        >
          <path
            d="M58 42C45 42 30 38 30 28C30 20.5 38 17 45.5 20.5C53 24 57 34 58 42Z"
            fill="url(#tpGRibbon)"
          />
          <path
            d="M62 42C75 42 90 38 90 28C90 20.5 82 17 74.5 20.5C67 24 63 34 62 42Z"
            fill="url(#tpGRibbon)"
          />
          <rect x="14" y="40" width="92" height="22" rx="10" fill="url(#tpGLid)" />
          <rect x="22" y="44" width="76" height="4.5" rx="2.25" fill="rgba(255,255,255,0.34)" />
          <rect x="52" y="40" width="16" height="22" rx="3" fill="url(#tpGRibbon)" />
          <circle cx="60" cy="41" r="7.5" fill="#FEF08A" />
        </g>
      </svg>
    </div>
  );

  if (isReady && typeof onTapOpen === 'function') {
    return (
      <button
        type="button"
        onClick={onTapOpen}
        aria-label="Tap to open gift box"
        className="cursor-pointer active:scale-95 transition-transform focus:outline-none touch-manipulation"
      >
        {content}
      </button>
    );
  }
  return content;
}

export default function StandaloneGiftClaimPage({
  code,
  user,
  lang = 'en',
  reloadData
}) {
  const uid = user?.id || 123456789;
  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';

  const [loading, setLoading] = useState(true);
  const [inspectError, setInspectError] = useState('');
  const [activeGift, setActiveGift] = useState(null);
  const [verifiedTaskMap, setVerifiedTaskMap] = useState({});
  const [joinedClickedMap, setJoinedClickedMap] = useState({});
  const [verifyingTaskIdx, setVerifyingTaskIdx] = useState(null);
  const [taskErrMap, setTaskErrMap] = useState({});
  const [claimPassword, setClaimPassword] = useState('');
  const [showClaimPw, setShowClaimPw] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  // 'idle' -> 'ready' (Tap to Open!) -> 'opening' (Box Opens + Money Floats Out!) -> 'revealed' (Stays here, ZERO redirect!)
  const [unboxPhase, setUnboxPhase] = useState('idle');
  const [claimSuccess, setClaimSuccess] = useState(null);
  const [snowEvent, setSnowEvent] = useState(null);

  // Force pure dark mode chrome in Telegram WebApp for standalone Gift Link page
  useEffect(() => {
    const applyDarkChrome = () => {
      try {
        const tg = window.Telegram?.WebApp;
        if (tg) {
          if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#060914');
          if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#060914');
        }
        document.documentElement.classList.add('dark');
        document.body.style.backgroundColor = '#060914';
      } catch (_) {}
    };
    applyDarkChrome();
    const t = setTimeout(applyDarkChrome, 280);
    return () => clearTimeout(t);
  }, []);

  const loadGift = useCallback(async () => {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      setLoading(false);
      setInspectError(lang === 'bn' ? 'অবৈধ গিফট লিংক।' : 'Invalid gift link.');
      return;
    }
    setLoading(true);
    setInspectError('');
    setClaimError('');
    try {
      const res = await inspectGiftCheque(uid, cleanCode);
      if (res?.success && res?.gift) {
        setActiveGift(res.gift);
      } else {
        setActiveGift(null);
        setInspectError(res?.error || (lang === 'bn' ? 'গিফট পাওয়া যায়নি।' : 'Gift not found or expired.'));
      }
    } catch (err) {
      setActiveGift(null);
      setInspectError(err?.message || (lang === 'bn' ? 'গিফট লোড করা যায়নি।' : 'Could not load gift.'));
    } finally {
      setLoading(false);
    }
  }, [uid, code, lang]);

  useEffect(() => {
    loadGift();
  }, [loadGift]);

  const handleVerifyTask = async (taskIndex) => {
    if (!activeGift || verifyingTaskIdx !== null) return;
    setVerifyingTaskIdx(taskIndex);
    setTaskErrMap((prev) => ({ ...prev, [taskIndex]: '' }));
    setClaimError('');
    try {
      const res = await verifyGiftTaskJoin(uid, activeGift.code, taskIndex);
      if (res?.success && res?.verified) {
        playSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        setVerifiedTaskMap((prev) => ({ ...prev, [taskIndex]: true }));
      }
    } catch (err) {
      playSound('error');
      setTaskErrMap((prev) => ({
        ...prev,
        [taskIndex]: err?.message || (lang === 'bn' ? 'আগে চ্যানেলে জয়েন করুন।' : 'Please join the channel first.')
      }));
    } finally {
      setVerifyingTaskIdx(null);
    }
  };

  // Step 1: Activate (verifies tasks + password & locks reward, then shows interactive "Tap to Open" Gift Box!)
  const handleClaim = async () => {
    if (!activeGift || claiming) return;
    setClaimError('');
    if (activeGift.hasPassword && !claimPassword.trim()) {
      playSound('error');
      setClaimError(lang === 'bn' ? 'পাসওয়ার্ড দিন, তারপর Activate চাপুন।' : 'Enter the gift password to unlock.');
      return;
    }
    setClaiming(true);
    try {
      const res = await claimGiftCheque(uid, activeGift.code, claimPassword.trim());
      if (res?.success) {
        const amt = Number(res.claimedAmount || 0);
        setClaimSuccess({
          amount: amt,
          newBalance: Number(res.newBalance || 0),
          creatorName: activeGift.creatorName || 'Trust Pay User',
          note: activeGift.note || ''
        });
        // Do NOT auto-open! Show glowing interactive "Tap to Open" Gift Box stage!
        setUnboxPhase('ready');
        playSound('tap');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
        }

        setActiveGift((prev) => prev ? {
          ...prev,
          alreadyClaimedByMe: true,
          myClaimedAmount: amt,
          claimedCount: Number(res.claimedCount ?? (prev.claimedCount + 1)),
          remainingClaims: Math.max(0, (prev.maxUsers || 1) - Number(res.claimedCount ?? (prev.claimedCount + 1)))
        } : prev);

        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      if (err?.incompleteTasks && typeof err.failedTaskIndex === 'number') {
        setVerifiedTaskMap((prev) => ({ ...prev, [err.failedTaskIndex]: false }));
      }
      setClaimError(err?.message || (lang === 'bn' ? 'ক্লেইম ব্যর্থ হয়েছে।' : 'Could not unlock gift.'));
    } finally {
      setClaiming(false);
    }
  };

  // Step 2: User Taps the Gift Box -> Lid Opens + Money Floats UP Out of the Box!
  const handleTapToOpenBox = () => {
    if (unboxPhase !== 'ready' || !claimSuccess) return;
    setUnboxPhase('opening');
    playSound('success');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }

    setTimeout(() => {
      const k = Date.now();
      setSnowEvent({
        key: k,
        palette: 'green',
        rewardBdt: claimSuccess.amount,
        title: lang === 'bn' ? 'গিফট আনলক সফল!' : 'Gift Opened!'
      });
      setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), 3650);
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      }
    }, 360);

    setTimeout(() => {
      setUnboxPhase('revealed');
    }, 1200);
  };

  const tasks = Array.isArray(activeGift?.tasks) ? activeGift.tasks : [];
  const allTasksVerified = tasks.length === 0 || tasks.every((_, idx) => Boolean(verifiedTaskMap[idx]));
  const claimedPct = activeGift?.maxUsers > 0
    ? Math.min(100, Math.round((Number(activeGift.claimedCount || 0) / Number(activeGift.maxUsers)) * 100))
    : 0;

  return (
    <div
      className="min-h-screen w-full relative overflow-x-hidden flex flex-col text-white select-none"
      style={{
        background: 'linear-gradient(180deg, #090D1D 0%, #060914 48%, #050710 100%)'
      }}
    >
      <style>{`
        @keyframes tpGiftFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-5px) rotate(-1.5deg); }
        }
        @keyframes tpBoxReadyWiggle {
          0%, 100% { transform: translateY(0px) scale(1) rotate(0deg); }
          25% { transform: translateY(-4px) scale(1.03) rotate(-2.5deg); }
          50% { transform: translateY(-6px) scale(1.045) rotate(2.5deg); }
          75% { transform: translateY(-3px) scale(1.02) rotate(-1.5deg); }
        }
        @keyframes tpTapRing {
          0% { transform: scale(0.82); opacity: 0.78; }
          100% { transform: scale(1.48); opacity: 0; }
        }
        @keyframes tpGiftSpark {
          0% { transform: translateY(8px) scale(0.4); opacity: 0; }
          35% { opacity: 0.95; }
          100% { transform: translateY(-18px) scale(1.1); opacity: 0; }
        }
        @keyframes tpBoxAnticipate {
          0% { transform: scale(0.96) translateY(4px); }
          22% { transform: scale(1.08, 0.92) translateY(4px) rotate(-3deg); }
          42% { transform: scale(0.95, 1.07) translateY(-5px) rotate(3deg); }
          66% { transform: scale(1.06) translateY(-6px) rotate(0deg); }
          100% { transform: scale(1) translateY(0px) rotate(0deg); }
        }
        @keyframes tpLidOpen {
          0% { transform: translate(0px, 0px) rotate(0deg); }
          32% { transform: translate(0px, -2px) rotate(-4deg); }
          72% { transform: translate(-10px, -28px) rotate(-26deg); }
          100% { transform: translate(-8px, -22px) rotate(-21deg); }
        }
        @keyframes tpLightConeIn {
          0% { transform: translateX(-50%) scaleY(0.15) scaleX(0.5); opacity: 0; }
          35% { opacity: 0; }
          100% { transform: translateX(-50%) scaleY(1) scaleX(1); opacity: 1; }
        }
        @keyframes tpUnboxSpark {
          0% { transform: translate(0, 0) scale(0.3); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(var(--tx), var(--ty)) scale(1.15); opacity: 0; }
        }
        @keyframes tpMoneyFloatOut {
          0% { transform: translate(-50%, 62px) scale(0.28); opacity: 0; }
          35% { opacity: 0; }
          75% { transform: translate(-50%, -8px) scale(1.08); opacity: 1; }
          100% { transform: translate(-50%, 0px) scale(1); opacity: 1; }
        }
        @keyframes tpRewardDetailsIn {
          0% { transform: translateY(18px); opacity: 0; }
          100% { transform: translateY(0px); opacity: 1; }
        }
        .tp-gift-float { animation: tpGiftFloat 3.2s ease-in-out infinite; }
        .tp-box-ready-wiggle { animation: tpBoxReadyWiggle 1.85s ease-in-out infinite; }
        .tp-tap-ring-1 { animation: tpTapRing 1.8s ease-out infinite; }
        .tp-tap-ring-2 { animation: tpTapRing 1.8s ease-out 0.65s infinite; }
        .tp-gift-spark-1 { animation: tpGiftSpark 2.2s ease-out infinite; }
        .tp-gift-spark-2 { animation: tpGiftSpark 2.7s ease-out 0.6s infinite; }
        .tp-box-unbox-body { animation: tpBoxAnticipate 0.98s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-box-opened-idle { animation: tpGiftFloat 3.6s ease-in-out infinite; }
        .tp-lid-open { animation: tpLidOpen 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.22s forwards; }
        .tp-lid-rest-open { transform: translate(-8px, -22px) rotate(-21deg); }
        .tp-light-cone { animation: tpLightConeIn 0.8s ease-out forwards; }
        .tp-unbox-spark { animation: tpUnboxSpark 1.45s cubic-bezier(0.16, 1, 0.3, 1) var(--delay) infinite; }
        .tp-money-float-out { animation: tpMoneyFloatOut 0.98s cubic-bezier(0.22, 1, 0.36, 1) 0.26s both; }
        .tp-reward-details { animation: tpRewardDetailsIn 0.58s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both; }
      `}</style>

      {/* Ambient Dark Mode Aurora & Subtle Botanical Line Art */}
      <div
        className="pointer-events-none fixed -top-16 left-1/2 -translate-x-1/2 w-[360px] h-[300px] rounded-full blur-[110px] opacity-50 transition-all duration-700"
        style={{
          background: unboxPhase === 'opening' || unboxPhase === 'revealed'
            ? 'radial-gradient(circle, rgba(250,204,21,0.45) 0%, rgba(16,185,129,0.34) 48%, transparent 100%)'
            : 'radial-gradient(circle, rgba(217,70,239,0.44) 0%, rgba(109,40,217,0.28) 58%, transparent 100%)'
        }}
      />
      <img
        src={lotusLineArt}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed top-4 -right-12 w-[230px] opacity-[0.08] invert mix-blend-screen select-none"
      />

      <SnowClaimCelebration event={snowEvent} darkMode={true} lang={lang} />

      {/* =====================================================================
          SMART CENTERED FULL-SCREEN CONTAINER
          - Few/0 tasks -> Perfectly centered in middle of screen!
          - 3 tasks + password -> Expands cleanly downward with zero scroll!
         ===================================================================== */}
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col px-4 pt-4 pb-6">
        {/* Top Clean Page Identity Row */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <img
              src={brandLogo}
              alt="Trust Pay"
              className="w-6.5 h-6.5 object-contain drop-shadow-[0_4px_12px_rgba(139,92,246,0.5)]"
            />
            <div className="leading-tight">
              <span className="text-[13px] font-black tracking-tight text-white block">Trust Pay</span>
              <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-fuchsia-400 block">
                {lang === 'bn' ? 'মিস্ট্রি গিফট' : 'Mystery Gift'}
              </span>
            </div>
          </div>

          {!loading && activeGift && !claimSuccess && (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${
              activeGift.alreadyClaimedByMe || activeGift.status === 'active'
                ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
                : 'bg-white/[0.06] border-white/[0.12] text-slate-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                activeGift.status === 'active' || activeGift.alreadyClaimedByMe ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`} />
              {activeGift.alreadyClaimedByMe
                ? (lang === 'bn' ? 'ক্লেইমড' : 'Claimed')
                : activeGift.status === 'active'
                  ? (lang === 'bn' ? 'এক্টিভ' : 'Active')
                  : activeGift.status === 'completed'
                    ? (lang === 'bn' ? 'শেষ' : 'Ended')
                    : (lang === 'bn' ? 'বাতিল' : 'Cancelled')}
            </span>
          )}
        </div>

        {/* =================================================================
            STATE 1: LOADING SKELETON (Vertically Centered)
           ================================================================= */}
        {loading && (
          <div className="flex-1 flex flex-col justify-center space-y-5 py-6">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-24 h-24 rounded-3xl bg-white/[0.06] animate-pulse" />
              <div className="h-5 w-36 rounded-full bg-white/[0.07] animate-pulse" />
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] animate-pulse" />
            </div>
            <div className="space-y-2.5">
              <div className="h-12 w-full rounded-2xl bg-white/[0.05] animate-pulse" />
              <div className="h-11 w-full rounded-2xl bg-white/[0.05] animate-pulse" />
              <div className="h-12 w-full rounded-full bg-white/[0.08] animate-pulse" />
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 2A: UNLOCKED — INTERACTIVE "TAP TO OPEN" GIFT BOX!
           ================================================================= */}
        {!loading && claimSuccess && unboxPhase === 'ready' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-5 animate-in fade-in zoom-in-95 duration-300">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/30 text-[10.5px] font-black uppercase tracking-[0.14em] text-fuchsia-300">
              <Sparkles size={12.5} />
              <span>{lang === 'bn' ? 'গিফট বক্স রেডি!' : 'Gift Box Unlocked!'}</span>
            </div>

            <AnimatedGiftBox
              mode="ready"
              compact={false}
              onTapOpen={handleTapToOpenBox}
            />

            <button
              type="button"
              onClick={handleTapToOpenBox}
              style={{
                background: brandGrad,
                boxShadow: '0 14px 32px -8px rgba(217,70,239,0.72), inset 0 1px 0 rgba(255,255,255,0.35)'
              }}
              className="px-7 h-12 rounded-full text-white text-[14px] font-black inline-flex items-center gap-2 cursor-pointer active:scale-95 transition animate-pulse"
            >
              <Hand size={16} />
              <span>{lang === 'bn' ? 'বক্স খুলতে ট্যাপ করুন' : 'Tap to Open'}</span>
            </button>

            <p className="text-[12px] font-semibold text-slate-400">
              {lang === 'bn'
                ? 'বক্সে ক্লিক করলেই আপনার পুরস্কার বের হয়ে আসবে ✨'
                : 'Tap the gift box above to reveal your reward ✨'}
            </p>
          </div>
        )}

        {/* =================================================================
            STATE 2B: BOX OPENS + MONEY FLOATS UP OUT OF THE BOX (ZERO REDIRECT!)
           ================================================================= */}
        {!loading && claimSuccess && (unboxPhase === 'opening' || unboxPhase === 'revealed') && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-5">
            <div className="pt-6">
              <AnimatedGiftBox
                mode={unboxPhase === 'opening' ? 'opening' : 'opened'}
                compact={false}
                revealedAmount={claimSuccess.amount}
              />
            </div>

            <div className="tp-reward-details space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/14 border border-emerald-400/30 text-[10.5px] font-black uppercase tracking-[0.14em] text-emerald-300">
                <ShieldCheck size={12.5} />
                <span>{lang === 'bn' ? 'গিফট ওপেন সফল!' : 'Gift Opened Successfully!'}</span>
              </div>

              <p className="text-[12.5px] font-semibold text-slate-400 max-w-[270px] mx-auto pt-1">
                {lang === 'bn'
                  ? 'টাকা সরাসরি আপনার Trust Pay ব্যালেন্সে যোগ হয়ে গেছে।'
                  : 'Instantly credited to your Trust Pay balance.'}
              </p>
            </div>

            {claimSuccess.note && (
              <p className="tp-reward-details px-4 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-[12px] italic text-slate-300 max-w-full">
                “{claimSuccess.note}”
              </p>
            )}

            {/* Clean Inline Hairline Metrics */}
            <div className="tp-reward-details w-full grid grid-cols-2 divide-x divide-white/[0.09] pt-3 border-t border-white/[0.07]">
              <div className="px-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'প্রেরক' : 'Gift From'}
                </span>
                <span className="text-[13.5px] font-black text-white block mt-1 truncate">
                  {claimSuccess.creatorName}
                </span>
              </div>
              <div className="px-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}
                </span>
                <span className="text-[14.5px] font-black font-mono text-emerald-400 block mt-1">
                  ৳{claimSuccess.newBalance.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 3: INVALID / EXPIRED LINK
           ================================================================= */}
        {!loading && !claimSuccess && (!activeGift || inspectError) && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-10">
            <div className="w-18 h-18 rounded-3xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-400">
              <XCircle size={36} />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-[19px] font-black text-white">
                {lang === 'bn' ? 'গিফট পাওয়া যায়নি' : 'Gift Unavailable'}
              </h2>
              <p className="text-[12.5px] font-semibold text-slate-400 max-w-[260px] mx-auto leading-relaxed">
                {inspectError || (lang === 'bn' ? 'এই গিফট লিংকটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।' : 'This gift link is invalid or no longer active.')}
              </p>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 4: SMART-CENTERED MYSTERY GIFT PAGE
            (Centered naturally when 0-1 tasks; expands downward smoothly for 2-3 tasks!)
           ================================================================= */}
        {!loading && !claimSuccess && activeGift && (
          <div className="flex-1 flex flex-col justify-center py-3 space-y-3.5 animate-in fade-in duration-300">
            {/* Compact Mystery Hero Stage */}
            <section className="text-center flex flex-col items-center">
              <AnimatedGiftBox
                mode={activeGift.alreadyClaimedByMe ? 'opened' : 'closed'}
                compact={true}
              />

              <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.09] text-[10.5px] font-bold text-slate-300">
                <span className="text-fuchsia-300">{lang === 'bn' ? 'পাঠিয়েছেন' : 'From'}</span>
                <span className="font-black text-white max-w-[200px] truncate">{activeGift.creatorName}</span>
              </div>

              <h1 className="mt-2 text-[19px] font-black tracking-tight text-white leading-tight">
                {activeGift.alreadyClaimedByMe
                  ? (lang === 'bn' ? 'গিফট ওপেন হয়ে গেছে' : 'Gift Already Opened')
                  : (lang === 'bn' ? 'সারপ্রাইজ গিফট বক্স অপেক্ষা করছে!' : 'Surprise Gift Box Inside!')}
              </h1>

              {activeGift.note ? (
                <p className="mt-1 text-[11.5px] italic text-slate-300/85 max-w-[290px] truncate">
                  “{activeGift.note}”
                </p>
              ) : !activeGift.alreadyClaimedByMe && activeGift.status === 'active' ? (
                <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                  {lang === 'bn'
                    ? 'অ্যাক্টিভেট করে বক্স খুললেই রিওয়ার্ড দেখা যাবে ✨'
                    : 'Activate & tap the box to reveal your reward ✨'}
                </p>
              ) : null}

              {/* Slim Edge-to-Edge Claim Progress Bar */}
              <div className="w-full mt-3 space-y-1">
                <div className="flex items-center justify-between text-[10.5px] font-bold">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Users size={11.5} className="text-fuchsia-400" />
                    <span>
                      {activeGift.claimedCount} / {activeGift.maxUsers} {lang === 'bn' ? 'ক্লেইমড' : 'claimed'}
                    </span>
                  </span>
                  <span className="font-mono text-emerald-400">
                    {activeGift.remainingClaims} {lang === 'bn' ? 'বাকি' : 'left'}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${claimedPct}%`, background: brandGrad }}
                  />
                </div>
              </div>
            </section>

            {/* Already Claimed / Inactive / Active Tasks + Password + CTA */}
            {activeGift.alreadyClaimedByMe ? (
              <div className="mt-1 text-center space-y-1.5 py-5 border-y border-white/[0.08]">
                <CheckCircle2 size={28} className="mx-auto text-emerald-400" />
                <p className="text-[15px] font-black text-emerald-300">
                  {lang === 'bn'
                    ? `আপনি আগেই +৳${Number(activeGift.myClaimedAmount || 0).toFixed(2)} পেয়েছেন`
                    : `You Received +৳${Number(activeGift.myClaimedAmount || 0).toFixed(2)} BDT`}
                </p>
                <p className="text-[11.5px] text-slate-400 font-semibold">
                  {lang === 'bn' ? 'এই গিফটের টাকা আপনার ব্যালেন্সে যোগ করা হয়েছে।' : 'Already credited to your Trust Pay wallet.'}
                </p>
              </div>
            ) : activeGift.status !== 'active' ? (
              <div className="mt-1 text-center space-y-1.5 py-5 border-y border-white/[0.08]">
                <AlertCircle size={26} className="mx-auto text-slate-400" />
                <p className="text-[13.5px] font-black text-slate-200">
                  {activeGift.status === 'completed'
                    ? (lang === 'bn' ? 'এই গিফটের সব শেয়ার ক্লেইম হয়ে গেছে।' : 'All shares of this gift have been claimed.')
                    : (lang === 'bn' ? 'এই গিফট লিংকটি বাতিল করা হয়েছে।' : 'This gift link was cancelled by the creator.')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Compact Sequential Channel Tasks with Real Telegram Channel Logos */}
                {tasks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-fuchsia-300">
                        {lang === 'bn' ? 'আনলক করতে চ্যানেলে জয়েন করুন' : 'Complete Tasks to Unlock'}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-400">
                        {tasks.filter((_, i) => verifiedTaskMap[i]).length}/{tasks.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {tasks.map((task, idx) => {
                        const isDone = Boolean(verifiedTaskMap[idx]);
                        const prevDone = idx === 0 || Boolean(verifiedTaskMap[idx - 1]);
                        const isLocked = !prevDone && !isDone;
                        const clickedJoin = Boolean(joinedClickedMap[idx]);
                        const isVerifying = verifyingTaskIdx === idx;
                        const taskErr = taskErrMap[idx];

                        return (
                          <div
                            key={task.chatId || idx}
                            className={`rounded-2xl px-3 py-2 border transition-all ${
                              isDone
                                ? 'bg-emerald-500/10 border-emerald-400/25'
                                : isLocked
                                  ? 'bg-white/[0.02] border-white/[0.05] opacity-50'
                                  : 'bg-white/[0.04] border-white/[0.09]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TaskChannelLogo task={task} isDone={isDone} isLocked={isLocked} />
                                <div className="min-w-0">
                                  <p className="text-[12.5px] font-bold text-white truncate leading-tight">
                                    {task.title || task.username || `Channel #${idx + 1}`}
                                  </p>
                                  {task.username && (
                                    <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                                      @{String(task.username).replace(/^@/, '')}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {!isDone && !isLocked && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound('tap');
                                      setJoinedClickedMap((prev) => ({ ...prev, [idx]: true }));
                                      openTelegramTarget(task.url || `https://t.me/${String(task.username || '').replace(/^@/, '')}`);
                                    }}
                                    className="px-2.5 h-7.5 rounded-full bg-white/[0.1] hover:bg-white/[0.15] border border-white/[0.14] text-[10.5px] font-black text-white inline-flex items-center gap-1 cursor-pointer active:scale-95 transition"
                                  >
                                    <span>{lang === 'bn' ? 'জয়েন' : 'Join'}</span>
                                    <ExternalLink size={10} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!clickedJoin || isVerifying}
                                    onClick={() => handleVerifyTask(idx)}
                                    style={clickedJoin ? { background: brandGrad } : undefined}
                                    className={`px-2.5 h-7.5 rounded-full text-[10.5px] font-black inline-flex items-center gap-1 transition ${
                                      clickedJoin
                                        ? 'text-white cursor-pointer active:scale-95 shadow-sm'
                                        : 'bg-white/[0.04] text-slate-500 border border-white/[0.06] cursor-not-allowed'
                                    }`}
                                  >
                                    {isVerifying ? <Loader2 size={11} className="animate-spin" /> : (lang === 'bn' ? 'ডান' : 'Done')}
                                  </button>
                                </div>
                              )}

                              {isDone && (
                                <span className="text-[10.5px] font-black text-emerald-400 shrink-0">
                                  {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
                                </span>
                              )}
                            </div>

                            {taskErr && (
                              <p className="text-[10px] font-semibold text-rose-400 mt-1 pl-11">
                                {taskErr}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compact Password Field */}
                {activeGift.hasPassword && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-300 px-0.5">
                      <KeyRound size={11.5} className="text-fuchsia-400" />
                      <span>{lang === 'bn' ? 'গিফট পাসওয়ার্ড দিন' : 'Gift Password'}</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showClaimPw ? 'text' : 'password'}
                        value={claimPassword}
                        onChange={(e) => {
                          setClaimPassword(e.target.value);
                          setClaimError('');
                        }}
                        placeholder={lang === 'bn' ? 'পাসওয়ার্ড লিখুন...' : 'Enter gift password...'}
                        className="w-full h-10.5 pl-3.5 pr-11 rounded-2xl bg-white/[0.045] border border-white/[0.11] focus:border-fuchsia-400/65 outline-none text-[13.5px] font-bold text-white placeholder:text-slate-500 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowClaimPw((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7.5 h-7.5 rounded-full flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showClaimPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {claimError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-rose-500/14 border border-rose-400/30 text-[11.5px] font-bold text-rose-300">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{claimError}</span>
                  </div>
                )}

                {/* Action CTA Right Below Password/Tasks */}
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={claiming || !allTasksVerified}
                    onClick={handleClaim}
                    style={allTasksVerified ? {
                      background: brandGrad,
                      boxShadow: '0 14px 30px -10px rgba(217,70,239,0.72), inset 0 1px 0 rgba(255,255,255,0.32)'
                    } : undefined}
                    className={`w-full h-[48px] rounded-full font-black text-[14px] flex items-center justify-center gap-2 transition-all ${
                      allTasksVerified
                        ? 'text-white cursor-pointer active:scale-[0.98]'
                        : 'bg-white/[0.06] text-slate-400 border border-white/[0.08] cursor-not-allowed'
                    }`}
                  >
                    {claiming ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        <span>{lang === 'bn' ? 'ভেরিফাই হচ্ছে...' : 'Unlocking...'}</span>
                      </>
                    ) : !allTasksVerified ? (
                      <>
                        <Lock size={14.5} />
                        <span>{lang === 'bn' ? 'আগে সব টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} />
                        <span>{lang === 'bn' ? 'এক্টিভেট করুন' : 'Activate Gift'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
