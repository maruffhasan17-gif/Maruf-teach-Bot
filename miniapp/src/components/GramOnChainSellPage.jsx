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
  Info
} from 'lucide-react';
import { fetchGramOnChainSession, checkGramOnChainDeposit } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import wisteriaCascadeArt from '../assets/wisteria-cascade-art.webp';

// Official TON Blue Diamond Network Logo
function TonNetworkLogo({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <circle cx="28" cy="28" r="28" fill="#0098EA" />
      <path d="M37.5603 15.6277H18.4386C14.9228 15.6277 12.6944 19.4202 14.4632 22.4861L26.2644 42.9409C27.0345 44.2765 28.9644 44.2765 29.7345 42.9409L41.5381 22.4861C43.3045 19.4251 41.0761 15.6277 37.5627 15.6277H37.5603ZM26.2548 36.8068L23.6847 31.8327L17.4833 20.7414C17.0742 20.0315 17.5795 19.1218 18.4362 19.1218H26.2524V36.8092L26.2548 36.8068ZM38.5108 20.739L32.3118 31.8351L29.7417 36.8068V19.1194H37.5579C38.4146 19.1194 38.9199 20.0291 38.5108 20.739Z" fill="white" />
    </svg>
  );
}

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
  const [minGram, setMinGram] = useState(0.10);

  const [copiedField, setCopiedField] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState(null);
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
      if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
        window.playAppSound('copy');
      } else if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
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
          title: lang === 'bn' ? 'GRAM ডিপোজিট সফল!' : 'GRAM Credited!'
        });
        setTimeout(() => {
          setSnowEvent(prev => (prev && prev.key === evtKey ? null : prev));
        }, 3650);

        setCheckNotice({
          type: 'success',
          text: lang === 'bn'
            ? `সফল! ${res.gramAmount} GRAM → +৳${Number(res.creditedTk || 0).toLocaleString()} যোগ হয়েছে।`
            : `Success! ${res.gramAmount} GRAM → +৳${Number(res.creditedTk || 0).toLocaleString()} credited.`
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
              ? 'এখনো এই Memo Code দিয়ে কোনো GRAM পাওয়া যায়নি। পাঠানোর ১০–২০ সেকেন্ড পর আবার চেক করুন।'
              : 'No matching GRAM transfer found yet. Wait 10–20s after sending and tap Check again.')
          : (err?.message || (lang === 'bn' ? 'চেক করা যায়নি, আবার চেষ্টা করুন।' : 'Could not verify right now. Please try again.'))
      });
    } finally {
      setChecking(false);
    }
  };

  if (loadingSession) {
    return (
      <div className="relative max-w-md mx-auto pb-8" aria-busy="true">
        {/* 1. Top Bar Skeleton */}
        <div className="flex items-center justify-between gap-2 pt-2 mb-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                darkMode
                  ? 'bg-white/[0.06] border-white/[0.1] text-slate-200'
                  : 'bg-white border-violet-200/80 text-slate-700 shadow-2xs'
              }`}
            >
              <ArrowLeft size={17} strokeWidth={2.5} />
            </button>
            <div className="h-5 w-32 rounded-full tp-skel" />
          </div>
          <div className="h-7 w-28 rounded-full tp-skel" />
        </div>

        {/* 2. Hero Coin + Network Skeleton */}
        <div className="px-1 mb-5 flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl tp-skel shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-4 w-28 rounded-full tp-skel" />
              <div className="h-4 w-20 rounded-full tp-skel" />
            </div>
            <div className="h-3 w-44 rounded-full tp-skel" />
          </div>
        </div>

        {/* 3. Unified Master TON Address + Memo + Minimum Card Skeleton */}
        <div className={`rounded-[28px] border p-5 space-y-4 ${
          darkMode
            ? 'bg-[#0F1629]/95 border-violet-400/15'
            : 'bg-white/95 border-violet-200/70'
        }`}>
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-36 rounded-full tp-skel" />
            <div className="h-6 w-14 rounded-full tp-skel" />
          </div>
          <div className="h-14 w-full rounded-2xl tp-skel" />

          <div className={`border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

          <div className="flex items-center justify-between">
            <div className="h-3.5 w-36 rounded-full tp-skel" />
            <div className="h-5 w-16 rounded-full tp-skel" />
          </div>
          <div className="h-14 w-full rounded-2xl tp-skel" />

          <div className={`border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

          <div className="flex items-center justify-between">
            <div className="h-3.5 w-32 rounded-full tp-skel" />
            <div className="h-4 w-20 rounded-full tp-skel" />
          </div>
        </div>

        {/* 4. CTA Pill Skeleton */}
        <div className="mt-4 h-[52px] w-full rounded-full tp-skel" />

        {/* 5. Footer Warning Skeleton */}
        <div className="mt-4 px-1.5 space-y-2">
          <div className="h-3 w-full rounded-full tp-skel" />
          <div className="h-3 w-3/4 rounded-full tp-skel" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative max-w-md mx-auto pb-8 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Subtle Signature Botanical Watermark */}
      <div
        className="pointer-events-none select-none absolute -right-4 top-6 w-[175px] h-[220px] overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)'
        }}
      >
        <img
          src={wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.18] brightness-125' : 'opacity-[0.28]'}`}
        />
      </div>

      {/* 1. Clean Top Bar (Never Truncated) */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-2 mb-5">
        <div className="flex items-center gap-2.5">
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
          <h1 className={`text-[18px] font-black tracking-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            {lang === 'bn' ? 'GRAM ডিপোজিট' : 'GRAM Deposit'}
          </h1>
        </div>

        <span className={`px-3 py-1 rounded-full border text-[11px] font-extrabold tabular-nums ${
          darkMode
            ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
            : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
        }`}>
          1 GRAM = ৳{gramRate}
        </span>
      </div>

      {/* 2. Open Card-less Hero Header */}
      <div className="relative z-10 px-1 mb-5">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl border p-2.5 flex items-center justify-center shrink-0 ${
            darkMode
              ? 'bg-[#121A30] border-violet-400/25 shadow-lg'
              : 'bg-white border-violet-100 shadow-[0_10px_24px_-12px_rgba(109,40,217,0.28)]'
          }`}>
            <img src={`${import.meta.env.BASE_URL}gram.svg`} alt="GRAM" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[15px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                TON Network
              </span>
              <span className={`inline-flex items-center gap-1 pl-1 pr-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100/90 text-sky-700'
              }`}>
                <TonNetworkLogo size={13} />
                <span>TON • MEMO</span>
              </span>
            </div>
            <p className={`text-[12px] font-medium mt-0.5 flex items-center gap-1.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {lang === 'bn' ? `নূন্যতম ${minGram.toFixed(2)} GRAM • ৳০ ফি` : `Min ${minGram.toFixed(2)} GRAM • Zero Fee`}
            </p>
          </div>
        </div>
      </div>

      {/* Credited Success Card */}
      {creditResult && (
        <div className={`relative z-10 mb-4 p-4 rounded-[24px] border animate-in zoom-in-95 duration-200 ${
          darkMode
            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-100'
            : 'bg-emerald-50/95 border-emerald-200 text-emerald-950 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.28)]'
        }`}>
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[13.5px] font-black leading-tight">
                {lang === 'bn' ? 'ডিপোজিট সফল!' : 'Deposit Credited!'}
              </p>
              <p className={`text-[11px] font-bold ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                {creditResult.gramAmount} GRAM → +৳{creditResult.creditedTk.toLocaleString()}
              </p>
            </div>
          </div>
          <div className={`flex items-center justify-between text-[11.5px] pt-2 border-t ${
            darkMode ? 'border-emerald-500/20 text-emerald-200' : 'border-emerald-200/80 text-emerald-900'
          }`}>
            <span className="opacity-80">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
            <span className="font-mono font-black text-[13px]">৳{creditResult.newBalance.toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* 3. SINGLE Clean Unified Glass Card (Zero Box-Inside-Box Clutter!) */}
      <div className={`relative z-10 rounded-[28px] border p-5 ${
        darkMode
          ? 'bg-[#0F1629]/95 border-violet-400/20 shadow-[0_18px_44px_-18px_rgba(0,0,0,0.75)]'
          : 'bg-white/95 border-violet-200/75 shadow-[0_18px_40px_-20px_rgba(109,40,217,0.22)]'
      }`}>
        {loadingSession ? (
          <div className="space-y-4 animate-pulse py-2">
            <div className={`h-4 w-32 rounded-full ${darkMode ? 'bg-slate-800' : 'bg-violet-100'}`} />
            <div className={`h-14 rounded-2xl ${darkMode ? 'bg-slate-800/80' : 'bg-slate-100'}`} />
            <div className={`h-14 rounded-2xl ${darkMode ? 'bg-slate-800/70' : 'bg-violet-50'}`} />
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
          <>
            {/* Part 1: Master TON Address */}
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? '১. TrustPay মাস্টার অ্যাড্রেস' : '1. Master TON Address'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(masterAddress, 'address')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition active:scale-92 cursor-pointer ${
                  copiedField === 'address'
                    ? 'bg-emerald-500 text-white'
                    : (darkMode ? 'bg-white/10 text-violet-200' : 'bg-violet-50 text-[#6D28D9]')
                }`}
              >
                {copiedField === 'address' ? <Check size={11.5} strokeWidth={3} /> : <Copy size={11} />}
                <span>{copiedField === 'address' ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
              </button>
            </div>

            <div className={`p-3.5 rounded-2xl ${darkMode ? 'bg-white/[0.04]' : 'bg-slate-50/95'}`}>
              <code className={`block text-[12.5px] font-mono font-bold break-all leading-relaxed ${
                darkMode ? 'text-slate-100' : 'text-[#1E1B4B]'
              }`}>
                {masterAddress}
              </code>
            </div>

            {/* Dashed Hairline Divider */}
            <div className={`my-4 border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

            {/* Part 2: Unique Mandatory Memo Code */}
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? '২. Memo / Comment কোড' : '2. Memo / Comment Code'}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                darkMode ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-50 text-rose-600'
              }`}>
                {lang === 'bn' ? 'বাধ্যতামূলক' : 'Required'}
              </span>
            </div>

            <div className={`p-3 rounded-2xl flex items-center justify-between gap-3 ${
              darkMode
                ? 'bg-gradient-to-r from-violet-950/60 to-fuchsia-950/40'
                : 'bg-gradient-to-r from-violet-50/90 to-fuchsia-50/75'
            }`}>
              <code className={`text-[15.5px] font-mono font-black tracking-[0.08em] leading-none ${
                darkMode ? 'text-white' : 'text-[#4C1D95]'
              }`}>
                {memoCode}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(memoCode, 'memo')}
                className={`shrink-0 h-8 px-3 rounded-full text-[11px] font-black flex items-center gap-1.5 transition active:scale-92 cursor-pointer touch-manipulation ${
                  copiedField === 'memo'
                    ? 'bg-emerald-500 text-white'
                    : 'text-white shadow-[0_6px_14px_-5px_rgba(139,92,246,0.55)]'
                }`}
                style={copiedField !== 'memo' ? { background: 'linear-gradient(110deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' } : undefined}
              >
                {copiedField === 'memo' ? <Check size={12.5} strokeWidth={3} /> : <Copy size={12} />}
                <span>{copiedField === 'memo' ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
              </button>
            </div>

            {/* Dashed Hairline Divider + Part 3: Minimum Deposit 0.10 GRAM */}
            <div className={`my-3.5 border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

            <div className="flex items-center justify-between">
              <span className={`text-[11.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? '৩. নূন্যতম ডিপোজিট' : '3. Minimum Deposit'}
              </span>
              <span className={`text-[13px] font-black font-mono ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                {minGram.toFixed(2)} GRAM
              </span>
            </div>
          </>
        )}
      </div>

      {/* Status Notice */}
      {checkNotice && (
        <div className={`relative z-10 mt-3.5 px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 animate-in fade-in duration-150 ${
          checkNotice.type === 'success'
            ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
            : checkNotice.type === 'error'
              ? (darkMode ? 'bg-rose-500/15 border-rose-400/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700')
              : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
        }`}>
          {checkNotice.type === 'success'
            ? <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            : <Info size={15} className="shrink-0 mt-0.5" />}
          <span className="leading-snug">{checkNotice.text}</span>
        </div>
      )}

      {/* 4. Signature Luminous Pill CTA Button */}
      <div className="relative z-10 mt-4">
        <button
          type="button"
          onClick={handleCheckDeposit}
          disabled={checking || loadingSession}
          style={{
            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            boxShadow: '0 14px 28px -10px rgba(139, 92, 246, 0.6), inset 0 1px 0 rgba(255,255,255,0.4)'
          }}
          className="w-full h-[52px] rounded-full text-white text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-65 cursor-pointer touch-manipulation"
        >
          {checking ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>{lang === 'bn' ? 'ব্লকচেইন চেক হচ্ছে...' : 'Checking Deposit...'}</span>
            </>
          ) : (
            <>
              <RefreshCw size={16} strokeWidth={2.6} />
              <span>{lang === 'bn' ? 'পেমেন্ট চেক করুন' : 'Check Deposit'}</span>
            </>
          )}
        </button>
      </div>

      {/* 5. Clean Minimalist Warning Note (Zero Heavy Clutter) */}
      <div className="relative z-10 mt-4 px-1.5 space-y-2">
        <div className={`flex items-start gap-2 text-[11px] leading-relaxed font-medium ${
          darkMode ? 'text-amber-300/85' : 'text-amber-800/90'
        }`}>
          <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
          <span>
            {lang === 'bn'
              ? 'অবশ্যই Comment / Memo বক্সে উপরের Memo Code-টি দিন। Memo Code ছাড়া GRAM পাঠালে TrustPay এর কোনো দায়ভার নেবে না।'
              : 'You MUST include the Memo Code above in the Comment / Memo field. TrustPay is not responsible for transfers sent without the Memo Code.'}
          </span>
        </div>

        <div className={`flex items-center gap-1.5 text-[10.5px] font-semibold ${
          darkMode ? 'text-slate-500' : 'text-slate-400'
        }`}>
          <ShieldCheck size={13} className="text-emerald-500" />
          <span>{lang === 'bn' ? 'অন-চেইন ভেরিফাই হওয়া মাত্রই ব্যালেন্সে ৳ যোগ হবে' : 'Instant BDT credit once verified on TON'}</span>
        </div>
      </div>
    </div>
  );
}
