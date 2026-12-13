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

function formatHMS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

// Iconic Centered Multi-Layer Animated Streak Flame Emblem (Unique to Daily Bonus!)
function StreakFlameEmblem({ streakCount = 0, isLit = false, darkMode = false }) {
  return (
    <div className="relative w-[124px] h-[124px] mx-auto flex items-center justify-center select-none">
      {/* Soft Ambient Aura Halo */}
      <div
        className="pointer-events-none absolute inset-2 rounded-full blur-2xl transition-opacity duration-500"
        style={{
          background: isLit
            ? 'radial-gradient(circle, rgba(251,146,60,0.48) 0%, rgba(236,72,153,0.28) 52%, transparent 75%)'
            : 'radial-gradient(circle, rgba(139,92,246,0.34) 0%, rgba(217,70,239,0.16) 55%, transparent 75%)',
          opacity: darkMode ? 0.95 : 0.72
        }}
      />

      {/* Rising Micro Ember Sparks */}
      {isLit && (
        <>
          <span className="tp-ember-1 pointer-events-none absolute top-4 left-6 w-1.5 h-1.5 rounded-full bg-amber-300" />
          <span className="tp-ember-2 pointer-events-none absolute top-5 right-7 w-2 h-2 rounded-full bg-fuchsia-400" />
          <span className="tp-ember-3 pointer-events-none absolute top-2 left-1/2 w-1 h-1 rounded-full bg-yellow-200" />
        </>
      )}

      {/* Sculpted Animated 3D Flame SVG */}
      <svg
        viewBox="0 0 120 128"
        className="tp-flame-float relative z-10 w-[108px] h-[116px] drop-shadow-[0_14px_24px_rgba(249,115,22,0.42)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="tpFlameOuter" x1="60" y1="8" x2="60" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLit ? '#FDE047' : '#C4B5FD'} />
            <stop offset="38%" stopColor={isLit ? '#FB923C' : '#8B5CF6'} />
            <stop offset="76%" stopColor={isLit ? '#F43F5E' : '#7C3AED'} />
            <stop offset="100%" stopColor={isLit ? '#9333EA' : '#4C1D95'} />
          </linearGradient>
          <linearGradient id="tpFlameMid" x1="60" y1="30" x2="60" y2="114" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLit ? '#FEF08A' : '#EDE9FE'} />
            <stop offset="52%" stopColor={isLit ? '#FDBA74' : '#A78BFA'} />
            <stop offset="100%" stopColor={isLit ? '#EC4899' : '#6D28D9'} />
          </linearGradient>
          <radialGradient id="tpFlameCore" cx="50%" cy="62%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor={isLit ? '#FEF08A' : '#DDD6FE'} stopOpacity="0.72" />
            <stop offset="100%" stopColor={isLit ? '#FB923C' : '#8B5CF6'} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Sculpted Flame Silhouette */}
        <path
          d="M61 8C61 8 79 28 84 46C86.5 55 83.5 63 83.5 63C88 57 92.5 47 93 41C103 52 108 66 108 79C108 104 86.5 121 60 121C33.5 121 12 104 12 79C12 58 26 42 36 31C38 28.8 40 25 40.5 22C42.5 31 46.5 37 49.5 40C47.5 28 53 16 61 8Z"
          fill="url(#tpFlameOuter)"
        />
        {/* Inner Luminous Flame Tongue */}
        <path
          d="M60 34C60 34 73 49 75 63C76 70 74 75 74 75C78 70 81 63 81 59C88 67 91 76 91 85C91 101 77 113 60 113C43 113 29 101 29 85C29 70 40 58 47 49C49 56 52 60 54 62C52.5 52 55 41 60 34Z"
          fill="url(#tpFlameMid)"
          opacity="0.92"
        />
        {/* Radiant Glass Core */}
        <circle cx="60" cy="85" r="24" fill="url(#tpFlameCore)" />
      </svg>

      {/* Bold Centered Streak Counter Badge Anchored inside the Flame Heart */}
      <div className="pointer-events-none absolute bottom-[18px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
        <span
          className="text-[30px] font-black font-mono leading-none tracking-tight text-white"
          style={{ textShadow: '0 4px 14px rgba(109, 40, 217, 0.55), 0 2px 4px rgba(0,0,0,0.4)' }}
        >
          {streakCount}
        </span>
      </div>
    </div>
  );
}

export default function DailyBonusPage({
  user,
  lang = 'en',
  darkMode = false,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const fieryGrad = 'linear-gradient(100deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)';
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

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchDailyBonusStatus(uid);
      if (res?.success) {
        setStatusData(res);
        setNextDaySec(Number(res.secondsUntilNextDay || 0));
        setSelectedDayNum(res.canClaimToday ? res.nextDay : Math.max(1, res.currentStreak || 1));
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
          setSelectedDayNum(res.awardedDay || res.state.currentStreak || 1);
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
              ? `দিন ${res.awardedDay}-এর +৳${Number(res.paidBdt).toFixed(2)} ব্যালেন্সে যোগ হয়েছে!`
              : `Day ${res.awardedDay} bonus +৳${Number(res.paidBdt).toFixed(2)} credited!`
          });
          if (typeof reloadData === 'function') reloadData();
          if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
        } else {
          setClaimNotice({
            type: 'info',
            text: lang === 'bn'
              ? `দিন ${res.awardedDay} চেক-ইন সম্পন্ন! এই সপ্তাহে আগে নেওয়া দিনের বোনাস আর দেওয়া হবে না।`
              : `Day ${res.awardedDay} checked in! Already rewarded earlier this week.`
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

  if (loading) {
    return (
      <div className="relative max-w-md mx-auto pb-4 space-y-5 pt-2" aria-busy="true">
        {/* Centered Flame Emblem Skeleton */}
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

        {/* Single-Line 7-Day Capsule Strip Skeleton */}
        <div className={`rounded-[24px] p-2 border grid grid-cols-7 gap-1 ${
          darkMode ? 'bg-[#0D1322]/90 border-white/[0.07]' : 'bg-white border-violet-100'
        }`}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[78px] rounded-2xl tp-skel" />
          ))}
        </div>

        {/* CTA + Jackpot Bar Skeleton */}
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
          style={{ background: fieryGrad }}
          className="px-5 h-9.5 rounded-full text-white text-[12px] font-black cursor-pointer active:scale-95"
        >
          {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
        </button>
      </div>
    );
  }

  const days = Array.isArray(statusData.days) ? statusData.days : [];
  const streakCount = Number(statusData.currentStreak || 0);
  const weekEarned = Number(statusData.weekEarnedBdt || 0);
  const day7Reward = Number(days[6]?.rewardBdt ?? 5);
  const daysLeftForJackpot = Math.max(0, 7 - streakCount);
  const jackpotPct = Math.min(100, Math.round((streakCount / 7) * 100));
  const inspectedDay = days.find((d) => d.day === selectedDayNum) || days[0];

  return (
    <div className="relative max-w-md mx-auto pb-4 space-y-4 animate-in fade-in duration-200">
      <style>{`
        @keyframes tpFlameFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-5px) scale(1.035); }
        }
        @keyframes tpEmberRise {
          0% { transform: translateY(10px) scale(0.4); opacity: 0; }
          35% { opacity: 0.95; }
          100% { transform: translateY(-22px) scale(1.1); opacity: 0; }
        }
        .tp-flame-float { animation: tpFlameFloat 3s ease-in-out infinite; }
        .tp-ember-1 { animation: tpEmberRise 2.1s ease-out infinite; }
        .tp-ember-2 { animation: tpEmberRise 2.6s ease-out 0.6s infinite; }
        .tp-ember-3 { animation: tpEmberRise 1.9s ease-out 1.1s infinite; }
      `}</style>
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* =====================================================================
          1. CENTERED ICONIC 3D STREAK FLAME STAGE (Completely Unique Identity!)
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
          <HelpCircle size={11.5} className="text-amber-400" />
          <span>{lang === 'bn' ? 'নিয়ম' : 'Rules'}</span>
        </button>

        {/* Animated 3D Floating Flame Emblem */}
        <StreakFlameEmblem streakCount={streakCount} isLit={streakCount > 0} darkMode={darkMode} />

        {/* Big Centered Title */}
        <h2 className={`text-[24px] font-black tracking-tight leading-tight mt-0.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
          {streakCount} {lang === 'bn' ? 'দিনের স্ট্রিক' : (streakCount === 1 ? 'Day Streak' : 'Days Streak')}
        </h2>

        <p className={`text-[11.5px] font-semibold mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          {statusData.weekCompleted
            ? (lang === 'bn' ? 'সাপ্তাহিক ৭ দিনের জ্যাকপট সম্পন্ন!' : 'Weekly 7-day jackpot completed!')
            : statusData.claimedToday
              ? (lang === 'bn' ? `পরবর্তী চেক-ইন বাকি ${formatHMS(nextDaySec)}` : `Next check-in unlocks in ${formatHMS(nextDaySec)}`)
              : (lang === 'bn' ? 'আজকের চেক-ইন করে আপনার স্ট্রিক জ্বালিয়ে রাখুন!' : 'Tap below to keep your flame alive today!')}
        </p>

        {/* Clean 3 Inline Metrics (No Heavy Boxes!) */}
        <div className={`mt-4 w-full grid grid-cols-3 divide-x ${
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
                    ? { background: fieryGrad, boxShadow: '0 8px 18px -6px rgba(236,72,153,0.65)' }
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
                  isAvail ? 'text-white' : (isClaimed ? 'opacity-70 line-through' : '')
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
              {inspectedDay.day === 7 ? <Crown size={12.5} className="text-amber-400" /> : <Sparkles size={12} className="text-violet-400" />}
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
          3. BOLD FIERY CENTERED CLAIM CTA (Unique Warm Streak Palette!)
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
            background: fieryGrad,
            boxShadow: '0 14px 28px -10px rgba(236, 72, 153, 0.58), inset 0 1px 0 rgba(255,255,255,0.42)'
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
          4. MINIMAL DAY-7 JACKPOT PROGRESS BAR (Clean, Airy, Single Strip!)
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
            style={{ width: `${jackpotPct}%`, background: fieryGrad }}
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
                <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white" style={{ background: fieryGrad }}>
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
