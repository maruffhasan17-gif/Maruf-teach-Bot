import React, { useState, useEffect, useMemo, useRef } from 'react';
import brandLogo from './assets/trustpaylogo.png';

const SUPPORT_USERNAME = 'DevByMaruf';
const SUPPORT_HANDLE = `@${SUPPORT_USERNAME}`;
const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
const REOPEN_DAY = 7; // 7th · 12:00 AM Bangladesh Time (UTC+6)
const TOTAL_UPGRADE_WINDOW_MS = 4 * 86400 * 1000; // 3rd -> 7th (4-day window for progress %)

function getTargetTimestampMs() {
  const now = new Date();
  const bstOffsetMs = 6 * 60 * 60 * 1000;
  const bstNow = new Date(now.getTime() + bstOffsetMs);
  const year = bstNow.getUTCFullYear();
  const month = bstNow.getUTCMonth();
  return Date.UTC(year, month, REOPEN_DAY, 0, 0, 0) - bstOffsetMs;
}

function pad(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function setArcAttr(el, radius, fraction) {
  if (!el) return;
  const c = 2 * Math.PI * radius;
  const clamped = Math.max(0.015, Math.min(1, fraction));
  el.setAttribute('stroke-dasharray', c.toFixed(2));
  el.setAttribute('stroke-dashoffset', (c * (1 - clamped)).toFixed(2));
}

export default function TrustPayClosedPopup() {
  const targetTimeMs = useMemo(() => getTargetTimestampMs(), []);
  const [closed, setClosed] = useState(() => targetTimeMs - Date.now() > 0);
  const [mode, setMode] = useState('chrono'); // 'chrono' | 'orbital'
  const [smoothSweep, setSmoothSweep] = useState(true);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Direct refs for buttery 60fps zero-re-render horological sweep animation
  const smoothSweepRef = useRef(smoothSweep);
  smoothSweepRef.current = smoothSweep;

  const handHourRef = useRef(null);
  const handMinRef = useRef(null);
  const handSecRef = useRef(null);
  const arcSecRef = useRef(null);
  const arcMinRef = useRef(null);
  const arcHourRef = useRef(null);
  const dialDayBadgeRef = useRef(null);

  const orbArcSecRef = useRef(null);
  const orbArcMinRef = useRef(null);
  const orbArcHourRef = useRef(null);
  const orbArcDayRef = useRef(null);
  const satSecRef = useRef(null);
  const satMinRef = useRef(null);
  const satHourRef = useRef(null);
  const satDayRef = useRef(null);
  const orbCenterTimeRef = useRef(null);
  const orbCenterDayRef = useRef(null);

  const valDaysRef = useRef(null);
  const valHoursRef = useRef(null);
  const valMinsRef = useRef(null);
  const valSecsRef = useRef(null);
  const upgradeBarRef = useRef(null);
  const upgradePctRef = useRef(null);
  const toastTimerRef = useRef(null);

  // Precompute 60 precision horological tick marks once
  const dialTicks = useMemo(() => {
    const tickColors = ['#2563eb', '#0ea5e9', '#7c3aed', '#10b981'];
    const items = [];
    for (let i = 0; i < 60; i++) {
      if (i % 15 === 0) continue; // Space reserved for 12, 3, 6, 9
      const angle = (i * 6) * (Math.PI / 180);
      const isMajor = i % 5 === 0;
      const rOuter = 136;
      const rInner = isMajor ? 124 : 130;
      items.push({
        i,
        x1: (150 + rOuter * Math.sin(angle)).toFixed(2),
        y1: (150 - rOuter * Math.cos(angle)).toFixed(2),
        x2: (150 + rInner * Math.sin(angle)).toFixed(2),
        y2: (150 - rInner * Math.cos(angle)).toFixed(2),
        stroke: isMajor ? tickColors[Math.floor(i / 15) % 4] : '#94a3b8',
        strokeWidth: isMajor ? '2.2' : '1.1',
        opacity: isMajor ? '0.78' : '0.42'
      });
    }
    return items;
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
  };

  // Load Hind Siliguri Bengali font gracefully
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('tp-hind-font')) {
      const link = document.createElement('link');
      link.id = 'tp-hind-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  // Live 60 FPS Horological Animation Loop
  useEffect(() => {
    if (!closed) return;
    let rafId = null;

    const tick = () => {
      const remMs = Math.max(0, targetTimeMs - Date.now());
      if (remMs <= 0) {
        setClosed(false);
        return;
      }

      const daysFloat = remMs / 86400000;
      const days = Math.floor(daysFloat);
      const hoursFloat = (remMs % 86400000) / 3600000;
      const hours = Math.floor(hoursFloat);
      const minsFloat = (remMs % 3600000) / 60000;
      const mins = Math.floor(minsFloat);
      const secsFloat = (remMs % 60000) / 1000;
      const secs = Math.floor(secsFloat);

      if (valDaysRef.current) valDaysRef.current.textContent = pad(days);
      if (valHoursRef.current) valHoursRef.current.textContent = pad(hours);
      if (valMinsRef.current) valMinsRef.current.textContent = pad(mins);
      if (valSecsRef.current) valSecsRef.current.textContent = pad(secs);
      if (dialDayBadgeRef.current) {
        dialDayBadgeRef.current.textContent = `${pad(days)}${days === 1 ? ' DAY' : ' DAYS'}`;
      }

      const isSweep = smoothSweepRef.current;
      const secVal = isSweep ? secsFloat : secs;
      const minVal = isSweep ? minsFloat : mins + secs / 60;
      const hourVal = hours + mins / 60;

      const secDeg = (secVal / 60) * 360;
      const minDeg = (minVal / 60) * 360;
      const hourDeg = ((hourVal % 12) / 12) * 360;

      handSecRef.current?.setAttribute('transform', `rotate(${secDeg.toFixed(2)} 150 150)`);
      handMinRef.current?.setAttribute('transform', `rotate(${minDeg.toFixed(2)} 150 150)`);
      handHourRef.current?.setAttribute('transform', `rotate(${hourDeg.toFixed(2)} 150 150)`);

      setArcAttr(arcSecRef.current, 106, secVal / 60);
      setArcAttr(arcMinRef.current, 93, minVal / 60);
      setArcAttr(arcHourRef.current, 81, hoursFloat / 24);

      setArcAttr(orbArcSecRef.current, 130, secVal / 60);
      setArcAttr(orbArcMinRef.current, 110, minVal / 60);
      setArcAttr(orbArcHourRef.current, 90, hoursFloat / 24);
      setArcAttr(orbArcDayRef.current, 70, Math.min(1, daysFloat / 4));

      satSecRef.current?.setAttribute('transform', `rotate(${secDeg.toFixed(2)} 150 150)`);
      satMinRef.current?.setAttribute('transform', `rotate(${minDeg.toFixed(2)} 150 150)`);
      satHourRef.current?.setAttribute('transform', `rotate(${((hoursFloat / 24) * 360).toFixed(2)} 150 150)`);
      satDayRef.current?.setAttribute('transform', `rotate(${(Math.min(1, daysFloat / 4) * 360).toFixed(2)} 150 150)`);

      if (orbCenterTimeRef.current) {
        orbCenterTimeRef.current.textContent = `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
      }
      if (orbCenterDayRef.current) {
        orbCenterDayRef.current.textContent = `+ ${pad(days)}${days === 1 ? ' DAY' : ' DAYS'}`;
      }

      const elapsedRatio = Math.max(0, Math.min(1, (TOTAL_UPGRADE_WINDOW_MS - remMs) / TOTAL_UPGRADE_WINDOW_MS));
      const visualPct = Math.min(99, Math.max(55, Math.round(55 + elapsedRatio * 44)));
      if (upgradeBarRef.current) upgradeBarRef.current.style.width = `${visualPct}%`;
      if (upgradePctRef.current) upgradePctRef.current.textContent = `${visualPct}%`;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [closed, targetTimeMs]);

  if (!closed) return null;

  const openTelegramSupport = () => {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium');
      if (window.Telegram?.WebApp?.openTelegramLink) {
        window.Telegram.WebApp.openTelegramLink(SUPPORT_URL);
        return;
      }
    } catch (_) {}
    window.open(SUPPORT_URL, '_blank', 'noopener,noreferrer');
  };

  const handleCopyHandle = () => {
    try {
      window.Telegram?.WebApp?.HapticFeedback?.selectionChanged?.();
    } catch (_) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(SUPPORT_HANDLE)
        .then(() => showToast(`Copied ${SUPPORT_HANDLE}`))
        .catch(() => showToast(`Telegram: ${SUPPORT_HANDLE}`));
    } else {
      showToast(`Telegram: ${SUPPORT_HANDLE}`);
    }
  };

  const toggleMotion = () => {
    try { window.Telegram?.WebApp?.HapticFeedback?.selectionChanged?.(); } catch (_) {}
    setSmoothSweep(prev => {
      const next = !prev;
      showToast(next ? 'Smooth Sweep hand enabled' : 'Quartz 1Hz tick enabled');
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-[999999] overflow-y-auto overflow-x-hidden flex items-start sm:items-center justify-center px-3.5 py-5 sm:py-8 select-none"
      style={{
        height: '100dvh',
        color: '#0f172a',
        backgroundColor: '#f6f9ff',
        backgroundImage: [
          'radial-gradient(circle at 12% 10%, rgba(124, 58, 237, 0.11) 0%, transparent 42%)',
          'radial-gradient(circle at 88% 14%, rgba(14, 165, 233, 0.12) 0%, transparent 44%)',
          'radial-gradient(circle at 85% 84%, rgba(16, 185, 129, 0.12) 0%, transparent 46%)',
          'radial-gradient(circle at 14% 82%, rgba(37, 99, 235, 0.10) 0%, transparent 45%)',
          'radial-gradient(rgba(99, 102, 241, 0.10) 1px, transparent 1px)'
        ].join(', '),
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 100% 100%, 22px 22px'
      }}
    >
      <style>{`
        .tp-bn { font-family: 'Hind Siliguri', 'Inter', system-ui, sans-serif; }
        .tp-grad-head {
          background: linear-gradient(95deg, #00b894 0%, #0ea5e9 48%, #4f46e5 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .tp-glass-card {
          background: rgba(255, 255, 255, 0.80);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          border: 1px solid rgba(255, 255, 255, 0.94);
          box-shadow:
            0 24px 60px -18px rgba(37, 99, 235, 0.13),
            0 8px 24px -8px rgba(124, 58, 237, 0.08),
            inset 0 1px 0 rgba(255, 255, 255, 0.95);
        }
        .tp-watch-shell {
          background: linear-gradient(145deg, #ffffff 0%, #f1f5ff 55%, #eefaf6 100%);
          box-shadow:
            20px 24px 52px rgba(37, 99, 235, 0.13),
            -14px -14px 36px rgba(255, 255, 255, 0.96),
            inset 0 2px 6px rgba(255, 255, 255, 1),
            inset 0 -3px 10px rgba(79, 70, 229, 0.07);
          border: 1.5px solid rgba(255, 255, 255, 0.95);
        }
        .tp-watch-well {
          background: radial-gradient(circle at 35% 28%, #ffffff 0%, #f8faff 68%, #eff5ff 100%);
          box-shadow:
            inset 6px 8px 18px rgba(37, 99, 235, 0.08),
            inset -6px -6px 16px rgba(255, 255, 255, 0.95);
        }
        @keyframes tpSlowSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes tpSoftPulse { 0%, 100% { transform: scale(1); opacity: 0.72; } 50% { transform: scale(1.05); opacity: 1; } }
        @keyframes tpShimmerBar { 0% { transform: translateX(-100%); } 100% { transform: translateX(220%); } }
        .tp-orbit-cw { animation: tpSlowSpin 18s linear infinite; }
        .tp-pulse-ring { animation: tpSoftPulse 3.2s ease-in-out infinite; }
        .tp-cta-btn {
          background: linear-gradient(102deg, #6366f1 0%, #3b82f6 48%, #0ea5e9 100%);
          box-shadow:
            0 14px 30px -8px rgba(37, 99, 235, 0.42),
            0 4px 12px -2px rgba(99, 102, 241, 0.28),
            inset 0 1px 1px rgba(255, 255, 255, 0.35);
          transition: transform 0.18s ease, box-shadow 0.2s ease;
        }
        .tp-cta-btn:active { transform: scale(0.98); }
        .tp-prog-fill {
          background: linear-gradient(90deg, #10b981 0%, #0ea5e9 52%, #6366f1 100%);
          position: relative;
          overflow: hidden;
        }
        .tp-prog-fill::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 45%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.45), transparent);
          animation: tpShimmerBar 2.4s ease-in-out infinite;
        }
        .tp-metric-chip {
          background: rgba(255, 255, 255, 0.90);
          border: 1px solid rgba(226, 232, 240, 0.85);
          box-shadow: 0 8px 20px -10px rgba(37, 99, 235, 0.14), inset 0 1px 0 #ffffff;
        }
      `}</style>

      {/* Main Mobile-First Ceramic Glass Container */}
      <main className="w-full max-w-[440px] tp-glass-card rounded-[34px] px-5 pt-5 pb-6 sm:px-7 sm:pt-7 sm:pb-7 relative overflow-hidden my-auto">
        {/* Subtle Top Ambient Glow */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-48 rounded-full opacity-45 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(124,58,237,0.22) 0%, rgba(14,165,233,0.16) 50%, rgba(16,185,129,0.12) 100%)'
          }}
        />

        {/* Top Brand Header + Live Status Badge */}
        <header className="relative flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="relative w-10 h-10 flex items-center justify-center">
              <svg className="absolute inset-0 w-full h-full tp-orbit-cw" viewBox="0 0 44 44" fill="none" aria-hidden="true">
                <circle cx="22" cy="22" r="20.5" stroke="url(#tpMiniRing)" strokeWidth="1.2" strokeDasharray="6 5" opacity="0.7" />
                <circle cx="22" cy="1.5" r="2" fill="#7c3aed" />
                <defs>
                  <linearGradient id="tpMiniRing" x1="0" y1="0" x2="44" y2="44">
                    <stop offset="0%" stopColor="#7c3aed" />
                    <stop offset="50%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
              </svg>
              <div
                className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shadow-sm relative z-10 overflow-hidden"
                style={{
                  border: '1.5px solid transparent',
                  backgroundImage: 'linear-gradient(#ffffff, #ffffff), linear-gradient(135deg, #6366f1, #0ea5e9, #10b981)',
                  backgroundOrigin: 'border-box',
                  backgroundClip: 'padding-box, border-box'
                }}
              >
                <img src={brandLogo} alt="TrustPay" className="w-5 h-5 object-contain" />
              </div>
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900 leading-none">TrustPay</div>
              <div className="text-[11px] font-medium text-slate-400 mt-0.5">v2.4 Core Upgrade</div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-indigo-100/90 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[11px] font-semibold tracking-wide text-indigo-600 uppercase">Upgrading</span>
          </div>
        </header>

        {/* Title & English Copy */}
        <section className="text-center relative z-10 mb-4">
          <h1 className="text-[24px] sm:text-[27px] font-extrabold tracking-tight text-slate-900 leading-[1.15]">
            TrustPay is Now
            <span className="block tp-grad-head mt-0.5">Temporarily Closed</span>
          </h1>
          <p className="text-[12.5px] sm:text-[13.5px] text-slate-500 leading-relaxed mt-2 max-w-[330px] mx-auto">
            We are upgrading our core system for faster &amp; smoother performance. TrustPay will fully reopen on the{' '}
            <span className="font-bold text-indigo-600">7th at 12:00 AM (BD Time)</span>.
          </p>
        </section>

        {/* Clock Style Switcher (Single-line Compact Mobile Fit) */}
        <div className="flex items-center justify-between gap-1.5 mb-3 relative z-10">
          <div className="inline-flex items-center p-0.5 rounded-full bg-slate-100/90 border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => setMode('chrono')}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                mode === 'chrono'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              <svg className="w-3 h-3 text-indigo-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              <span>Chrono</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('orbital')}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-all ${
                mode === 'orbital'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              <svg className="w-3 h-3 text-sky-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <circle cx="12" cy="12" r="8" strokeDasharray="4 3" />
                <circle cx="18" cy="6" r="1.5" fill="currentColor" />
              </svg>
              <span>Orbital</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleMotion}
            className="px-2.5 py-1 rounded-full bg-white/90 border border-slate-200/80 text-[10.5px] font-semibold text-slate-600 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${smoothSweep ? 'bg-emerald-500' : 'bg-violet-500'}`} />
            <span>{smoothSweep ? 'Sweep' : 'Quartz'}</span>
          </button>
        </div>

        {/* HERO HOROLOGICAL CLOCK-HAND COUNTDOWN */}
        <section className="relative flex flex-col items-center justify-center my-1 z-10">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.16em] text-indigo-600 uppercase mb-2.5 whitespace-nowrap">
            <svg className="w-3.5 h-3.5 text-indigo-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
            </svg>
            <span>Reopening on 7th</span>
          </div>

          {/* VIEW 1: PRECISION CHRONOGRAPH CLOCK HAND DIAL */}
          <div className={`${mode === 'chrono' ? 'flex' : 'hidden'} relative w-[240px] h-[240px] sm:w-[272px] sm:h-[272px] rounded-full tp-watch-shell p-3 items-center justify-center`}>
            <div
              className="pointer-events-none absolute -inset-2 rounded-full opacity-55 blur-xl tp-pulse-ring"
              style={{
                background: 'conic-gradient(from 0deg, rgba(16,185,129,0.22), rgba(14,165,233,0.22), rgba(37,99,235,0.22), rgba(124,58,237,0.22), rgba(16,185,129,0.22))'
              }}
            />
            <div className="relative w-full h-full rounded-full tp-watch-well flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 300 300" className="w-full h-full" role="img" aria-label="TrustPay Live Analog Countdown Clock">
                <defs>
                  <linearGradient id="tpSecArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                  <linearGradient id="tpMinArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#4f46e5" />
                  </linearGradient>
                  <linearGradient id="tpHourArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#2563eb" />
                  </linearGradient>
                  <linearGradient id="tpWaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="50%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                  <filter id="tpHandShadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#1e3a8a" floodOpacity="0.18" />
                  </filter>
                  <filter id="tpSecGlow" x="-40%" y="-40%" width="180%" height="180%">
                    <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#10b981" floodOpacity="0.45" />
                  </filter>
                </defs>

                {/* Guilloche texture rings */}
                <circle cx="150" cy="150" r="138" fill="none" stroke="rgba(99,102,241,0.08)" strokeWidth="1" />
                <circle cx="150" cy="150" r="98" fill="none" stroke="rgba(14,165,233,0.08)" strokeWidth="1" strokeDasharray="2 4" />
                <circle cx="150" cy="150" r="64" fill="none" stroke="rgba(16,185,129,0.09)" strokeWidth="1" />

                {/* 60 Precision Horological Tick Marks */}
                <g>
                  {dialTicks.map(t => (
                    <line
                      key={t.i}
                      x1={t.x1}
                      y1={t.y1}
                      x2={t.x2}
                      y2={t.y2}
                      stroke={t.stroke}
                      strokeWidth={t.strokeWidth}
                      opacity={t.opacity}
                      strokeLinecap="round"
                    />
                  ))}
                </g>

                {/* Cardinal Numerals */}
                <text x="150" y="27" textAnchor="middle" fill="#1e293b" fontSize="11.5" fontWeight="800" letterSpacing="0.06em">12</text>
                <text x="275" y="154" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700">3</text>
                <text x="150" y="281" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700">6</text>
                <text x="25" y="154" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="700">9</text>

                {/* Concentric Live Countdown Progress Tracks */}
                <circle cx="150" cy="150" r="106" fill="none" stroke="rgba(16, 185, 129, 0.11)" strokeWidth="5.5" />
                <circle ref={arcSecRef} cx="150" cy="150" r="106" fill="none" stroke="url(#tpSecArcGrad)" strokeWidth="5.5" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <circle cx="150" cy="150" r="93" fill="none" stroke="rgba(124, 58, 237, 0.10)" strokeWidth="4.5" />
                <circle ref={arcMinRef} cx="150" cy="150" r="93" fill="none" stroke="url(#tpMinArcGrad)" strokeWidth="4.5" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <circle cx="150" cy="150" r="81" fill="none" stroke="rgba(14, 165, 233, 0.10)" strokeWidth="4" />
                <circle ref={arcHourRef} cx="150" cy="150" r="81" fill="none" stroke="url(#tpHourArcGrad)" strokeWidth="4" strokeLinecap="round" transform="rotate(-90 150 150)" />

                {/* TrustPay Watermark */}
                <text x="150" y="96" textAnchor="middle" fill="url(#tpWaterGrad)" fontSize="9.5" fontWeight="800" letterSpacing="0.2em">TRUSTPAY</text>

                {/* Days Remaining Date-Wheel Badge */}
                <g transform="translate(150, 208)">
                  <rect x="-32" y="-13" width="64" height="24" rx="12" fill="#ffffff" stroke="rgba(37, 99, 235, 0.22)" strokeWidth="1.2" />
                  <text ref={dialDayBadgeRef} x="0" y="3" textAnchor="middle" fill="#2563eb" fontSize="11" fontWeight="800" className="tabular-nums">01 DAY</text>
                </g>

                {/* CLOCK HANDS */}
                <g ref={handHourRef} filter="url(#tpHandShadow)">
                  <path d="M150 166 L145.6 150 L147.8 92 L150 84 L152.2 92 L154.4 150 Z" fill="#2563eb" />
                  <line x1="150" y1="142" x2="150" y2="97" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
                </g>

                <g ref={handMinRef} filter="url(#tpHandShadow)">
                  <path d="M150 172 L146.8 150 L148.4 64 L150 55 L151.6 64 L153.2 150 Z" fill="#7c3aed" />
                  <line x1="150" y1="144" x2="150" y2="69" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
                </g>

                <g ref={handSecRef} filter="url(#tpSecGlow)">
                  <line x1="150" y1="180" x2="150" y2="44" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="150" cy="48" r="3.4" fill="#10b981" stroke="#ffffff" strokeWidth="1.3" />
                  <circle cx="150" cy="174" r="4.2" fill="#ffffff" stroke="#10b981" strokeWidth="1.8" />
                </g>

                {/* Center Jewel Pivot Cap */}
                <circle cx="150" cy="150" r="8.5" fill="#ffffff" stroke="#2563eb" strokeWidth="2.2" />
                <circle cx="150" cy="150" r="4.2" fill="url(#tpWaterGrad)" />
                <circle cx="148.6" cy="148.6" r="1.3" fill="#ffffff" opacity="0.9" />
              </svg>
            </div>
          </div>

          {/* VIEW 2: ORBITAL RING GYROSCOPE */}
          <div className={`${mode === 'orbital' ? 'flex' : 'hidden'} relative w-[240px] h-[240px] sm:w-[272px] sm:h-[272px] rounded-full tp-watch-shell p-3 items-center justify-center`}>
            <div className="relative w-full h-full rounded-full tp-watch-well flex items-center justify-center">
              <svg viewBox="0 0 300 300" className="w-full h-full" role="img" aria-label="TrustPay Orbital Countdown">
                <defs>
                  <linearGradient id="tpOrbDayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#60a5fa" />
                  </linearGradient>
                  <linearGradient id="tpOrbHourGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0284c7" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </linearGradient>
                  <linearGradient id="tpOrbMinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#7c3aed" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                  <linearGradient id="tpOrbSecGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>

                <circle cx="150" cy="150" r="130" fill="none" stroke="rgba(16,185,129,0.13)" strokeWidth="6" />
                <circle ref={orbArcSecRef} cx="150" cy="150" r="130" fill="none" stroke="url(#tpOrbSecGrad)" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <circle cx="150" cy="150" r="110" fill="none" stroke="rgba(124,58,237,0.12)" strokeWidth="6" />
                <circle ref={orbArcMinRef} cx="150" cy="150" r="110" fill="none" stroke="url(#tpOrbMinGrad)" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <circle cx="150" cy="150" r="90" fill="none" stroke="rgba(14,165,233,0.12)" strokeWidth="6" />
                <circle ref={orbArcHourRef} cx="150" cy="150" r="90" fill="none" stroke="url(#tpOrbHourGrad)" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <circle cx="150" cy="150" r="70" fill="none" stroke="rgba(37,99,235,0.12)" strokeWidth="6" />
                <circle ref={orbArcDayRef} cx="150" cy="150" r="70" fill="none" stroke="url(#tpOrbDayGrad)" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 150 150)" />

                <g ref={satSecRef}><circle cx="150" cy="20" r="5.5" fill="#10b981" stroke="#ffffff" strokeWidth="2" /></g>
                <g ref={satMinRef}><circle cx="150" cy="40" r="5" fill="#7c3aed" stroke="#ffffff" strokeWidth="2" /></g>
                <g ref={satHourRef}><circle cx="150" cy="60" r="4.8" fill="#0ea5e9" stroke="#ffffff" strokeWidth="2" /></g>
                <g ref={satDayRef}><circle cx="150" cy="80" r="4.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" /></g>

                <circle cx="150" cy="150" r="54" fill="#ffffff" stroke="rgba(99,102,241,0.16)" strokeWidth="1.5" />
                <text x="150" y="132" textAnchor="middle" fill="#64748b" fontSize="8.5" fontWeight="700" letterSpacing="0.16em">TIME LEFT</text>
                <text ref={orbCenterTimeRef} x="150" y="156" textAnchor="middle" fill="#0f172a" fontSize="18" fontWeight="800" className="tabular-nums">00:00:00</text>
                <text ref={orbCenterDayRef} x="150" y="175" textAnchor="middle" fill="#2563eb" fontSize="10.5" fontWeight="700">+ 01 DAY</text>
              </svg>
            </div>
          </div>

          {/* Precision 4-Color Digital Readout Strip */}
          <div className="grid grid-cols-4 gap-2 w-full mt-5">
            <div className="tp-metric-chip rounded-2xl py-2.5 px-1.5 text-center">
              <div className="flex items-center justify-center gap-1 mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">Days</span>
              </div>
              <div ref={valDaysRef} className="text-[22px] sm:text-[24px] font-extrabold text-blue-600 leading-none tabular-nums">01</div>
            </div>

            <div className="tp-metric-chip rounded-2xl py-2.5 px-1.5 text-center">
              <div className="flex items-center justify-center gap-1 mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                <span className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">Hours</span>
              </div>
              <div ref={valHoursRef} className="text-[22px] sm:text-[24px] font-extrabold text-sky-500 leading-none tabular-nums">23</div>
            </div>

            <div className="tp-metric-chip rounded-2xl py-2.5 px-1.5 text-center">
              <div className="flex items-center justify-center gap-1 mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-600" />
                <span className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">Mins</span>
              </div>
              <div ref={valMinsRef} className="text-[22px] sm:text-[24px] font-extrabold text-violet-600 leading-none tabular-nums">59</div>
            </div>

            <div className="tp-metric-chip rounded-2xl py-2.5 px-1.5 text-center">
              <div className="flex items-center justify-center gap-1 mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">Secs</span>
              </div>
              <div ref={valSecsRef} className="text-[22px] sm:text-[24px] font-extrabold text-emerald-500 leading-none tabular-nums">59</div>
            </div>
          </div>
        </section>

        {/* System Upgrade Progress Section */}
        <section className="mt-4 bg-white/80 rounded-2xl p-3 border border-slate-200/70 shadow-sm relative z-10">
          <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
            <div className="flex items-center gap-1.5 font-semibold text-slate-600 whitespace-nowrap">
              <svg className="w-3.5 h-3.5 text-indigo-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Upgrading System</span>
            </div>
            <span className="font-bold text-indigo-600 whitespace-nowrap">7th · 12:00 AM BD</span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-200/75 overflow-hidden p-[1px]">
            <div ref={upgradeBarRef} className="tp-prog-fill h-full rounded-full transition-all duration-700" style={{ width: '72%' }} />
          </div>

          <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400 font-medium">
            <span>Security &amp; Gateway Sync</span>
            <span ref={upgradePctRef} className="font-bold text-emerald-600 tabular-nums">72%</span>
          </div>
        </section>

        {/* Contact Support CTA (Always Crisp Single Line) */}
        <div className="mt-4 relative z-10">
          <button
            type="button"
            onClick={() => setShowSupportModal(true)}
            className="tp-cta-btn w-full py-3 px-4 rounded-full text-white font-semibold text-[13px] sm:text-[14px] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
            <span>Contact Support ({SUPPORT_HANDLE})</span>
            <svg className="w-3.5 h-3.5 shrink-0 opacity-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <line x1="7" y1="17" x2="17" y2="7" />
              <polyline points="7 7 17 7 17 17" />
            </svg>
          </button>
        </div>

        {/* Security Assurance Footer (English) */}
        <footer className="mt-3.5 flex items-center justify-center gap-1.5 text-center relative z-10">
          <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          <p className="text-[11.5px] font-medium text-slate-500">
            All your balances &amp; account data are 100% safe and protected.
          </p>
        </footer>
      </main>

      {/* In-page Support Modal (100% English) */}
      {showSupportModal && (
        <div
          onClick={() => setShowSupportModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/25 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[340px] bg-white rounded-3xl p-5 shadow-2xl border border-indigo-100 text-center relative"
          >
            <button
              type="button"
              onClick={() => setShowSupportModal(false)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div
              className="w-11 h-11 rounded-2xl mx-auto mb-3 flex items-center justify-center text-white shadow-md"
              style={{ background: 'linear-gradient(135deg, #6366f1, #2563eb, #0ea5e9)' }}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </div>

            <h2 className="text-base font-extrabold text-slate-900">TrustPay Support</h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              Need urgent help? Message our official support directly on Telegram.
            </p>

            <div className="mt-4 p-2.5 px-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-indigo-600 truncate">{SUPPORT_HANDLE}</span>
              <button
                type="button"
                onClick={handleCopyHandle}
                className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-indigo-600 hover:border-indigo-200 whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-colors"
              >
                Copy
              </button>
            </div>

            <button
              type="button"
              onClick={openTelegramSupport}
              className="tp-cta-btn mt-3.5 w-full py-2.5 rounded-full text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>Open Telegram</span>
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
