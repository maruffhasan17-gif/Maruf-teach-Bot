import React, { useState, useEffect, useMemo } from 'react';
import { Lock, Send, Sparkles, CalendarClock, ShieldCheck } from 'lucide-react';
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

function CountdownRing({ value, max, label, colorFrom, colorTo, pulseKey, isDark }) {
  const radius = 27;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, Math.max(0, value / Math.max(1, max)));
  const dashOffset = circumference * (1 - ratio);
  const gradId = `tpRing_${label}`;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative w-[68px] h-[68px] flex items-center justify-center rounded-2xl border transition-colors ${
          isDark
            ? 'bg-slate-900/90 border-white/10 shadow-[0_10px_24px_rgba(0,0,0,0.45)]'
            : 'bg-white border-indigo-100/90 shadow-[0_8px_20px_-6px_rgba(79,70,229,0.16),inset_0_1px_0_rgba(255,255,255,0.95)]'
        }`}
      >
        <svg className="w-[60px] h-[60px] -rotate-90" viewBox="0 0 64 64">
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
            stroke={isDark ? 'rgba(255,255,255,0.09)' : 'rgba(79,70,229,0.1)'}
            strokeWidth="3.6"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>

        <span
          key={pulseKey}
          className={`tp-digit-pop absolute text-[20px] font-black tabular-nums tracking-tight ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {pad2(value)}
        </span>
      </div>
      <span
        className={`mt-1.5 text-[9.5px] font-extrabold tracking-[0.14em] uppercase ${
          isDark ? 'text-slate-400' : 'text-slate-500'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export default function TrustPayClosedPopup() {
  const targetMs = useMemo(() => getTargetTimestampMs(), []);
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(targetMs));
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(getTimeLeft(targetMs));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetMs]);

  // Sync live with TrustPay's Light / Dark mode toggle
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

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
        background: isDark ? 'rgba(7, 11, 22, 0.80)' : 'rgba(241, 245, 249, 0.76)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)'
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
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.65; }
          50% { transform: translate(10px, -12px) scale(1.1); opacity: 0.9; }
        }
        @keyframes tpCardEnter {
          0% { opacity: 0; transform: scale(0.9) translateY(18px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes tpDigitPop {
          0% { opacity: 0.35; transform: translateY(-5px) scale(0.84); }
          60% { opacity: 1; transform: translateY(1px) scale(1.07); }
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
        .tp-card-enter { animation: tpCardEnter 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .tp-digit-pop { animation: tpDigitPop 0.32s cubic-bezier(0.22, 1, 0.36, 1); }
        .tp-btn-shine { animation: tpBtnShine 2.8s ease-in-out infinite; }
        .tp-bar-flow {
          background-size: 200% 100%;
          animation: tpBarFlow 2.6s linear infinite;
        }
      `}</style>

      {/* Soft Ambient Pastel / Neon Aurora Blobs */}
      <div
        className="tp-aurora pointer-events-none absolute -top-16 -left-12 w-64 h-64 rounded-full blur-3xl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(99,102,241,0.38), transparent 70%)'
            : 'radial-gradient(circle, rgba(99,102,241,0.22), transparent 70%)'
        }}
      />
      <div
        className="tp-aurora pointer-events-none absolute -bottom-20 -right-12 w-72 h-72 rounded-full blur-3xl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(16,185,129,0.30), transparent 70%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.20), transparent 70%)',
          animationDelay: '2.2s'
        }}
      />

      {/* CLEAN LIGHT / AUTO-DARK EXECUTIVE POPUP CARD */}
      <div
        className="tp-card-enter relative w-full max-w-[376px] rounded-[30px] p-6 text-center overflow-hidden"
        style={
          isDark
            ? {
                background: 'linear-gradient(165deg, rgba(15, 23, 42, 0.96) 0%, rgba(10, 15, 30, 0.98) 100%)',
                border: '1.5px solid rgba(129, 140, 248, 0.28)',
                boxShadow: '0 26px 60px -12px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
              }
            : {
                background: 'linear-gradient(175deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 255, 0.97) 100%)',
                border: '1.5px solid rgba(99, 102, 241, 0.16)',
                boxShadow:
                  '0 24px 56px -12px rgba(15, 23, 42, 0.16), 0 8px 24px -8px rgba(79, 70, 229, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)'
              }
        }
      >
        {/* Top Shimmering Accent Strip */}
        <div
          className="tp-bar-flow absolute top-0 inset-x-0 h-[3.5px]"
          style={{ backgroundImage: 'linear-gradient(90deg, #4F46E5, #10B981, #2563EB, #8B5CF6, #4F46E5)' }}
        />

        {/* ANIMATED ORBITAL LOGO & LOCK EMBLEM */}
        <div className="relative mx-auto w-[102px] h-[102px] flex items-center justify-center mt-1 mb-4">
          <div
            className="tp-orbit-cw absolute inset-0 rounded-full"
            style={{ border: isDark ? '1.5px dashed rgba(99, 102, 241, 0.5)' : '1.5px dashed rgba(79, 70, 229, 0.35)' }}
          />
          <div
            className="tp-orbit-ccw absolute inset-2.5 rounded-full p-[2px]"
            style={{
              background: 'conic-gradient(from 0deg, #10B981, #4F46E5, transparent 48%, #2563EB, #10B981)'
            }}
          >
            <div className={`w-full h-full rounded-full ${isDark ? 'bg-slate-950' : 'bg-white'}`} />
          </div>
          <div
            className={`relative z-10 w-[62px] h-[62px] rounded-2xl border flex items-center justify-center ${
              isDark
                ? 'bg-slate-900 border-white/15 shadow-[0_6px_20px_rgba(99,102,241,0.35)]'
                : 'bg-gradient-to-br from-indigo-50 to-white border-indigo-100 shadow-[0_8px_20px_rgba(79,70,229,0.16)]'
            }`}
          >
            <img src={brandLogo} alt="TrustPay" className="w-11 h-11 object-contain" />
          </div>
          <div
            className={`absolute -bottom-0.5 right-2 z-20 w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-orange-500 border-2 flex items-center justify-center shadow-md ${
              isDark ? 'border-slate-950' : 'border-white'
            }`}
          >
            <Lock size={14} className="text-white" strokeWidth={2.6} />
          </div>
        </div>

        {/* LIVE CLOSED STATUS PILL */}
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-[10.5px] font-black tracking-[0.13em] uppercase mb-3 ${
            isDark
              ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
              : 'bg-rose-50 border-rose-200 text-rose-600'
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
          </span>
          <span>Service Temporarily Closed</span>
        </div>

        {/* TITLE & MESSAGE */}
        <h2 className={`text-[23px] font-black tracking-tight leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
          TrustPay is Now Closed
        </h2>
        <p className={`text-[12.5px] font-medium mt-2 leading-relaxed px-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          আমাদের সিস্টেম আপগ্রেডের কারণে TrustPay এখন সাময়িকভাবে বন্ধ আছে। আগামী{' '}
          <strong className={isDark ? 'text-emerald-400' : 'text-indigo-600'}>৭ তারিখে</strong> আবার সম্পূর্ণভাবে চালু হবে!
        </p>

        {/* REOPEN DATE CHIP */}
        <div
          className={`inline-flex items-center gap-1.5 mt-3.5 px-3.5 py-1.5 rounded-xl border text-[11.5px] font-bold ${
            isDark
              ? 'bg-indigo-500/15 border-indigo-400/30 text-indigo-200'
              : 'bg-indigo-50 border-indigo-100 text-indigo-700'
          }`}
        >
          <CalendarClock size={14} className={isDark ? 'text-emerald-400' : 'text-indigo-600'} />
          <span>Reopening on 7th · 12:00 AM (BD Time)</span>
        </div>

        {/* UNIQUE ANIMATED 4-RING LIVE COUNTDOWN */}
        <div className={`mt-5 pt-4 border-t ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
          <div className="flex items-center justify-center gap-1.5 mb-3">
            <Sparkles size={13} className={isDark ? 'text-emerald-400' : 'text-indigo-600'} />
            <span
              className={`text-[10.5px] font-extrabold tracking-[0.16em] uppercase ${
                isDark ? 'text-indigo-300' : 'text-indigo-600'
              }`}
            >
              Reopening Countdown
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <CountdownRing
              value={timeLeft.days}
              max={7}
              label="Days"
              colorFrom="#10B981"
              colorTo="#06B6D4"
              pulseKey={`d-${timeLeft.days}`}
              isDark={isDark}
            />
            <CountdownRing
              value={timeLeft.hours}
              max={24}
              label="Hours"
              colorFrom="#2563EB"
              colorTo="#4F46E5"
              pulseKey={`h-${timeLeft.hours}`}
              isDark={isDark}
            />
            <CountdownRing
              value={timeLeft.minutes}
              max={60}
              label="Mins"
              colorFrom="#6366F1"
              colorTo="#9333EA"
              pulseKey={`m-${timeLeft.minutes}`}
              isDark={isDark}
            />
            <CountdownRing
              value={timeLeft.seconds}
              max={60}
              label="Secs"
              colorFrom="#10B981"
              colorTo="#2563EB"
              pulseKey={`s-${timeLeft.seconds}`}
              isDark={isDark}
            />
          </div>

          {/* Animated Liquid Progress Bar */}
          <div className={`mt-4 h-1.5 w-full rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-indigo-100/80'}`}>
            <div
              className="tp-bar-flow h-full rounded-full"
              style={{
                width: `${Math.max(10, Math.min(100, 100 - (timeLeft.diff / (7 * 86400 * 1000)) * 100))}%`,
                backgroundImage: 'linear-gradient(90deg, #4F46E5, #10B981, #2563EB, #4F46E5)'
              }}
            />
          </div>
        </div>

        {/* SUPPORT BUTTON -> DIRECT TELEGRAM INBOX (@DevByMaruf) */}
        <button
          type="button"
          onClick={openSupportInbox}
          className="relative overflow-hidden w-full mt-5 h-12 rounded-2xl font-extrabold text-[13.5px] text-white flex items-center justify-center gap-2 active:scale-95 transition cursor-pointer"
          style={{
            background: 'linear-gradient(95deg, #4F46E5 0%, #2563EB 55%, #0EA5E9 100%)',
            boxShadow: '0 10px 24px -6px rgba(79, 70, 229, 0.45), inset 0 1px 1px rgba(255,255,255,0.35)'
          }}
        >
          <span
            className="tp-btn-shine pointer-events-none absolute inset-y-0 w-16"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)' }}
          />
          <Send size={16} strokeWidth={2.4} className="relative z-10" />
          <span className="relative z-10">Support · @{SUPPORT_USERNAME}</span>
        </button>

        <p className={`mt-3 text-[11px] font-semibold flex items-center justify-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          <ShieldCheck size={13} className="text-emerald-500" />
          <span>আপনার সকল ব্যালেন্স ১০০% নিরাপদ আছে।</span>
        </p>
      </div>
    </div>
  );
}
