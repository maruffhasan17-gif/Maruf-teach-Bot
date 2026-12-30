import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ShieldAlert, Send, X, Bot, Loader2, ChevronRight, Lock, Sparkles, CalendarClock } from 'lucide-react';
import { fetchRestrictedAiQuota, sendRestrictedAiMessage } from '../api';

function computeCountdown(restrictedUntil) {
  if (!restrictedUntil) return null;
  const target = new Date(restrictedUntil).getTime();
  if (!Number.isFinite(target)) return null;
  const diff = Math.max(0, target - Date.now());
  const totalSec = Math.floor(diff / 1000);
  return {
    expired: diff <= 0,
    totalSec,
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60
  };
}

const pad2 = (n) => String(Math.max(0, Number(n) || 0)).padStart(2, '0');

export default function RestrictedNoticeScreen({
  userId,
  onBack,
  reason,
  restrictedUntil,
  lang = 'bn',
  darkMode = false,
  featureName = 'লেনদেন',
  setIsModalOpen
}) {
  const isBn = lang === 'bn';
  const [countdown, setCountdown] = useState(() => computeCountdown(restrictedUntil));
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [limit, setLimit] = useState(10);
  const [remaining, setRemaining] = useState(10);
  const [chatError, setChatError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    setCountdown(computeCountdown(restrictedUntil));
    if (!restrictedUntil) return undefined;
    const id = setInterval(() => {
      setCountdown(computeCountdown(restrictedUntil));
    }, 1000);
    return () => clearInterval(id);
  }, [restrictedUntil]);

  useEffect(() => {
    if (setIsModalOpen) setIsModalOpen(chatOpen);
    return () => {
      if (setIsModalOpen && chatOpen) setIsModalOpen(false);
    };
  }, [chatOpen, setIsModalOpen]);

  // Fetch quota softly on mount so the AI Support card shows live remaining count
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    if (chatOpen) {
      setLoadingQuota(true);
      setChatError('');
    }
    fetchRestrictedAiQuota(userId)
      .then((res) => {
        if (!alive) return;
        if (typeof res.limit === 'number') setLimit(res.limit);
        if (typeof res.remaining === 'number') setRemaining(res.remaining);
        if (Array.isArray(res.messages) && res.messages.length > 0) {
          setMessages(res.messages);
        }
      })
      .finally(() => {
        if (alive && chatOpen) setLoadingQuota(false);
      });
    return () => { alive = false; };
  }, [chatOpen, userId]);

  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 60);
    }
  }, [chatOpen, messages, sending]);

  const formattedExpiry = useMemo(() => {
    if (!restrictedUntil) return '';
    try {
      return new Date(restrictedUntil).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch (_) {
      return String(restrictedUntil);
    }
  }, [restrictedUntil, isBn]);

  const quickChips = isBn
    ? ['কেন রেস্ট্রিক্ট হয়েছে?', 'কখন আনলক হবে?', 'এখন কী করব?']
    : ['Why was I restricted?', 'When does it unlock?', 'What should I do?'];

  const handleSend = async (presetText) => {
    const text = String(presetText ?? input).trim();
    if (!text || sending || remaining <= 0 || !userId) return;
    setChatError('');
    setInput('');
    const optimisticUser = { role: 'user', text, ts: Date.now() };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);
    try {
      const res = await sendRestrictedAiMessage({ userId, message: text, lang });
      if (typeof res.limit === 'number') setLimit(res.limit);
      if (typeof res.remaining === 'number') setRemaining(res.remaining);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, ts: Date.now() }]);
    } catch (e) {
      if (typeof e.remaining === 'number') setRemaining(e.remaining);
      setChatError(e.message || (isBn ? 'উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।' : 'Failed to get response.'));
    } finally {
      setSending(false);
    }
  };

  // Smooth circular ring progress (ticks visibly on seconds + hours window)
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const secProgress = countdown && !countdown.expired ? (countdown.seconds / 60) : 0;
  const ringDashOffset = ringCircumference * (1 - Math.max(0.06, secProgress));

  // Explicit colors immune to global html.dark overrides
  const outerBorder = darkMode ? 'rgba(167, 139, 250, 0.22)' : 'rgba(109, 40, 217, 0.14)';
  const bodySurface = darkMode ? '#131524' : '#FFFFFF';
  const bodyText = darkMode ? '#E2E8F0' : '#1E293B';
  const textPrimary = darkMode ? '#F8FAFC' : '#0F172A';
  const textSecondary = darkMode ? '#94A3B8' : '#64748B';
  const seamBg = darkMode ? '#090B14' : '#F6F4FF';
  const dashColor = darkMode ? 'rgba(148, 163, 184, 0.20)' : 'rgba(100, 116, 139, 0.20)';
  const tileBg = darkMode ? 'rgba(30, 33, 52, 0.96)' : '#F4F5F9';
  const tileBorder = darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.07)';
  const accentViolet = '#7C3AED';
  const statusBg = darkMode ? 'rgba(244, 63, 94, 0.16)' : 'rgba(244, 63, 94, 0.10)';
  const statusBorder = darkMode ? 'rgba(251, 113, 133, 0.30)' : 'rgba(225, 29, 72, 0.20)';
  const statusText = darkMode ? '#FDA4AF' : '#BE123C';

  return (
    <div className="px-4 pt-3 pb-10 max-w-sm mx-auto space-y-3.5">
      <style>{`
        @keyframes tpRestPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.45); opacity: 0.45; }
        }
        @keyframes tpRestShimmer {
          0% { transform: translateX(-110%) skewX(-18deg); }
          100% { transform: translateX(220%) skewX(-18deg); }
        }
      `}</style>

      {/* UNIFIED VAULT STATUS PASS */}
      <div
        className="rounded-[28px] overflow-hidden relative"
        style={{
          border: `1px solid ${outerBorder}`,
          boxShadow: darkMode
            ? '0 22px 50px rgba(0, 0, 0, 0.50), 0 0 0 1px rgba(124, 58, 237, 0.10)'
            : '0 20px 44px rgba(91, 33, 182, 0.14), 0 4px 14px rgba(15, 23, 42, 0.04)'
        }}
      >
        {/* TOP HERO STAGE — Signature Deep Royal Violet Pass */}
        <div
          className="relative px-5 pt-4 pb-6 overflow-hidden"
          style={{
            background: 'radial-gradient(120% 90% at 15% 0%, #6D28D9 0%, #2E1065 48%, #130926 100%)'
          }}
        >
          {/* Subtle Ambient Light Orbs */}
          <div
            className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(244,63,94,0.34) 0%, transparent 70%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-12 w-40 h-40 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(167,139,250,0.28) 0%, transparent 70%)' }}
          />

          {/* Top Bar */}
          <div className="relative flex items-center justify-between">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full"
              style={{
                background: 'rgba(244, 63, 94, 0.18)',
                border: '1px solid rgba(251, 113, 133, 0.35)'
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#FB7185', animation: 'tpRestPulse 1.8s ease-in-out infinite' }}
              />
              <span className="text-[9.5px] font-extrabold uppercase tracking-widest" style={{ color: '#FFE4E6' }}>
                {isBn ? 'সিকিউরিটি হোল্ড' : 'SECURITY HOLD'}
              </span>
            </div>

            <div
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9.5px] font-bold"
              style={{
                background: 'rgba(255, 255, 255, 0.10)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#DDD6FE'
              }}
            >
              <Lock size={10} />
              <span>{countdown && !countdown.expired ? (isBn ? 'অটো আনলক' : 'AUTO-UNLOCK') : (isBn ? 'রিভিউধীন' : 'REVIEW')}</span>
            </div>
          </div>

          {/* Center Circular Countdown Dial */}
          <div className="relative flex flex-col items-center mt-5">
            <div className="relative w-[156px] h-[156px] flex items-center justify-center">
              <svg width="156" height="156" viewBox="0 0 156 156" className="-rotate-90">
                <defs>
                  <linearGradient id="tpRestRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#C4B5FD" />
                    <stop offset="55%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#FB7185" />
                  </linearGradient>
                </defs>
                <circle
                  cx="78"
                  cy="78"
                  r={ringRadius}
                  fill="rgba(255,255,255,0.04)"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="7"
                />
                <circle
                  cx="78"
                  cy="78"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#tpRestRingGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={countdown && !countdown.expired ? ringDashOffset : ringCircumference * 0.25}
                  style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>

              {/* Center Dial Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                {countdown && !countdown.expired ? (
                  <>
                    <div className="flex items-center gap-1 leading-none">
                      <span className="text-[28px] font-black tracking-tight tabular-nums" style={{ color: '#FFFFFF' }}>
                        {pad2(countdown.days)}
                      </span>
                      <span className="text-[11px] font-bold uppercase" style={{ color: '#C4B5FD' }}>
                        {isBn ? 'দিন' : 'd'}
                      </span>
                    </div>
                    <div
                      className="mt-1.5 text-[15px] font-extrabold tabular-nums tracking-wider"
                      style={{ color: '#F5F3FF' }}
                    >
                      {pad2(countdown.hours)}:{pad2(countdown.minutes)}:{pad2(countdown.seconds)}
                    </div>
                    <span className="mt-1 text-[9px] font-bold uppercase tracking-widest" style={{ color: '#C4B5FD' }}>
                      {isBn ? 'সময় বাকি' : 'REMAINING'}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={28} style={{ color: '#FDA4AF' }} />
                    <span className="mt-2 text-[11px] font-extrabold" style={{ color: '#FFFFFF' }}>
                      {countdown?.expired
                        ? (isBn ? 'মেয়াদ শেষ' : 'EXPIRED')
                        : (isBn ? 'রিভিউ চলছে' : 'IN REVIEW')}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Feature Title & Expiry Pill */}
            <h2 className="mt-3 text-[18px] font-extrabold tracking-tight text-center" style={{ color: '#FFFFFF' }}>
              {isBn ? `${featureName} সাময়িক স্থগিত` : `${featureName} Paused`}
            </h2>

            {formattedExpiry && (
              <div
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold"
                style={{
                  background: 'rgba(255, 255, 255, 0.10)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  color: '#EDE9FE'
                }}
              >
                <CalendarClock size={12} style={{ color: '#C4B5FD' }} />
                <span>{isBn ? `আনলক: ${formattedExpiry}` : `Unlocks ${formattedExpiry}`}</span>
              </div>
            )}
          </div>
        </div>

        {/* PERFORATED TICKET SEAM */}
        <div className="relative h-5 flex items-center" style={{ background: bodySurface }}>
          <div
            className="absolute -left-2.5 w-5 h-5 rounded-full"
            style={{ background: seamBg, border: `1px solid ${outerBorder}` }}
          />
          <div
            className="w-full mx-4"
            style={{ borderTop: `1.5px dashed ${dashColor}` }}
          />
          <div
            className="absolute -right-2.5 w-5 h-5 rounded-full"
            style={{ background: seamBg, border: `1px solid ${outerBorder}` }}
          />
        </div>

        {/* LOWER SECTION — Crisp High-Contrast Reason Card */}
        <div className="px-5 pt-2 pb-5 space-y-3.5" style={{ background: bodySurface }}>
          <div className="flex items-start gap-3">
            <div
              className="w-1 self-stretch rounded-full shrink-0 mt-0.5"
              style={{ background: 'linear-gradient(180deg, #7C3AED 0%, #FB7185 100%)' }}
            />
            <div className="space-y-1 min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: textSecondary }}>
                {isBn ? 'রেস্ট্রিকশনের কারণ' : 'POLICY NOTICE'}
              </div>
              <p className="text-[13px] leading-[1.6] font-medium" style={{ color: bodyText }}>
                {reason || (isBn
                  ? 'নিরাপত্তা যাচাইয়ের কারণে আপনার লেনদেন সাময়িকভাবে স্থগিত রাখা হয়েছে।'
                  : 'Transactions are temporarily paused for security review.')}
              </p>
            </div>
          </div>

          {/* Mini Two-Column Status Strip */}
          <div
            className="grid grid-cols-2 rounded-2xl overflow-hidden"
            style={{ background: tileBg, border: `1px solid ${tileBorder}` }}
          >
            <div className="px-3 py-2.5" style={{ borderRight: `1px solid ${tileBorder}` }}>
              <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: textSecondary }}>
                {isBn ? 'অবস্থা' : 'STATUS'}
              </div>
              <div className="text-[12px] font-extrabold mt-0.5" style={{ color: statusText }}>
                {isBn ? 'সাময়িক সীমিত' : 'Temporary Hold'}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: textSecondary }}>
                {isBn ? 'পুনরায় চালু' : 'RESOLUTION'}
              </div>
              <div className="text-[12px] font-extrabold mt-0.5" style={{ color: textPrimary }}>
                {countdown && !countdown.expired ? (isBn ? 'স্বয়ংক্রিয়' : 'Auto-Resume') : (isBn ? 'অ্যাডমিন রিভিউ' : 'Admin Review')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SIGNATURE AI SUPPORT CONCIERGE CARD */}
      <button
        type="button"
        onClick={() => setChatOpen(true)}
        className="w-full rounded-2xl p-3 flex items-center gap-3 text-left active:scale-[0.985] transition-transform"
        style={{
          background: bodySurface,
          border: `1px solid ${outerBorder}`,
          boxShadow: darkMode ? '0 10px 26px rgba(0,0,0,0.32)' : '0 8px 22px rgba(109,40,217,0.08)'
        }}
      >
        <div
          className="relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
            color: '#FFFFFF',
            boxShadow: '0 6px 16px rgba(124,58,237,0.32)'
          }}
        >
          <Bot size={21} />
          <span
            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full"
            style={{ background: '#10B981', border: `2px solid ${bodySurface}` }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[13.5px] font-extrabold truncate" style={{ color: textPrimary }}>
              {isBn ? 'TrustPay AI সাপোর্ট' : 'TrustPay AI Support'}
            </span>
            <Sparkles size={12} style={{ color: '#8B5CF6' }} />
          </div>
          <div className="text-[11px] font-medium truncate mt-0.5" style={{ color: textSecondary }}>
            {isBn
              ? `কারণ ও সময় জানুন • আজ ${remaining}/${limit} বাকি`
              : `Ask why & unlock info • ${remaining}/${limit} left`}
          </div>
        </div>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: tileBg, color: textPrimary }}
        >
          <ChevronRight size={17} />
        </div>
      </button>

      {/* PRIMARY BACK ACTION */}
      <button
        onClick={onBack}
        type="button"
        className="relative overflow-hidden w-full h-12 rounded-2xl font-bold text-sm active:scale-[0.985] transition-transform flex items-center justify-center gap-2"
        style={{
          background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
          color: '#FFFFFF',
          boxShadow: '0 10px 24px rgba(124, 58, 237, 0.30)'
        }}
      >
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-16"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)',
            animation: 'tpRestShimmer 3.6s ease-in-out infinite'
          }}
        />
        <ArrowLeft size={16} />
        <span>{isBn ? 'হোমে ফিরে যান' : 'Back to Home'}</span>
      </button>

      {/* INTEGRATED SYSTEM AI SUPPORT CHAT SHEET */}
      {chatOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center"
          style={{ background: 'rgba(2, 6, 23, 0.70)', backdropFilter: 'blur(7px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setChatOpen(false); }}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
            style={{
              height: 'min(82vh, 620px)',
              background: darkMode ? '#0F111E' : '#FFFFFF',
              border: `1px solid ${outerBorder}`,
              boxShadow: '0 -14px 42px rgba(0,0,0,0.40)'
            }}
          >
            {/* Chat Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between"
              style={{
                background: 'linear-gradient(135deg, #4C1D95 0%, #2E1065 100%)',
                borderBottom: '1px solid rgba(255,255,255,0.10)'
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.22)', color: '#FFFFFF' }}
                >
                  <Bot size={20} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate" style={{ color: '#FFFFFF' }}>
                    {isBn ? 'TrustPay সাপোর্ট AI' : 'TrustPay AI Support'}
                  </div>
                  <div className="text-[11px] font-medium flex items-center gap-1.5" style={{ color: '#DDD6FE' }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#34D399' }} />
                    <span>{isBn ? `আজ বাকি: ${remaining}/${limit}` : `${remaining}/${limit} left today`}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF' }}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
              {/* Welcome Message */}
              <div className="flex items-end justify-start gap-2">
                <div
                  className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)', color: '#FFFFFF' }}
                >
                  <Bot size={15} />
                </div>
                <div
                  className="max-w-[82%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[12.5px] leading-relaxed"
                  style={{ background: tileBg, border: `1px solid ${tileBorder}`, color: bodyText }}
                >
                  {isBn
                    ? `হ্যালো! আমি TrustPay AI। আপনার রেস্ট্রিকশনের কারণ ও সময়সীমা আমার কাছে আছে — নিচে প্রশ্ন করুন (দিনে সর্বোচ্চ ${limit}টি মেসেজ)।`
                    : `Hi! I'm TrustPay AI. I have your restriction details and timer — ask anything below (up to ${limit} msgs/day).`}
                </div>
              </div>

              {loadingQuota && (
                <div className="flex items-center justify-center py-2">
                  <Loader2 size={16} className="animate-spin" style={{ color: accentViolet }} />
                </div>
              )}

              {messages.map((m, idx) => {
                const isUser = m.role === 'user';
                return (
                  <div key={`${m.ts || idx}-${idx}`} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (
                      <div
                        className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)', color: '#FFFFFF' }}
                      >
                        <Bot size={15} />
                      </div>
                    )}
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-wrap break-words ${isUser ? 'rounded-br-md' : 'rounded-bl-md'}`}
                      style={isUser
                        ? {
                            background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
                            color: '#FFFFFF'
                          }
                        : {
                            background: tileBg,
                            border: `1px solid ${tileBorder}`,
                            color: bodyText
                          }}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-end justify-start gap-2">
                  <div
                    className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)', color: '#FFFFFF' }}
                  >
                    <Bot size={15} />
                  </div>
                  <div
                    className="rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
                    style={{ background: tileBg, border: `1px solid ${tileBorder}`, color: textSecondary }}
                  >
                    <Loader2 size={13} className="animate-spin" style={{ color: accentViolet }} />
                    <span>{isBn ? 'উত্তর তৈরি হচ্ছে...' : 'Thinking...'}</span>
                  </div>
                </div>
              )}

              {chatError && (
                <div
                  className="rounded-xl px-3 py-2 text-[11.5px] font-medium text-center"
                  style={{ background: statusBg, border: `1px solid ${statusBorder}`, color: statusText }}
                >
                  {chatError}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Chips */}
            {remaining > 0 && messages.length < 2 && (
              <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(chip)}
                    className="shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold active:scale-95 transition-transform"
                    style={{
                      background: darkMode ? 'rgba(124, 58, 237, 0.16)' : 'rgba(124, 58, 237, 0.08)',
                      border: `1px solid ${darkMode ? 'rgba(167, 139, 250, 0.30)' : 'rgba(124, 58, 237, 0.20)'}`,
                      color: darkMode ? '#DDD6FE' : '#5B21B6'
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {/* Input Bar */}
            <div
              className="px-3 py-3"
              style={{ borderTop: `1px solid ${tileBorder}`, paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
            >
              {remaining <= 0 ? (
                <div
                  className="rounded-xl py-2.5 px-3 text-center text-xs font-semibold"
                  style={{ background: statusBg, border: `1px solid ${statusBorder}`, color: statusText }}
                >
                  {isBn
                    ? `আজকের ${limit}/${limit} মেসেজ শেষ — আগামীকাল রাত ১২:০০ টার পর আবার চালু হবে।`
                    : `Daily limit reached (${limit}/${limit}) — resets at 12:00 AM BD.`}
                </div>
              ) : (
                <form
                  onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    maxLength={400}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={isBn ? 'আপনার প্রশ্ন লিখুন...' : 'Ask about your restriction...'}
                    className="flex-1 h-11 rounded-xl px-3.5 text-[13px] outline-none"
                    style={{
                      background: tileBg,
                      border: `1px solid ${tileBorder}`,
                      color: textPrimary
                    }}
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 active:scale-95 transition-transform disabled:opacity-40"
                    style={{
                      background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
                      color: '#FFFFFF'
                    }}
                    aria-label="Send"
                  >
                    <Send size={16} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
