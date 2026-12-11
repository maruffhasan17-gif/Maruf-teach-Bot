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
  Calculator,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { fetchUsdtBep20Session, checkUsdtBep20Deposit } from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';

export default function UsdtBep20SellPage({
  user,
  lang = 'bn',
  darkMode = false,
  sellRates = { USDT: 118 },
  onBack,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [depositAddress, setDepositAddress] = useState('');
  const [usdtRate, setUsdtRate] = useState(Number(sellRates?.USDT || 118));
  const [networkFee, setNetworkFee] = useState(0.05);
  const [minDeposit, setMinDeposit] = useState(1.0);
  const [confirmationsReq, setConfirmationsReq] = useState(6);
  const [recentDeposits, setRecentDeposits] = useState([]);

  const [calcInput, setCalcInput] = useState('10');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [showTxHashInput, setShowTxHashInput] = useState(false);
  const [txHashInput, setTxHashInput] = useState('');

  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState(null);
  const [creditResult, setCreditResult] = useState(null);
  const [snowEvent, setSnowEvent] = useState(null);

  const loadSession = useCallback(async () => {
    setLoadingSession(true);
    setSessionError('');
    try {
      const res = await fetchUsdtBep20Session(uid);
      if (res?.success) {
        setDepositAddress(res.address || '');
        if (res.usdtSellRate) setUsdtRate(Number(res.usdtSellRate));
        if (res.networkFeeUsdt !== undefined) setNetworkFee(Number(res.networkFeeUsdt));
        if (res.minDepositUsdt !== undefined) setMinDeposit(Number(res.minDepositUsdt));
        if (res.confirmationsRequired) setConfirmationsReq(Number(res.confirmationsRequired));
        if (Array.isArray(res.recentDeposits)) setRecentDeposits(res.recentDeposits);
      } else {
        setSessionError(res?.error || (lang === 'bn' ? 'অ্যাড্রেস লোড করা যায়নি।' : 'Failed to load BEP-20 address.'));
      }
    } catch (e) {
      setSessionError(
        e?.response?.data?.error ||
        (lang === 'bn' ? 'অ্যাড্রেস লোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Could not load BEP-20 deposit address.')
      );
    } finally {
      setLoadingSession(false);
    }
  }, [uid, lang]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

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
      if (window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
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
      const res = await checkUsdtBep20Deposit(uid, showTxHashInput ? txHashInput.trim() : '');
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
          title: lang === 'bn' ? 'USDT সেল সফল!' : 'USDT Sell Credited!'
        });
        setTimeout(() => {
          setSnowEvent(prev => (prev && prev.key === evtKey ? null : prev));
        }, 3650);

        setCheckNotice({
          type: 'success',
          text: lang === 'bn'
            ? `সফল! ${res.grossUsdt} USDT (ফি $${res.networkFeeUsdt} বাদে ${res.netUsdt} USDT) → +৳${Number(res.creditedTk || 0).toLocaleString()} যোগ হয়েছে।`
            : `Success! ${res.grossUsdt} USDT (Net ${res.netUsdt} after $${res.networkFeeUsdt} fee) → +৳${Number(res.creditedTk || 0).toLocaleString()} credited.`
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
          ? `ডিপোজিট পাওয়া গেছে! ব্লক কনফার্মেশন হচ্ছে (${err.confirmations || 0}/${err.required || confirmationsReq}) — ১০ সেকেন্ড পর আবার চেক করুন।`
          : `Deposit detected! Confirming on BSC (${err.confirmations || 0}/${err.required || confirmationsReq}) — tap Check again in 10s.`;
      } else if (err?.alreadyClaimed) {
        msg = lang === 'bn'
          ? 'এই USDT ডিপোজিটটি ইতিমধ্যেই আপনার ব্যালেন্সে যোগ করা হয়েছে।'
          : 'This USDT deposit has already been credited to your balance.';
      } else if (err?.notFoundYet && !err?.needsTxHash) {
        msg = lang === 'bn'
          ? `এখনো নূন্যতম $${minDeposit} USDT (BEP-20) ডিপোজিট পাওয়া যায়নি। পাঠানোর ২০–৩০ সেকেন্ড পর আবার চেক করুন।`
          : `No confirmed USDT (BEP-20) deposit >= $${minDeposit} found yet. Wait 20–30s after sending and tap Check again.`;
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

  return (
    <div className="max-w-md mx-auto pb-8 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 pt-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
              darkMode
                ? 'bg-white/[0.06] border-white/[0.1] text-slate-200 hover:bg-white/[0.12]'
                : 'bg-white border-emerald-200/80 text-slate-700 shadow-2xs hover:bg-emerald-50'
            }`}
          >
            <ArrowLeft size={17} strokeWidth={2.5} />
          </button>
          <div className="min-w-0">
            <h1 className={`text-[17px] font-black tracking-tight leading-tight truncate ${
              darkMode ? 'text-white' : 'text-[#0F172A]'
            }`}>
              {lang === 'bn' ? 'USDT (BEP-20) ডিপোজিট' : 'USDT (BEP-20) Deposit'}
            </h1>
            <p className={`text-[11px] font-semibold truncate ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              {lang === 'bn' ? 'আপনার পার্সোনাল BEP-20 অ্যাড্রেস • অটো ক্রেডিট' : 'Your personal BEP-20 address • Auto credit'}
            </p>
          </div>
        </div>

        <div className={`px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold tabular-nums shrink-0 ${
          darkMode
            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
        }`}>
          1 USDT ≈ ৳{usdtRate}
        </div>
      </div>

      {/* Credited Success Card */}
      {creditResult && (
        <div className={`mb-4 p-4 rounded-[24px] border animate-in zoom-in-95 duration-200 ${
          darkMode
            ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-100'
            : 'bg-emerald-50/95 border-emerald-200 text-emerald-950 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.28)]'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <CheckCircle2 size={19} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-[13.5px] font-black leading-tight">
                  {lang === 'bn' ? 'USDT ডিপোজিট সফল হয়েছে!' : 'USDT Deposit Credited!'}
                </p>
                <p className={`text-[11px] font-bold ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  +৳{creditResult.creditedTk.toLocaleString()} BDT
                </p>
              </div>
            </div>
            {creditResult.txHash && (
              <a
                href={`https://bscscan.com/tx/${creditResult.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 border ${
                  darkMode ? 'bg-white/10 border-white/15 text-emerald-200' : 'bg-white border-emerald-200 text-emerald-700'
                }`}
              >
                <span>BscScan</span>
                <ExternalLink size={10} />
              </a>
            )}
          </div>
          <div className={`rounded-xl p-2.5 text-[11px] space-y-1.5 ${
            darkMode ? 'bg-black/25 text-emerald-100' : 'bg-white/85 text-emerald-950 border border-emerald-200/70'
          }`}>
            <div className="flex justify-between">
              <span className="opacity-75">{lang === 'bn' ? 'মোট প্রাপ্ত USDT' : 'Gross Received'}</span>
              <span className="font-mono font-bold">{creditResult.grossUsdt} USDT</span>
            </div>
            <div className="flex justify-between text-amber-600 dark:text-amber-300">
              <span>{lang === 'bn' ? 'নেটওয়ার্ক ফি' : 'Network Fee'}</span>
              <span className="font-mono font-bold">-${creditResult.networkFeeUsdt} USDT</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-emerald-500/20">
              <span className="font-bold">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
              <span className="font-mono font-black text-[12.5px]">৳{creditResult.newBalance.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Personal BEP-20 Address Card */}
      <div className={`relative rounded-[26px] border p-4 overflow-hidden ${
        darkMode
          ? 'bg-[#0E1526]/95 border-emerald-400/20 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.75)]'
          : 'bg-white border-emerald-200/80 shadow-[0_16px_38px_-18px_rgba(16,185,129,0.2)]'
      }`}>
        {/* Top Asset Header */}
        <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-dashed border-emerald-400/25">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-2xl border p-2 flex items-center justify-center shrink-0 ${
              darkMode ? 'bg-white/[0.05] border-white/[0.1]' : 'bg-emerald-50/70 border-emerald-100'
            }`}>
              <img src={`${import.meta.env.BASE_URL}usdt.svg`} alt="USDT" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`text-[14.5px] font-black ${darkMode ? 'text-white' : 'text-[#0F172A]'}`}>USDT</span>
                <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-extrabold uppercase ${
                  darkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                }`}>BEP-20 (BSC)</span>
              </div>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? `নূন্যতম $${minDeposit} • নেটওয়ার্ক ফি $${networkFee}`
                  : `Min $${minDeposit} • Network Fee $${networkFee}`}
              </p>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black ${
            darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {lang === 'bn' ? 'সিকিউর ভল্ট' : 'Zero-Trust'}
          </span>
        </div>

        {loadingSession ? (
          <div className="space-y-3 animate-pulse py-2">
            <div className={`h-24 rounded-2xl ${darkMode ? 'bg-slate-800/80' : 'bg-emerald-50'}`} />
            <div className={`h-16 rounded-2xl ${darkMode ? 'bg-slate-800/70' : 'bg-slate-100'}`} />
            <div className={`h-12 rounded-2xl ${darkMode ? 'bg-slate-800/60' : 'bg-emerald-50/70'}`} />
          </div>
        ) : sessionError ? (
          <div className="py-5 text-center space-y-3">
            <p className="text-[12.5px] font-bold text-rose-500">{sessionError}</p>
            <button
              type="button"
              onClick={loadSession}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-emerald-600 text-white text-[12px] font-bold cursor-pointer active:scale-95"
            >
              <RefreshCw size={13} />
              <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Personal BEP-20 Address Box */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  darkMode ? 'text-emerald-300' : 'text-emerald-700'
                }`}>
                  {lang === 'bn' ? 'আপনার নিজস্ব USDT (BEP-20) অ্যাড্রেস' : 'Your Personal USDT (BEP-20) Address'}
                </span>
                <span className={`text-[9.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'কোনো Memo লাগবে না' : 'No Memo Needed'}
                </span>
              </div>
              <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2.5 ${
                darkMode
                  ? 'bg-emerald-950/25 border-emerald-400/30'
                  : 'bg-gradient-to-r from-emerald-50/80 to-teal-50/60 border-emerald-200/90'
              }`}>
                <code className={`text-[12px] font-mono font-black break-all leading-relaxed ${
                  darkMode ? 'text-white' : 'text-slate-900'
                }`}>
                  {depositAddress}
                </code>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className={`shrink-0 h-10 px-3.5 rounded-xl text-[11.5px] font-black flex items-center gap-1.5 transition active:scale-92 cursor-pointer touch-manipulation ${
                    copiedAddr
                      ? 'bg-emerald-500 text-white'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]'
                  }`}
                >
                  {copiedAddr ? <Check size={14} strokeWidth={3} /> : <Copy size={14} />}
                  <span>{copiedAddr ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
            </div>

            {/* Compact Fee + Rate + Min Grid */}
            <div className="grid grid-cols-3 gap-2">
              <div className={`p-2.5 rounded-2xl border text-center ${
                darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/90 border-slate-200/80'
              }`}>
                <span className={`text-[9.5px] font-bold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'নেটওয়ার্ক ফি' : 'Network Fee'}
                </span>
                <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-amber-300' : 'text-amber-600'}`}>
                  ${networkFee}
                </span>
              </div>
              <div className={`p-2.5 rounded-2xl border text-center ${
                darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/90 border-slate-200/80'
              }`}>
                <span className={`text-[9.5px] font-bold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'নূন্যতম সেল' : 'Min Sell'}
                </span>
                <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-slate-800'}`}>
                  ${minDeposit}
                </span>
              </div>
              <div className={`p-2.5 rounded-2xl border text-center ${
                darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/90 border-slate-200/80'
              }`}>
                <span className={`text-[9.5px] font-bold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'কনফার্মেশন' : 'Confirmations'}
                </span>
                <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-emerald-300' : 'text-emerald-600'}`}>
                  {confirmationsReq} blk
                </span>
              </div>
            </div>

            {/* Instant Fee & BDT Estimator */}
            <div className={`p-3 rounded-2xl border ${
              darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/75 border-slate-200/80'
            }`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-[10.5px] font-extrabold flex items-center gap-1.5 ${
                  darkMode ? 'text-slate-300' : 'text-slate-600'
                }`}>
                  <Calculator size={12.5} className="text-emerald-500" />
                  {lang === 'bn' ? 'কত টাকা পাবেন (হিসাব দেখুন)' : 'Estimated BDT Preview'}
                </span>
                <div className={`flex items-center gap-1 px-2 py-1 rounded-xl border ${
                  darkMode ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'
                }`}>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={calcInput}
                    onChange={(e) => setCalcInput(e.target.value)}
                    className={`w-16 text-right font-mono text-[12px] font-black bg-transparent outline-none ${
                      darkMode ? 'text-white' : 'text-slate-900'
                    }`}
                  />
                  <span className="text-[10px] font-extrabold text-emerald-500">USDT</span>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                  {parsedCalc >= minDeposit
                    ? `${parsedCalc.toFixed(2)} - $${networkFee} fee = ${netCalcUsdt.toFixed(2)} USDT`
                    : (lang === 'bn' ? `নূন্যতম $${minDeposit} USDT দিন` : `Enter at least $${minDeposit} USDT`)}
                </span>
                <span className={`font-mono font-black text-[13px] ${darkMode ? 'text-emerald-300' : 'text-emerald-600'}`}>
                  ≈ ৳{estBdt.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Strict Network Warning */}
            <div className={`p-3 rounded-2xl border flex items-start gap-2.5 ${
              darkMode
                ? 'bg-amber-950/30 border-amber-500/35 text-amber-200'
                : 'bg-amber-50/95 border-amber-300/80 text-amber-950'
            }`}>
              <AlertTriangle size={16} strokeWidth={2.4} className="text-amber-500 shrink-0 mt-0.5" />
              <div className="text-[10.5px] leading-relaxed font-semibold">
                {lang === 'bn'
                  ? `শুধুমাত্র BNB Smart Chain (BEP-20) নেটওয়ার্কে USDT পাঠান। অন্য নেটওয়ার্ক (TRC-20 / ERC-20 / TON) অথবা $${minDeposit}-এর কম পাঠালে ব্যালেন্সে যোগ হবে না। প্রতিটি ডিপোজিট থেকে $${networkFee} নেটওয়ার্ক ফি কাটা হবে।`
                  : `Send ONLY USDT on BNB Smart Chain (BEP-20). Sending via TRC-20, ERC-20, TON, or below $${minDeposit} USDT will NOT be credited. A $${networkFee} network fee is deducted per deposit.`}
              </div>
            </div>

            {/* Optional TX Hash Toggle for Older Deposits */}
            <div>
              <button
                type="button"
                onClick={() => setShowTxHashInput(v => !v)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                  darkMode
                    ? 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.06]'
                    : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{lang === 'bn' ? 'অপশনাল: TX Hash দিয়ে সরাসরি ভেরিফাই করুন' : 'Optional: Verify directly by TX Hash'}</span>
                {showTxHashInput ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {showTxHashInput && (
                <input
                  type="text"
                  value={txHashInput}
                  onChange={(e) => setTxHashInput(e.target.value)}
                  placeholder="0x... (BscScan Transaction Hash)"
                  className={`mt-2 w-full px-3 py-2.5 rounded-xl border text-[11.5px] font-mono outline-none ${
                    darkMode
                      ? 'bg-slate-900/90 border-emerald-400/30 text-white placeholder-slate-500'
                      : 'bg-white border-emerald-200 text-slate-900 placeholder-slate-400'
                  }`}
                />
              )}
            </div>

            {/* Check Status Notice */}
            {checkNotice && (
              <div className={`p-3 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 animate-in fade-in duration-150 ${
                checkNotice.type === 'success'
                  ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                  : checkNotice.type === 'error'
                    ? (darkMode ? 'bg-rose-500/15 border-rose-400/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700')
                    : (darkMode ? 'bg-sky-500/15 border-sky-400/30 text-sky-200' : 'bg-sky-50 border-sky-200 text-sky-700')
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
                background: 'linear-gradient(100deg, #059669 0%, #10B981 50%, #0D9488 100%)',
                boxShadow: '0 12px 26px -8px rgba(16, 185, 129, 0.55), inset 0 1px 0 rgba(255,255,255,0.35)'
              }}
              className="w-full h-[50px] rounded-2xl text-white text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-70 cursor-pointer touch-manipulation"
            >
              {checking ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{lang === 'bn' ? 'BSC ব্লকচেইন চেক হচ্ছে...' : 'Scanning BSC Blockchain...'}</span>
                </>
              ) : (
                <>
                  <RefreshCw size={16} strokeWidth={2.6} />
                  <span>{lang === 'bn' ? 'পেমেন্ট চেক করুন (Check Deposit)' : 'Check Deposit'}</span>
                </>
              )}
            </button>

            <div className={`pt-0.5 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}>
              <ShieldCheck size={13} className="text-emerald-500" />
              <span>
                {lang === 'bn'
                  ? '১০০% অন-চেইন ভেরিফাইড • ইনস্ট্যান্ট অটো ক্রেডিট'
                  : '100% On-Chain Verified • Instant Auto Credit'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Recent BEP-20 Deposits */}
      {recentDeposits.length > 0 && (
        <div className={`mt-4 rounded-[24px] border p-3.5 ${
          darkMode ? 'bg-[#0E1526]/90 border-white/[0.08]' : 'bg-white border-slate-200/80 shadow-xs'
        }`}>
          <h3 className={`text-[12px] font-black uppercase tracking-wider mb-2.5 ${
            darkMode ? 'text-slate-300' : 'text-slate-600'
          }`}>
            {lang === 'bn' ? 'সাম্প্রতিক BEP-20 সেল' : 'Recent BEP-20 Deposits'}
          </h3>
          <div className="space-y-2">
            {recentDeposits.map((dep) => (
              <div
                key={dep.txHash}
                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                  darkMode ? 'bg-white/[0.03] border-white/[0.06]' : 'bg-slate-50/80 border-slate-200/70'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-[12px] font-black font-mono ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                    {dep.netUsdt} USDT <span className="text-[10px] font-semibold opacity-60">(-${dep.networkFeeUsdt})</span>
                  </p>
                  <p className={`text-[10px] font-mono truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {dep.txHash ? `${dep.txHash.slice(0, 12)}...${dep.txHash.slice(-6)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[12px] font-black font-mono text-emerald-500">
                    +৳{Number(dep.creditedTk || 0).toLocaleString()}
                  </span>
                  {dep.txHash && (
                    <a
                      href={`https://bscscan.com/tx/${dep.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                        darkMode ? 'border-white/10 text-slate-300' : 'border-slate-200 text-slate-600 bg-white'
                      }`}
                    >
                      <ExternalLink size={12} />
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
