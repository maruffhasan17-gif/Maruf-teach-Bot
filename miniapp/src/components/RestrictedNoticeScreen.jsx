import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ShieldAlert, Clock, Send, X, Bot, Loader2, FileText } from 'lucide-react';
import { fetchRestrictedAiQuota, sendRestrictedAiMessage } from '../api';

function computeCountdown(restrictedUntil) {
  if (!restrictedUntil) return null;
  const target = new Date(restrictedUntil).getTime();
  if (!Number.isFinite(target)) return null;
  const diff = Math.max(0, target - Date.now());
  const totalSec = Math.floor(diff / 1000);
  return {
    expired: diff <= 0,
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

  useEffect(() => {
    if (!chatOpen || !userId) return;
    let alive = true;
    setLoadingQuota(true);
    setChatError('');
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
        if (alive) setLoadingQuota(false);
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

  // Explicit inline colors so global html.dark amber/slate overrides NEVER ruin contrast
  const surfaceBg = darkMode ? 'rgba(20, 22, 36, 0.92)' : 'rgba(255, 255, 255, 0.96)';
  const surfaceBorder = darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
  const tileBg = darkMode ? 'rgba(30, 33, 52, 0.95)' : 'rgba(241, 245, 249, 0.95)';
  const tileBorder = darkMode ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 23, 42, 0.07)';
  const textPrimary = darkMode ? '#F8FAFC' : '#0F172A';
  const textSecondary = darkMode ? '#94A3B8' : '#64748B';
  const textBody = darkMode ? '#E2E8F0' : '#334155';
  const accentViolet = '#7C3AED';
  const statusBg = darkMode ? 'rgba(244, 63, 94, 0.14)' : 'rgba(244, 63, 94, 0.09)';
  const statusBorder = darkMode ? 'rgba(251, 113, 133, 0.30)' : 'rgba(225, 29, 72, 0.22)';
  const statusText = darkMode ? '#FDA4AF' : '#BE123C';

  return (
    <div className="px-4 pt-6 pb-8 max-w-sm mx-auto space-y-4">
      {/* Compact Header */}
      <div className="text-center space-y-2.5">
        <div
          className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
          style={{
            background: statusBg,
            border: `1px solid ${statusBorder}`,
            boxShadow: darkMode ? '0 10px 28px rgba(0,0,0,0.35)' : '0 8px 24px rgba(190,18,60,0.08)'
          }}
        >
          <ShieldAlert size={28} style={{ color: statusText }} />
        </div>

        <div>
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase"
            style={{
              background: statusBg,
              border: `1px solid ${statusBorder}`,
              color: statusText
            }}
          >
            {isBn ? 'অ্যাকাউন্ট রেস্ট্রিক্টেড' : 'ACCOUNT RESTRICTED'}
          </span>
          <h2
            className="text-[19px] font-extrabold tracking-tight mt-2"
            style={{ color: textPrimary }}
          >
            {isBn ? `${featureName} স্থগিত` : `${featureName} Paused`}
          </h2>
        </div>
      </div>

      {/* HIGHLIGHT CARD 1: Countdown Timer */}
      <div
        className="rounded-2xl p-4 space-y-3"
        style={{
          background: surfaceBg,
          border: `1px solid ${surfaceBorder}`,
          boxShadow: darkMode ? '0 12px 32px rgba(0,0,0,0.32)' : '0 10px 30px rgba(15,23,42,0.06)'
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Clock size={14} style={{ color: accentViolet }} />
            <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: textSecondary }}>
              {isBn ? 'আনলক হতে বাকি' : 'Unlocks In'}
            </span>
          </div>
          {formattedExpiry && (
            <span className="text-[11px] font-semibold" style={{ color: textPrimary }}>
              {formattedExpiry}
            </span>
          )}
        </div>

        {countdown && !countdown.expired ? (
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: isBn ? 'দিন' : 'DAYS', value: pad2(countdown.days) },
              { label: isBn ? 'ঘণ্টা' : 'HRS', value: pad2(countdown.hours) },
              { label: isBn ? 'মিনিট' : 'MIN', value: pad2(countdown.minutes) },
              { label: isBn ? 'সেকেন্ড' : 'SEC', value: pad2(countdown.seconds) }
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl py-2.5 text-center"
                style={{
                  background: tileBg,
                  border: `1px solid ${tileBorder}`
                }}
              >
                <div
                  className="text-xl font-extrabold leading-none tabular-nums"
                  style={{ color: textPrimary }}
                >
                  {item.value}
                </div>
                <div
                  className="text-[9px] font-bold uppercase tracking-wider mt-1"
                  style={{ color: textSecondary }}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="rounded-xl py-2.5 px-3 text-center text-xs font-bold"
            style={{ background: tileBg, border: `1px solid ${tileBorder}`, color: textPrimary }}
          >
            {countdown?.expired
              ? (isBn ? 'মেয়াদ শেষ হয়েছে — অ্যাপ রিফ্রেশ করুন' : 'Restriction ended — please refresh')
              : (isBn ? 'অ্যাডমিন পর্যালোচনাধীন' : 'Under Admin Review')}
          </div>
        )}
      </div>

      {/* HIGHLIGHT CARD 2: Restriction Reason */}
      <div
        className="rounded-2xl p-4 space-y-2"
        style={{
          background: surfaceBg,
          border: `1px solid ${surfaceBorder}`,
          boxShadow: darkMode ? '0 12px 32px rgba(0,0,0,0.32)' : '0 10px 30px rgba(15,23,42,0.06)'
        }}
      >
        <div className="flex items-center gap-1.5">
          <FileText size={14} style={{ color: statusText }} />
          <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: textSecondary }}>
            {isBn ? 'রেস্ট্রিকশনের কারণ' : 'Reason'}
          </span>
        </div>
        <p className="text-[13px] leading-relaxed font-medium" style={{ color: textBody }}>
          {reason || (isBn
            ? 'নিরাপত্তা যাচাইয়ের কারণে আপনার লেনদেন সাময়িকভাবে বন্ধ রাখা হয়েছে।'
            : 'Transactions are temporarily paused for security review.')}
        </p>
      </div>

      {/* Clean Actions */}
      <div className="space-y-2.5 pt-1">
        <button
          onClick={onBack}
          type="button"
          className="w-full h-12 rounded-2xl font-bold text-sm active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
          style={{
            background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
            color: '#FFFFFF',
            boxShadow: '0 8px 20px rgba(124, 58, 237, 0.28)'
          }}
        >
          <ArrowLeft size={16} />
          <span>{isBn ? 'হোমে ফিরে যান' : 'Back to Home'}</span>
        </button>

        <button
          onClick={() => setChatOpen(true)}
          type="button"
          className="w-full h-11 rounded-2xl font-bold text-xs active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
          style={{
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            color: textPrimary
          }}
        >
          <Bot size={16} style={{ color: accentViolet }} />
          <span>{isBn ? 'সাপোর্ট AI-এর সাথে কথা বলুন' : 'Ask TrustPay AI Support'}</span>
        </button>
      </div>

      {/* Integrated System AI Support Chat Sheet */}
      {chatOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center"
          style={{ background: 'rgba(2, 6, 23, 0.68)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setChatOpen(false); }}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
            style={{
              height: 'min(82vh, 620px)',
              background: darkMode ? '#0F111E' : '#FFFFFF',
              border: `1px solid ${surfaceBorder}`,
              boxShadow: '0 -12px 40px rgba(0,0,0,0.35)'
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between"
              style={{ borderBottom: `1px solid ${surfaceBorder}` }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)', color: '#FFFFFF' }}
                >
                  <Bot size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate" style={{ color: textPrimary }}>
                    {isBn ? 'TrustPay সাপোর্ট AI' : 'TrustPay AI Support'}
                  </div>
                  <div className="text-[11px] font-medium flex items-center gap-1.5" style={{ color: textSecondary }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#10B981' }} />
                    <span>{isBn ? `আজ বাকি: ${remaining}/${limit}` : `${remaining}/${limit} left today`}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: tileBg, color: textPrimary }}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
              {/* Welcome Message */}
              <div className="flex items-end justify-start gap-2">
                <div
                  className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)', color: '#FFFFFF' }}
                >
                  <Bot size={15} />
                </div>
                <div
                  className="max-w-[82%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[12.5px] leading-relaxed"
                  style={{
                    background: tileBg,
                    border: `1px solid ${tileBorder}`,
                    color: textBody
                  }}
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
                        style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)', color: '#FFFFFF' }}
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
                            color: textBody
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
                    style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)', color: '#FFFFFF' }}
                  >
                    <Bot size={15} />
                  </div>
                  <div
                    className="rounded-2xl rounded-tl-md px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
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
              style={{ borderTop: `1px solid ${surfaceBorder}`, paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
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
