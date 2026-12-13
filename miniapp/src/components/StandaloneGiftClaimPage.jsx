import React, { useState, useEffect, useCallback } from 'react';
import {
  Gift,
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
  XCircle
} from 'lucide-react';
import {
  inspectGiftCheque,
  verifyGiftTaskJoin,
  claimGiftCheque
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import brandLogo from '../assets/trustpaylogo.webp?inline';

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

  // Force pure dark mode chrome in Telegram WebApp for standalone Gift Link experience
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

  return (
    <div
      className="min-h-screen w-full relative overflow-hidden flex flex-col items-center justify-center px-5 py-8 text-white select-none"
      style={{
        background: 'radial-gradient(circle at 50% 14%, rgba(139,92,246,0.22) 0%, rgba(15,23,42,0.75) 42%, #060914 82%)'
      }}
    >
      {/* Ambient Dark Mode Glow Orbs */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full blur-[95px] opacity-55"
        style={{
          background: claimSuccess
            ? 'radial-gradient(circle, rgba(16,185,129,0.5) 0%, rgba(139,92,246,0.2) 60%, transparent 100%)'
            : 'radial-gradient(circle, rgba(217,70,239,0.42) 0%, rgba(109,40,217,0.28) 58%, transparent 100%)'
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 right-[-40px] w-[260px] h-[260px] rounded-full blur-[90px] opacity-35"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.42) 0%, transparent 72%)' }}
      />

      <SnowClaimCelebration event={snowEvent} darkMode={true} lang={lang} />

      <div className="relative z-10 w-full max-w-[390px] space-y-5">
        {/* Minimal Floating Brand Emblem (No Header Bar, No Navigation) */}
        <div className="flex items-center justify-center gap-2 opacity-90">
          <img src={brandLogo} alt="Trust Pay" className="w-6 h-6 object-contain drop-shadow-[0_2px_10px_rgba(139,92,246,0.55)]" />
          <span className="text-[12px] font-black tracking-[0.14em] uppercase text-slate-300">
            Trust Pay <span className="text-fuchsia-400">Gift</span>
          </span>
        </div>

        {/* =================================================================
            STATE 1: LOADING SKELETON (Dark Glass)
           ================================================================= */}
        {loading && (
          <div className="rounded-[28px] p-6 bg-[#0D1322]/90 border border-white/[0.08] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] space-y-5">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.06] animate-pulse" />
              <div className="h-4 w-32 rounded-full bg-white/[0.07] animate-pulse" />
              <div className="h-9 w-40 rounded-2xl bg-white/[0.08] animate-pulse" />
            </div>
            <div className="h-14 w-full rounded-2xl bg-white/[0.05] animate-pulse" />
            <div className="h-12 w-full rounded-full bg-white/[0.08] animate-pulse" />
          </div>
        )}

        {/* =================================================================
            STATE 2: SUCCESSFULLY CLAIMED (Stays Here — ZERO Redirect!)
           ================================================================= */}
        {!loading && claimSuccess && (
          <div className="rounded-[30px] p-6 bg-[#0D1322]/95 border border-emerald-400/25 shadow-[0_28px_70px_-20px_rgba(16,185,129,0.35)] text-center space-y-5 animate-in fade-in zoom-in-95 duration-300">
            <div className="relative mx-auto w-[76px] h-[76px] flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-emerald-500/25 blur-xl animate-pulse" />
              <div
                className="relative w-[72px] h-[72px] rounded-full flex items-center justify-center border border-emerald-300/40 shadow-[0_12px_30px_-6px_rgba(16,185,129,0.65)]"
                style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)' }}
              >
                <Check size={36} strokeWidth={3} className="text-white" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-400">
                {lang === 'bn' ? 'সফলভাবে ক্লেইম হয়েছে' : 'Claimed Successfully'}
              </p>
              <div className="text-[38px] font-black font-mono tracking-tight text-white leading-none pt-1">
                +৳{claimSuccess.amount.toFixed(2)}
                <span className="text-[14px] font-extrabold text-emerald-400 ml-1.5">BDT</span>
              </div>
              <p className="text-[12px] font-semibold text-slate-400 pt-1">
                {lang === 'bn'
                  ? 'আপনার Trust Pay ব্যালেন্সে ইনস্ট্যান্ট যোগ হয়ে গেছে।'
                  : 'Instantly credited to your Trust Pay balance.'}
              </p>
            </div>

            {claimSuccess.note && (
              <div className="px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-[12px] italic text-slate-300">
                “{claimSuccess.note}”
              </div>
            )}

            <div className="rounded-2xl px-4 py-3 bg-white/[0.03] border border-white/[0.07] divide-y divide-white/[0.06] text-[12px]">
              <div className="flex items-center justify-between pb-2">
                <span className="text-slate-400 font-semibold">{lang === 'bn' ? 'প্রেরক' : 'Gift From'}</span>
                <span className="font-black text-white truncate max-w-[190px]">{claimSuccess.creatorName}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-slate-400 font-semibold">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
                <span className="font-black font-mono text-emerald-400">৳{claimSuccess.newBalance.toFixed(2)}</span>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-400/25 text-[11px] font-bold text-emerald-300">
              <ShieldCheck size={13} />
              <span>{lang === 'bn' ? 'ক্লেইম সম্পন্ন' : 'Verified & Credited'}</span>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 3: ERROR / INVALID GIFT LINK
           ================================================================= */}
        {!loading && !claimSuccess && (!activeGift || inspectError) && (
          <div className="rounded-[28px] p-6 bg-[#0D1322]/95 border border-rose-500/25 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/12 border border-rose-400/25 flex items-center justify-center text-rose-400">
              <XCircle size={32} />
            </div>
            <div className="space-y-1">
              <h2 className="text-[17px] font-black text-white">
                {lang === 'bn' ? 'গিফট পাওয়া যায়নি' : 'Gift Unavailable'}
              </h2>
              <p className="text-[12.5px] font-semibold text-slate-400 leading-relaxed">
                {inspectError || (lang === 'bn' ? 'এই গিফট লিংকটি সঠিক নয় বা মেয়াদ শেষ হয়েছে।' : 'This gift link is invalid or no longer active.')}
              </p>
            </div>
          </div>
        )}

        {/* =================================================================
            STATE 4: ACTIVE / ALREADY CLAIMED / ENDED GIFT CARD
           ================================================================= */}
        {!loading && !claimSuccess && activeGift && (
          <div className="rounded-[30px] p-5 bg-[#0D1322]/94 border border-white/[0.09] shadow-[0_28px_70px_-22px_rgba(0,0,0,0.9)] space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Top Gift Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-[0_10px_24px_-6px_rgba(217,70,239,0.55)] border border-white/20"
                  style={{ background: brandGrad }}
                >
                  <Gift size={22} strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-fuchsia-300/85">
                    {lang === 'bn' ? 'গিফট পাঠিয়েছেন' : 'Gift From'}
                  </p>
                  <h2 className="text-[16px] font-black text-white truncate leading-tight">
                    {activeGift.creatorName}
                  </h2>
                </div>
              </div>

              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                activeGift.alreadyClaimedByMe
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                  : activeGift.status === 'active'
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-slate-500/15 border-slate-500/30 text-slate-400'
              }`}>
                {activeGift.alreadyClaimedByMe
                  ? (lang === 'bn' ? 'ক্লেইমড' : 'Claimed')
                  : activeGift.status === 'active'
                    ? (lang === 'bn' ? 'এক্টিভ' : 'Active')
                    : activeGift.status === 'completed'
                      ? (lang === 'bn' ? 'শেষ' : 'Ended')
                      : (lang === 'bn' ? 'বাতিল' : 'Cancelled')}
              </span>
            </div>

            {activeGift.note && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-white/[0.035] border border-white/[0.06] text-[12px] text-slate-300 italic">
                “{activeGift.note}”
              </div>
            )}

            {/* Reward Share Showcase */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/[0.07] space-y-2.5">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400 block">
                    {lang === 'bn' ? 'আপনার শেয়ার' : 'Your Share'}
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-[30px] font-black font-mono text-white leading-none">
                      ৳{Number(activeGift.perUserBdt || 0).toFixed(2)}
                    </span>
                    <span className="text-[12px] font-black text-fuchsia-400">BDT</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-bold font-mono text-slate-300 block">
                    {activeGift.claimedCount} / {activeGift.maxUsers} {lang === 'bn' ? 'ক্লেইমড' : 'claimed'}
                  </span>
                  <span className="text-[10.5px] font-bold text-slate-400">
                    {activeGift.remainingClaims} {lang === 'bn' ? 'বাকি' : 'left'}
                  </span>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${claimedPct}%`, background: brandGrad }}
                />
              </div>
            </div>

            {/* Already Claimed / Inactive Banner */}
            {activeGift.alreadyClaimedByMe ? (
              <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-400/25 text-center space-y-1.5">
                <CheckCircle2 size={26} className="mx-auto text-emerald-400" />
                <p className="text-[13.5px] font-black text-emerald-300">
                  {lang === 'bn'
                    ? `আপনি আগেই +৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)} ক্লেইম করেছেন`
                    : `Already Claimed +৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)}`}
                </p>
                <p className="text-[11px] text-slate-400 font-semibold">
                  {lang === 'bn' ? 'টাকা আপনার ব্যালেন্সে যোগ করা হয়েছে।' : 'This gift was already added to your balance.'}
                </p>
              </div>
            ) : activeGift.status !== 'active' ? (
              <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/[0.08] text-center space-y-1">
                <AlertCircle size={24} className="mx-auto text-slate-400" />
                <p className="text-[13px] font-black text-slate-200">
                  {activeGift.status === 'completed'
                    ? (lang === 'bn' ? 'এই গিফটের সব শেয়ার ক্লেইম হয়ে গেছে।' : 'All shares of this gift have been claimed.')
                    : (lang === 'bn' ? 'এই গিফট লিংকটি বাতিল করা হয়েছে।' : 'This gift link was cancelled by the creator.')}
                </p>
              </div>
            ) : (
              <>
                {/* Sequential Channel Join Tasks (If Any) */}
                {tasks.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-fuchsia-300">
                        {lang === 'bn' ? 'ক্লেইম করতে টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}
                      </span>
                      <span className="text-[10.5px] font-mono font-bold text-slate-400">
                        {tasks.filter((_, i) => verifiedTaskMap[i]).length}/{tasks.length}
                      </span>
                    </div>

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
                          className={`rounded-2xl p-3 border transition-all ${
                            isDone
                              ? 'bg-emerald-500/10 border-emerald-400/25'
                              : isLocked
                                ? 'bg-white/[0.02] border-white/[0.05] opacity-55'
                                : 'bg-white/[0.04] border-white/[0.09]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-[11px] font-black shrink-0 ${
                                isDone
                                  ? 'bg-emerald-500 text-white'
                                  : isLocked
                                    ? 'bg-white/[0.06] text-slate-500'
                                    : 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/30'
                              }`}>
                                {isDone ? <Check size={14} strokeWidth={3} /> : isLocked ? <Lock size={12} /> : idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-bold text-white truncate">
                                  {task.title || task.username || `Channel #${idx + 1}`}
                                </p>
                                {task.username && (
                                  <p className="text-[10.5px] font-mono text-slate-400 truncate">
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
                                  className="px-3 h-8 rounded-xl bg-white/[0.09] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-black text-white inline-flex items-center gap-1 cursor-pointer active:scale-95 transition"
                                >
                                  <span>{lang === 'bn' ? 'জয়েন' : 'Join'}</span>
                                  <ExternalLink size={11} />
                                </button>
                                <button
                                  type="button"
                                  disabled={!clickedJoin || isVerifying}
                                  onClick={() => handleVerifyTask(idx)}
                                  style={clickedJoin ? { background: brandGrad } : undefined}
                                  className={`px-3 h-8 rounded-xl text-[11px] font-black inline-flex items-center gap-1 transition ${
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
                              <span className="text-[10.5px] font-black text-emerald-400 shrink-0">
                                {lang === 'bn' ? 'সম্পন্ন' : 'Verified'}
                              </span>
                            )}
                          </div>

                          {taskErr && (
                            <p className="text-[10.5px] font-semibold text-rose-400 mt-1.5 pl-9">
                              {taskErr}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Password Input (If Password Protected) */}
                {activeGift.hasPassword && (
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-300">
                      <KeyRound size={12} className="text-fuchsia-400" />
                      <span>{lang === 'bn' ? 'গিফট পাসওয়ার্ড দিন' : 'Enter Gift Password'}</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showClaimPw ? 'text' : 'password'}
                        value={claimPassword}
                        onChange={(e) => {
                          setClaimPassword(e.target.value);
                          setClaimError('');
                        }}
                        placeholder={lang === 'bn' ? 'পাসওয়ার্ড লিখুন...' : 'Type password...'}
                        className="w-full h-11 pl-3.5 pr-11 rounded-2xl bg-white/[0.04] border border-white/[0.11] focus:border-fuchsia-400/60 outline-none text-[13.5px] font-bold text-white placeholder:text-slate-500 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowClaimPw((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showClaimPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                {claimError && (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-500/12 border border-rose-400/25 text-[12px] font-bold text-rose-300">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{claimError}</span>
                  </div>
                )}

                {/* Activate & Claim CTA */}
                <button
                  type="button"
                  disabled={claiming || !allTasksVerified}
                  onClick={handleClaim}
                  style={allTasksVerified ? {
                    background: brandGrad,
                    boxShadow: '0 14px 30px -10px rgba(217,70,239,0.72), inset 0 1px 0 rgba(255,255,255,0.3)'
                  } : undefined}
                  className={`w-full h-[50px] rounded-full font-black text-[14px] flex items-center justify-center gap-2 transition-all ${
                    allTasksVerified
                      ? 'text-white cursor-pointer active:scale-[0.98]'
                      : 'bg-white/[0.06] text-slate-500 border border-white/[0.07] cursor-not-allowed'
                  }`}
                >
                  {claiming ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      <span>{lang === 'bn' ? 'ক্লেইম হচ্ছে...' : 'Claiming...'}</span>
                    </>
                  ) : !allTasksVerified ? (
                    <>
                      <Lock size={15} />
                      <span>{lang === 'bn' ? 'আগে সব টাস্ক সম্পন্ন করুন' : 'Complete All Tasks First'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>
                        {lang === 'bn'
                          ? `এক্টিভেট ও ক্লেইম (+৳${Number(activeGift.perUserBdt || 0).toFixed(2)})`
                          : `Activate & Claim (+৳${Number(activeGift.perUserBdt || 0).toFixed(2)})`}
                      </span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
