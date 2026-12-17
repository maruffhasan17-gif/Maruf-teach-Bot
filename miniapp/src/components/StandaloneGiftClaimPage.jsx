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
  Hand,
  Trophy,
  Dices
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { isHapticEnabled } from '../utils/appPreferences';
import {
  inspectGiftCheque,
  verifyGiftTaskJoin,
  claimGiftCheque
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import brandLogo from '../assets/trustpaylogo.webp?inline';
import lotusLineArt from '../assets/lotus-line-art.webp';
import giftBox3dClosed from '../assets/gift-box-3d-closed.webp';
import giftBox3dOpen from '../assets/gift-box-3d-open.webp';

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

  const wrapCls = compact ? 'w-[120px] h-[120px]' : 'w-[206px] h-[212px]';
  const imgCls = compact ? 'w-[116px] h-[116px]' : 'w-[196px] h-[196px]';

  const content = (
    <div className={`relative ${wrapCls} mx-auto flex items-center justify-center select-none`}>
      {/* Soft Ambient Aura Halo (Lavender + Warm Metallic Orange glow matching 3D box!) */}
      <div
        className={`pointer-events-none absolute inset-2 rounded-full blur-2xl transition-all duration-700 ${
          isOpenOrOpening ? 'scale-125 opacity-95' : isReady ? 'scale-115 opacity-95' : 'scale-100 opacity-80'
        }`}
        style={{
          background: isOpenOrOpening
            ? 'radial-gradient(circle, rgba(253,224,71,0.58) 0%, rgba(255,143,41,0.42) 48%, rgba(16,185,129,0.22) 74%, transparent 84%)'
            : isReady
              ? 'radial-gradient(circle, rgba(255,143,41,0.48) 0%, rgba(168,85,247,0.42) 52%, transparent 78%)'
              : 'radial-gradient(circle, rgba(167,139,250,0.44) 0%, rgba(255,128,0,0.26) 54%, transparent 76%)'
        }}
      />

      {/* Interactive Pulsing Rings When Waiting for User "Tap to Open" */}
      {isReady && (
        <>
          <span className="tp-tap-ring-1 pointer-events-none absolute inset-5 rounded-full border-2 border-amber-400/60" />
          <span className="tp-tap-ring-2 pointer-events-none absolute inset-5 rounded-full border border-violet-300/50" />
        </>
      )}

      {/* Volumetric Golden Light Cone Rising Out of Open 3D Box */}
      {isOpenOrOpening && (
        <div
          className="tp-light-cone pointer-events-none absolute -top-2 left-1/2 w-[180px] h-[132px] blur-xl"
          style={{
            background: 'conic-gradient(from 180deg at 50% 100%, transparent 118deg, rgba(254,240,138,0.68) 162deg, rgba(255,143,41,0.48) 198deg, transparent 242deg)'
          }}
        />
      )}

      {/* Sparkles */}
      {isOpenOrOpening ? (
        <>
          {[
            { tx: '-64px', ty: '-82px', d: '0.05s', c: '#FEF08A', s: 7 },
            { tx: '66px', ty: '-78px', d: '0.14s', c: '#FB923C', s: 7 },
            { tx: '-30px', ty: '-102px', d: '0.22s', c: '#6EE7B7', s: 6 },
            { tx: '34px', ty: '-98px', d: '0.1s', c: '#FDE047', s: 6 },
            { tx: '0px', ty: '-112px', d: '0.28s', c: '#FFFFFF', s: 5 },
            { tx: '-76px', ty: '-42px', d: '0.2s', c: '#D5D4FF', s: 5 },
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
          <span className="tp-gift-spark-1 pointer-events-none absolute top-3 left-5 w-1.5 h-1.5 rounded-full bg-amber-300" />
          <span className="tp-gift-spark-2 pointer-events-none absolute top-4 right-5 w-1.5 h-1.5 rounded-full bg-violet-300" />
        </>
      )}

      {/* Custom 3D Gift Box (Converted from Boss's .blend 3D Icon — Preloaded Closed + Open Layers!) */}
      <div
        className={`relative z-10 ${imgCls} flex items-center justify-center ${
          isOpening
            ? 'tp-box-unbox-body'
            : isOpened
              ? 'tp-box-opened-idle'
              : isReady
                ? 'tp-box-ready-wiggle'
                : 'tp-gift-float'
        }`}
        style={{
          filter: isOpenOrOpening
            ? 'drop-shadow(0 18px 30px rgba(255,143,41,0.45))'
            : 'drop-shadow(0 18px 28px rgba(139,92,246,0.42))'
        }}
      >
        <img
          src={giftBox3dClosed}
          alt="3D Mystery Gift Box"
          draggable={false}
          decoding="async"
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none transition-all duration-300 ${
            isOpenOrOpening
              ? 'opacity-0 scale-110 -translate-y-1'
              : 'opacity-100 scale-100'
          }`}
        />
        <img
          src={giftBox3dOpen}
          alt="3D Open Gift Box"
          draggable={false}
          decoding="async"
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none transition-all duration-500 ${
            isOpenOrOpening
              ? 'opacity-100 scale-[1.06] -translate-y-1'
              : 'opacity-0 scale-90 translate-y-2'
          }`}
        />
      </div>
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
  const [openingTap, setOpeningTap] = useState(false);
  const [claimError, setClaimError] = useState('');
  // 'idle' -> 'ready' (Unlocked! Tap 3D Box to actually claim!) -> 'opening' (Box Opens + Money Floats Out!) -> 'revealed'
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

  // Step 1: Activate (verifies ALL tasks + password WITHOUT crediting or sending bot spoiler yet!)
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
      const res = await claimGiftCheque(uid, activeGift.code, claimPassword.trim(), true);
      if (res?.success && res?.verifiedToOpen) {
        // Show glowing interactive "Tap to Open" 3D Gift Box stage — NO money credited or bot message sent until user taps!
        setUnboxPhase('ready');
        playSound('tap');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
        }
      }
    } catch (err) {
      playSound('error');
      if (err?.incompleteTasks && typeof err.failedTaskIndex === 'number') {
        setVerifiedTaskMap((prev) => ({ ...prev, [err.failedTaskIndex]: false }));
      }
      setClaimError(err?.message || (lang === 'bn' ? 'ভেরিফাই ব্যর্থ হয়েছে।' : 'Could not unlock gift.'));
    } finally {
      setClaiming(false);
    }
  };

  // Step 2: User PHYSICALLY Taps the 3D Gift Box -> Real Atomic Claim + Bot Notify + 3D Lid Pops Open!
  const handleTapToOpenBox = async () => {
    if (unboxPhase !== 'ready' || openingTap || !activeGift) return;
    setOpeningTap(true);
    setClaimError('');
    playSound('tap');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }

    try {
      const res = await claimGiftCheque(uid, activeGift.code, claimPassword.trim(), false);
      if (res?.success) {
        const amt = Number(res.claimedAmount || 0);
        const resolvedMode = res.giftMode || activeGift.giftMode || 'equal';
        const isLuckyWinner = Boolean(res.isLuckyWinner);
        const isBigGiveaway = Boolean(res.isBigGiveaway || isLuckyWinner || amt >= 10);

        setClaimSuccess({
          amount: amt,
          giftMode: resolvedMode,
          isLuckyWinner,
          isBigGiveaway,
          newBalance: Number(res.newBalance || 0),
          creatorName: activeGift.creatorName || 'Trust Pay User',
          note: activeGift.note || '',
          maxUsers: Number(res.maxUsers || activeGift.maxUsers || 1)
        });
        setActiveGift((prev) => prev ? {
          ...prev,
          alreadyClaimedByMe: true,
          myIsLuckyWinner: isLuckyWinner,
          myClaimedAmount: amt,
          claimedCount: Number(res.claimedCount ?? (prev.claimedCount + 1)),
          remainingClaims: Math.max(0, (prev.maxUsers || 1) - Number(res.claimedCount ?? (prev.claimedCount + 1)))
        } : prev);

        setUnboxPhase('opening');
        if (amt > 0) {
          playSound('success');
        } else {
          playSound('tap');
        }

        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();

        if (amt > 0) {
          setTimeout(() => {
            const k = Date.now();
            setSnowEvent({
              key: k,
              palette: 'green',
              rewardBdt: amt,
              title: isLuckyWinner
                ? (lang === 'bn' ? '🏆 গিভঅ্যাওয়ে উইনার!' : '🏆 GIVEAWAY WINNER!')
                : (lang === 'bn' ? 'গিফট আনলক সফল!' : 'Gift Opened!')
            });
            setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), isBigGiveaway ? 4600 : 3650);

            if (isBigGiveaway) {
              // Multi-Pulse Phone Vibration Symphony for Big Giveaway / Lucky Winner!
              if (isHapticEnabled()) {
                try { navigator.vibrate?.([130, 55, 190, 55, 260, 70, 320]); } catch (_) {}
                const hf = window.Telegram?.WebApp?.HapticFeedback;
                if (hf) {
                  [0, 140, 300, 520, 760].forEach((ms) => setTimeout(() => hf.impactOccurred('heavy'), ms));
                  setTimeout(() => hf.notificationOccurred('success'), 920);
                }
              }
              // 3-Wave Gold + Emerald + Magenta Confetti Fireworks!
              try {
                const colors = ['#FACC15', '#FDE047', '#34D399', '#D946EF', '#A855F7', '#FFFFFF'];
                confetti({ particleCount: 90, spread: 75, origin: { y: 0.56 }, colors });
                setTimeout(() => {
                  confetti({ particleCount: 55, angle: 60, spread: 60, origin: { x: 0.05, y: 0.65 }, colors });
                  confetti({ particleCount: 55, angle: 120, spread: 60, origin: { x: 0.95, y: 0.65 }, colors });
                }, 260);
                setTimeout(() => {
                  confetti({ particleCount: 70, spread: 100, startVelocity: 38, origin: { y: 0.45 }, colors });
                }, 580);
              } catch (_) {}
            } else if (window.Telegram?.WebApp?.HapticFeedback) {
              window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
            }
          }, 340);
        } else if (isHapticEnabled() && window.Telegram?.WebApp?.HapticFeedback) {
          setTimeout(() => window.Telegram.WebApp.HapticFeedback.impactOccurred('light'), 340);
        }

        setTimeout(() => {
          setUnboxPhase('revealed');
        }, 1200);
      }
    } catch (err) {
      playSound('error');
      setUnboxPhase('idle');
      if (err?.incompleteTasks && typeof err.failedTaskIndex === 'number') {
        setVerifiedTaskMap((prev) => ({ ...prev, [err.failedTaskIndex]: false }));
      }
      setClaimError(err?.message || (lang === 'bn' ? 'ক্লেইম ব্যর্থ হয়েছে।' : 'Could not claim gift.'));
    } finally {
      setOpeningTap(false);
    }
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
          0% { transform: translateY(72px) scale(0.45); opacity: 0; }
          30% { opacity: 0; }
          74% { transform: translateY(-6px) scale(1.06); opacity: 1; }
          100% { transform: translateY(0px) scale(1); opacity: 1; }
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
            (Zero money credited or bot notification sent until user taps!)
           ================================================================= */}
        {!loading && activeGift && unboxPhase === 'ready' && (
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
              disabled={openingTap}
              onClick={handleTapToOpenBox}
              style={{
                background: brandGrad,
                boxShadow: '0 14px 32px -8px rgba(217,70,239,0.72), inset 0 1px 0 rgba(255,255,255,0.35)'
              }}
              className="px-7 h-12 rounded-full text-white text-[14px] font-black inline-flex items-center gap-2 cursor-pointer active:scale-95 transition animate-pulse disabled:opacity-75"
            >
              {openingTap ? <Loader2 size={16} className="animate-spin" /> : <Hand size={16} />}
              <span>
                {openingTap
                  ? (lang === 'bn' ? 'খোলা হচ্ছে...' : 'Opening...')
                  : (lang === 'bn' ? 'বক্স খুলতে ট্যাপ করুন' : 'Tap to Open')}
              </span>
            </button>

            <p className="text-[12px] font-semibold text-slate-400">
              {lang === 'bn'
                ? 'বক্সে ক্লিক করলেই আপনার পুরস্কার বের হয়ে আসবে ✨'
                : 'Tap the gift box above to reveal your reward ✨'}
            </p>
          </div>
        )}

        {/* =================================================================
            STATE 2B: BOX OPENS + LUXURY CENTERED REWARD REVEAL (ZERO REDIRECT!)
           ================================================================= */}
        {!loading && claimSuccess && (unboxPhase === 'opening' || unboxPhase === 'revealed') && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-4 space-y-4">
            {/* Centered Luxury Gradient Reward Typography Floating Above the Open 3D Box (Supports Lucky Winner & Better Luck!) */}
            <div className="tp-money-float-out relative flex flex-col items-center">
              {claimSuccess.amount > 0 ? (
                <>
                  <div
                    className="pointer-events-none absolute -inset-x-12 -inset-y-5 rounded-full blur-2xl opacity-65"
                    style={{
                      background: claimSuccess.isBigGiveaway
                        ? 'radial-gradient(circle, rgba(250,204,21,0.62) 0%, rgba(236,72,153,0.34) 48%, rgba(16,185,129,0.28) 74%, transparent 90%)'
                        : 'radial-gradient(circle, rgba(253,224,71,0.42) 0%, rgba(16,185,129,0.28) 55%, transparent 78%)'
                    }}
                  />
                  {claimSuccess.isBigGiveaway ? (
                    <div
                      className="relative inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-amber-300/60 text-[11px] font-black uppercase tracking-[0.18em] text-amber-100 mb-2.5 animate-bounce"
                      style={{
                        background: 'linear-gradient(135deg, rgba(245,158,11,0.38) 0%, rgba(236,72,153,0.34) 55%, rgba(124,58,237,0.38) 100%)',
                        boxShadow: '0 8px 26px -4px rgba(250,204,21,0.55)'
                      }}
                    >
                      <Trophy size={13} className="text-amber-300" />
                      <span>{lang === 'bn' ? '🏆 গিভঅ্যাওয়ে উইনার!' : '🏆 GIVEAWAY WINNER!'}</span>
                    </div>
                  ) : (
                    <span className="relative inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/12 border border-amber-300/30 text-[10px] font-black uppercase tracking-[0.18em] text-amber-200 mb-2">
                      <Sparkles size={11} className="text-amber-300" />
                      <span>{lang === 'bn' ? 'আপনি পেয়েছেন' : 'You Received'}</span>
                    </span>
                  )}
                  <div className="relative flex items-baseline justify-center gap-2">
                    <span
                      className={`${claimSuccess.isBigGiveaway ? 'text-[52px]' : 'text-[46px]'} font-black font-mono tracking-tight leading-none`}
                      style={{
                        background: claimSuccess.isBigGiveaway
                          ? 'linear-gradient(180deg, #FFFFFF 0%, #FDE047 42%, #F59E0B 74%, #34D399 100%)'
                          : 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 46%, #34D399 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        filter: 'drop-shadow(0 6px 24px rgba(250,204,21,0.52))'
                      }}
                    >
                      +৳{Number(claimSuccess.amount).toFixed(2)}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-400/15 border border-emerald-300/30 text-[11px] font-black tracking-wider text-emerald-300 uppercase">
                      BDT
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <span className="relative inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-violet-500/15 border border-violet-400/35 text-[10.5px] font-black uppercase tracking-[0.16em] text-violet-200 mb-2">
                    <Dices size={12} className="text-fuchsia-300" />
                    <span>{lang === 'bn' ? 'লাকি ড্র ফলাফল' : 'Lucky Draw Result'}</span>
                  </span>
                  <div className="text-[28px] font-black tracking-tight text-white leading-tight">
                    {lang === 'bn' ? '🍀 এবার ভাগ্যে ছিল না!' : '🍀 Better Luck Next Time!'}
                  </div>
                </>
              )}
            </div>

            {/* Unobstructed Open 3D Gift Box Stage */}
            <div className="py-1">
              <AnimatedGiftBox
                mode={unboxPhase === 'opening' ? 'opening' : 'opened'}
                compact={false}
              />
            </div>

            {/* Luxury Frosted Glass Reward Summary Card */}
            <div
              className="tp-reward-details w-full rounded-[24px] border border-white/[0.1] p-4 space-y-3.5"
              style={{
                background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.025) 100%)',
                boxShadow: '0 20px 44px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.12)'
              }}
            >
              <div className="space-y-1.5">
                {claimSuccess.amount > 0 ? (
                  <>
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black uppercase tracking-[0.14em] ${
                      claimSuccess.isLuckyWinner
                        ? 'bg-amber-400/15 border border-amber-300/40 text-amber-200'
                        : 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300'
                    }`}>
                      {claimSuccess.isLuckyWinner ? <Trophy size={13} /> : <ShieldCheck size={13} />}
                      <span>
                        {claimSuccess.isLuckyWinner
                          ? (lang === 'bn' ? 'লাকি জ্যাকপট বিজয়ী!' : 'Lucky Jackpot Winner!')
                          : (lang === 'bn' ? 'গিফট ওপেন সফল!' : 'Gift Opened Successfully!')}
                      </span>
                    </div>
                    <p className="text-[12px] font-semibold text-slate-300/85 max-w-[270px] mx-auto leading-relaxed">
                      {claimSuccess.isLuckyWinner
                        ? (lang === 'bn'
                          ? `অভিনন্দন! ${claimSuccess.maxUsers} জনের মধ্যে আপনিই ভাগ্যবান বিজয়ী — সম্পূর্ণ পুরস্কার আপনার ব্যালেন্সে যোগ হয়েছে!`
                          : `Congratulations! You won the full random jackpot out of ${claimSuccess.maxUsers} spots — credited instantly!`)
                        : (lang === 'bn'
                          ? 'টাকা সরাসরি আপনার Trust Pay ব্যালেন্সে যোগ হয়ে গেছে।'
                          : 'Instantly credited to your Trust Pay balance.')}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[10.5px] font-black uppercase tracking-[0.14em] text-slate-200">
                      <Dices size={13} className="text-fuchsia-300" />
                      <span>{lang === 'bn' ? 'অংশগ্রহণ সম্পন্ন' : 'Box Opened'}</span>
                    </div>
                    <p className="text-[12px] font-semibold text-slate-300/85 max-w-[270px] mx-auto leading-relaxed">
                      {lang === 'bn'
                        ? 'এই লাকি গিভঅ্যাওয়ের জ্যাকপটটি অন্য ১ জন ভাগ্যবান ইউজারের জন্য নির্ধারিত। পরের গিভঅ্যাওয়েতে আবার চেষ্টা করুন! 🍀'
                        : 'Only 1 secret random participant wins the jackpot in this giveaway. Keep trying — your lucky turn is coming! 🍀'}
                    </p>
                  </>
                )}
              </div>

              {claimSuccess.note && (
                <p className="px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-[11.5px] italic text-slate-300">
                  “{claimSuccess.note}”
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] px-3 py-2.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">
                    {lang === 'bn' ? 'প্রেরক' : 'Gift From'}
                  </span>
                  <span className="text-[13px] font-black text-white block mt-1 truncate">
                    {claimSuccess.creatorName}
                  </span>
                </div>
                <div className="rounded-2xl bg-emerald-500/[0.08] border border-emerald-400/20 px-3 py-2.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-300/75 block">
                    {lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}
                  </span>
                  <span className="text-[14px] font-black font-mono text-emerald-300 block mt-1">
                    ৳{claimSuccess.newBalance.toFixed(2)}
                  </span>
                </div>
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
        {!loading && !claimSuccess && activeGift && unboxPhase === 'idle' && (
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

              {activeGift.giftMode === 'lucky' && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/12 border border-amber-300/35 text-[10px] font-black uppercase tracking-wider text-amber-200">
                  <Dices size={11} className="text-amber-300" />
                  <span>{lang === 'bn' ? 'লাকি র‍্যান্ডম গিভঅ্যাওয়ে · ১ জন জিতবে পুরো জ্যাকপট' : 'Lucky Random Giveaway · 1 Winner Takes All'}</span>
                </div>
              )}

              <h1 className="mt-2 text-[19px] font-black tracking-tight text-white leading-tight">
                {activeGift.alreadyClaimedByMe
                  ? (lang === 'bn' ? 'গিফট ওপেন হয়ে গেছে' : 'Gift Already Opened')
                  : activeGift.giftMode === 'lucky'
                    ? (lang === 'bn' ? 'ভাগ্য পরীক্ষা করুন — কে জিতবে?' : 'Test Your Luck — Mystery Jackpot!')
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
