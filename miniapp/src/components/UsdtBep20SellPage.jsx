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
  ExternalLink,
  Info,
  Hash,
  ChevronDown
} from 'lucide-react';
import {
  fetchUsdtBep20Session,
  checkUsdtBep20Deposit,
  fetchUsdtTonOnchainSession,
  checkUsdtTonOnchainDeposit
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import lotusLineArt from '../assets/lotus-line-art.webp';

// Official BNB Smart Chain (BEP-20) Gold Diamond Icon
function BscNetworkLogo({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
      <path d="M12.116 14.404L16 10.52L19.886 14.406L22.146 12.146L16 6L9.856 12.144L12.116 14.404ZM6 16L8.26 13.74L10.52 16L8.26 18.26L6 16ZM12.116 17.596L16 21.48L19.886 17.594L22.146 19.853L16 26L9.856 19.856L9.853 19.853L12.116 17.596ZM21.48 16L23.74 13.74L26 16L23.74 18.26L21.48 16ZM18.292 15.998L16 13.706L14.306 15.4L14.111 15.595L13.71 15.996L13.706 16L13.71 16.004L16 18.294L18.292 16.002L18.295 16L18.292 15.998Z" fill="#FFFFFF" />
    </svg>
  );
}

// Official The Open Network (TON) Blue Diamond Icon
function TonNetworkLogo({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <circle cx="16" cy="16" r="16" fill="#0098EA" />
      <path d="M10.4 10.5H21.6C22.9 10.5 23.7 11.9 23 13L17.1 22.8C16.6 23.6 15.4 23.6 14.9 22.8L9 13C8.3 11.9 9.1 10.5 10.4 10.5ZM15.2 19.8V12.2H11.1C10.7 12.2 10.5 12.6 10.7 12.9L15.2 19.8ZM16.8 19.8L21.3 12.9C21.5 12.6 21.3 12.2 20.9 12.2H16.8V19.8Z" fill="#FFFFFF" />
    </svg>
  );
}

export default function UsdtBep20SellPage({
  user,
  lang = 'bn',
  darkMode = false,
  sellRates = { USDT: 118 },
  onBack,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const [selectedNetwork, setSelectedNetwork] = useState('BEP20'); // 'BEP20' | 'TON'
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [depositAddress, setDepositAddress] = useState('');
  const [tonMemoCode, setTonMemoCode] = useState('');
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [usdtRate, setUsdtRate] = useState(Number(sellRates?.USDT || 118));
  const [networkFee, setNetworkFee] = useState(0.05);
  const [minDeposit, setMinDeposit] = useState(1.0);
  const [confirmationsReq, setConfirmationsReq] = useState(6);
  const [recentDeposits, setRecentDeposits] = useState([]);

  const [calcInput, setCalcInput] = useState('1');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [showTxHashInput, setShowTxHashInput] = useState(false);
  const [txHashInput, setTxHashInput] = useState('');

  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState(null);
  const [creditResult, setCreditResult] = useState(null);
  const [snowEvent, setSnowEvent] = useState(null);

  const loadSession = useCallback(async (targetNet = selectedNetwork) => {
    setLoadingSession(true);
    setSessionError('');
    setCheckNotice(null);
    setShowTxHashInput(false);
    try {
      const res = targetNet === 'TON'
        ? await fetchUsdtTonOnchainSession(uid)
        : await fetchUsdtBep20Session(uid);
      if (res?.success) {
        setDepositAddress(res.address || res.masterAddress || '');
        setTonMemoCode(targetNet === 'TON' ? String(res.memoCode || '') : '');
        if (res.usdtSellRate) setUsdtRate(Number(res.usdtSellRate));
        if (res.networkFeeUsdt !== undefined) setNetworkFee(Number(res.networkFeeUsdt));
        if (res.minDepositUsdt !== undefined) setMinDeposit(Number(res.minDepositUsdt));
        if (res.confirmationsRequired) setConfirmationsReq(Number(res.confirmationsRequired));
        if (Array.isArray(res.recentDeposits)) setRecentDeposits(res.recentDeposits);
      } else {
        setSessionError(res?.error || (lang === 'bn' ? 'অ্যাড্রেস লোড করা যায়নি।' : 'Failed to load deposit address.'));
      }
    } catch (e) {
      setSessionError(
        e?.response?.data?.error ||
        (lang === 'bn' ? 'অ্যাড্রেস লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Could not load deposit address.')
      );
    } finally {
      setLoadingSession(false);
    }
  }, [uid, lang, selectedNetwork]);

  useEffect(() => {
    loadSession(selectedNetwork);
  }, [loadSession, selectedNetwork]);

  // Silent live auto-detection every 15s while user stays on Deposit screen (BEP-20 + TON!)
  useEffect(() => {
    if (!depositAddress || loadingSession || creditResult) return;
    let active = true;
    const iv = setInterval(async () => {
      if (!active || checking) return;
      try {
        const res = selectedNetwork === 'TON'
          ? await checkUsdtTonOnchainDeposit(uid)
          : await checkUsdtBep20Deposit(uid, '');
        if (!active) return;
        if (res?.success && res?.verified) {
          setCreditResult({
            grossUsdt: Number(res.grossUsdt || 0),
            networkFeeUsdt: Number(res.networkFeeUsdt || 0),
            netUsdt: Number(res.netUsdt || 0),
            creditedTk: Number(res.creditedTk || 0),
            newBalance: Number(res.newBalance || 0),
            txHash: res.txHash || '',
            orderId: res.orderId || ''
          });
          const evtKey = Date.now();
          setSnowEvent({
            key: evtKey,
            palette: 'green',
            rewardBdt: Number(res.creditedTk || 0),
            title: lang === 'bn' ? 'USDT ডিপোজিট সফল!' : 'USDT Credited!'
          });
          setTimeout(() => {
            setSnowEvent(prev => (prev && prev.key === evtKey ? null : prev));
          }, 3650);
          loadSession();
          if (typeof reloadData === 'function') reloadData();
          if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
        }
      } catch (_) {}
    }, 15000);
    return () => { active = false; clearInterval(iv); };
  }, [depositAddress, loadingSession, creditResult, checking, uid, lang, loadSession, reloadData, selectedNetwork]);

  const handleCopyMemo = () => {
    if (!tonMemoCode) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(tonMemoCode);
      }
      if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
        window.playAppSound('copy');
      }
    } catch (_) {}
    setCopiedMemo(true);
    setTimeout(() => setCopiedMemo(false), 1800);
  };

  const handleCopyAddress = () => {
    if (!depositAddress) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(depositAddress);
      } else {
        const el = document.createElement('textarea');
        el.value = depositAddress;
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
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleCheckDeposit = async () => {
    if (checking || loadingSession || !depositAddress) return;
    setChecking(true);
    setCheckNotice(null);
    try {
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
      }
    } catch (_) {}

    try {
      const res = selectedNetwork === 'TON'
        ? await checkUsdtTonOnchainDeposit(uid)
        : await checkUsdtBep20Deposit(uid, showTxHashInput ? txHashInput.trim() : '');
      if (res?.success && res?.verified) {
        try {
          if (window.Telegram?.WebApp?.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
          }
        } catch (_) {}

        setCreditResult({
          grossUsdt: Number(res.grossUsdt || 0),
          networkFeeUsdt: Number(res.networkFeeUsdt || 0),
          netUsdt: Number(res.netUsdt || 0),
          creditedTk: Number(res.creditedTk || 0),
          newBalance: Number(res.newBalance || 0),
          txHash: res.txHash || '',
          orderId: res.orderId || ''
        });
        setTxHashInput('');

        const evtKey = Date.now();
        setSnowEvent({
          key: evtKey,
          palette: 'green',
          rewardBdt: Number(res.creditedTk || 0),
          title: lang === 'bn' ? 'USDT ডিপোজিট সফল!' : 'USDT Credited!'
        });
        setTimeout(() => {
          setSnowEvent(prev => (prev && prev.key === evtKey ? null : prev));
        }, 3650);

        setCheckNotice({
          type: 'success',
          text: lang === 'bn'
            ? `সফল! ${res.netUsdt} USDT → +৳${Number(res.creditedTk || 0).toLocaleString()} যোগ হয়েছে।`
            : `Success! Net ${res.netUsdt} USDT → +৳${Number(res.creditedTk || 0).toLocaleString()} credited.`
        });

        loadSession();
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      try {
        if (window.Telegram?.WebApp?.HapticFeedback) {
          window.Telegram.WebApp.HapticFeedback.notificationOccurred('warning');
        }
      } catch (_) {}

      if (err?.needsTxHash) {
        setShowTxHashInput(true);
      }

      let msg = err?.message || '';
      if (err?.pendingConfirmations) {
        msg = lang === 'bn'
          ? `ডিপোজিট পাওয়া গেছে (${err.confirmations || 0}/${err.required || confirmationsReq}) — ১০ সেকেন্ড পর আবার চেক করুন।`
          : `Deposit detected (${err.confirmations || 0}/${err.required || confirmationsReq}) — tap Check again in 10s.`;
      } else if (err?.alreadyClaimed) {
        msg = lang === 'bn'
          ? 'এই ডিপোজিটটি ইতিমধ্যেই আপনার ব্যালেন্সে যোগ হয়েছে।'
          : 'This deposit was already credited to your balance.';
      } else if (err?.notFoundYet && !err?.needsTxHash) {
        msg = lang === 'bn'
          ? `এখনো $${minDeposit}+ USDT পাওয়া যায়নি। পাঠানোর ২০ সেকেন্ড পর আবার চেক করুন।`
          : `No confirmed $${minDeposit}+ USDT found yet. Wait ~20s after sending and tap Check again.`;
      }

      setCheckNotice({
        type: err?.pendingConfirmations || err?.notFoundYet ? 'info' : 'error',
        text: msg
      });
    } finally {
      setChecking(false);
    }
  };

  const parsedCalc = Math.max(0, parseFloat(calcInput) || 0);
  const netCalcUsdt = parsedCalc >= minDeposit ? Math.max(0, parsedCalc - networkFee) : 0;
  const estBdt = Math.round(netCalcUsdt * usdtRate * 100) / 100;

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
              <div className="h-4 w-32 rounded-full tp-skel" />
              <div className="h-4 w-16 rounded-full tp-skel" />
            </div>
            <div className="h-3 w-48 rounded-full tp-skel" />
          </div>
        </div>

        {/* 3. Unified Deposit Address + Specs + Calculator Card Skeleton */}
        <div className={`rounded-[28px] border p-5 space-y-4 ${
          darkMode
            ? 'bg-[#0F1629]/95 border-violet-400/15'
            : 'bg-white/95 border-violet-200/70'
        }`}>
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-36 rounded-full tp-skel" />
            <div className="h-3.5 w-14 rounded-full tp-skel" />
          </div>
          <div className="h-14 w-full rounded-2xl tp-skel" />
          <div className="h-11 w-full rounded-full tp-skel" />

          <div className={`border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

          <div className="grid grid-cols-3 gap-3 py-0.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div className="h-2.5 w-12 rounded-full tp-skel" />
                <div className="h-4 w-14 rounded-full tp-skel" />
              </div>
            ))}
          </div>

          <div className={`pt-3.5 border-t flex items-center justify-between ${darkMode ? 'border-white/[0.08]' : 'border-slate-100'}`}>
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-10 rounded-full tp-skel" />
              <div className="h-8 w-24 rounded-full tp-skel" />
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <div className="h-2.5 w-16 rounded-full tp-skel" />
              <div className="h-4 w-16 rounded-full tp-skel" />
            </div>
          </div>
        </div>

        {/* 4. CTA Pill Skeleton */}
        <div className="mt-4 h-[52px] w-full rounded-full tp-skel" />

        {/* 5. Footer Note Skeleton */}
        <div className="mt-4 px-1.5 space-y-2.5">
          <div className="h-3 w-full rounded-full tp-skel" />
          <div className="h-3 w-4/5 rounded-full tp-skel" />
          <div className="flex items-center justify-between pt-1">
            <div className="h-3 w-32 rounded-full tp-skel" />
            <div className="h-3 w-24 rounded-full tp-skel" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative max-w-md mx-auto pb-8 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Subtle Signature TrustPay Botanical Watermark (matches HomePage) */}
      <div
        className="pointer-events-none select-none absolute -right-4 top-6 w-[180px] h-[220px] overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)'
        }}
      >
        <img
          src={lotusLineArt}
          alt=""
          aria-hidden="true"
          className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.26]'}`}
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
            {lang === 'bn' ? 'USDT ডিপোজিট' : 'USDT Deposit'}
          </h1>
        </div>

        <span className={`px-3 py-1 rounded-full border text-[11px] font-extrabold tabular-nums ${
          darkMode
            ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
            : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
        }`}>
          1 USDT = ৳{usdtRate}
        </span>
      </div>

      {/* 1.5 Clean Network Dropdown (Matching Buy Page Signature Style) */}
      <div className="relative z-30 mb-4">
        <label className={`text-[11px] font-black uppercase tracking-wider block mb-1.5 px-1 ${
          darkMode ? 'text-slate-300' : 'text-slate-600'
        }`}>
          {lang === 'bn' ? 'নেটওয়ার্ক (NETWORK)' : 'NETWORK'}
        </label>
        <button
          type="button"
          onClick={() => setNetworkMenuOpen((o) => !o)}
          className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
            darkMode
              ? 'bg-[#0F172A] border-slate-700 text-white'
              : 'bg-white border-slate-200 text-slate-900 shadow-2xs'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedNetwork === 'TON' ? <TonNetworkLogo size={20} /> : <BscNetworkLogo size={20} />}
            <span className="font-black text-xs truncate">
              {selectedNetwork === 'TON' ? 'The Open Network (TON)' : 'BNB Smart Chain (BEP20)'}
            </span>
          </div>
          <ChevronDown size={16} className={`text-slate-400 shrink-0 transition-transform ${networkMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        {networkMenuOpen && (
          <div className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl border shadow-xl z-40 p-1.5 space-y-1 ${
            darkMode ? 'bg-[#0F172A] border-slate-800' : 'bg-white border-slate-200'
          }`}>
            {[
              { id: 'BEP20', name: 'BNB Smart Chain (BEP20)' },
              { id: 'TON', name: 'The Open Network (TON)' }
            ].map((net) => {
              const isSel = selectedNetwork === net.id;
              return (
                <button
                  key={net.id}
                  type="button"
                  onClick={() => {
                    setCreditResult(null);
                    setSelectedNetwork(net.id);
                    setNetworkMenuOpen(false);
                  }}
                  className={`w-full p-2.5 rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                    isSel
                      ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 font-black'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {net.id === 'TON' ? <TonNetworkLogo size={20} /> : <BscNetworkLogo size={20} />}
                    <span className="text-xs truncate font-bold">{net.name}</span>
                  </div>
                  {isSel && <Check size={14} className="text-purple-600 dark:text-purple-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Open Card-less Hero Header */}
      <div className="relative z-10 px-1 mb-5">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl border p-2.5 flex items-center justify-center shrink-0 ${
            darkMode
              ? 'bg-[#121A30] border-emerald-400/25 shadow-lg'
              : 'bg-white border-violet-100 shadow-[0_10px_24px_-12px_rgba(109,40,217,0.28)]'
          }`}>
            <img src={`${import.meta.env.BASE_URL}usdt.svg`} alt="USDT" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[15px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {selectedNetwork === 'TON' ? 'The Open Network' : 'BNB Smart Chain'}
              </span>
              <span className={`inline-flex items-center gap-1 pl-1 pr-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                selectedNetwork === 'TON'
                  ? (darkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-800')
                  : (darkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100/90 text-amber-800')
              }`}>
                {selectedNetwork === 'BEP20' && <BscNetworkLogo size={13} />}
                <span>{selectedNetwork === 'TON' ? 'TON • MEMO' : 'BEP-20'}</span>
              </span>
            </div>
            <p className={`text-[12px] font-medium mt-0.5 flex items-center gap-1.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {selectedNetwork === 'TON'
                ? (lang === 'bn' ? '০ ফি • অবশ্যই Memo কোডসহ USDT (TON) পাঠান' : '$0 Fee • Must include your unique Memo code')
                : (lang === 'bn' ? 'পাঠালেই অটো ক্রেডিট • কোনো Memo লাগবে না' : 'Auto-credits on arrival • No memo needed')}
            </p>
          </div>
        </div>
      </div>

      {/* Credited Success Banner */}
      {creditResult && (
        <div className={`relative z-10 mb-4 p-4 rounded-[24px] border animate-in zoom-in-95 duration-200 ${
          darkMode
            ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-100'
            : 'bg-emerald-50/95 border-emerald-200 text-emerald-950 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.28)]'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 size={18} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-[13.5px] font-black leading-tight">
                  {lang === 'bn' ? 'ডিপোজিট সফল!' : 'Deposit Credited!'}
                </p>
                <p className={`text-[11px] font-bold ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {creditResult.netUsdt} USDT → +৳{creditResult.creditedTk.toLocaleString()}
                </p>
              </div>
            </div>
            {creditResult.txHash && (
              <a
                href={selectedNetwork === 'TON' ? `https://tonviewer.com/transaction/${creditResult.txHash}` : `https://bscscan.com/tx/${creditResult.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 border ${
                  darkMode ? 'bg-white/10 border-white/15 text-emerald-200' : 'bg-white border-emerald-200 text-emerald-700'
                }`}
              >
                <span>TX</span>
                <ExternalLink size={10} />
              </a>
            )}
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
            <div className={`h-4 w-36 rounded-full ${darkMode ? 'bg-slate-800' : 'bg-violet-100'}`} />
            <div className={`h-14 rounded-2xl ${darkMode ? 'bg-slate-800/80' : 'bg-slate-100'}`} />
            <div className={`h-10 rounded-full ${darkMode ? 'bg-slate-800/70' : 'bg-violet-50'}`} />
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
            {/* Personal Address */}
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[11.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {selectedNetwork === 'TON'
                  ? (lang === 'bn' ? 'TON USDT মাস্টার ডিপোজিট অ্যাড্রেস' : 'TON USDT Master Address')
                  : (lang === 'bn' ? 'আপনার BEP-20 ডিপোজিট অ্যাড্রেস' : 'Personal BEP-20 Address')}
              </span>
              <span className={`inline-flex items-center gap-1 text-[10.5px] font-extrabold ${
                selectedNetwork === 'TON'
                  ? (darkMode ? 'text-sky-300' : 'text-sky-700')
                  : (darkMode ? 'text-amber-300' : 'text-amber-700')
              }`}>
                {selectedNetwork === 'BEP20' && <BscNetworkLogo size={12} />}
                <span>{selectedNetwork === 'TON' ? 'TON' : 'BEP-20'}</span>
              </span>
            </div>

            <div className={`p-3.5 rounded-2xl mb-3 ${
              darkMode ? 'bg-white/[0.04]' : 'bg-slate-50/95'
            }`}>
              <code className={`block text-[13px] font-mono font-bold break-all leading-relaxed tracking-tight ${
                darkMode ? 'text-white' : 'text-[#1E1B4B]'
              }`}>
                {depositAddress}
              </code>
            </div>

            <button
              type="button"
              onClick={handleCopyAddress}
              className={`w-full h-11 rounded-full text-[12.5px] font-extrabold flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer touch-manipulation ${
                copiedAddr
                  ? 'bg-emerald-500 text-white shadow-md'
                  : (darkMode
                      ? 'bg-violet-500/18 border border-violet-400/35 text-violet-200 hover:bg-violet-500/25'
                      : 'bg-violet-50 border border-violet-200/90 text-[#6D28D9] hover:bg-violet-100/80')
              }`}
            >
              {copiedAddr ? <Check size={15} strokeWidth={2.8} /> : <Copy size={14} strokeWidth={2.4} />}
              <span>
                {copiedAddr
                  ? (lang === 'bn' ? 'অ্যাড্রেস কপি হয়েছে!' : 'Address Copied!')
                  : (lang === 'bn' ? 'অ্যাড্রেস কপি করুন' : 'Copy Address')}
              </span>
            </button>

            {/* TON Network Unique Mandatory Memo Code Block */}
            {selectedNetwork === 'TON' && tonMemoCode && (
              <div className={`mt-3.5 p-3.5 rounded-2xl border ${
                darkMode ? 'bg-sky-950/35 border-sky-400/35' : 'bg-sky-50/90 border-sky-200'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-black uppercase ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                    {lang === 'bn' ? '🔑 আপনার ইউনিক Memo / Comment (বাধ্যতামূলক!)' : '🔑 Unique Memo / Comment (Required!)'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className={`text-[16px] font-mono font-black tracking-widest ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                    {tonMemoCode}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyMemo}
                    className={`px-3.5 h-8 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer transition active:scale-95 ${
                      copiedMemo
                        ? 'bg-emerald-500 text-white'
                        : 'bg-sky-600 text-white hover:bg-sky-500'
                    }`}
                  >
                    {copiedMemo ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedMemo ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!') : (lang === 'bn' ? 'Memo কপি' : 'Copy Memo')}</span>
                  </button>
                </div>
                <p className={`text-[10.5px] font-semibold mt-1.5 ${darkMode ? 'text-amber-300/90' : 'text-amber-700'}`}>
                  {lang === 'bn'
                    ? '⚠️ TON নেটওয়ার্কে USDT পাঠানোর সময় অবশ্যই এই Memo কোডটি দিন — না দিলে অটো ক্রেডিট হবে না।'
                    : '⚠️ Always paste this Memo when sending USDT on TON network for instant credit.'}
                </p>
              </div>
            )}

            {/* Clean Hairline Divider + Minimalist Open Specs Row */}
            <div className={`my-4 border-t border-dashed ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />

            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <span className={`text-[10.5px] font-semibold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'নূন্যতম' : 'Minimum'}
                </span>
                <span className={`text-[13px] font-black font-mono mt-0.5 block ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {minDeposit} USD
                </span>
              </div>
              <div className={`border-x ${darkMode ? 'border-white/10' : 'border-slate-200/80'}`}>
                <span className={`text-[10.5px] font-semibold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'নেটওয়ার্ক ফি' : 'Network Fee'}
                </span>
                <span className={`text-[13px] font-black font-mono mt-0.5 block ${darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]'}`}>
                  ${networkFee}
                </span>
              </div>
              <div>
                <span className={`text-[10.5px] font-semibold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'সময়' : 'Speed'}
                </span>
                <span className={`text-[13px] font-black font-mono mt-0.5 block ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  20 sec
                </span>
              </div>
            </div>

            {/* Clean Inline BDT Preview Row (No Nested Card) */}
            <div className={`mt-4 pt-3.5 border-t flex items-center justify-between gap-2 ${
              darkMode ? 'border-white/[0.08]' : 'border-slate-100'
            }`}>
              <div className="flex items-center gap-2">
                <span className={`text-[11.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'হিসাব:' : 'Send:'}
                </span>
                <div className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-full border ${
                  darkMode ? 'bg-white/[0.04] border-white/10' : 'bg-slate-50 border-slate-200'
                }`}>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={calcInput}
                    onChange={(e) => setCalcInput(e.target.value)}
                    className={`w-12 text-center font-mono text-[12.5px] font-black bg-transparent outline-none ${
                      darkMode ? 'text-white' : 'text-[#1E1B4B]'
                    }`}
                  />
                  <span className="text-[10px] font-extrabold text-emerald-500">USDT</span>
                </div>
              </div>
              <div className="text-right">
                <span className={`text-[10px] font-semibold block leading-none ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
                  {lang === 'bn' ? 'পাবেন (ফি বাদে)' : 'You Receive'}
                </span>
                <span className={`text-[14.5px] font-black font-mono ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  ৳{estBdt.toLocaleString()}
                </span>
              </div>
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

      {/* Optional TX Hash Input (only shown when user clicks the subtle link) */}
      {showTxHashInput && (
        <div className="relative z-10 mt-3 animate-in fade-in duration-150">
          <input
            type="text"
            value={txHashInput}
            onChange={(e) => setTxHashInput(e.target.value)}
            placeholder="0x... (Paste BscScan TX Hash)"
            className={`w-full px-4 h-11 rounded-2xl border text-[12px] font-mono outline-none ${
              darkMode
                ? 'bg-[#0F1629] border-violet-400/35 text-white placeholder-slate-500'
                : 'bg-white border-violet-200 text-slate-900 placeholder-slate-400'
            }`}
          />
        </div>
      )}

      {/* 4. Signature Luminous Pill CTA Button (Matches HomePage) */}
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
              <span>{lang === 'bn' ? 'চেক করা হচ্ছে...' : 'Checking Deposit...'}</span>
            </>
          ) : (
            <>
              <RefreshCw size={16} strokeWidth={2.6} />
              <span>{lang === 'bn' ? 'পেমেন্ট চেক করুন' : 'Check Deposit'}</span>
            </>
          )}
        </button>
      </div>

      {/* 5. Clean Minimalist Warning + Optional TX Hash Link (Zero Heavy Box!) */}
      <div className="relative z-10 mt-4 px-1.5 space-y-2.5">
        <div className={`flex items-start gap-2 text-[11px] leading-relaxed font-medium ${
          darkMode ? 'text-slate-400' : 'text-slate-500'
        }`}>
          <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
          <span>
            {lang === 'bn'
              ? `শুধুমাত্র BNB Smart Chain (BEP-20) দিয়ে USDT পাঠান। নূন্যতম $${minDeposit}, প্রতি ডিপোজিটে $${networkFee} নেটওয়ার্ক ফি কাটা হবে।`
              : `Send only USDT via BNB Smart Chain (BEP-20). Min $${minDeposit} deposit · $${networkFee} network fee applies.`}
          </span>
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold ${
            darkMode ? 'text-slate-500' : 'text-slate-400'
          }`}>
            <ShieldCheck size={13} className="text-emerald-500" />
            {lang === 'bn' ? '১০০% অন-চেইন সিকিউর' : '100% On-Chain Verified'}
          </span>
          <button
            type="button"
            onClick={() => setShowTxHashInput(v => !v)}
            className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
              darkMode ? 'text-violet-300 hover:text-violet-200' : 'text-[#6D28D9] hover:text-violet-700'
            }`}
          >
            <Hash size={11.5} />
            <span>{showTxHashInput ? (lang === 'bn' ? 'লুকান' : 'Hide TX Hash') : (lang === 'bn' ? 'TX Hash দিয়ে চেক' : 'Verify via TX Hash')}</span>
          </button>
        </div>
      </div>

      {/* Recent BEP-20 Deposits (Clean Airy Rows) */}
      {recentDeposits.length > 0 && (
        <div className="relative z-10 mt-6 px-1">
          <h3 className={`text-[11px] font-extrabold uppercase tracking-wider mb-2.5 ${
            darkMode ? 'text-slate-400' : 'text-slate-500'
          }`}>
            {lang === 'bn' ? 'সাম্প্রতিক ডিপোজিট' : 'Recent Deposits'}
          </h3>
          <div className="space-y-2">
            {recentDeposits.map((dep) => (
              <div
                key={dep.txHash}
                className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                  darkMode ? 'bg-[#0F1629]/85 border-white/[0.07]' : 'bg-white border-slate-200/75 shadow-2xs'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {dep.netUsdt} USDT
                  </p>
                  <p className={`text-[10px] font-mono truncate ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                    {dep.txHash ? `${dep.txHash.slice(0, 10)}...${dep.txHash.slice(-6)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[12.5px] font-black font-mono text-emerald-500">
                    +৳{Number(dep.creditedTk || 0).toLocaleString()}
                  </span>
                  {dep.txHash && (
                    <a
                      href={`https://bscscan.com/tx/${dep.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                        darkMode ? 'border-white/10 text-slate-300' : 'border-slate-200 text-slate-500 bg-slate-50'
                      }`}
                    >
                      <ExternalLink size={11.5} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
