import React, { useState, useEffect, useMemo } from 'react';
import { Lock, Send, Sparkles, CalendarClock, ShieldAlert } from 'lucide-react';
import brandLogo from './assets/trustpaylogo.png';

const SUPPORT_USERNAME = 'DevByMaruf';
const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
const REOPEN_DAY = 7; // Reopens on the 7th at 12:00 AM Bangladesh Time (UTC+6)

function getTargetTimestampMs() {
  const now = new Date();
  const bstOffsetMs = 6 * 60 * 60 * 1000;
  const bstNow = new Date(now.getTime() + bstOffsetMs);
  const year = bstNow.getUTCFullYear();
  const month = bstNow.getUTCMonth();
  // 7th of current BST month, 00:00:00 BST -> UTC
  return Date.UTC(year, month, REOPEN_DAY, 0, 0, 0) - bstOffsetMs;
}

function getTimeLeft(targetMs) {
  const diff = Math.max(0, targetMs - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { diff, days, hours, minutes, seconds };
}

function pad2(n) {
  return String(Math.max(0, n)).padStart(2, '0');
}

function CountdownRing({ value, max, label, colorFrom, colorTo, pulseKey }) {
  const radius = 27;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, Math.max(0, value / Math.max(1, max)));
  const dashOffset = circumference * (1 - ratio);
  const gradId = `tpRing_${label}`;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[68px] h-[68px] flex items-center justify-center rounded-2xl bg-[#0B1226]/85 border border-white/[0.09] shadow-[0_10px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.1)]">
        <svg className="w-[62px] h-[62px] -rotate-90" viewBox="0 0 64 64">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colorFrom} />
              <stop offset="100%" stopColor={colorTo} />
            </linearGradient>
          </defs>
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="3.5"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>

        <span
          key={pulseKey}
          className="tp-digit-pop absolute text-[20px] font-black text-white tabular-nums tracking-tight drop-shadow-[0_0_10px_rgba(99,102,241,0.55)]"
        >
          {pad2(value)}
        </span>
      </div>
      <span className="mt-1.5 text-[9.5px] font-extrabold tracking-[0.14em] uppercase text-slate-400">
        {label}
      </span>
    </div>
  );
}

export default function TrustPayClosedPopup() {
  const targetMs = useMemo(() => getTargetTimestampMs(), []);
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(targetMs));

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(getTimeLeft(targetMs));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetMs]);

  // Automatically reopens once the 7th arrives!
  if (timeLeft.diff <= 0) return null;

  const openSupportInbox = () => {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium');
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(SUPPORT_URL);
        return;
      }
    } catch (_) {}
    window.open(SUPPORT_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-4 overflow-hidden select-none"
      style={{
        background: 'rgba(4, 8, 20, 0.84)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)'
      }}
    >
      <style>{`
        @keyframes tpOrbitCW {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes tpOrbitCCW {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes tpAuroraFloat {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.55; }
          50% { transform: translate(12px, -14px) scale(1.12); opacity: 0.85; }
        }
        @keyframes tpCardEnter {
          0% { opacity: 0; transform: scale(0.88) translateY(20px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes tpDigitPop {
          0% { opacity: 0.35; transform: translateY(-6px) scale(0.82); }
          60% { opacity: 1; transform: translateY(1px) scale(1.08); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes tpBtnShine {
          0% { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(260%) skewX(-22deg); }
        }
        @keyframes tpBarFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        .tp-orbit-cw { animation: tpOrbitCW 14s linear infinite; }
        .tp-orbit-ccw { animation: tpOrbitCCW 10s linear infinite; }
        .tp-aurora { animation: tpAuroraFloat 6s ease-in-out infinite; }
        .tp-card-enter { animation: tpCardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-digit-pop { animation: tpDigitPop 0.34s cubic-bezier(0.22, 1, 0.36, 1); }
        .tp-btn-shine { animation: tpBtnShine 2.8s ease-in-out infinite; }
        .tp-bar-flow {
          background-size: 200% 100%;
          animation: tpBarFlow 2.6s linear infinite;
        }
      `}</style>

      {/* Ambient Cosmic Aurora Blobs */}
      <div
        className="tp-aurora pointer-events-none absolute -top-16 -left-12 w-64 h-64 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.42), transparent 70%)' }}
      />
      <div
        className="tp-aurora pointer-events-none absolute -bottom-20 -right-12 w-72 h-72 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.34), transparent 70%)', animationDelay: '2.2s' }}
      />

      {/* LUXURY FROSTED POPUP CARD */}
      <div
        className="tp-card-enter relative w-full max-w-[375px] rounded-[30px] p-6 text-center overflow-hidden"
        style={{
          background: 'linear-gradient(165deg, rgba(15, 24, 52, 0.96) 0%, rgba(7, 12, 28, 0.98) 100%)',
          border: '1.5px solid rgba(129, 140, 248, 0.32)',
          boxShadow: '0 28px 64px -12px rgba(0, 0, 0, 0.82), 0 0 42px -12px rgba(99, 102, 241, 0.42), inset 0 1px 1px rgba(255, 255, 255, 0.14)'
        }}
      >
        {/* Subtle Top Luminous Strip */}
        <div
          className="tp-bar-flow absolute top-0 inset-x-0 h-[3px]"
          style={{ backgroundImage: 'linear-gradient(90deg, #6366F1, #00F59B, #38BDF8, #A855F7, #6366F1)' }}
        />

        {/* ANIMATED ORBITAL LOGO & LOCK EMBLEM */}
        <div className="relative mx-auto w-[104px] h-[104px] flex items-center justify-center mt-1 mb-4">
          {/* Outer Spinning Dashed Halo */}
          <div
            className="tp-orbit-cw absolute inset-0 rounded-full"
            style={{ border: '1.5px dashed rgba(56, 189, 248, 0.45)' }}
          />
          {/* Inner Counter-Spinning Gradient Ring */}
          <div
            className="tp-orbit-ccw absolute inset-2.5 rounded-full p-[2px]"
            style={{
              background: 'conic-gradient(from 0deg, #00F59B, #6366F1, transparent 48%, #38BDF8, #00F59B)'
            }}
          >
            <div className="w-full h-full rounded-full bg-[#091126]" />
          </div>
          {/* Center TrustPay Logo */}
          <div className="relative z-10 w-[62px] h-[62px] rounded-2xl bg-slate-900/90 border border-white/15 flex items-center justify-center shadow-[0_0_24px_rgba(99,102,241,0.45)]">
            <img src={brandLogo} alt="TrustPay" className="w-11 h-11 object-contain" />
          </div>
          {/* Floating Pulsing Lock Badge */}
          <div className="absolute -bottom-0.5 right-2 z-20 w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 border-2 border-[#081024] flex items-center justify-center shadow-lg">
            <Lock size={14} className="text-white" strokeWidth={2.6} />
          </div>
        </div>

        {/* LIVE CLOSED STATUS PILL */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-500/15 border border-rose-400/35 text-[10.5px] font-black tracking-[0.14em] uppercase text-rose-300 mb-3">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
          </span>
          <span>Service Temporarily Closed</span>
        </div>

        {/* TITLE & MESSAGE */}
        <h2 className="text-[23px] font-black tracking-tight text-white leading-tight">
          TrustPay is Now Closed
        </h2>
        <p className="text-[12.5px] text-slate-300/90 font-medium mt-2 leading-relaxed px-1">
          আমাদের সিস্টেম আপগ্রেডের কারণে TrustPay এখন সাময়িকভাবে বন্ধ আছে। আগামী <strong className="text-[#00F59B]">৭ তারিখে</strong> আবার সম্পূর্ণভাবে চালু হবে!
        </p>

        {/* REOPEN DATE CHIP */}
        <div className="inline-flex items-center gap-1.5 mt-3.5 px-3.5 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-400/30 text-[11.5px] font-bold text-indigo-200">
          <CalendarClock size={14} className="text-[#00F59B]" />
          <span>Reopening on 7th · 12:00 AM (BD Time)</span>
        </div>

        {/* UNIQUE ANIMATED 4-RING LIVE COUNTDOWN */}
        <div className="mt-5 pt-4 border-t border-white/[0.08]">
          <div className="flex items-center justify-center gap-1.5 mb-3">
            <Sparkles size={13} className="text-[#00F59B]" />
            <span className="text-[10.5px] font-extrabold tracking-[0.16em] uppercase text-sky-300">
              Reopening Countdown
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <CountdownRing
              value={timeLeft.days}
              max={7}
              label="Days"
              colorFrom="#00F59B"
              colorTo="#06B6D4"
              pulseKey={`d-${timeLeft.days}`}
            />
            <CountdownRing
              value={timeLeft.hours}
              max={24}
              label="Hours"
              colorFrom="#38BDF8"
              colorTo="#6366F1"
              pulseKey={`h-${timeLeft.hours}`}
            />
            <CountdownRing
              value={timeLeft.minutes}
              max={60}
              label="Mins"
              colorFrom="#818CF8"
              colorTo="#C084FC"
              pulseKey={`m-${timeLeft.minutes}`}
            />
            <CountdownRing
              value={timeLeft.seconds}
              max={60}
              label="Secs"
              colorFrom="#00F59B"
              colorTo="#38BDF8"
              pulseKey={`s-${timeLeft.seconds}`}
            />
          </div>

          {/* Animated Liquid Progress Bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="tp-bar-flow h-full rounded-full"
              style={{
                width: `${Math.max(8, Math.min(100, 100 - (timeLeft.diff / (7 * 86400 * 1000)) * 100))}%`,
                backgroundImage: 'linear-gradient(90deg, #00F59B, #38BDF8, #818CF8, #00F59B)'
              }}
            />
          </div>
        </div>

        {/* SUPPORT BUTTON -> DIRECT TELEGRAM INBOX (@DevByMaruf) */}
        <button
          type="button"
          onClick={openSupportInbox}
          className="relative overflow-hidden w-full mt-5 h-12 rounded-2xl font-black text-[13.5px] text-[#03131A] flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
          style={{
            background: 'linear-gradient(95deg, #00F59B 0%, #38BDF8 52%, #6366F1 100%)',
            boxShadow: '0 12px 28px -8px rgba(0, 245, 155, 0.55), inset 0 1px 1px rgba(255,255,255,0.5)'
          }}
        >
          <span
            className="tp-btn-shine pointer-events-none absolute inset-y-0 w-16"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)' }}
          />
          <Send size={16} strokeWidth={2.5} className="relative z-10" />
          <span className="relative z-10">Support · @{SUPPORT_USERNAME}</span>
        </button>

        <p className="mt-3 text-[10.5px] text-slate-400 flex items-center justify-center gap-1">
          <ShieldAlert size={12} className="text-emerald-400" />
          <span>আপনার সকল ব্যালেন্স ১০০% নিরাপদ আছে।</span>
        </p>
      </div>
    </div>
  );
}
