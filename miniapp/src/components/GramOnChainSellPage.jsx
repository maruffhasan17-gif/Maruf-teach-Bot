import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Sparkles,
  Wallet,
  Info
} from 'lucide-react';
import { fetchGramOnChainSession, checkGramOnChainDeposit } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';

export default function GramOnChainSellPage({
  user,
  lang = 'bn',
  darkMode = false,
  sellRates = { GRAM: 80 },
  onBack,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [masterAddress, setMasterAddress] = useState('');
  const [memoCode, setMemoCode] = useState('');
  const [gramRate, setGramRate] = useState(Number(sellRates?.GRAM || 80));
  const [minGram, setMinGram] = useState(0.05);

  const [copiedField, setCopiedField] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState(null); // { type: 'info' | 'error' | 'success', text }
  const [creditResult, setCreditResult] = useState(null);
  const [snowEvent, setSnowEvent] = useState(null);

  const loadSession = useCallback(async () => {
    setLoadingSession(true);
    setSessionError('');
    try {
      const res = await fetchGramOnChainSession(uid);
      if (res?.success) {
        setMasterAddress(res.masterAddress || '');
        setMemoCode(res.memoCode || '');
        if (res.gramSellRate) setGramRate(Number(res.gramSellRate));
        if (res.minGram) setMinGram(Number(res.minGram));
      } else {
        setSessionError(res?.error || (lang === 'bn' ? 'সেশন লোড করতে সমস্যা হয়েছে।' : 'Failed to load deposit details.'));
      }
    } catch (e) {
      setSessionError(
        e?.response?.data?.error ||
        (lang === 'bn' ? 'সেশন লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Could not load deposit details. Please retry.')
      );
    } finally {
      setLoadingSession(false);
    }
  }, [uid, lang]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleCopy = (value, field) => {
    if (!value) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement('textarea');
        el.value = value;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    } catch (_) {}
    setCopiedField(field);
    setTimeout(() => {
      setCopiedField(prev => (prev === field ? '' : prev));
    }, 1800);
  };

  const handleCheckDeposit = async () => {
    if (checking || loadingSession || !memoCode) return;
    setChecking(true);
    setCheckNotice(null);
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
      }
    } catch (_) {}

    try {
      const res = await checkGramOnChainDeposit(uid);
      if (res?.success && res?.verified) {
        try {
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
          }
        } catch (_) {}

        setCreditResult({
          gramAmount: Number(res.gramAmount || 0),
          creditedTk: Number(res.creditedTk || 0),
          newBalance: Number(res.newBalance || 0),
          orderId: res.orderId || '',
          usedMemo: memoCode
        });

        if (res.nextMemoCode) {
          setMemoCode(res.nextMemoCode);
        }

        const evtKey = Date.now();
        setSnowEvent({
          key: evtKey,
          palette: 'green',
          rewardBdt: Number(res.creditedTk || 0),
          title: lang === 'bn' ? 'GRAM সেল সফল!' : 'GRAM Sell Credited!'
        });
        setTimeout(() => {
          setSnowEvent(prev => (prev && prev.key === evtKey ? null : prev));
        }, 3650);

        setCheckNotice({
          type: 'success',
          text: lang === 'bn'
            ? `সফল! ${res.gramAmount} GRAM পাওয়া গেছে এবং +৳${Number(res.creditedTk || 0).toLocaleString()} ব্যালেন্সে যোগ হয়েছে।`
            : `Success! Received ${res.gramAmount} GRAM and credited +৳${Number(res.creditedTk || 0).toLocaleString()} BDT.`
        });

        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      try {
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('warning');
        }
      } catch (_) {}

      const isNotFound = Boolean(err?.notFoundYet);
      setCheckNotice({
        type: isNotFound ? 'info' : 'error',
        text: isNotFound
          ? (lang === 'bn'
              ? 'এখনো এই Memo Code দিয়ে কোনো GRAM পাওয়া যায়নি। পাঠানোর ১০–২০ সেকেন্ড পর আবার Check চাপুন।'
              : 'No matching GRAM transfer found yet. Wait 10–20s after sending and tap Check again.')
          : (err?.message || (lang === 'bn' ? 'চেক করা যায়নি, আবার চেষ্টা করুন।' : 'Could not verify right now. Please try again.'))
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-md mx-auto pb-8 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 pt-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
              darkMode
                ? 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.12]'
                : 'bg-white border-violet-200/80 text-slate-700 shadow-2xs hover:bg-violet-50'
            }`}
          >
            <ArrowLeft size={17} strokeWidth={2.5} />
          </button>
          <div className="min-w-0">
            <h1 className={`text-[17px] font-black tracking-tight leading-tight truncate ${
              darkMode ? 'text-white' : 'text-[#1E1B4B]'
            }`}>
              {lang === 'bn' ? 'অন-চেইন GRAM ডিপোজিট' : 'On-Chain GRAM Deposit'}
            </h1>
            <p className={`text-[11px] font-semibold truncate ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              {lang === 'bn' ? 'ওয়ালেট কানেক্ট ছাড়াই সরাসরি ডিপোজিট করুন' : 'Direct deposit • No wallet connect'}
            </p>
          </div>
        </div>

        <div className={`px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold tabular-nums shrink-0 ${
          darkMode
            ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
            : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
        }`}>
          1 GRAM ≈ ৳{gramRate}
        </div>
      </div>

      {/* Live Credited Success Card */}
      {creditResult && (
        <div className={`mb-4 p-4 rounded-[24px] border animate-in zoom-in-95 duration-200 ${
          darkMode
            ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-100'
            : 'bg-emerald-50/90 border-emerald-200 text-emerald-950 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.28)]'
        }`}>
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle2 size={19} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[13.5px] font-black leading-tight">
                {lang === 'bn' ? 'ডিপোজিট সফলভাবে যোগ হয়েছে!' : 'Deposit Credited Successfully!'}
              </p>
              <p className={`text-[11px] font-semibold ${darkMode ? 'text-emerald-300/90' : 'text-emerald-700'}`}>
                {creditResult.gramAmount} GRAM → +৳{creditResult.creditedTk.toLocaleString()} BDT
              </p>
            </div>
          </div>
          <div className={`rounded-xl px-3 py-2 text-[11px] flex items-center justify-between ${
            darkMode ? 'bg-black/25 text-emerald-200' : 'bg-white/80 text-emerald-900 border border-emerald-200/60'
          }`}>
            <span className="font-semibold">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
            <span className="font-black font-mono text-[12.5px]">৳{creditResult.newBalance.toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Main On-Chain Deposit Card */}
      <div className={`relative rounded-[26px] border p-4 overflow-hidden ${
        darkMode
          ? 'bg-[#0E1526]/95 border-violet-400/20 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.75)]'
          : 'bg-white border-violet-200/80 shadow-[0_16px_38px_-18px_rgba(109,40,217,0.22)]'
      }`}>
        {/* Top Coin Summary Row */}
        <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-dashed border-violet-400/20">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-2xl border p-2 flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-white/[0.05] border-white/[0.1]' : 'bg-violet-50/70 border-violet-100'
            }`}>
              <img src={`${import.meta.env.BASE_URL}gram.svg`} alt="GRAM" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`text-[14.5px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  GRAM
                </span>
                <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase ${
                  darkMode ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-[#6D28D9]'
                }`}>
                  TON Network
                </span>
              </div>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? `যেকোনো ওয়ালেট থেকে পাঠান • নূন্যতম ${minGram} GRAM`
                  : `Send from any TON wallet • Min ${minGram} GRAM`}
              </p>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black ${
            darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {lang === 'bn' ? 'অটো চেক' : 'Auto Verify'}
          </span>
        </div>

        {loadingSession ? (
          <div className="space-y-3 animate-pulse py-2">
            <div className={`h-20 rounded-2xl ${darkMode ? 'bg-slate-800/80' : 'bg-violet-50'}`} />
            <div className={`h-20 rounded-2xl ${darkMode ? 'bg-slate-800/80' : 'bg-fuchsia-50/80'}`} />
            <div className={`h-16 rounded-2xl ${darkMode ? 'bg-slate-800/60' : 'bg-amber-50/80'}`} />
          </div>
        ) : sessionError ? (
          <div className="py-5 text-center space-y-3">
            <p className="text-[12.5px] font-bold text-rose-500">{sessionError}</p>
            <button
              type="button"
              onClick={loadSession}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-violet-600 text-white text-[12px] font-bold cursor-pointer active:scale-95"
            >
              <RefreshCw size={13} />
              <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Step 1: Master Wallet Address */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                  darkMode ? 'text-slate-300' : 'text-slate-600'
                }`}>
                  <span className="w-4 h-4 rounded-full bg-violet-600 text-white text-[9.5px] font-black flex items-center justify-center">1</span>
                  {lang === 'bn' ? 'TrustPay মাস্টার অ্যাড্রেস (TON)' : 'TrustPay Master Address (TON)'}
                </span>
              </div>
              <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${
                darkMode
                  ? 'bg-white/[0.04] border-white/[0.09]'
                  : 'bg-slate-50/90 border-slate-200/90'
              }`}>
                <code className={`text-[11.5px] font-mono font-bold break-all leading-relaxed ${
                  darkMode ? 'text-slate-100' : 'text-slate-800'
                }`}>
                  {masterAddress}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(masterAddress, 'address')}
                  className={`shrink-0 h-9 px-3 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 transition active:scale-92 cursor-pointer touch-manipulation ${
                    copiedField === 'address'
                      ? 'bg-emerald-500 text-white'
                      : (darkMode
                          ? 'bg-violet-500/20 text-violet-200 border border-violet-400/30 hover:bg-violet-500/30'
                          : 'bg-violet-600 text-white shadow-sm hover:bg-violet-700')
                  }`}
                >
                  {copiedField === 'address' ? <Check size={13} strokeWidth={3} /> : <Copy size={13} />}
                  <span>{copiedField === 'address' ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
            </div>

            {/* Step 2: Mandatory Unique Memo / Comment Code */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
                  darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]'
                }`}>
                  <span className="w-4 h-4 rounded-full bg-fuchsia-600 text-white text-[9.5px] font-black flex items-center justify-center">2</span>
                  {lang === 'bn' ? 'Memo / Comment কোড' : 'Memo / Comment Code'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                  darkMode ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35' : 'bg-rose-50 text-rose-600 border border-rose-200'
                }`}>
                  {lang === 'bn' ? 'অবশ্যই দিতে হবে' : 'Mandatory'}
                </span>
              </div>
              <div
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2.5 ${
                  darkMode
                    ? 'bg-gradient-to-r from-violet-950/60 to-fuchsia-950/45 border-fuchsia-400/35'
                    : 'bg-gradient-to-r from-violet-50/90 to-fuchsia-50/80 border-violet-300/80'
                }`}
              >
                <div className="min-w-0">
                  <code className={`text-[20px] font-mono font-black tracking-[0.14em] block leading-none ${
                    darkMode ? 'text-white' : 'text-[#4C1D95]'
                  }`}>
                    {memoCode}
                  </code>
                  <span className={`text-[10px] font-semibold mt-1 block ${
                    darkMode ? 'text-violet-300/80' : 'text-violet-700/80'
                  }`}>
                    {lang === 'bn' ? 'শুধু আপনার অ্যাকাউন্টের জন্য ইউনিক কোড' : 'Unique code for your account'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(memoCode, 'memo')}
                  className={`shrink-0 h-10 px-3.5 rounded-xl text-[11.5px] font-black flex items-center gap-1.5 transition active:scale-92 cursor-pointer touch-manipulation ${
                    copiedField === 'memo'
                      ? 'bg-emerald-500 text-white'
                      : 'text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.6)]'
                  }`}
                  style={copiedField !== 'memo' ? { background: 'linear-gradient(110deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' } : undefined}
                >
                  {copiedField === 'memo' ? <Check size={14} strokeWidth={3} /> : <Copy size={14} />}
                  <span>{copiedField === 'memo' ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
            </div>

            {/* Strict Warning Note about Memo Code */}
            <div className={`p-3.5 rounded-2xl border flex items-start gap-2.5 ${
              darkMode
                ? 'bg-amber-950/30 border-amber-500/35 text-amber-200'
                : 'bg-amber-50/95 border-amber-300/80 text-amber-950'
            }`}>
              <AlertTriangle size={17} strokeWidth={2.4} className="text-amber-500 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed font-semibold">
                <p className={`font-black text-[11.5px] mb-0.5 ${darkMode ? 'text-amber-300' : 'text-amber-800'}`}>
                  {lang === 'bn' ? 'জরুরি সতর্কতা (Memo Code আবশ্যক):' : 'Important Warning (Memo Code Required):'}
                </p>
                {lang === 'bn'
                  ? 'GRAM পাঠানোর সময় অবশ্যই Comment / Memo বক্সে উপরের Memo Code-টি দিতে হবে। Memo Code ছাড়া GRAM পাঠালে TrustPay এর কোনো দায়ভার নেবে না এবং ব্যালেন্স অটো যোগ হবে না।'
                  : 'You MUST include the Memo Code above in the Comment / Memo field when sending GRAM. If you send GRAM without the Memo Code, TrustPay will NOT be responsible and your balance cannot be credited automatically.'}
              </div>
            </div>

            {/* Check Status Notice */}
            {checkNotice && (
              <div className={`p-3 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 animate-in fade-in duration-150 ${
                checkNotice.type === 'success'
                  ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                  : checkNotice.type === 'error'
                    ? (darkMode ? 'bg-rose-500/15 border-rose-400/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700')
                    : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-700')
              }`}>
                {checkNotice.type === 'success'
                  ? <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                  : <Info size={15} className="shrink-0 mt-0.5" />}
                <span className="leading-snug">{checkNotice.text}</span>
              </div>
            )}

            {/* Primary Check Deposit Button */}
            <button
              type="button"
              onClick={handleCheckDeposit}
              disabled={checking}
              style={{
                background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                boxShadow: '0 12px 26px -8px rgba(139, 92, 246, 0.58), inset 0 1px 0 rgba(255,255,255,0.38)'
              }}
              className="w-full h-[50px] rounded-2xl text-white text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-70 cursor-pointer touch-manipulation"
            >
              {checking ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{lang === 'bn' ? 'ব্লকচেইন চেক করা হচ্ছে...' : 'Checking Blockchain...'}</span>
                </>
              ) : (
                <>
                  <RefreshCw size={16} strokeWidth={2.6} />
                  <span>{lang === 'bn' ? 'পেমেন্ট চেক করুন (Check Deposit)' : 'Check Deposit'}</span>
                </>
              )}
            </button>

            {/* Footer Security Pill */}
            <div className={`pt-1 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <ShieldCheck size={13} className="text-emerald-500" />
              <span>
                {lang === 'bn'
                  ? 'অন-চেইন ভেরিফাই হওয়া মাত্রই ব্যালেন্সে ৳ যোগ হবে'
                  : 'Instant BDT credit once verified on TON blockchain'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
