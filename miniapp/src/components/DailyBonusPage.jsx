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
  RotateCcw,
  ArrowRight,
  Gift
} from 'lucide-react';
import { fetchDailyBonusStatus, claimDailyBonus } from '../api';
import { SnowClaimCelebration, ButtonSnowCap } from './TrustPayWinter';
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
      <div className="relative max-w-md mx-auto pb-4 space-y-5" aria-busy="true">
        {/* Open Hero Skeleton (Card-less, matches TasksPage!) */}
        <div className="flex items-center justify-between gap-3 pt-1 px-0.5">
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-1.5">
              <div className="h-5 w-24 rounded-full tp-skel" />
              <div className="h-5 w-16 rounded-full tp-skel" />
            </div>
            <div className="h-3 w-28 rounded-full tp-skel" />
            <div className="h-10 w-36 rounded-2xl tp-skel" />
            <div className="h-3 w-40 rounded-full tp-skel" />
          </div>
          <div className="w-[88px] h-[88px] rounded-full tp-skel shrink-0" />
        </div>

        {/* Single-Line 7-Day Trail Skeleton */}
        <div className="flex items-center justify-between px-0.5">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="w-9 h-9 rounded-full tp-skel" />
              <div className="h-2.5 w-7 rounded-full tp-skel" />
              <div className="h-2 w-8 rounded-full tp-skel" />
            </div>
          ))}
        </div>

        {/* Pill CTA Skeleton */}
        <div className="h-[52px] w-full rounded-full tp-skel" />

        {/* Single Clean Summary Sheet Skeleton */}
        <div className={`rounded-[26px] border p-4 space-y-3 ${
          darkMode ? 'bg-[#0D1322]/90 border-white/[0.06]' : 'bg-white border-violet-100'
        }`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl tp-skel" />
                <div className="h-3.5 w-28 rounded-full tp-skel" />
              </div>
              <div className="h-3.5 w-16 rounded-full tp-skel" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError || !statusData) {
    return (
      <div className="max-w-md mx-auto pt-6 text-center space-y-3">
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
  const weekEarned = Number(statusData.weekEarnedBdt || 0);
  const weeklyMax = days.reduce((acc, d) => acc + Number(d.rewardBdt || 0), 0);
  const [earnedInt, earnedDec] = weekEarned.toFixed(2).split('.');

  const ringRadius = 36;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - Math.min(1, streakCount / 7));
  const trailPct = streakCount <= 1 ? 0 : Math.min(100, ((streakCount - 1) / 6) * 100);
  const day7Reward = Number(days[6]?.rewardBdt ?? 5);
  const nextUpcomingDay = Math.min(7, Number(statusData.nextDay || 1));
  const nextUpcomingAmt = Number(days[nextUpcomingDay - 1]?.rewardBdt || 0);
  const daysLeftForJackpot = Math.max(0, 7 - streakCount);

  return (
    <div className="relative max-w-md mx-auto pb-4 space-y-5 animate-in fade-in duration-200">
      <style>{`
        @keyframes tpStreakOrbSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes tpStreakPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.4); } 65% { box-shadow: 0 0 0 7px rgba(217, 70, 239, 0); } }
        .tp-db-orbit { animation: tpStreakOrbSpin 14s linear infinite; }
        .tp-db-pulse { animation: tpStreakPulse 2.2s ease-out infinite; }
      `}</style>
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* =====================================================================
          1. OPEN CARD-LESS HERO STAGE (Exact HomePage & TasksPage Visual DNA!)
         ===================================================================== */}
      <section className="relative pt-1 px-0.5">
        {/* Signature TrustPay Botanical Watermark */}
        <div
          className="pointer-events-none select-none absolute -right-5 -top-7 w-[172px] h-[225px] overflow-hidden"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)'
          }}
        >
          <img
            src={wisteriaCascadeArt}
            alt=""
            aria-hidden="true"
            draggable={false}
            className={`w-full h-auto ${darkMode ? 'opacity-[0.32] brightness-125' : 'opacity-[0.65]'}`}
          />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-400/25 text-violet-200'
                  : 'bg-white/90 border-violet-200 text-[#6D28D9]'
              }`}>
                <Flame size={11} className="text-amber-400" />
                <span>{streakCount} {lang === 'bn' ? 'দিনের স্ট্রিক' : (streakCount === 1 ? 'Day Streak' : 'Days Streak')}</span>
              </span>
              <button
                type="button"
                onClick={() => { playSound('tap'); setShowRulesModal(true); }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer active:scale-95 ${
                  darkMode
                    ? 'bg-white/[0.06] border-white/[0.1] text-slate-300'
                    : 'bg-white/90 border-slate-200 text-slate-600'
                }`}
              >
                <HelpCircle size={10.5} />
                <span>{lang === 'bn' ? 'নিয়ম' : 'Rules'}</span>
              </button>
            </div>

            <p className={`text-[12px] font-medium mt-2.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'এই সপ্তাহের স্ট্রিক আয়' : 'Weekly Streak Rewards'}
            </p>

            {/* Exact HomePage Typography */}
            <div className="flex items-baseline leading-none tracking-tight mt-0.5">
              <span className={`text-[22px] font-semibold mr-1 ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[38px] font-bold tabular-nums ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{earnedInt}</span>
              <span className={`text-[20px] font-semibold tabular-nums ${darkMode ? 'text-white/40' : 'text-[#1E1B4B]/35'}`}>.{earnedDec}</span>
              <span className="ml-2 text-[12px] font-semibold font-mono text-slate-400">
                / ৳{weeklyMax.toFixed(2)}
              </span>
            </div>

            <p className={`text-[11px] font-semibold mt-1.5 ${darkMode ? 'text-violet-300/90' : 'text-[#7C3AED]'}`}>
              {statusData.weekCompleted
                ? (lang === 'bn' ? 'সাপ্তাহিক ৭ দিন সম্পন্ন! নতুন সপ্তাহে আবার চালু হবে' : '7-day weekly streak completed!')
                : statusData.claimedToday
                  ? (lang === 'bn' ? `পরবর্তী চেক-ইন: ${formatHMS(nextDaySec)}` : `Next check-in in ${formatHMS(nextDaySec)}`)
                  : (lang === 'bn' ? `দিন ${nextUpcomingDay} বোনাস রেডি • ৭ম দিনে ৳${day7Reward.toFixed(0)} জ্যাকপট` : `Day ${nextUpcomingDay} ready · Day 7 Jackpot ৳${day7Reward.toFixed(0)}`)}
            </p>
          </div>

          {/* Glassmorphic Orbital Streak Dial (Matches TasksPage Signature!) */}
          <div className="relative w-[88px] h-[88px] shrink-0 flex items-center justify-center">
            <svg width="88" height="88" viewBox="0 0 90 90" className="absolute inset-0 -rotate-90">
              <defs>
                <linearGradient id="tpStreakDialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="50%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#D946EF" />
                </linearGradient>
              </defs>
              <circle
                cx="45" cy="45" r="42" fill="none"
                stroke={darkMode ? 'rgba(167,139,250,0.22)' : 'rgba(124,58,237,0.18)'}
                strokeWidth="1" strokeDasharray="3 4"
              />
              <circle
                cx="45" cy="45" r={ringRadius}
                fill={darkMode ? 'rgba(13, 19, 34, 0.78)' : 'rgba(255, 255, 255, 0.94)'}
                stroke={darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(237, 233, 254, 1)'}
                strokeWidth="3.5"
              />
              <circle
                cx="45" cy="45" r={ringRadius} fill="none"
                stroke="url(#tpStreakDialGrad)" strokeWidth="3.5" strokeLinecap="round"
                strokeDasharray={ringCirc} strokeDashoffset={ringOffset}
                style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <div className="tp-db-orbit pointer-events-none absolute inset-0">
              <span
                className="absolute top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
                style={{ background: 'linear-gradient(135deg, #F59E0B, #EC4899)', boxShadow: '0 0 8px rgba(245,158,11,0.7)' }}
              />
            </div>
            <div
              className="relative z-10 w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center text-white border border-white/35 shadow-[0_10px_22px_-6px_rgba(139,92,246,0.55)]"
              style={{
                background: streakCount > 0
                  ? 'linear-gradient(135deg, #F59E0B 0%, #EC4899 55%, #7C3AED 100%)'
                  : brandGrad
              }}
            >
              <Flame size={20} strokeWidth={2.4} className="text-white" />
              <span className="text-[9.5px] font-black font-mono leading-none mt-0.5">{streakCount}/7</span>
            </div>
          </div>
        </div>

        {/* ===================================================================
            2. SINGLE-LINE CONNECTED 7-DAY STREAK PATH (Day 1 -> Day 7 in ONE LINE!)
           =================================================================== */}
        <div className="relative z-10 mt-6 px-0.5">
          <div className="relative flex items-center justify-between">
            {/* Base Connecting Track */}
            <div className={`absolute left-4 right-4 top-1/2 -translate-y-1/2 h-[3px] rounded-full ${
              darkMode ? 'bg-white/[0.09]' : 'bg-violet-100'
            }`} />
            {/* Active Glowing Progress Track */}
            <div
              className="absolute left-4 top-1/2 -translate-y-1/2 h-[3px] rounded-full transition-all duration-700"
              style={{
                width: `calc((100% - 32px) * ${trailPct / 100})`,
                background: 'linear-gradient(90deg, #7C3AED 0%, #9333EA 52%, #EC4899 100%)',
                boxShadow: '0 0 10px rgba(217, 70, 239, 0.45)'
              }}
            />

            {days.map((item) => {
              const isClaimed = item.status === 'claimed';
              const isAvail = item.status === 'available';
              const isRebuild = item.status === 'rebuild';
              const isJackpot = item.day === 7;

              return (
                <div key={item.day} className="relative z-10 flex flex-col items-center">
                  <div
                    style={
                      isClaimed
                        ? { background: 'linear-gradient(135deg, #EC4899 0%, #D946EF 50%, #9333EA 100%)' }
                        : isAvail
                          ? { background: 'linear-gradient(135deg, #6366F1 0%, #7C3AED 55%, #D946EF 100%)' }
                          : isJackpot
                            ? (darkMode
                                ? { background: 'linear-gradient(135deg, rgba(245,158,11,0.22), rgba(217,70,239,0.25))' }
                                : { background: 'linear-gradient(135deg, #FEF3C7, #FAE8FF)' })
                            : undefined
                    }
                    className={`w-[36px] h-[36px] rounded-full flex items-center justify-center transition-all duration-500 ${
                      isClaimed
                        ? 'text-white shadow-[0_6px_14px_rgba(217,70,239,0.42)] border-2 border-white dark:border-[#070B14]'
                        : isAvail
                          ? 'tp-db-pulse text-white shadow-[0_8px_18px_rgba(124,58,237,0.5)] border-2 border-white dark:border-[#070B14] scale-110'
                          : isRebuild
                            ? 'bg-amber-500/20 border-2 border-amber-400 text-amber-400 scale-105'
                            : isJackpot
                              ? (darkMode
                                  ? 'border-[1.5px] border-amber-400/55 text-amber-300'
                                  : 'border-[1.5px] border-amber-300 text-amber-600 shadow-2xs')
                              : (darkMode
                                  ? 'bg-[#0D1322] border-[1.5px] border-white/12 text-slate-300'
                                  : 'bg-white border-[1.5px] border-violet-200/80 text-slate-500 shadow-2xs')
                    }`}
                  >
                    {isClaimed ? (
                      <Check size={14} strokeWidth={3} />
                    ) : isJackpot ? (
                      <Crown size={15} strokeWidth={2.3} />
                    ) : isAvail ? (
                      <Sparkles size={14} strokeWidth={2.4} />
                    ) : isRebuild ? (
                      <RotateCcw size={13} />
                    ) : (
                      <span className="text-[11px] font-black font-mono">{item.day}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Crisp Single-Line Labels (D1..D7 + Reward Amount Underneath) */}
          <div className="flex items-start justify-between mt-2">
            {days.map((item) => {
              const isClaimed = item.status === 'claimed';
              const isAvail = item.status === 'available';
              const isJackpot = item.day === 7;
              const isClaimedEarlier = item.status === 'claimed_earlier';
              const amtShort = Number(item.rewardBdt || 0) >= 1
                ? `৳${Number(item.rewardBdt).toFixed(Number(item.rewardBdt) % 1 === 0 ? 0 : 2)}`
                : `৳${Number(item.rewardBdt).toFixed(2).replace(/^0/, '')}`;

              return (
                <div key={item.day} className="w-[36px] flex flex-col items-center text-center">
                  <span className={`text-[9px] font-extrabold uppercase leading-none ${
                    isAvail
                      ? (darkMode ? 'text-violet-300' : 'text-[#6D28D9]')
                      : isClaimed
                        ? (darkMode ? 'text-fuchsia-300' : 'text-fuchsia-600')
                        : isJackpot
                          ? 'text-amber-400'
                          : (darkMode ? 'text-slate-500' : 'text-slate-400')
                  }`}>
                    D{item.day}
                  </span>
                  <span className={`text-[9.5px] font-black font-mono mt-1 leading-none ${
                    isClaimed || isClaimedEarlier
                      ? 'text-slate-500 line-through opacity-65'
                      : isJackpot
                        ? (darkMode ? 'text-amber-300' : 'text-amber-600')
                        : isAvail
                          ? (darkMode ? 'text-white' : 'text-[#1E1B4B]')
                          : (darkMode ? 'text-slate-300' : 'text-slate-600')
                  }`}>
                    {amtShort}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            3. SIGNATURE TRUSTPAY FULL-PILL CLAIM / COUNTDOWN CTA
           =================================================================== */}
        <div className="relative z-10 mt-5">
          {!statusData.enabled ? (
            <div className={`h-[52px] rounded-full flex items-center justify-center gap-2 text-[12.5px] font-black ${
              darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-200 text-slate-500'
            }`}>
              <Lock size={15} />
              <span>{lang === 'bn' ? 'ডেইলি বোনাস সাময়িকভাবে বন্ধ' : 'Daily Bonus Temporarily Paused'}</span>
            </div>
          ) : statusData.canClaimToday ? (
            <div className="relative">
              <ButtonSnowCap variant="pill" />
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                style={{
                  background: brandGrad,
                  boxShadow: darkMode
                    ? '0 14px 28px -8px rgba(139, 92, 246, 0.58), inset 0 1px 0 rgba(255,255,255,0.42)'
                    : '0 14px 26px -8px rgba(124, 58, 237, 0.45), inset 0 1px 0 rgba(255,255,255,0.55)'
                }}
                className="group relative overflow-hidden w-full h-[52px] px-2.5 rounded-full text-white flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                  {claiming ? <Loader2 size={16} className="animate-spin text-white" /> : <Flame size={17} strokeWidth={2.3} className="text-white" />}
                </span>
                <span className="relative z-10 flex-1 text-center text-[13px] font-black tracking-wide whitespace-nowrap">
                  {claiming
                    ? (lang === 'bn' ? 'ক্লেইম হচ্ছে...' : 'Claiming...')
                    : statusData.alreadyRewardedTodaySlot
                      ? (lang === 'bn' ? `দিন ${statusData.nextDay} চেক-ইন (রিবিল্ড)` : `Check In Day ${statusData.nextDay} (Rebuild)`)
                      : (lang === 'bn' ? `দিন ${statusData.nextDay} বোনাস (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})` : `Claim Day ${statusData.nextDay} (+৳${Number(statusData.todayRewardBdt || 0).toFixed(2)})`)}
                </span>
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight size={15} strokeWidth={2.6} />
                </span>
              </button>
            </div>
          ) : (
            <div className="relative">
              <ButtonSnowCap variant="pill" />
              <div
                style={{
                  background: brandGrad,
                  boxShadow: darkMode
                    ? '0 14px 28px -8px rgba(139, 92, 246, 0.48), inset 0 1px 0 rgba(255,255,255,0.38)'
                    : '0 14px 26px -8px rgba(124, 58, 237, 0.38), inset 0 1px 0 rgba(255,255,255,0.5)'
                }}
                className="relative overflow-hidden w-full h-[52px] px-2.5 rounded-full text-white flex items-center justify-between gap-2 select-none"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-full" />
                <span className="relative z-10 w-9 h-9 rounded-full bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                  <Clock size={16} className="text-white" />
                </span>
                <span className="relative z-10 text-[13px] font-black tracking-tight text-white truncate">
                  {statusData.weekCompleted
                    ? (lang === 'bn' ? 'সাপ্তাহিক বোনাস সম্পন্ন!' : 'Weekly Bonus Done!')
                    : (lang === 'bn' ? 'আজকের চেক-ইন সম্পন্ন' : 'Checked In Today')}
                </span>
                <span className="relative z-10 px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 font-mono text-[12px] font-black tracking-[0.05em] tabular-nums text-white shrink-0">
                  {formatHMS(nextDaySec)}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Streak Broken / Success / Error Inline Feedback (No Heavy Stack) */}
      {statusData.streakBroken && !statusData.claimedToday && (
        <div className={`px-3.5 py-2.5 rounded-2xl border text-[11px] font-bold flex items-start gap-2 ${
          darkMode ? 'bg-amber-500/12 border-amber-400/25 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          <RotateCcw size={13.5} className="shrink-0 mt-0.5 text-amber-500" />
          <span className="leading-snug">
            {lang === 'bn'
              ? 'একদিন মিস করায় স্ট্রিক Day 1-এ রিসেট হয়েছে। এই সপ্তাহে আগে নেওয়া দিনের বোনাস দ্বিতীয়বার পাওয়া যাবে না।'
              : 'Missed a day — streak reset to Day 1. Days already claimed this week won’t pay twice.'}
          </span>
        </div>
      )}

      {claimNotice && (
        <div className={`px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-center gap-2 animate-in fade-in duration-150 ${
          claimNotice.type === 'success'
            ? (darkMode ? 'bg-emerald-500/14 border-emerald-400/30 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800')
            : (darkMode ? 'bg-violet-500/14 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
        }`}>
          <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
          <span className="leading-snug">{claimNotice.text}</span>
        </div>
      )}

      {claimError && (
        <div className={`px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-center gap-2 ${
          darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}>
          <AlertCircle size={15} className="shrink-0" />
          <span>{claimError}</span>
        </div>
      )}

      {/* =====================================================================
          4. SINGLE CLEAN AIRY SUMMARY SHEET (Hairline Dividers — ZERO Nested Boxes!)
         ===================================================================== */}
      <div className={`rounded-[26px] border divide-y overflow-hidden ${
        darkMode
          ? 'bg-[#0D1322]/92 border-white/[0.07] divide-white/[0.06]'
          : 'bg-white/95 border-violet-100/90 divide-violet-100/70 shadow-[0_12px_28px_-14px_rgba(109,40,217,0.14)]'
      }`}>
        {/* Row 1: Day 7 Grand Jackpot */}
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-600'
            }`}>
              <Crown size={17} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <p className={`text-[12.5px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'দিন ৭ মেগা জ্যাকপট' : 'Day 7 Grand Jackpot'}
              </p>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {daysLeftForJackpot === 0
                  ? (lang === 'bn' ? 'আনলক সম্পন্ন!' : 'Jackpot unlocked!')
                  : (lang === 'bn' ? `আর মাত্র ${daysLeftForJackpot} দিন বাকি` : `${daysLeftForJackpot} more day${daysLeftForJackpot > 1 ? 's' : ''} to unlock`)}
              </p>
            </div>
          </div>
          <span className="font-mono font-black text-[14.5px] text-amber-400 shrink-0">
            +৳{day7Reward.toFixed(2)}
          </span>
        </div>

        {/* Row 2: Next Milestone */}
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-[#6D28D9]'
            }`}>
              <Gift size={16.5} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <p className={`text-[12.5px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {statusData.claimedToday
                  ? (lang === 'bn' ? `আগামীকাল (দিন ${nextUpcomingDay})` : `Tomorrow (Day ${nextUpcomingDay})`)
                  : (lang === 'bn' ? `আজকের বোনাস (দিন ${nextUpcomingDay})` : `Today's Reward (Day ${nextUpcomingDay})`)}
              </p>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'প্রতিদিন লগইন করলেই ইনস্ট্যান্ট বোনাস' : 'Instant BDT straight to wallet'}
              </p>
            </div>
          </div>
          <span className={`font-mono font-black text-[13.5px] shrink-0 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
            +৳{nextUpcomingAmt.toFixed(2)}
          </span>
        </div>

        {/* Row 3: Personal Record */}
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-fuchsia-500/15 text-fuchsia-300' : 'bg-fuchsia-50 text-fuchsia-600'
            }`}>
              <Trophy size={16.5} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <p className={`text-[12.5px] font-black leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'সর্বোচ্চ স্ট্রিক ও মোট আয়' : 'Best Streak & Total Earned'}
              </p>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? `সর্বমোট আয় ৳${Number(statusData.totalEarnedBdt || 0).toFixed(2)}` : `Lifetime earned ৳${Number(statusData.totalEarnedBdt || 0).toFixed(2)}`}
              </p>
            </div>
          </div>
          <span className={`font-mono font-black text-[13.5px] shrink-0 ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
            {statusData.longestStreak || 0} {lang === 'bn' ? 'দিন' : 'Days'}
          </span>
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
