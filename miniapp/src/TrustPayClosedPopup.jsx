import React, { useState, useEffect, useMemo } from 'react';
import { Send, ShieldCheck, ArrowUpRight, Sparkles, Clock } from 'lucide-react';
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

/**
 * Unique 3D Mechanical Split-Flap Chronograph Tile
 * Plays a crisp 3D perspective flip whenever the digit changes!
 */
function SplitFlapTile({ value, label, accent, isDark }) {
  const formatted = pad2(value);
  return (
    <div className="flex flex-col items-center flex-1 min-w-0">
      <div
        className="relative w-full aspect-[1/1.08] max-w-[82px] rounded-[20px] flex items-center justify-center overflow-hidden"
        style={{
          perspective: '420px',
          background: isDark
            ? 'linear-gradient(180deg, #172038 0%, #10172B 49.5%, #0C1224 50.5%, #131C33 100%)'
            : 'linear-gradient(180deg, #FFFFFF 0%, #F7F9FF 49.5%, #EEF2FF 50.5%, #FFFFFF 100%)',
          border: isDark
            ? '1px solid rgba(148, 163, 184, 0.16)'
            : '1px solid rgba(99, 102, 241, 0.16)',
          boxShadow: isDark
            ? '0 14px 28px -10px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.08)'
            : '0 14px 28px -10px rgba(79, 70, 229, 0.16), 0 2px 6px rgba(15, 23, 42, 0.04), inset 0 1px 0 #FFFFFF'
        }}
      >
        {/* Top subtle glass reflection */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
          style={{
            background: isDark
              ? 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 100%)'
              : 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.1) 100%)'
          }}
        />

        {/* Flipping Digit */}
        <span
          key={formatted}
          className="tp-flap-tick relative z-10 text-[30px] sm:text-[34px] font-black tabular-nums tracking-tight leading-none"
          style={{
            backgroundImage: accent,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}
        >
          {formatted}
        </span>

        {/* Mechanical Split-Flap Center Seam & Hinge Pins */}
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] z-20"
          style={{
            background: isDark ? 'rgba(2, 6, 23, 0.72)' : 'rgba(99, 102, 241, 0.14)'
          }}
        />
        <span
          className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 w-1 h-2.5 rounded-full z-20"
          style={{ background: isDark ? 'rgba(148,163,184,0.28)' : 'rgba(99,102,241,0.22)' }}
        />
        <span
          className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 w-1 h-2.5 rounded-full z-20"
          style={{ background: isDark ? 'rgba(148,163,184,0.28)' : 'rgba(99,102,241,0.22)' }}
        />
      </div>

      <span
        className={`mt-2 text-[10px] font-extrabold tracking-[0.18em] uppercase ${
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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  if (timeLeft.diff <= 0) return null;

  const progressPct = Math.max(12, Math.min(98, 100 - (timeLeft.diff / (7 * 86400 * 1000)) * 100));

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
      className="fixed inset-0 z-[999999] flex flex-col justify-between overflow-y-auto overflow-x-hidden select-none"
      style={{
        height: '100dvh',
        background: isDark
          ? 'radial-gradient(ellipse 90% 50% at 50% -10%, rgba(99,102,241,0.28) 0%, transparent 65%), radial-gradient(ellipse 75% 45% at 85% 95%, rgba(16,185,129,0.18) 0%, transparent 65%), #070B16'
          : 'radial-gradient(ellipse 95% 48% at 50% -8%, rgba(99,102,241,0.17) 0%, transparent 68%), radial-gradient(ellipse 80% 45% at 90% 92%, rgba(14,165,233,0.14) 0%, transparent 65%), radial-gradient(ellipse 70% 40% at 8% 72%, rgba(16,185,129,0.10) 0%, transparent 65%), #F8FAFF'
      }}
    >
      <style>{`
        @keyframes tpLevitate {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-9px) rotate(1.5deg); }
        }
        @keyframes tpWaveDrift {
          0%, 100% { transform: translateX(0) scale(1); }
          50% { transform: translateX(16px) scale(1.06); }
        }
        @keyframes tpHaloPulse {
          0%, 100% { transform: scale(0.95); opacity: 0.45; }
          50% { transform: scale(1.12); opacity: 0.85; }
        }
        @keyframes tpFlapTick {
          0% { transform: rotateX(-68deg) scale(0.92); opacity: 0.3; }
          60% { transform: rotateX(10deg) scale(1.04); opacity: 1; }
          100% { transform: rotateX(0deg) scale(1); opacity: 1; }
        }
        @keyframes tpSparkFloat {
          0% { transform: translateY(14px) scale(0.6); opacity: 0; }
          40% { opacity: 0.95; }
          100% { transform: translateY(-28px) scale(1.1); opacity: 0; }
        }
        @keyframes tpBeamFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes tpShineSweep {
          0% { transform: translateX(-140%) skewX(-20deg); }
          100% { transform: translateX(280%) skewX(-20deg); }
        }
        @keyframes tpColonBlink {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.25; transform: scale(0.8); }
        }
        .tp-levitate { animation: tpLevitate 3.8s ease-in-out infinite; }
        .tp-wave { animation: tpWaveDrift 7s ease-in-out infinite; }
        .tp-halo { animation: tpHaloPulse 3.4s ease-in-out infinite; }
        .tp-flap-tick { animation: tpFlapTick 0.42s cubic-bezier(0.22, 1, 0.36, 1); transform-origin: center center; }
        .tp-spark-1 { animation: tpSparkFloat 2.8s ease-out infinite; }
        .tp-spark-2 { animation: tpSparkFloat 3.4s ease-out infinite 0.9s; }
        .tp-spark-3 { animation: tpSparkFloat 3.1s ease-out infinite 1.7s; }
        .tp-beam { background-size: 200% 100%; animation: tpBeamFlow 2.6s linear infinite; }
        .tp-shine { animation: tpShineSweep 3s ease-in-out infinite; }
        .tp-colon { animation: tpColonBlink 1s ease-in-out infinite; }
      `}</style>

      {/* Architectural Subtle Dot-Grid Pattern Across Full Page */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)'
            : 'radial-gradient(rgba(79, 70, 229, 0.11) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 42%, black 40%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 42%, black 40%, transparent 100%)'
        }}
      />

      {/* Ambient Floating Silk Orbs */}
      <div
        className="tp-wave pointer-events-none fixed -top-20 -right-16 w-72 h-72 rounded-full blur-3xl"
        style={{ background: isDark ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.14)' }}
      />
      <div
        className="tp-wave pointer-events-none fixed bottom-10 -left-20 w-72 h-72 rounded-full blur-3xl"
        style={{ background: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(14, 165, 233, 0.13)', animationDelay: '2.5s' }}
      />

      {/* ==================== TOP HEADER BAR (EDGE-TO-EDGE) ==================== */}
      <header className="relative z-10 w-full max-w-[460px] mx-auto px-5 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              isDark ? 'bg-slate-900/90 border-white/10' : 'bg-white border-indigo-100 shadow-sm'
            }`}
          >
            <img src={brandLogo} alt="TrustPay" className="w-6 h-6 object-contain" />
          </div>
          <span className={`text-[16px] font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            TrustPay
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10.5px] font-extrabold tracking-wider uppercase ${
            isDark
              ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
              : 'bg-white/90 border-rose-200/90 text-rose-600 shadow-sm'
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
          </span>
          <span>Closed · Opens 7th</span>
        </div>
      </header>

      {/* ==================== CENTER EDITORIAL HERO + UNIQUE 3D COUNTDOWN ==================== */}
      <main className="relative z-10 w-full max-w-[460px] mx-auto px-5 py-6 flex flex-col items-center text-center">
        {/* Unique Levitating Prismatic Sculpture (No Box!) */}
        <div className="relative w-36 h-36 flex items-center justify-center mb-4">
          {/* Concentric Soft Breathing Energy Ripples */}
          <div
            className="tp-halo absolute inset-0 rounded-full"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(99,102,241,0.32) 0%, transparent 72%)'
                : 'radial-gradient(circle, rgba(79,70,229,0.20) 0%, transparent 72%)'
            }}
          />
          <div
            className="absolute inset-3 rounded-full border"
            style={{ borderColor: isDark ? 'rgba(99,102,241,0.22)' : 'rgba(79,70,229,0.14)' }}
          />
          <div
            className="absolute inset-7 rounded-full border"
            style={{ borderColor: isDark ? 'rgba(16,185,129,0.24)' : 'rgba(14,165,233,0.18)' }}
          />

          {/* Floating Energy Sparks */}
          <span className="tp-spark-1 absolute left-6 bottom-8 w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_#6366F1]" />
          <span className="tp-spark-2 absolute right-7 bottom-10 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
          <span className="tp-spark-3 absolute right-12 top-8 w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38BDF8]" />

          {/* Levitating Crystal Glass Medallion */}
          <div
            className="tp-levitate relative z-10 w-[86px] h-[86px] rounded-[28px] p-[2px] flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #4F46E5 0%, #38BDF8 50%, #10B981 100%)',
              boxShadow: isDark
                ? '0 22px 44px -10px rgba(79, 70, 229, 0.55)'
                : '0 22px 44px -10px rgba(79, 70, 229, 0.34)'
            }}
          >
            <div
              className={`w-full h-full rounded-[26px] flex items-center justify-center ${
                isDark ? 'bg-slate-950' : 'bg-white'
              }`}
            >
              <img src={brandLogo} alt="TrustPay" className="w-14 h-14 object-contain" />
            </div>
          </div>

          {/* Ground Contact Shadow under Levitating Emblem */}
          <div
            className="absolute bottom-1 w-16 h-2.5 rounded-full blur-md"
            style={{ background: isDark ? 'rgba(0,0,0,0.65)' : 'rgba(79, 70, 229, 0.24)' }}
          />
        </div>

        {/* Bold Editorial Headline */}
        <h1 className={`text-[30px] sm:text-[34px] font-black tracking-tight leading-[1.12] ${isDark ? 'text-white' : 'text-slate-900'}`}>
          TrustPay is Now
          <span
            className="tp-beam block mt-0.5"
            style={{
              backgroundImage: 'linear-gradient(90deg, #4F46E5, #0EA5E9, #10B981, #4F46E5)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}
          >
            Temporarily Closed
          </span>
        </h1>

        <p className={`mt-3 text-[13.5px] font-medium leading-relaxed max-w-[330px] ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          সিস্টেম আপগ্রেডের জন্য TrustPay এখন সাময়িকভাবে বন্ধ আছে। আগামী{' '}
          <strong className={isDark ? 'text-emerald-400' : 'text-indigo-600'}>৭ তারিখ রাত ১২:০০ টায়</strong> আবার সম্পূর্ণভাবে চালু হবে।
        </p>

        {/* ==================== FULL-WIDTH 3D SPLIT-FLAP CHRONOGRAPH ==================== */}
        <div className="w-full mt-7">
          <div className="flex items-center justify-center gap-1.5 mb-3.5">
            <Sparkles size={13} className="text-indigo-500" />
            <span className={`text-[10.5px] font-extrabold tracking-[0.2em] uppercase ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>
              Reopening On 7th
            </span>
          </div>

          <div className="flex items-start justify-center gap-2 sm:gap-2.5">
            <SplitFlapTile
              value={timeLeft.days}
              label="Days"
              accent="linear-gradient(180deg, #4F46E5 0%, #2563EB 100%)"
              isDark={isDark}
            />
            <span className="tp-colon pt-5 text-xl font-black text-indigo-400">:</span>
            <SplitFlapTile
              value={timeLeft.hours}
              label="Hours"
              accent="linear-gradient(180deg, #2563EB 0%, #0EA5E9 100%)"
              isDark={isDark}
            />
            <span className="tp-colon pt-5 text-xl font-black text-sky-400">:</span>
            <SplitFlapTile
              value={timeLeft.minutes}
              label="Mins"
              accent="linear-gradient(180deg, #6366F1 0%, #9333EA 100%)"
              isDark={isDark}
            />
            <span className="tp-colon pt-5 text-xl font-black text-emerald-400">:</span>
            <SplitFlapTile
              value={timeLeft.seconds}
              label="Secs"
              accent="linear-gradient(180deg, #10B981 0%, #059669 100%)"
              isDark={isDark}
            />
          </div>

          {/* Live Reopening Timeline Track */}
          <div className="mt-6 px-1">
            <div className={`relative h-2 w-full rounded-full overflow-hidden ${isDark ? 'bg-slate-800/90' : 'bg-indigo-100/90'}`}>
              <div
                className="tp-beam h-full rounded-full transition-all duration-700"
                style={{
                  width: `${progressPct}%`,
                  backgroundImage: 'linear-gradient(90deg, #4F46E5, #0EA5E9, #10B981, #4F46E5)'
                }}
              />
            </div>
            <div className={`mt-2 flex items-center justify-between text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span className="inline-flex items-center gap-1">
                <Clock size={12} className="text-indigo-500" /> Upgrading System
              </span>
              <span className={isDark ? 'text-emerald-400' : 'text-indigo-600'}>
                7th · 12:00 AM BD Time
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== BOTTOM STICKY ACTION DOCK ==================== */}
      <footer className="relative z-10 w-full max-w-[460px] mx-auto px-5 pb-6 pt-2 space-y-3">
        <button
          type="button"
          onClick={openSupportInbox}
          className="relative overflow-hidden w-full h-[54px] rounded-[20px] font-extrabold text-[14.5px] text-white flex items-center justify-center gap-2.5 active:scale-[0.97] transition cursor-pointer"
          style={{
            background: 'linear-gradient(95deg, #4F46E5 0%, #2563EB 54%, #0EA5E9 100%)',
            boxShadow: '0 14px 30px -8px rgba(79, 70, 229, 0.5), inset 0 1px 1px rgba(255,255,255,0.4)'
          }}
        >
          <span
            className="tp-shine pointer-events-none absolute inset-y-0 w-20"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.38), transparent)' }}
          />
          <Send size={17} strokeWidth={2.4} className="relative z-10" />
          <span className="relative z-10">Contact Support (@{SUPPORT_USERNAME})</span>
          <ArrowUpRight size={17} strokeWidth={2.4} className="relative z-10 opacity-90" />
        </button>

        <div className={`flex items-center justify-center gap-1.5 text-[11.5px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
          <span>আপনার সকল ব্যালেন্স ও অ্যাকাউন্ট ১০০% নিরাপদ আছে।</span>
        </div>
      </footer>
    </div>
  );
}
