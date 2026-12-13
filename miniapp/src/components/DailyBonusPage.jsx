import React, { useState, useEffect, useCallback } from 'react';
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
  Trophy,
  RotateCcw
} from 'lucide-react';
import { fetchDailyBonusStatus, claimDailyBonus } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import wisteriaCascadeArt from '../assets/wisteria-cascade-art.webp';

function playSound(type) {
  try {
    if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
      window.playAppSound(type);
    }
  } catch (_) {}
}

function formatHMS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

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
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [snowEvent, setSnowEvent] = useState(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchDailyBonusStatus(uid);
      if (res?.success) {
        setStatusData(res);
        setNextDaySec(Number(res.secondsUntilNextDay || 0));
      } else {
        setLoadError(res?.error || (lang === 'bn' ? 'লোড করা যায়নি।' : 'Could not load daily bonus.'));
      }
    } catch (err) {
      setLoadError(err.message || (lang === 'bn' ? 'লোড করা যায়নি।' : 'Could not load daily bonus.'));
    } finally {
      setLoading(false);
    }
  }, [uid, lang]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Live 1-second countdown until next day (BDT midnight)
  useEffect(() => {
    if (nextDaySec <= 0) return;
    const iv = setInterval(() => {
      setNextDaySec((prev) => {
        if (prev <= 1) {
          clearInterval(iv);
          loadStatus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [nextDaySec > 0, loadStatus]);

  const handleClaim = async () => {
    if (claiming || !statusData?.canClaimToday) return;
    setClaiming(true);
    setClaimError('');
    setClaimNotice(null);
    try {
      const res = await claimDailyBonus(uid);
      if (res?.success) {
        playSound('success');
        if (res.state) {
          setStatusData(res.state);
          setNextDaySec(Number(res.state.secondsUntilNextDay || 0));
        }
        if (res.paidBdt > 0) {
          const k = Date.now();
          setSnowEvent({
            key: k,
            palette: res.awardedDay === 7 ? 'pink' : 'green',
            rewardBdt: res.paidBdt,
            title: res.awardedDay === 7
              ? (lang === 'bn' ? '৭ম দিনের জ্যাকপট!' : 'Day 7 Jackpot!')
              : (lang === 'bn' ? `দিন ${res.awardedDay} বোনাস!` : `Day ${res.awardedDay} Bonus!`)
          });
          setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), 3650);
          setClaimNotice({
            type: 'success',
            text: lang === 'bn'
              ? `অভিনন্দন! দিন ${res.awardedDay}-এর +৳${Number(res.paidBdt).toFixed(2)} বোনাস আপনার ব্যালেন্সে যোগ হয়েছে!`
              : `Awesome! Day ${res.awardedDay} bonus +৳${Number(res.paidBdt).toFixed(2)} credited to your balance!`
          });
          if (typeof reloadData === 'function') reloadData();
          if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
        } else {
          setClaimNotice({
            type: 'info',
            text: lang === 'bn'
              ? `দিন ${res.awardedDay} চেক-ইন সম্পন্ন! এই সপ্তাহে দিন ${res.awardedDay}-এর বোনাস আগে নেওয়া হয়েছিল—টানা চেক-ইন চালিয়ে পরবর্তী দিনের বোনাস আনলক করুন।`
              : `Day ${res.awardedDay} checked in! This day's bonus was already claimed earlier this week—keep your streak alive to unlock upcoming rewards.`
          });
        }
      }
    } catch (err) {
      playSound('error');
      setClaimError(err.message || (lang === 'bn' ? 'বোনাস ক্লেইম করা যায়নি।' : 'Could not claim bonus.'));
    } finally {
      setClaiming(false);
    }
  };

  const cardSurface = darkMode
    ? 'bg-[#0F1629]/95 border-violet-400/20 shadow-[0_14px_36px_-16px_rgba(0,0,0,0.72)]'
    : 'bg-white/95 border-violet-200/80 shadow-[0_14px_32px_-16px_rgba(109,40,217,0.18)]';

  if (loading) {
    return (
      <div className="relative max-w-md mx-auto pb-6 space-y-3.5" aria-busy="true">
        {/* Hero Streak Banner Skeleton */}
        <div className={`rounded-[26px] border p-4 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl tp-skel shrink-0" />
              <div className="space-y-2">
                <div className="h-4 w-28 rounded-full tp-skel" />
                <div className="h-3 w-36 rounded-full tp-skel" />
              </div>
            </div>
            <div className="w-8 h-8 rounded-full tp-skel" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="h-12 rounded-xl tp-skel" />
            <div className="h-12 rounded-xl tp-skel" />
          </div>
        </div>

        {/* 6-Day Grid + Day 7 Jackpot Skeleton */}
        <div className={`rounded-[26px] border p-4 space-y-3 ${cardSurface}`}>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-[82px] rounded-2xl tp-skel" />
            ))}
          </div>
          <div className="h-[74px] w-full rounded-2xl tp-skel" />
        </div>

        {/* Claim CTA Skeleton */}
        <div className="h-[50px] w-full rounded-full tp-skel" />
      </div>
    );
  }

  if (loadError || !statusData) {
    return (
      <div className="max-w-md mx-auto pt-4">
        <div className={`rounded-[26px] border p-6 text-center space-y-3 ${cardSurface}`}>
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
      </div>
    );
  }

  const days = Array.isArray(statusData.days) ? statusData.days : [];
  const firstSix = days.slice(0, 6);
  const daySeven = days[6] || { day: 7, rewardBdt: 5, status: 'locked' };
  const streakCount = Number(statusData.currentStreak || 0);

  return (
    <div className="relative max-w-md mx-auto pb-6 space-y-3.5 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Delicate Botanical Accent */}
      <div
        className="pointer-events-none select-none absolute -right-4 top-0 w-[150px] h-[195px] overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)'
        }}
      >
        <img
          src={wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.15] brightness-125' : 'opacity-[0.22]'}`}
        />
      </div>

      {/* 1. LUXURY STREAK HERO CARD */}
      <div className={`relative z-10 rounded-[26px] border p-4 space-y-3 overflow-hidden ${cardSurface}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-[0_10px_22px_-6px_rgba(249,115,22,0.55)]"
              style={{
                background: streakCount > 0
                  ? 'linear-gradient(135deg, #F59E0B 0%, #F97316 52%, #EC4899 100%)'
                  : brandGrad
              }}
            >
              <Flame size={24} strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className={`text-[18px] font-black tracking-tight leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {streakCount} {lang === 'bn' ? 'দিনের স্ট্রিক' : (streakCount === 1 ? 'Day Streak' : 'Days Streak')}
                </h2>
                {streakCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[9.5px] font-black bg-amber-500/20 text-amber-400 border border-amber-400/30">
                    LIVE
                  </span>
                )}
              </div>
              <p className={`text-[11px] font-semibold mt-1 truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {statusData.weekCompleted
                  ? (lang === 'bn' ? 'সাপ্তাহিক ৭ দিন সম্পন্ন! নতুন সপ্তাহে আবার চালু হবে' : '7-day weekly streak completed!')
                  : statusData.claimedToday
                    ? (lang === 'bn' ? `পরবর্তী চেক-ইন: ${formatHMS(nextDaySec)}` : `Next check-in in ${formatHMS(nextDaySec)}`)
                    : (lang === 'bn' ? 'টানা ৭ দিন লগইন করে জিতে নিন ৳৫ জ্যাকপট!' : 'Check in 7 days in a row for the ৳5 jackpot!')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { playSound('tap'); setShowRulesModal(true); }}
            aria-label="Daily Bonus Rules"
            className={`w-8.5 h-8.5 rounded-full flex items-center justify-center border shrink-0 cursor-pointer active:scale-90 transition ${
              darkMode
                ? 'bg-white/[0.06] border-white/[0.1] text-violet-300'
                : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
            }`}
          >
            <HelpCircle size={15.5} />
          </button>
        </div>

        {/* Compact 2-Stat Row */}
        <div className="grid grid-cols-2 gap-2">
          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
            darkMode ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-violet-50/50 border-violet-100'
          }`}>
            <span className={`text-[10.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'এই সপ্তাহে আয়' : 'This Week'}
            </span>
            <span className="text-[13px] font-black font-mono text-emerald-500">
              ৳{Number(statusData.weekEarnedBdt || 0).toFixed(2)}
            </span>
          </div>
          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
            darkMode ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-violet-50/50 border-violet-100'
          }`}>
            <span className={`text-[10.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'সেরা স্ট্রিক' : 'Best Streak'}
            </span>
            <span className={`text-[13px] font-black font-mono flex items-center gap-1 ${darkMode ? 'text-amber-300' : 'text-amber-600'}`}>
              <Trophy size={12} />
              <span>{statusData.longestStreak || 0}d</span>
            </span>
          </div>
        </div>

        {/* Streak Broken Alert (when user missed a day this week) */}
        {statusData.streakBroken && !statusData.claimedToday && (
          <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${
            darkMode ? 'bg-amber-500/12 border-amber-400/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <RotateCcw size={13.5} className="shrink-0 mt-0.5 text-amber-500" />
            <span className="leading-snug">
              {lang === 'bn'
                ? 'একদিন মিস করায় স্ট্রিক ১ম দিনে রিসেট হয়েছে। এই সপ্তাহে আগে নেওয়া দিনের বোনাস আর দেওয়া হবে না—নতুন দিন বা নতুন সপ্তাহে আবার বোনাস পাবেন!'
                : 'You missed a day, so your streak reset to Day 1. Days already claimed this week won’t pay twice—rebuild your streak or unlock fresh rewards next week!'}
            </span>
          </div>
        )}
      </div>

      {/* 2. 7-DAY WEEKLY REWARDS BOARD (3x2 Bento + Full-Width Day 7 Jackpot!) */}
      <div className={`relative z-10 rounded-[26px] border p-3.5 space-y-2.5 ${cardSurface}`}>
        <div className="flex items-center justify-between px-0.5">
          <span className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'bn' ? '৭ দিনের সাপ্তাহিক ক্যালেন্ডার' : '7-Day Weekly Rewards'}
          </span>
          <span className={`text-[10px] font-bold ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
            {streakCount}/7 {lang === 'bn' ? 'সম্পন্ন' : 'Days'}
          </span>
        </div>

        {/* Days 1 to 6 */}
        <div className="grid grid-cols-3 gap-2">
          {firstSix.map((item) => {
            const isClaimed = item.status === 'claimed';
            const isAvail = item.status === 'available';
            const isRebuild = item.status === 'rebuild';
            const isClaimedEarlier = item.status === 'claimed_earlier';

            return (
              <div
                key={item.day}
                className={`relative rounded-2xl border p-2.5 text-center transition-all flex flex-col items-center justify-between min-h-[82px] ${
                  isAvail
                    ? (darkMode
                        ? 'bg-gradient-to-b from-violet-500/22 to-fuchsia-500/12 border-violet-400 shadow-[0_8px_20px_-8px_rgba(139,92,246,0.55)]'
                        : 'bg-gradient-to-b from-violet-50 to-fuchsia-50/70 border-violet-400 shadow-[0_8px_18px_-8px_rgba(124,58,237,0.28)]')
                    : isClaimed
                      ? (darkMode
                          ? 'bg-emerald-500/12 border-emerald-500/35'
                          : 'bg-emerald-50/80 border-emerald-200')
                      : isRebuild
                        ? (darkMode
                            ? 'bg-amber-500/12 border-amber-400/45'
                            : 'bg-amber-50 border-amber-300')
                        : (darkMode
                            ? 'bg-white/[0.03] border-white/[0.07]'
                            : 'bg-slate-50/90 border-slate-200/80')
                }`}
              >
                <span className={`text-[9.5px] font-black uppercase tracking-wider ${
                  isAvail
                    ? (darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]')
                    : isClaimed
                      ? 'text-emerald-500'
                      : (darkMode ? 'text-slate-400' : 'text-slate-500')
                }`}>
                  {lang === 'bn' ? `দিন ${item.day}` : `Day ${item.day}`}
                </span>

                <div className={`w-7 h-7 rounded-full flex items-center justify-center my-1 ${
                  isClaimed
                    ? 'bg-emerald-500 text-white'
                    : isAvail
                      ? 'text-white shadow-sm'
                      : isRebuild
                        ? 'bg-amber-500/20 text-amber-400'
                        : (darkMode ? 'bg-white/[0.07] text-slate-400' : 'bg-white border border-slate-200 text-slate-400')
                }`} style={isAvail ? { background: brandGrad } : undefined}>
                  {isClaimed ? (
                    <Check size={14} strokeWidth={3} />
                  ) : isAvail ? (
                    <Sparkles size={13} strokeWidth={2.5} />
                  ) : isRebuild ? (
                    <RotateCcw size={12.5} />
                  ) : (
                    <Lock size={11.5} />
                  )}
                </div>

                <span className={`text-[12px] font-black font-mono leading-none ${
                  isClaimed || isClaimedEarlier
                    ? (darkMode ? 'text-slate-400 line-through' : 'text-slate-400 line-through')
                    : isAvail
                      ? (darkMode ? 'text-white' : 'text-[#1E1B4B]')
                      : (darkMode ? 'text-slate-200' : 'text-slate-700')
                }`}>
                  +৳{Number(item.rewardBdt || 0).toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>

        {/* DAY 7 GRAND JACKPOT CARD */}
        <div
          className={`relative overflow-hidden rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
            daySeven.status === 'available'
              ? 'border-fuchsia-400 text-white shadow-[0_12px_26px_-10px_rgba(217,70,239,0.65)]'
              : daySeven.status === 'claimed'
                ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/40' : 'bg-emerald-50 border-emerald-200')
                : (darkMode ? 'bg-gradient-to-r from-violet-950/75 via-purple-950/60 to-fuchsia-950/55 border-violet-400/30' : 'bg-gradient-to-r from-violet-50 via-purple-50/80 to-fuchsia-50 border-violet-200')
          }`}
          style={daySeven.status === 'available' ? { background: brandGrad } : undefined}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                daySeven.status === 'claimed'
                  ? 'bg-emerald-500 text-white'
                  : daySeven.status === 'available'
                    ? 'bg-white/20 text-white border border-white/30'
                    : 'text-white'
              }`}
              style={daySeven.status !== 'claimed' && daySeven.status !== 'available' ? { background: brandGrad } : undefined}
            >
              {daySeven.status === 'claimed' ? <Check size={20} strokeWidth={3} /> : <Crown size={20} strokeWidth={2.3} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`text-[10px] font-black uppercase tracking-wider ${
                  daySeven.status === 'available' ? 'text-white/90' : (darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]')
                }`}>
                  {lang === 'bn' ? 'দিন ৭ • মেগা জ্যাকপট' : 'Day 7 • Grand Jackpot'}
                </span>
              </div>
              <p className={`text-[12px] font-bold truncate mt-0.5 ${
                daySeven.status === 'available' ? 'text-white' : (darkMode ? 'text-slate-300' : 'text-slate-600')
              }`}>
                {daySeven.status === 'claimed'
                  ? (lang === 'bn' ? 'জ্যাকপট ক্লেইম সম্পন্ন!' : 'Jackpot Unlocked!')
                  : (lang === 'bn' ? 'টানা ৭ দিন লগইন করে আনলক করুন' : 'Complete 7 consecutive days to unlock')}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className={`text-[20px] font-black font-mono leading-none block ${
              daySeven.status === 'available'
                ? 'text-white'
                : daySeven.status === 'claimed'
                  ? 'text-emerald-500'
                  : (darkMode ? 'text-white' : 'text-[#4C1D95]')
            }`}>
              +৳{Number(daySeven.rewardBdt || 5).toFixed(2)}
            </span>
            <span className={`text-[9.5px] font-extrabold uppercase ${
              daySeven.status === 'available' ? 'text-white/80' : 'text-violet-400'
            }`}>
              BDT
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Notice / Error */}
      {claimNotice && (
        <div className={`relative z-10 px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 animate-in fade-in duration-150 ${
          claimNotice.type === 'success'
            ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800')
            : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
        }`}>
          <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-500" />
          <span className="leading-snug">{claimNotice.text}</span>
        </div>
      )}

      {claimError && (
        <div className={`relative z-10 px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 ${
          darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}>
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{claimError}</span>
        </div>
      )}

      {/* 3. PRIMARY CLAIM / COUNTDOWN PILL CTA */}
      <div className="relative z-10">
        {!statusData.enabled ? (
          <div className={`h-12 rounded-full flex items-center justify-center gap-2 text-[12.5px] font-black ${
            darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-200 text-slate-500'
          }`}>
            <Lock size={15} />
            <span>{lang === 'bn' ? 'ডেইলি বোনাস সাময়িকভাবে বন্ধ' : 'Daily Bonus Temporarily Paused'}</span>
          </div>
        ) : statusData.canClaimToday ? (
          <button
            type="button"
            disabled={claiming}
            onClick={handleClaim}
            style={{
              background: brandGrad,
              boxShadow: '0 14px 28px -10px rgba(139, 92, 246, 0.62), inset 0 1px 0 rgba(255,255,255,0.4)'
            }}
            className="w-full h-[50px] rounded-full text-white text-[13.5px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {claiming ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                <span>{lang === 'bn' ? 'ক্লেইম হচ্ছে...' : 'Claiming...'}</span>
              </>
            ) : statusData.alreadyRewardedTodaySlot ? (
              <>
                <RotateCcw size={15} />
                <span>
                  {lang === 'bn'
                    ? `দিন ${statusData.nextDay} চেক-ইন করুন (স্ট্রিক রিবিল্ড)`
                    : `Check In Day ${statusData.nextDay} (Rebuild Streak)`}
                </span>
              </>
            ) : (
              <>
                <Flame size={17} strokeWidth={2.4} />
                <span>
                  {lang === 'bn'
                    ? `দিন ${statusData.nextDay} বোনাস নিন (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})`
                    : `Claim Day ${statusData.nextDay} Bonus (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})`}
                </span>
              </>
            )}
          </button>
        ) : (
          <div
            style={{ background: brandGrad }}
            className="w-full h-[50px] px-3 rounded-full text-white flex items-center justify-between gap-2 opacity-90 select-none"
          >
            <span className="flex items-center gap-2 text-[12.5px] font-black">
              <Clock size={16} />
              <span>
                {statusData.weekCompleted
                  ? (lang === 'bn' ? 'সাপ্তাহিক বোনাস সম্পন্ন!' : 'Weekly Bonus Done!')
                  : (lang === 'bn' ? 'আজকের চেক-ইন সম্পন্ন' : 'Checked In Today')}
              </span>
            </span>
            <span className="px-3 py-1 rounded-full bg-white/20 border border-white/30 font-mono text-[12px] font-black tabular-nums">
              {formatHMS(nextDaySec)}
            </span>
          </div>
        )}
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
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white" style={{ background: brandGrad }}>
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
                  ? '১. প্রতিদিন লগইন করে চেক-ইন করলেই Day 1 থেকে Day 6 পর্যন্ত ক্রমান্বয়ে বোনাস এবং ৭ম দিনে মেগা জ্যাকপট বোনাস পাবেন!'
                  : '1. Check in daily to earn increasing rewards from Day 1 to Day 6, plus the big Day 7 Jackpot!'}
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
