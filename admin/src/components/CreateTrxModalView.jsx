import React, { useState, useEffect } from 'react';
import {
  PlusCircle,
  X,
  CheckCircle2,
  Loader2,
  Sparkles,
  Shuffle,
  Zap,
  Copy,
  Check,
  CreditCard
} from 'lucide-react';

const BotanicalLotusWatermark = ({ className = '' }) => (
  <svg
    viewBox="0 0 220 180"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      d="M110 158C110 158 92 122 92 86C92 52 110 24 110 24C110 24 128 52 128 86C128 122 110 158 110 158Z"
      stroke="currentColor"
      strokeWidth="1.2"
    />
    <path
      d="M110 158C110 158 72 134 56 98C42 66 56 36 56 36C56 36 86 58 100 94C112 124 110 158 110 158Z"
      stroke="currentColor"
      strokeWidth="1.2"
    />
    <path
      d="M110 158C110 158 148 134 164 98C178 66 164 36 164 36C164 36 134 58 120 94C108 124 110 158 110 158Z"
      stroke="currentColor"
      strokeWidth="1.2"
    />
    <path
      d="M110 158C110 158 54 148 28 118C12 100 18 76 18 76C18 76 52 84 78 112C98 134 110 158 110 158Z"
      stroke="currentColor"
      strokeWidth="1.1"
    />
    <path
      d="M110 158C110 158 166 148 192 118C208 100 202 76 202 76C202 76 168 84 142 112C122 134 110 158 110 158Z"
      stroke="currentColor"
      strokeWidth="1.1"
    />
    <path
      d="M174 52C174 52 184 32 198 20C198 20 200 44 188 60C181 69 174 52 174 52Z"
      stroke="currentColor"
      strokeWidth="1.1"
    />
  </svg>
);

export function CreateTrxModalView({
  isOpen,
  onClose,
  useThemeHook = () => ({ theme: 'dark' }),
  apiBase = ''
}) {
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [trxId, setTrxId] = useState('');
  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState('bKash');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [copiedResult, setCopiedResult] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const handleGenerateRandom = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const len = method === 'bKash' ? 10 : 8;
    let res = '';
    for (let i = 0; i < len; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTrxId(res);
  };

  const handleCopyResultTrx = () => {
    if (!result?.trxId) return;
    navigator.clipboard.writeText(result.trxId);
    setCopiedResult(true);
    setTimeout(() => setCopiedResult(false), 1500);
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (!trxId || !amount) {
      alert('Enter TrxID and BDT Amount');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/create-mock-trx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trxId: trxId.trim().toUpperCase(),
          amount: parseFloat(amount),
          method: method
        })
      });
      const data = await res.json();
      if (data.success) {
        setResult(data);
      } else {
        alert(data.error || 'Failed to save to database');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickAmounts = ['100', '500', '1000', '2500'];

  return (
    <div
      onClick={() => {
        if (!loading) onClose?.();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md transition-opacity ${
        isDark ? 'bg-[#050410]/75' : 'bg-[#1E1B4B]/35'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`tp-modal-in relative overflow-hidden rounded-[28px] border max-w-lg w-full p-6 md:p-7 backdrop-blur-2xl ${
          isDark
            ? 'bg-[#111022]/95 border-violet-500/25 text-white shadow-[0_28px_70px_-18px_rgba(4,2,18,0.9)]'
            : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-[0_24px_60px_-16px_rgba(124,58,237,0.28)]'
        }`}
      >
        {/* Subtle Botanical Lotus Watermark */}
        <BotanicalLotusWatermark
          className={`absolute -right-8 -top-6 w-48 h-40 ${
            isDark ? 'text-violet-400/12' : 'text-violet-400/18'
          }`}
        />

        {/* Modal Header */}
        <div className={`relative z-10 flex items-start justify-between gap-3 pb-4 border-b ${
          isDark ? 'border-violet-500/15' : 'border-violet-100'
        }`}>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.55)] flex items-center justify-center shrink-0">
              <PlusCircle size={21} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className={`text-lg font-black tracking-tight truncate ${
                  isDark ? 'text-white' : 'text-[#1E1B4B]'
                }`}>
                  Create Test TrxID
                </h3>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap border ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                }`}>
                  <Sparkles size={10} /> Instant Sim
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Simulate incoming payment to verify orders instantly
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
              isDark
                ? 'bg-white/[0.04] border-violet-500/20 text-slate-400 hover:text-white hover:bg-violet-500/20'
                : 'bg-[#FBF9FF] border-violet-200/70 text-slate-500 hover:text-[#1E1B4B] hover:bg-violet-50'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSend} className="relative z-10 mt-5 space-y-4">
          {/* TrxID Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`text-[11px] font-extrabold uppercase tracking-wider ${
                isDark ? 'text-slate-300' : 'text-[#1E1B4B]/75'
              }`}>
                TrxID ({method === 'bKash' ? '10' : '8'} Characters)
              </label>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                isDark
                  ? 'bg-violet-500/10 border-violet-500/20 text-violet-300'
                  : 'bg-violet-50 border-violet-200/70 text-[#7C3AED]'
              }`}>
                {trxId.length}/{method === 'bKash' ? 10 : 8}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                placeholder={method === 'bKash' ? 'e.g. 9B7X2K4L10' : 'e.g. 9B7X2K4L'}
                className={`w-full px-4 py-3 rounded-2xl font-mono font-bold text-sm md:text-base uppercase tracking-widest border outline-none transition-all ${
                  isDark
                    ? 'bg-[#0b0a18]/90 border-violet-500/25 text-white placeholder-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
                    : 'bg-[#FBF9FF] border-violet-200/80 text-[#1E1B4B] placeholder-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/15'
                }`}
                required
              />
              <button
                type="button"
                onClick={handleGenerateRandom}
                className="px-4 py-3 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)] transition-all active:scale-[0.97]"
              >
                <Shuffle size={13} />
                <span>Random</span>
              </button>
            </div>
          </div>

          {/* Amount (BDT) Field */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className={`text-[11px] font-extrabold uppercase tracking-wider ${
                isDark ? 'text-slate-300' : 'text-[#1E1B4B]/75'
              }`}>
                Amount (BDT)
              </label>
              <div className="flex items-center gap-1.5">
                {quickAmounts.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(preset)}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap border transition-all cursor-pointer ${
                      String(amount) === preset
                        ? (isDark
                            ? 'bg-violet-500/25 border-violet-400/50 text-violet-200'
                            : 'bg-violet-100 border-violet-300 text-[#7C3AED]')
                        : (isDark
                            ? 'bg-white/[0.04] border-violet-500/15 text-slate-400 hover:text-white'
                            : 'bg-white border-violet-200/70 text-slate-500 hover:text-[#1E1B4B]')
                    }`}
                  >
                    ৳{preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <span className={`absolute left-4 top-1/2 -translate-y-1/2 text-base font-black ${
                isDark ? 'text-violet-400' : 'text-[#7C3AED]'
              }`}>
                ৳
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 500"
                className={`w-full pl-9 pr-14 py-3 rounded-2xl font-mono font-black text-base tabular-nums border outline-none transition-all ${
                  isDark
                    ? 'bg-[#0b0a18]/90 border-violet-500/25 text-white placeholder-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
                    : 'bg-[#FBF9FF] border-violet-200/80 text-[#1E1B4B] placeholder-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/15'
                }`}
                required
              />
              <span className={`absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-extrabold ${
                isDark ? 'text-slate-500' : 'text-slate-400'
              }`}>
                BDT
              </span>
            </div>
          </div>

          {/* Payment Provider Selector */}
          <div>
            <label className={`block text-[11px] font-extrabold uppercase tracking-wider mb-1.5 ${
              isDark ? 'text-slate-300' : 'text-[#1E1B4B]/75'
            }`}>
              Payment Provider
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setMethod('bKash'); }}
                className={`py-3 px-4 rounded-2xl text-xs font-extrabold whitespace-nowrap border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  method === 'bKash'
                    ? (isDark
                        ? 'bg-pink-500/20 border-pink-400/70 text-pink-200 shadow-[0_8px_20px_-8px_rgba(236,72,153,0.45)]'
                        : 'bg-pink-50 border-pink-400 text-pink-700 shadow-[0_8px_20px_-8px_rgba(236,72,153,0.28)]')
                    : (isDark
                        ? 'bg-[#0b0a18]/80 border-violet-500/20 text-slate-400 hover:text-slate-200 hover:border-violet-500/35'
                        : 'bg-[#FBF9FF] border-violet-200/70 text-slate-600 hover:text-[#1E1B4B] hover:border-violet-300')
                }`}
              >
                <CreditCard size={14} />
                <span>bKash</span>
                {method === 'bKash' && <CheckCircle2 size={14} className="shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => { setMethod('nagad'); }}
                className={`py-3 px-4 rounded-2xl text-xs font-extrabold whitespace-nowrap border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  method === 'nagad'
                    ? (isDark
                        ? 'bg-orange-500/20 border-orange-400/70 text-orange-200 shadow-[0_8px_20px_-8px_rgba(249,115,22,0.45)]'
                        : 'bg-orange-50 border-orange-400 text-orange-700 shadow-[0_8px_20px_-8px_rgba(249,115,22,0.28)]')
                    : (isDark
                        ? 'bg-[#0b0a18]/80 border-violet-500/20 text-slate-400 hover:text-slate-200 hover:border-violet-500/35'
                        : 'bg-[#FBF9FF] border-violet-200/70 text-slate-600 hover:text-[#1E1B4B] hover:border-violet-300')
                }`}
              >
                <CreditCard size={14} />
                <span>Nagad</span>
                {method === 'nagad' && <CheckCircle2 size={14} className="shrink-0" />}
              </button>
            </div>
          </div>

          {/* Result Notification Pod */}
          {result && (
            <div className={`p-3.5 rounded-2xl border text-xs font-mono space-y-1.5 tp-tab-in ${
              isDark
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100'
                : 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className={`font-sans font-extrabold flex items-center gap-1.5 ${
                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                }`}>
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>{result.message}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyResultTrx}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap border cursor-pointer transition-all ${
                    copiedResult
                      ? (isDark ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200' : 'bg-white border-emerald-300 text-emerald-700')
                      : (isDark ? 'bg-white/[0.06] border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/20' : 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-100')
                  }`}
                >
                  {copiedResult ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedResult ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div>
                TrxID: <b className={isDark ? 'text-white' : 'text-[#1E1B4B]'}>{result.trxId}</b> (৳{result.amount} BDT)
              </div>
              {result.autoVerified ? (
                <div className={`font-sans font-extrabold flex items-center gap-1 ${
                  isDark ? 'text-cyan-300' : 'text-cyan-700'
                }`}>
                  <Zap size={12} className="shrink-0" />
                  <span>Order auto-verified and ready to dispatch!</span>
                </div>
              ) : (
                <div className={`font-sans ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Ready in database. Enter this TrxID in bot or mini app to test!
                </div>
              )}
            </div>
          )}

          {/* Footer Pill Buttons (Zero double-line wrapping) */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 py-3 px-5 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all cursor-pointer ${
                isDark
                  ? 'bg-white/[0.04] border-violet-500/25 text-slate-300 hover:text-white hover:bg-violet-500/15'
                  : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50 shadow-xs'
              }`}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 px-5 rounded-full text-xs font-black whitespace-nowrap bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white shadow-[0_10px_24px_-8px_rgba(147,51,234,0.6)] flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait"
            >
              {loading ? <Loader2 size={14} className="animate-spin shrink-0" /> : <PlusCircle size={14} className="shrink-0" />}
              <span>{loading ? 'Saving...' : 'Save TrxID'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTrxModalView;
