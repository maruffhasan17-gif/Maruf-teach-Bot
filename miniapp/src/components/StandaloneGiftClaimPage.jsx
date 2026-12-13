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
  Users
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
  if (!clean) return;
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

// Sculpted Animated 3D Gift Emblem for Open Full-Page Hero
function GiftHeroEmblem({ claimed = false }) {
  return (
    <div className="relative w-[112px] h-[112px] mx-auto flex items-center justify-center select-none">
      {/* Ambient Radial Aura */}
      <div
        className="pointer-events-none absolute inset-1 rounded-full blur-2xl"
        style={{
          background: claimed
            ? 'radial-gradient(circle, rgba(16,185,129,0.52) 0%, rgba(52,211,153,0.22) 55%, transparent 78%)'
            : 'radial-gradient(circle, rgba(217,70,239,0.52) 0%, rgba(124,58,237,0.3) 55%, transparent 78%)'
        }}
      />

      {/* Rising Micro Sparkles */}
      <span className="tp-gift-spark-1 pointer-events-none absolute top-3 left-5 w-1.5 h-1.5 rounded-full bg-fuchsia-300" />
      <span className="tp-gift-spark-2 pointer-events-none absolute top-4 right-5 w-2 h-2 rounded-full bg-amber-300" />
      <span className="tp-gift-spark-3 pointer-events-none absolute top-1 left-1/2 w-1 h-1 rounded-full bg-emerald-300" />

      {claimed ? (
        <div
          className="tp-gift-float relative z-10 w-[86px] h-[86px] rounded-[28px] flex items-center justify-center border border-emerald-300/45 shadow-[0_18px_38px_-8px_rgba(16,185,129,0.68)]"
          style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 62%, #047857 100%)' }}
        >
          <Check size={42} strokeWidth={3} className="text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]" />
        </div>
      ) : (
        <svg
          viewBox="0 0 120 120"
          className="tp-gift-float relative z-10 w-[100px] h-[100px] drop-shadow-[0_18px_28px_rgba(168,85,247,0.48)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="tpGiftBoxBody" x1="20" y1="50" x2="100" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
            <linearGradient id="tpGiftLid" x1="14" y1="32" x2="106" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F0ABFC" />
              <stop offset="48%" stopColor="#D946EF" />
              <stop offset="100%" stopColor="#9333EA" />
            </linearGradient>
            <linearGradient id="tpGiftRibbon" x1="60" y1="14" x2="60" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="52%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#F43F5E" />
            </linearGradient>
          </defs>

          {/* Left Bow Loop */}
          <path
            d="M58 38C45 38 30 34 30 24C30 16.5 38 13 45.5 16.5C53 20 57 30 58 38Z"
            fill="url(#tpGiftRibbon)"
          />
          {/* Right Bow Loop */}
          <path
            d="M62 38C75 38 90 34 90 24C90 16.5 82 13 74.5 16.5C67 20 63 30 62 38Z"
            fill="url(#tpGiftRibbon)"
          />
          {/* Gift Box Base */}
          <rect x="20" y="54" width="80" height="54" rx="16" fill="url(#tpGiftBoxBody)" />
          {/* Soft Base Inner Highlight */}
          <rect x="20" y="54" width="80" height="8" fill="rgba(0,0,0,0.22)" />
          {/* Gift Box Lid */}
          <rect x="14" y="36" width="92" height="22" rx="10" fill="url(#tpGiftLid)" />
          {/* Glossy Lid Reflection */}
          <rect x="22" y="40" width="76" height="4.5" rx="2.25" fill="rgba(255,255,255,0.34)" />
          {/* Center Vertical Ribbon */}
          <rect x="52" y="36" width="16" height="72" rx="4" fill="url(#tpGiftRibbon)" />
          {/* Center Bow Knot */}
          <circle cx="60" cy="37" r="7.5" fill="#FEF08A" />
        </svg>
      )}
    </div>
  );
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

  const handleClaim = async () => {
    if (!activeGift || claiming) return;
    setClaimError('');
    if (activeGift.hasPassword && !claimPassword.trim()) {
      playSound('error');
      setClaimError(lang === 'bn' ? 'পাসওয়ার্ড দিন, তারপর Activate চাপুন।' : 'Enter the gift password to claim.');
      return;
    }
    setClaiming(true);
    try {
      const res = await claimGiftCheque(uid, activeGift.code, claimPassword.trim());
      if (res?.success) {
        playSound('success');
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        const amt = Number(res.claimedAmount || activeGift.perUserBdt || 0);
        const k = Date.now();
        setSnowEvent({
          key: k,
          palette: 'pink',
          rewardBdt: amt,
          title: lang === 'bn' ? 'গিফট ক্লেইম সফল!' : 'Gift Claimed!'
        });
        setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), 3650);

        setClaimSuccess({
          amount: amt,
          newBalance: Number(res.newBalance || 0),
          creatorName: activeGift.creatorName || 'Trust Pay User',
          note: activeGift.note || ''
        });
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
      setClaimError(err?.message || (lang === 'bn' ? 'ক্লেইম ব্যর্থ হয়েছে।' : 'Could not claim gift.'));
    } finally {
      setClaiming(false);
    }
  };

  const tasks = Array.isArray(activeGift?.tasks) ? activeGift.tasks : [];
  const allTasksVerified = tasks.length === 0 || tasks.every((_, idx) => Boolean(verifiedTaskMap[idx]));
  const claimedPct = activeGift?.maxUsers > 0
    ? Math.min(100, Math.round((Number(activeGift.claimedCount || 0) / Number(activeGift.maxUsers)) * 100))
    : 0;
  const shareNum = Number(activeGift?.perUserBdt || 0);
  const [shareWhole, shareDec] = shareNum.toFixed(2).split('.');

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
          50% { transform: translateY(-6px) rotate(-1.5deg); }
        }
        @keyframes tpGiftSpark {
          0% { transform: translateY(8px) scale(0.4); opacity: 0; }
          35% { opacity: 0.95; }
          100% { transform: translateY(-20px) scale(1.1); opacity: 0; }
        }
        .tp-gift-float { animation: tpGiftFloat 3.2s ease-in-out infinite; }
        .tp-gift-spark-1 { animation: tpGiftSpark 2.2s ease-out infinite; }
        .tp-gift-spark-2 { animation: tpGiftSpark 2.7s ease-out 0.6s infinite; }
        .tp-gift-spark-3 { animation: tpGiftSpark 2.0s ease-out 1.1s infinite; }
      `}</style>

      {/* Full-Page Dark Botanical Line Art & Ambient Aurora */}
      <div
        className="pointer-events-none fixed -top-20 left-1/2 -translate-x-1/2 w-[380px] h-[340px] rounded-full blur-[110px] opacity-50"
        style={{
          background: claimSuccess
            ? 'radial-gradient(circle, rgba(16,185,129,0.52) 0%, rgba(139,92,246,0.22) 60%, transparent 100%)'
            : 'radial-gradient(circle, rgba(217,70,239,0.44) 0%, rgba(109,40,217,0.28) 58%, transparent 100%)'
        }}
      />
      <img
        src={lotusLineArt}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed top-6 -right-12 w-[250px] opacity-[0.08] invert mix-blend-screen select-none"
      />

      <SnowClaimCelebration event={snowEvent} darkMode={true} lang={lang} />

      {/* =====================================================================
          FULL-SCREEN OPEN PAGE CONTAINER (No Popup Box!)
         ===================================================================== */}
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col px-5 pt-5 pb-7">
        {/* Top Clean Page Identity Row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={brandLogo}
              alt="Trust Pay"
              className="w-7 h-7 object-contain drop-shadow-[0_4px_12px_rgba(139,92,246,0.5)]"
            />
            <div className="leading-tight">
              <span className="text-[13.5px] font-black tracking-tight text-white block">Trust Pay</span>
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-fuchsia-400 block">
                {lang === 'bn' ? 'গিফট ক্লেইম' : 'Gift Claim'}
              </span>
            </div>
          </div>

          {!loading && activeGift && !claimSuccess && (
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
              activeGift.alreadyClaimedByMe
                ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-300'
                : activeGift.status === 'active'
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
            STATE 1: LOADING SKELETON (Open Full-Page Skeleton)
           ================================================================= */}
        {loading && (
          <div className="flex-1 flex flex-col justify-between pt-8">
            <div className="flex flex-col items-center space-y-4">
              <div className="w-24 h-24 rounded-[28px] bg-white/[0.06] animate-pulse" />
              <div className="h-5 w-40 rounded-full bg-white/[0.07] animate-pulse" />
              <div className="h-12 w-44 rounded-2xl bg-white/[0.08] animate-pulse" />
              <div className="w-full h-1.5 rounded-full bg-white/[0.06] animate-pulse mt-2" />
            </div>
            <div className="space-y-3 pt-8">
              <div className="h-14 w-full rounded-2xl bg-white/[0.05] animate-pulse" />
              <div className="h-12 w-full rounded-full bg-white/[0.08] animate-pulse" />
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 2: SUCCESSFULLY CLAIMED (Full-Page Celebration — ZERO Redirect!)
           ================================================================= */}
        {!loading && claimSuccess && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-6 animate-in fade-in zoom-in-95 duration-300">
            <GiftHeroEmblem claimed={true} />

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/14 border border-emerald-400/30 text-[10.5px] font-black uppercase tracking-[0.14em] text-emerald-300">
                <ShieldCheck size={12.5} />
                <span>{lang === 'bn' ? 'সফলভাবে ক্লেইম হয়েছে' : 'Claimed Successfully'}</span>
              </div>

              <div className="pt-2 flex items-baseline justify-center gap-1.5">
                <span className="text-[48px] font-black font-mono tracking-tight text-white leading-none">
                  +৳{claimSuccess.amount.toFixed(2)}
                </span>
                <span className="text-[15px] font-black text-emerald-400">BDT</span>
              </div>

              <p className="text-[13px] font-semibold text-slate-400 max-w-[280px] mx-auto pt-1">
                {lang === 'bn'
                  ? 'টাকা সরাসরি আপনার Trust Pay ব্যালেন্সে যোগ হয়ে গেছে।'
                  : 'Instantly credited to your Trust Pay balance.'}
              </p>
            </div>

            {claimSuccess.note && (
              <p className="px-4 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-[12.5px] italic text-slate-300 max-w-full">
                “{claimSuccess.note}”
              </p>
            )}

            {/* Clean Inline Hairline Metrics (Zero Heavy Box) */}
            <div className="w-full grid grid-cols-2 divide-x divide-white/[0.09] pt-3 border-t border-white/[0.07]">
              <div className="px-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'প্রেরক' : 'Gift From'}
                </span>
                <span className="text-[14px] font-black text-white block mt-1 truncate">
                  {claimSuccess.creatorName}
                </span>
              </div>
              <div className="px-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}
                </span>
                <span className="text-[15px] font-black font-mono text-emerald-400 block mt-1">
                  ৳{claimSuccess.newBalance.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 3: INVALID / EXPIRED GIFT LINK (Open Full Page)
           ================================================================= */}
        {!loading && !claimSuccess && (!activeGift || inspectError) && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-10">
            <div className="w-20 h-20 rounded-3xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-400">
              <XCircle size={38} />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-[20px] font-black text-white">
                {lang === 'bn' ? 'গিফট পাওয়া যায়নি' : 'Gift Unavailable'}
              </h2>
              <p className="text-[13px] font-semibold text-slate-400 max-w-[270px] mx-auto leading-relaxed">
                {inspectError || (lang === 'bn' ? 'এই গিফট লিংকটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।' : 'This gift link is invalid or no longer active.')}
              </p>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 4: OPEN FULL-SCREEN GIFT CLAIM PAGE (Zero Popup Box!)
           ================================================================= */}
        {!loading && !claimSuccess && activeGift && (
          <div className="flex-1 flex flex-col pt-5 animate-in fade-in duration-300">
            {/* Open Center Hero Stage */}
            <section className="text-center flex flex-col items-center">
              <GiftHeroEmblem claimed={Boolean(activeGift.alreadyClaimedByMe)} />

              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] text-[11px] font-bold text-slate-300">
                <span className="text-fuchsia-300">{lang === 'bn' ? 'পাঠিয়েছেন' : 'From'}</span>
                <span className="font-black text-white max-w-[200px] truncate">{activeGift.creatorName}</span>
              </div>

              {/* Big Editorial Reward Amount Directly on Dark Canvas */}
              <div className="mt-4 flex items-baseline justify-center">
                <span className="text-[26px] font-black text-fuchsia-400 mr-1">৳</span>
                <span className="text-[52px] font-black font-mono tracking-tight text-white leading-none">
                  {shareWhole}
                </span>
                <span className="text-[24px] font-black font-mono text-slate-400 leading-none">
                  .{shareDec}
                </span>
                <span className="ml-2 text-[12px] font-black uppercase tracking-wider text-fuchsia-300/90">
                  BDT
                </span>
              </div>

              {activeGift.note && (
                <p className="mt-2.5 text-[12.5px] italic text-slate-300/90 max-w-[300px] leading-relaxed">
                  “{activeGift.note}”
                </p>
              )}

              {/* Slim Edge-to-Edge Claim Progress Bar */}
              <div className="w-full mt-5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Users size={12.5} className="text-fuchsia-400" />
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

            {/* Open Content Area (Already Claimed / Ended / Tasks / Password) */}
            <div className="mt-6 space-y-5 flex-1 flex flex-col">
              {activeGift.alreadyClaimedByMe ? (
                <div className="my-auto text-center space-y-2 py-6 border-y border-white/[0.07]">
                  <CheckCircle2 size={30} className="mx-auto text-emerald-400" />
                  <p className="text-[15px] font-black text-emerald-300">
                    {lang === 'bn'
                      ? `আপনি আগেই +৳${Number(activeGift.myClaimedAmount || shareNum).toFixed(2)} ক্লেইম করেছেন`
                      : `Already Claimed +৳${Number(activeGift.myClaimedAmount || shareNum).toFixed(2)}`}
                  </p>
                  <p className="text-[12px] text-slate-400 font-semibold">
                    {lang === 'bn' ? 'এই গিফটের টাকা আপনার ব্যালেন্সে যোগ করা হয়েছে।' : 'This gift was already added to your Trust Pay balance.'}
                  </p>
                </div>
              ) : activeGift.status !== 'active' ? (
                <div className="my-auto text-center space-y-2 py-6 border-y border-white/[0.07]">
                  <AlertCircle size={28} className="mx-auto text-slate-400" />
                  <p className="text-[14px] font-black text-slate-200">
                    {activeGift.status === 'completed'
                      ? (lang === 'bn' ? 'এই গিফটের সব শেয়ার ক্লেইম হয়ে গেছে।' : 'All shares of this gift have been claimed.')
                      : (lang === 'bn' ? 'এই গিফট লিংকটি বাতিল করা হয়েছে।' : 'This gift link was cancelled by the creator.')}
                  </p>
                </div>
              ) : (
                <>
                  {/* Sequential Channel Tasks (Open Hairline List) */}
                  {tasks.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-fuchsia-300">
                          {lang === 'bn' ? 'ক্লেইম করতে টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-400">
                          {tasks.filter((_, i) => verifiedTaskMap[i]).length}/{tasks.length}
                        </span>
                      </div>

                      <div className="space-y-2">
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
                              className={`rounded-2xl px-3.5 py-3 border transition-all ${
                                isDone
                                  ? 'bg-emerald-500/10 border-emerald-400/25'
                                  : isLocked
                                    ? 'bg-white/[0.02] border-white/[0.05] opacity-50'
                                    : 'bg-white/[0.04] border-white/[0.09]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11.5px] font-black shrink-0 ${
                                    isDone
                                      ? 'bg-emerald-500 text-white'
                                      : isLocked
                                        ? 'bg-white/[0.06] text-slate-500'
                                        : 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/35'
                                  }`}>
                                    {isDone ? <Check size={14} strokeWidth={3} /> : isLocked ? <Lock size={12} /> : idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[13px] font-bold text-white truncate">
                                      {task.title || task.username || `Channel #${idx + 1}`}
                                    </p>
                                    {task.username && (
                                      <p className="text-[11px] font-mono text-slate-400 truncate">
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
                                      className="px-3 h-8 rounded-full bg-white/[0.1] hover:bg-white/[0.15] border border-white/[0.14] text-[11px] font-black text-white inline-flex items-center gap-1 cursor-pointer active:scale-95 transition"
                                    >
                                      <span>{lang === 'bn' ? 'জয়েন' : 'Join'}</span>
                                      <ExternalLink size={11} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!clickedJoin || isVerifying}
                                      onClick={() => handleVerifyTask(idx)}
                                      style={clickedJoin ? { background: brandGrad } : undefined}
                                      className={`px-3 h-8 rounded-full text-[11px] font-black inline-flex items-center gap-1 transition ${
                                        clickedJoin
                                          ? 'text-white cursor-pointer active:scale-95 shadow-sm'
                                          : 'bg-white/[0.04] text-slate-500 border border-white/[0.06] cursor-not-allowed'
                                      }`}
                                    >
                                      {isVerifying ? <Loader2 size={12} className="animate-spin" /> : (lang === 'bn' ? 'ডান' : 'Done')}
                                    </button>
                                  </div>
                                )}

                                {isDone && (
                                  <span className="text-[11px] font-black text-emerald-400 shrink-0">
                                    {lang === 'bn' ? 'সম্পন্ন' : 'Verified'}
                                  </span>
                                )}
                              </div>

                              {taskErr && (
                                <p className="text-[11px] font-semibold text-rose-400 mt-1.5 pl-11">
                                  {taskErr}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Password Input (Directly on Page Canvas) */}
                  {activeGift.hasPassword && (
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-300">
                        <KeyRound size={12.5} className="text-fuchsia-400" />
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
                          className="w-full h-12 pl-4 pr-12 rounded-2xl bg-white/[0.045] border border-white/[0.11] focus:border-fuchsia-400/65 outline-none text-[14px] font-bold text-white placeholder:text-slate-500 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowClaimPw((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                          aria-label="Toggle password visibility"
                        >
                          {showClaimPw ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {claimError && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-500/14 border border-rose-400/30 text-[12px] font-bold text-rose-300">
                      <AlertCircle size={15} className="shrink-0" />
                      <span>{claimError}</span>
                    </div>
                  )}

                  {/* Bottom Pinned Full-Width Native CTA Button */}
                  <div className="mt-auto pt-5">
                    <button
                      type="button"
                      disabled={claiming || !allTasksVerified}
                      onClick={handleClaim}
                      style={allTasksVerified ? {
                        background: brandGrad,
                        boxShadow: '0 16px 34px -10px rgba(217,70,239,0.72), inset 0 1px 0 rgba(255,255,255,0.32)'
                      } : undefined}
                      className={`w-full h-[54px] rounded-full font-black text-[14.5px] flex items-center justify-center gap-2 transition-all ${
                        allTasksVerified
                          ? 'text-white cursor-pointer active:scale-[0.98]'
                          : 'bg-white/[0.06] text-slate-400 border border-white/[0.08] cursor-not-allowed'
                      }`}
                    >
                      {claiming ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          <span>{lang === 'bn' ? 'ক্লেইম হচ্ছে...' : 'Claiming...'}</span>
                        </>
                      ) : !allTasksVerified ? (
                        <>
                          <Lock size={15} />
                          <span>{lang === 'bn' ? 'আগে সব টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} />
                          <span>
                            {lang === 'bn'
                              ? `এক্টিভেট ও ক্লেইম (+৳${shareNum.toFixed(2)})`
                              : `Activate & Claim (+৳${shareNum.toFixed(2)})`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
