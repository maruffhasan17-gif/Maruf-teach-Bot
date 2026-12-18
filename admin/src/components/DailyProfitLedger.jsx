import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Coins, 
  ShieldCheck, 
  Calendar, 
  Send, 
  RefreshCw, 
  CreditCard, 
  Users, 
  CheckCircle2, 
  AlertTriangle, 
  PiggyBank, 
  Sparkles, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Wallet, 
  Filter,
  Check,
  Copy,
  BarChart3,
  Loader2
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
    <path
      d="M168 158C172 120 176 86 186 56"
      stroke="currentColor"
      strokeWidth="1"
      strokeDasharray="2 3"
    />
  </svg>
);

const splitCurrencyParts = (value, decimals = 2) => {
  const num = Number.isFinite(Number(value)) ? Math.abs(Number(value)) : 0;
  const formatted = num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const [whole, frac] = formatted.split('.');
  return { whole, frac };
};

export default function DailyProfitLedger({ useThemeHook = () => ({ theme: 'dark' }), apiBase }) {
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [ledgerData, setLedgerData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sendingReport, setSendingReport] = useState(false);
  const [sendingDateKey, setSendingDateKey] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [selectedDateFilter, setSelectedDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'week' | 'month'
  const [copiedKey, setCopiedKey] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const copyText = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // Fetch Profit Ledger data
  const fetchLedger = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/profit-ledger`, {
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data && data.success) {
        setLedgerData(data);
      }
    } catch (e) {
      console.error("Fetch profit ledger error:", e.message);
      if (isManual) showToast("ডাটা লোড করতে সমস্যা হয়েছে", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLedger();
  }, [apiBase]);

  // Send Report to Telegram Group
  const handleSendTelegramReport = async (dateKey = null) => {
    setSendingReport(true);
    setSendingDateKey(dateKey || '__header__');
    try {
      const res = await fetch(`${apiBase}/api/admin/send-profit-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateKey })
      });
      const data = await res.json();
      if (data && data.success) {
        showToast(data.message || "টেলিগ্রাম গ্রুপে রিপোর্ট সফলভাবে পাঠানো হয়েছে!");
      } else {
        showToast(data.error || "রিপোর্ট পাঠাতে ব্যর্থ হয়েছে", "error");
      }
    } catch (e) {
      showToast("নেটওয়ার্ক সমস্যা: " + e.message, "error");
    } finally {
      setSendingReport(false);
      setSendingDateKey(null);
    }
  };

  const todayData = ledgerData?.today || null;
  const historyList = useMemo(() => ledgerData?.history || [], [ledgerData]);
  const allTime = ledgerData?.allTimeSummary || {};

  // Filter history by period
  const filteredHistory = useMemo(() => {
    if (selectedDateFilter === 'all') return historyList;
    if (selectedDateFilter === 'today') return historyList.slice(0, 1);
    if (selectedDateFilter === 'yesterday') return historyList.slice(1, 2);
    if (selectedDateFilter === 'week') return historyList.slice(0, 7);
    if (selectedDateFilter === 'month') return historyList.slice(0, 30);
    return historyList;
  }, [historyList, selectedDateFilter]);

  // Aggregated totals for filtered history
  const activeMetrics = useMemo(() => {
    if (selectedDateFilter === 'today' && todayData) {
      return {
        grossIncome: todayData.grossIncome || 0,
        totalExpenses: todayData.totalExpenses || 0,
        netProfit: todayData.netProfit || 0,
        recommendedSavings: todayData.recommendedSavingsBdt || 0,
        buyVolume: todayData.buyVolumeBdt || 0,
        sellVolume: todayData.sellVolumeBdt || 0,
        spreadProfit: todayData.tradingSpreadProfit || 0,
        withdrawFees: todayData.withdrawFeesCollected || 0,
        spinCost: todayData.spinRewardsBdt || 0,
        referralCost: todayData.referralBonusesBdt || 0,
        depositVolume: todayData.depositVolumeBdt || 0,
        depositCount: todayData.depositOrdersCount || 0,
        withdrawPaid: todayData.withdrawTotalBdt || 0,
        withdrawCount: todayData.withdrawOrdersCount || 0,
        netCashFlow: todayData.netCashFlowBdt || 0,
        isProfit: (todayData.netProfit || 0) >= 0
      };
    }

    if (selectedDateFilter === 'all') {
      return {
        grossIncome: allTime.totalGrossIncome || 0,
        totalExpenses: allTime.totalExpenses || 0,
        netProfit: allTime.netProfit || 0,
        recommendedSavings: allTime.totalSavings || 0,
        buyVolume: allTime.totalBuyVolumeBdt || 0,
        sellVolume: allTime.totalSellVolumeBdt || 0,
        spreadProfit: allTime.totalSpreadProfit || 0,
        withdrawFees: allTime.totalWithdrawFees || 0,
        spinCost: allTime.totalSpinExpenses || 0,
        referralCost: allTime.totalReferralExpenses || 0,
        depositVolume: allTime.totalDepositVolumeBdt || 0,
        depositCount: allTime.totalDepositCount || 0,
        withdrawPaid: allTime.totalWithdrawPaidBdt || 0,
        withdrawCount: allTime.totalWithdrawCount || 0,
        netCashFlow: allTime.totalNetCashFlowBdt || 0,
        isProfit: (allTime.netProfit || 0) >= 0
      };
    }

    // Sum over filtered history
    let gross = 0, exp = 0, net = 0, sav = 0, buyV = 0, sellV = 0, spread = 0, fees = 0, spin = 0, ref = 0;
    let depV = 0, depC = 0, withV = 0, withC = 0, netCF = 0;
    filteredHistory.forEach(h => {
      gross += Number(h.grossIncome || 0);
      exp += Number(h.totalExpenses || 0);
      net += Number(h.netProfit || 0);
      sav += Number(h.recommendedSavingsBdt || 0);
      buyV += Number(h.buyVolumeBdt || 0);
      sellV += Number(h.sellVolumeBdt || 0);
      spread += Number(h.tradingSpreadProfit || 0);
      fees += Number(h.withdrawFeesCollected || 0);
      spin += Number(h.spinRewardsBdt || 0);
      ref += Number(h.referralBonusesBdt || 0);
      depV += Number(h.depositVolumeBdt || 0);
      depC += Number(h.depositOrdersCount || 0);
      withV += Number(h.withdrawTotalBdt || 0);
      withC += Number(h.withdrawOrdersCount || 0);
      netCF += Number(h.netCashFlowBdt || 0);
    });

    return {
      grossIncome: gross,
      totalExpenses: exp,
      netProfit: net,
      recommendedSavings: sav,
      buyVolume: buyV,
      sellVolume: sellV,
      spreadProfit: spread,
      withdrawFees: fees,
      spinCost: spin,
      referralCost: ref,
      depositVolume: depV,
      depositCount: depC,
      withdrawPaid: withV,
      withdrawCount: withC,
      netCashFlow: netCF,
      isProfit: net >= 0
    };
  }, [selectedDateFilter, todayData, allTime, filteredHistory]);

  const pearlPod = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 shadow-[0_18px_42px_-16px_rgba(6,4,22,0.82)] backdrop-blur-xl'
    : 'bg-white/95 border border-violet-200/70 shadow-[0_14px_34px_-12px_rgba(124,58,237,0.13)] backdrop-blur-xl';

  const innerRowBase = isDark
    ? 'bg-[#171530]/80 border border-violet-500/15 hover:border-violet-500/30'
    : 'bg-[#FBF9FF]/90 border border-violet-100 hover:border-violet-200/90';

  const netProfitParts = splitCurrencyParts(activeMetrics.netProfit, 2);
  const grossIncomeParts = splitCurrencyParts(activeMetrics.grossIncome, 2);
  const expensesParts = splitCurrencyParts(activeMetrics.totalExpenses, 2);
  const savingsParts = splitCurrencyParts(activeMetrics.recommendedSavings, 2);
  const cashFlowParts = splitCurrencyParts(activeMetrics.netCashFlow, 2);

  return (
    <div className={`p-3 md:p-6 space-y-6 max-w-7xl mx-auto font-sans min-h-screen tp-tab-in ${
      isDark ? 'text-slate-100' : 'text-[#1E1B4B]'
    }`}>
      
      {/* Floating Botanical Pearl Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-full shadow-2xl transition-all border backdrop-blur-xl tp-tab-in ${
          toastMessage.type === 'error'
            ? (isDark ? 'bg-[#1f1022]/95 text-rose-200 border-rose-500/40' : 'bg-white/95 text-rose-900 border-rose-200 shadow-[0_12px_28px_-8px_rgba(244,63,94,0.28)]')
            : (isDark ? 'bg-[#101f22]/95 text-emerald-200 border-emerald-500/40' : 'bg-white/95 text-emerald-900 border-emerald-200 shadow-[0_12px_28px_-8px_rgba(16,185,129,0.28)]')
        }`}>
          <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            toastMessage.type === 'error'
              ? (isDark ? 'bg-rose-500/20 text-rose-400' : 'bg-rose-50 text-rose-600')
              : (isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-50 text-emerald-600')
          }`}>
            {toastMessage.type === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          </span>
          <span className="text-xs md:text-sm font-bold pr-1">{toastMessage.msg}</span>
        </div>
      )}

      {/* ─── 1. Botanical Pearl-Glass Header Pod ─────────────────────────────────── */}
      <div className={`p-6 md:p-7 rounded-[28px] relative overflow-hidden ${pearlPod}`}>
        <BotanicalLotusWatermark
          className={`absolute -right-6 -bottom-8 w-60 h-52 ${
            isDark ? 'text-violet-400/15' : 'text-violet-400/20'
          }`}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.85)]" />
                A-to-Z Financial Audit
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                isDark
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-200'
                  : 'bg-white border-violet-200/80 text-[#7C3AED] shadow-[0_4px_12px_-4px_rgba(124,58,237,0.16)]'
              }`}>
                <Sparkles size={12} className="text-amber-500" />
                ১ টাকারও নিখুঁত হিসাব
              </span>
              {loading && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                  isDark
                    ? 'bg-white/[0.05] border-violet-500/20 text-violet-300'
                    : 'bg-violet-50 border-violet-200 text-[#7C3AED]'
                }`}>
                  <Loader2 size={12} className="animate-spin" />
                  লোড হচ্ছে...
                </span>
              )}
            </div>

            <h1 className={`text-2xl md:text-3xl font-black tracking-tight flex items-center gap-3 ${
              isDark ? 'text-white' : 'text-[#1E1B4B]'
            }`}>
              <span className="w-11 h-11 rounded-[18px] flex items-center justify-center shrink-0 bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.55)]">
                <BarChart3 size={22} />
              </span>
              <span>Daily Profit Ledger & Financial Hub</span>
            </h1>

            <p className={`text-xs md:text-sm max-w-2xl ${isDark ? 'text-slate-400' : 'text-slate-500 font-medium'}`}>
              প্রতিদিনের ট্রেডিং স্প্রেড, ক্যাশআউট ফি, বোনাস খরচ এবং সেভিংস তহবিলের লাইভ অডিট।
            </p>
          </div>

          {/* Quick Actions (Signature Pill Buttons) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSendTelegramReport(null)}
              disabled={sendingReport}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-extrabold text-xs md:text-sm transition-all cursor-pointer active:scale-[0.98] ${
                sendingReport
                  ? (isDark ? 'bg-violet-500/20 border border-violet-500/30 text-violet-200 cursor-not-allowed' : 'bg-violet-100 border border-violet-200 text-[#7C3AED] cursor-not-allowed')
                  : 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white shadow-[0_10px_24px_-8px_rgba(147,51,234,0.55)]'
              }`}
            >
              {sendingReport && sendingDateKey === '__header__' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Send size={15} />
              )}
              <span>{sendingReport ? 'পাঠানো হচ্ছে...' : 'Telegram গ্রুপে রিপোর্ট পাঠান'}</span>
            </button>

            <button
              type="button"
              onClick={() => fetchLedger(true)}
              disabled={refreshing}
              className={`h-10 px-4 rounded-full border text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                isDark 
                  ? 'bg-[#181633] border-violet-500/25 hover:bg-violet-500/20 text-violet-200' 
                  : 'bg-white border-violet-200/80 hover:bg-violet-50 text-[#1E1B4B] shadow-[0_6px_16px_-6px_rgba(124,58,237,0.18)]'
              }`}
              title="রিফ্রেশ করুন"
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin text-[#7C3AED]' : ''} />
              <span className="hidden sm:inline">{refreshing ? 'সিঙ্ক হচ্ছে...' : 'রিফ্রেশ'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── 2. Top Metric Pearl Pods (5-Card Grid) ─────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        
        {/* Card 1: Net Profit */}
        <div className={`group p-5 rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 relative overflow-hidden flex flex-col justify-between ${pearlPod}`}>
          <div className={`absolute -top-10 -right-10 w-28 h-28 rounded-full blur-2xl pointer-events-none ${
            activeMetrics.isProfit
              ? (isDark ? 'bg-emerald-500/15' : 'bg-emerald-200/40')
              : (isDark ? 'bg-rose-500/15' : 'bg-rose-200/40')
          }`} />
          <div className="relative z-10">
            <div className="flex items-start justify-between gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider leading-snug ${
                activeMetrics.isProfit 
                  ? (isDark ? 'text-emerald-300' : 'text-emerald-700') 
                  : (isDark ? 'text-rose-300' : 'text-rose-700')
              }`}>
                {activeMetrics.isProfit ? 'আজকের নিট লাভ (Net Profit)' : 'আজকের নিট ক্ষতি (Net Loss)'}
              </span>
              <div className={`w-10 h-10 rounded-[16px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                activeMetrics.isProfit
                  ? 'bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]'
                  : 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-[0_8px_18px_-6px_rgba(244,63,94,0.5)]'
              }`}>
                {activeMetrics.isProfit ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-0.5 tabular-nums flex-wrap">
              <span className={`text-lg font-black ${
                activeMetrics.isProfit
                  ? (isDark ? 'text-emerald-400' : 'text-emerald-600')
                  : (isDark ? 'text-rose-400' : 'text-rose-600')
              }`}>
                {activeMetrics.isProfit ? '+' : '-'}৳
              </span>
              <span className={`text-[25px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {netProfitParts.whole}
              </span>
              <span className={`text-sm font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{netProfitParts.frac}
              </span>
              <span className={`text-[10px] font-bold ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>BDT</span>
            </div>
          </div>

          <div className={`relative z-10 flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t text-[11px] ${
            isDark ? 'border-violet-500/15' : 'border-violet-100'
          }`}>
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-black border ${
              activeMetrics.isProfit 
                ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80') 
                : (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200/80')
            }`}>
              {activeMetrics.isProfit ? '✓ লাভজনক (PROFIT)' : '✕ ঘাটতি (LOSS)'}
            </span>
            <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              সব খরচ বাদ দিয়ে
            </span>
          </div>
        </div>

        {/* Card 2: Gross Income */}
        <div className={`group p-5 rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider leading-snug ${
                isDark ? 'text-violet-300' : 'text-[#7C3AED]'
              }`}>
                মোট আয় (Gross Revenue)
              </span>
              <div className={`w-10 h-10 rounded-[16px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-violet-50/90 border-violet-200/80 text-[#7C3AED]'
              }`}>
                <DollarSign size={18} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-0.5 tabular-nums flex-wrap">
              <span className={`text-lg font-black ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[25px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {grossIncomeParts.whole}
              </span>
              <span className={`text-sm font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{grossIncomeParts.frac}
              </span>
              <span className={`text-[10px] font-bold ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>BDT</span>
            </div>
          </div>

          <div className={`flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t text-[11px] ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span>স্প্রেড: <b className={isDark ? 'text-violet-200' : 'text-[#1E1B4B]'}>৳{activeMetrics.spreadProfit.toFixed(0)}</b></span>
            <span>•</span>
            <span>উইথড্র ফি: <b className={isDark ? 'text-violet-200' : 'text-[#1E1B4B]'}>৳{activeMetrics.withdrawFees.toFixed(0)}</b></span>
          </div>
        </div>

        {/* Card 3: Total Expenses */}
        <div className={`group p-5 rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider leading-snug ${
                isDark ? 'text-amber-300' : 'text-amber-700'
              }`}>
                সিস্টেম ব্যয় (Expenses)
              </span>
              <div className={`w-10 h-10 rounded-[16px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark ? 'bg-amber-500/15 border-amber-500/30 text-amber-300' : 'bg-amber-50/90 border-amber-200/80 text-amber-600'
              }`}>
                <CreditCard size={18} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-0.5 tabular-nums flex-wrap">
              <span className={`text-lg font-black ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>৳</span>
              <span className={`text-[25px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {expensesParts.whole}
              </span>
              <span className={`text-sm font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{expensesParts.frac}
              </span>
              <span className={`text-[10px] font-bold ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>BDT</span>
            </div>
          </div>

          <div className={`flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t text-[11px] ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span>স্পিন: <b className={isDark ? 'text-amber-200' : 'text-[#1E1B4B]'}>৳{activeMetrics.spinCost.toFixed(0)}</b></span>
            <span>•</span>
            <span>রেফারেল: <b className={isDark ? 'text-amber-200' : 'text-[#1E1B4B]'}>৳{activeMetrics.referralCost.toFixed(0)}</b></span>
          </div>
        </div>

        {/* Card 4: Recommended Savings */}
        <div className={`group p-5 rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider leading-snug ${
                isDark ? 'text-indigo-300' : 'text-indigo-700'
              }`}>
                সেভিংস তহবিল (Savings - 70%)
              </span>
              <div className="w-10 h-10 rounded-[16px] flex items-center justify-center shrink-0 bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white shadow-[0_8px_18px_-6px_rgba(147,51,234,0.5)] transition-transform duration-200 group-hover:scale-105">
                <PiggyBank size={18} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-0.5 tabular-nums flex-wrap">
              <span className={`text-lg font-black ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[25px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {savingsParts.whole}
              </span>
              <span className={`text-sm font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{savingsParts.frac}
              </span>
              <span className={`text-[10px] font-bold ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>BDT</span>
            </div>
          </div>

          <div className={`flex items-center gap-1.5 mt-3.5 pt-3 border-t text-[11px] font-semibold ${
            isDark ? 'border-violet-500/15 text-indigo-300/90' : 'border-violet-100 text-indigo-700'
          }`}>
            <ShieldCheck size={13} className="shrink-0" />
            <span className="truncate">নিরাপদে ব্যাংকে জমানোর সুপারিশ</span>
          </div>
        </div>

        {/* Card 5: Net Cash Flow (Add Money vs Withdraw) */}
        <div className={`group p-5 rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider leading-snug ${
                isDark ? 'text-cyan-300' : 'text-cyan-700'
              }`}>
                নিট ক্যাশ ফ্লো (Cash In vs Out)
              </span>
              <div className={`w-10 h-10 rounded-[16px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300' : 'bg-cyan-50/90 border-cyan-200/80 text-cyan-600'
              }`}>
                <Wallet size={18} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-0.5 tabular-nums flex-wrap">
              <span className={`text-lg font-black ${isDark ? 'text-cyan-400' : 'text-cyan-600'}`}>
                {activeMetrics.netCashFlow >= 0 ? '+' : '-'}৳
              </span>
              <span className={`text-[25px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {cashFlowParts.whole}
              </span>
              <span className={`text-sm font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{cashFlowParts.frac}
              </span>
              <span className={`text-[10px] font-bold ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>BDT</span>
            </div>
          </div>

          <div className={`flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t text-[11px] ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span>ডিপোজিট: <b className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>৳{activeMetrics.depositVolume.toFixed(0)}</b></span>
            <span>•</span>
            <span>উইথড্র: <b className={isDark ? 'text-rose-400' : 'text-rose-700'}>৳{activeMetrics.withdrawPaid.toFixed(0)}</b></span>
          </div>
        </div>

      </div>

      {/* ─── 3. Detailed Audit Pearl Pod (A to Z Breakdown) ───────── */}
      <div className={`p-6 md:p-7 rounded-[28px] ${pearlPod}`}>
        <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b ${
          isDark ? 'border-violet-500/15' : 'border-violet-100'
        }`}>
          <div>
            <h2 className={`text-lg font-black flex items-center gap-2.5 ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
              <span className={`w-9 h-9 rounded-[14px] flex items-center justify-center border ${
                isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
              }`}>
                <Coins size={18} />
              </span>
              <span>A-to-Z হিসাবের খুঁটিনাটি (Financial Balance Sheet)</span>
            </h2>
            <p className={`text-xs mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              গ্যাস ফি সম্পূর্ণ ইউজারের ব্যালেন্স থেকে কর্তিত এবং উইথড্র ফি সরাসরি আপনার পকেটে আয় হিসেবে যুক্ত।
            </p>
          </div>

          {/* Pill-Shaped Date Filter Tabs */}
          <div className={`flex flex-wrap items-center gap-1 p-1.5 rounded-full border self-start lg:self-auto ${
            isDark
              ? 'bg-[#0b0a18]/90 border-violet-500/20'
              : 'bg-[#F6F3FF]/90 border-violet-200/70'
          }`}>
            {[
              { id: 'all', label: 'সব দিন (All)' },
              { id: 'today', label: 'আজকে (Today)' },
              { id: 'yesterday', label: 'গতকাল' },
              { id: 'week', label: '৭ দিন' },
              { id: 'month', label: '৩০ দিন' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedDateFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                  selectedDateFilter === tab.id
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white shadow-[0_6px_16px_-4px_rgba(147,51,234,0.55)]'
                    : (isDark 
                        ? 'text-slate-400 hover:text-white hover:bg-violet-500/10' 
                        : 'text-slate-600 hover:text-[#1E1B4B] hover:bg-white/90')
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Animated Period Content */}
        <div key={selectedDateFilter} className="tp-tab-in">
          {/* Detailed Two-Column Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            
            {/* Left: আয়ের খাত (Inflows / Revenues) */}
            <div className="space-y-3">
              <div className={`flex items-center justify-between pb-2.5 border-b ${
                isDark ? 'border-emerald-500/20' : 'border-emerald-100'
              }`}>
                <div className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider ${
                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                }`}>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  }`}>
                    <ArrowDownLeft size={13} />
                  </span>
                  <span>আয়ের উৎস সমূহ (Inflows & Revenue Streams)</span>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl transition-colors ${innerRowBase}`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-[#7C3AED]'
                    }`}>
                      <Check size={12} strokeWidth={2.75} />
                    </span>
                    <span className={isDark ? 'text-slate-200 font-medium' : 'text-[#1E1B4B] font-semibold'}>
                      🛒 মোট ক্রিপ্টো ক্রয় ভলিউম (Buy Inflow)
                    </span>
                  </div>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    ৳{activeMetrics.buyVolume.toLocaleString()} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl transition-colors ${innerRowBase}`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-[#7C3AED]'
                    }`}>
                      <Check size={12} strokeWidth={2.75} />
                    </span>
                    <span className={isDark ? 'text-slate-200 font-medium' : 'text-[#1E1B4B] font-semibold'}>
                      🔄 মোট ক্রিপ্টো বিক্রয় ভলিউম (Sell Outflow)
                    </span>
                  </div>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    ৳{activeMetrics.sellVolume.toLocaleString()} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl border transition-colors ${
                  isDark ? 'bg-emerald-500/[0.08] border-emerald-500/25' : 'bg-emerald-50/75 border-emerald-200/80'
                }`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      isDark ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-white border-emerald-200 text-emerald-600'
                    }`}>
                      <Check size={12} strokeWidth={2.75} />
                    </span>
                    <span className={`font-bold ${isDark ? 'text-emerald-200' : 'text-emerald-900'}`}>
                      📈 ক্রিপ্টো ট্রেডিং স্প্রেড মার্জিন লাভ (Spread Profit)
                    </span>
                  </div>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    +৳{activeMetrics.spreadProfit.toFixed(2)} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl border transition-colors ${
                  isDark ? 'bg-emerald-500/[0.08] border-emerald-500/25' : 'bg-emerald-50/75 border-emerald-200/80'
                }`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      isDark ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-white border-emerald-200 text-emerald-600'
                    }`}>
                      <Check size={12} strokeWidth={2.75} />
                    </span>
                    <span className={`font-bold ${isDark ? 'text-emerald-200' : 'text-emerald-900'}`}>
                      💳 ক্যাশআউট সার্ভিস ফি আয় (Withdrawal Fees)
                    </span>
                  </div>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    +৳{activeMetrics.withdrawFees.toFixed(2)} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl text-xs transition-colors ${innerRowBase}`}>
                  <span className={isDark ? 'text-slate-400 font-medium' : 'text-slate-600 font-medium'}>
                    ⛽ ব্লকচেইন গ্যাস ফি (On-chain Gas)
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-mono font-bold border ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                  }`}>
                    ৳০.০০ (ইউজার বহন করে)
                  </span>
                </div>
              </div>
            </div>

            {/* Right: ব্যয়ের খাত (Expenses) */}
            <div className="space-y-3">
              <div className={`flex items-center justify-between pb-2.5 border-b ${
                isDark ? 'border-rose-500/20' : 'border-rose-100'
              }`}>
                <div className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider ${
                  isDark ? 'text-rose-300' : 'text-rose-700'
                }`}>
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                    isDark ? 'bg-rose-500/15 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-600'
                  }`}>
                    <ArrowUpRight size={13} />
                  </span>
                  <span>সিস্টেম ব্যয় সমূহ (Platform Expenses)</span>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl border transition-colors ${
                  isDark ? 'bg-rose-500/[0.08] border-rose-500/25' : 'bg-rose-50/75 border-rose-200/80'
                }`}>
                  <span className={isDark ? 'text-rose-200 font-medium' : 'text-rose-900 font-semibold'}>
                    🎰 ডেইলি স্পিন রিওয়ার্ড বিতরণ (Spin Wins)
                  </span>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>
                    -৳{activeMetrics.spinCost.toFixed(2)} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl border transition-colors ${
                  isDark ? 'bg-rose-500/[0.08] border-rose-500/25' : 'bg-rose-50/75 border-rose-200/80'
                }`}>
                  <span className={isDark ? 'text-rose-200 font-medium' : 'text-rose-900 font-semibold'}>
                    👥 রেফারেল বোনাস কমিশন বিতরণ (Referral ৳5)
                  </span>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>
                    -৳{activeMetrics.referralCost.toFixed(2)} BDT
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl text-xs transition-colors ${innerRowBase}`}>
                  <span className={isDark ? 'text-slate-400 font-medium' : 'text-slate-600 font-medium'}>
                    🏦 বিকাশ/নগদ সেন্ড মানি চার্জ
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-mono font-bold border ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                  }`}>
                    ৳০.০০ (ইউজার ফি থেকে মেটানো)
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl text-xs transition-colors ${innerRowBase}`}>
                  <span className={isDark ? 'text-slate-400 font-medium' : 'text-slate-600 font-medium'}>
                    🛡️ সার্ভার ও ডাটাবেস অপ্টিমাইজেশন
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-mono font-bold border ${
                    isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-200' : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
                  }`}>
                    ইনক্লুডেড
                  </span>
                </div>

                <div className={`flex justify-between items-center py-3 px-4 rounded-2xl border font-bold ${
                  isDark ? 'bg-amber-500/[0.1] border-amber-500/30' : 'bg-amber-50/85 border-amber-200/80'
                }`}>
                  <span className={isDark ? 'text-amber-200' : 'text-amber-900'}>
                    📉 মোট পরিচালন খরচ (Total Deductions)
                  </span>
                  <span className={`font-black font-mono tabular-nums ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                    -৳{activeMetrics.totalExpenses.toFixed(2)} BDT
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Cash Flow Summary Bar (Sleek Inner Pearl Strip) */}
          <div className={`mt-6 p-4 rounded-[22px] border grid grid-cols-1 sm:grid-cols-3 gap-4 ${
            isDark ? 'bg-[#0c0b1a]/80 border-violet-500/20' : 'bg-[#FBF9FF] border-violet-200/70'
          }`}>
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-[16px] flex items-center justify-center border shrink-0 ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
              }`}>
                <ArrowDownLeft size={20} />
              </div>
              <div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>মোট Add Money (ডিপোজিট)</div>
                <div className={`text-base font-black font-mono tabular-nums ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  +৳{activeMetrics.depositVolume.toLocaleString()} BDT{' '}
                  <span className={`text-[11px] font-sans font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    ({activeMetrics.depositCount}টি সফল)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-[16px] flex items-center justify-center border shrink-0 ${
                isDark ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200/80 text-rose-600'
              }`}>
                <ArrowUpRight size={20} />
              </div>
              <div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>মোট Cash Out (উইথড্র পেইড)</div>
                <div className={`text-base font-black font-mono tabular-nums ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>
                  -৳{activeMetrics.withdrawPaid.toLocaleString()} BDT{' '}
                  <span className={`text-[11px] font-sans font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    ({activeMetrics.withdrawCount}টি পেইড)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-[16px] flex items-center justify-center border shrink-0 ${
                isDark ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300' : 'bg-cyan-50 border-cyan-200/80 text-cyan-600'
              }`}>
                <Wallet size={20} />
              </div>
              <div>
                <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>নিট ক্যাশ ব্যালেন্স পরিবর্তন</div>
                <div className={`text-base font-black font-mono tabular-nums ${isDark ? 'text-cyan-300' : 'text-[#1E1B4B]'}`}>
                  {activeMetrics.netCashFlow >= 0 ? '+' : '-'}৳{Math.abs(activeMetrics.netCashFlow).toLocaleString()} BDT
                </div>
              </div>
            </div>
          </div>

          {/* ─── Bottom Line Divider & Final Verdict ─────────────── */}
          <div className={`mt-6 pt-6 border-t ${isDark ? 'border-violet-500/15' : 'border-violet-100'}`}>
            <div className={`p-5 md:p-6 rounded-[24px] border flex flex-col md:flex-row md:items-center justify-between gap-5 ${
              activeMetrics.isProfit
                ? (isDark 
                    ? 'bg-gradient-to-r from-emerald-950/35 via-[#14132b] to-violet-950/30 border-emerald-500/30' 
                    : 'bg-gradient-to-r from-emerald-50/80 via-white to-violet-50/70 border-emerald-200/80')
                : (isDark 
                    ? 'bg-gradient-to-r from-rose-950/35 via-[#14132b] to-violet-950/30 border-rose-500/30' 
                    : 'bg-gradient-to-r from-rose-50/80 via-white to-violet-50/70 border-rose-200/80')
            }`}>
              <div>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                  activeMetrics.isProfit 
                    ? (isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-700') 
                    : (isDark ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200/80 text-rose-700')
                }`}>
                  {activeMetrics.isProfit ? '🎉 চূড়ান্ত ফলাফল: নিখুঁত লাভ (Net Profit Confirmed)' : '⚠️ চূড়ান্ত ফলাফল: ঘাটতি'}
                </span>
                <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
                  <span className={`text-xl font-black ${
                    activeMetrics.isProfit
                      ? (isDark ? 'text-emerald-400' : 'text-emerald-600')
                      : (isDark ? 'text-rose-400' : 'text-rose-600')
                  }`}>
                    {activeMetrics.isProfit ? '+' : '-'}৳
                  </span>
                  <span className={`text-3xl md:text-4xl font-black tracking-tight ${
                    isDark ? 'text-white' : 'text-[#1E1B4B]'
                  }`}>
                    {netProfitParts.whole}
                  </span>
                  <span className={`text-lg font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                    .{netProfitParts.frac}
                  </span>
                  <span className={`text-xs font-bold ml-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>BDT</span>
                </div>
                <p className={`text-xs mt-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {activeMetrics.isProfit 
                    ? 'সব ধরণের অপারেশনাল খরচ ও বোনাস বিতরণের পর আপনার ব্যবসায়ের খাঁটি নিট আয়।'
                    : 'খরচ আয়ের চেয়ে সাময়িকভাবে বেশি। স্পিন বা রেফারেল রেট সমন্বয় করুন।'}
                </p>
              </div>

              {/* Savings Strategy Pearl Card */}
              <div className={`flex items-center gap-4 p-4 rounded-[20px] border shrink-0 ${
                isDark
                  ? 'bg-[#111022]/90 border-violet-500/25'
                  : 'bg-white/95 border-violet-200/80 shadow-[0_8px_22px_-10px_rgba(124,58,237,0.18)]'
              }`}>
                <div className="w-12 h-12 rounded-[16px] flex items-center justify-center shrink-0 bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white shadow-[0_8px_18px_-6px_rgba(147,51,234,0.5)]">
                  <PiggyBank size={22} />
                </div>
                <div>
                  <div className={`text-xs font-bold ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                    প্রস্তাবিত সেভিংস তহবিল (৭০%)
                  </div>
                  <div className={`text-lg font-black tabular-nums ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    ৳{activeMetrics.recommendedSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                  </div>
                  <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    বাকি ৩০% (৳{(activeMetrics.netProfit * 0.3).toFixed(2)}) লিকুইডিটি বাফার
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ─── 4. Historical Date-by-Date Audit Table Pearl Pod ──────────── */}
      <div className={`rounded-[28px] overflow-hidden ${pearlPod}`}>
        <div className={`px-6 py-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isDark ? 'border-violet-500/15 bg-violet-500/[0.04]' : 'border-violet-100 bg-[#FBF9FF]/80'
        }`}>
          <div>
            <h3 className={`text-lg font-black flex items-center gap-2.5 ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
              <span className={`w-9 h-9 rounded-[14px] flex items-center justify-center border ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
              }`}>
                <Calendar size={18} />
              </span>
              <span>তারিখভিত্তিক দৈনিক হিস্ট্রি লেজার (Date-by-Date Records)</span>
            </h3>
            <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              প্রতিদিনের ট্রানজেকশনের ১ টাকার হিসাবও এখানে সংরক্ষিত থাকে।
            </p>
          </div>

          <span className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold border self-start sm:self-auto ${
            isDark
              ? 'bg-violet-500/15 border-violet-500/30 text-violet-200'
              : 'bg-white border-violet-200/80 text-[#7C3AED] shadow-xs'
          }`}>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            সর্বমোট {filteredHistory.length}টি দিনের ডাটা সংরক্ষিত
          </span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b ${
                isDark
                  ? 'bg-[#0d0c1d]/80 border-violet-500/15 text-slate-400'
                  : 'bg-[#F8F5FF]/70 border-violet-100 text-slate-500'
              }`}>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">তারিখ (Date)</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>ডিপোজিট (Add)</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>উইথড্র (Out)</th>
                <th className="py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider">ক্রয় ভলিউম</th>
                <th className="py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider">বিক্রয় ভলিউম</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>স্প্রেড লাভ</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>উইথড্র ফি</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>স্পিন খরচ</th>
                <th className={`py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>রেফারেল খরচ</th>
                <th className="py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider text-right">নিট লাভ (Net)</th>
                <th className="py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider text-right">সেভিংস</th>
                <th className="py-3.5 px-3 font-extrabold uppercase text-[10px] tracking-wider text-center">স্ট্যাটাস</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider text-center">টেলিগ্রাম</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-violet-500/10' : 'divide-violet-100/80'}`}>
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="13" className={`py-14 text-center font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    কোনো তারিখের অডিট ডাটা পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item, idx) => {
                  const net = Number(item.netProfit || 0);
                  const isPos = net >= 0;
                  const rowKey = item.dateKey || item.date;
                  const isRowSending = sendingReport && sendingDateKey === rowKey;

                  return (
                    <tr 
                      key={rowKey || idx}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-violet-500/[0.06]' : 'hover:bg-violet-50/45'
                      }`}
                    >
                      <td className={`py-3.5 px-4 font-semibold whitespace-nowrap ${isDark ? 'text-slate-200' : 'text-[#1E1B4B]'}`}>
                        <div className="flex items-center gap-2.5">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                            isPos
                              ? (isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
                              : (isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-600')
                          }`}>
                            {isPos ? <Check size={12} strokeWidth={2.75} /> : <AlertTriangle size={11} />}
                          </span>
                          <div>
                            <div className="font-extrabold">{item.dateDisplay || item.date}</div>
                            <div className={`text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{rowKey}</div>
                          </div>
                        </div>
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-bold whitespace-nowrap tabular-nums ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                        ৳{Number(item.depositVolumeBdt || 0).toLocaleString()}
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({item.depositOrdersCount || 0})</span>
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-bold whitespace-nowrap tabular-nums ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
                        ৳{Number(item.withdrawTotalBdt || 0).toLocaleString()}
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({item.withdrawOrdersCount || 0})</span>
                      </td>

                      <td className={`py-3.5 px-3 font-mono whitespace-nowrap tabular-nums ${isDark ? 'text-slate-200' : 'text-[#1E1B4B] font-semibold'}`}>
                        ৳{Number(item.buyVolumeBdt || 0).toLocaleString()}
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({item.buyOrdersCount || 0})</span>
                      </td>

                      <td className={`py-3.5 px-3 font-mono whitespace-nowrap tabular-nums ${isDark ? 'text-slate-200' : 'text-[#1E1B4B] font-semibold'}`}>
                        ৳{Number(item.sellVolumeBdt || 0).toLocaleString()}
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>({item.sellOrdersCount || 0})</span>
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-bold whitespace-nowrap tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        +৳{Number(item.tradingSpreadProfit || 0).toFixed(0)}
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-bold whitespace-nowrap tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        +৳{Number(item.withdrawFeesCollected || 0).toFixed(0)}
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-semibold whitespace-nowrap tabular-nums ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                        -৳{Number(item.spinRewardsBdt || 0).toFixed(0)}
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-semibold whitespace-nowrap tabular-nums ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                        -৳{Number(item.referralBonusesBdt || 0).toFixed(0)}
                      </td>

                      <td className="py-3.5 px-3 font-mono font-black text-right text-sm whitespace-nowrap tabular-nums">
                        <span className={
                          isPos 
                            ? (isDark ? 'text-emerald-400' : 'text-emerald-600') 
                            : (isDark ? 'text-rose-400' : 'text-rose-600')
                        }>
                          {isPos ? '+' : ''}৳{net.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </td>

                      <td className={`py-3.5 px-3 font-mono font-bold text-right whitespace-nowrap tabular-nums ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                        ৳{Number(item.recommendedSavingsBdt || 0).toFixed(0)}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                          isPos
                            ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80')
                            : (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200/80')
                        }`}>
                          {isPos ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                          {isPos ? 'PROFIT' : 'LOSS'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={sendingReport}
                          onClick={() => handleSendTelegramReport(rowKey)}
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-all cursor-pointer ${
                            isRowSending
                              ? (isDark ? 'bg-violet-500/25 border-violet-400/40 text-violet-200 cursor-wait' : 'bg-violet-100 border-violet-300 text-[#7C3AED] cursor-wait')
                              : (isDark 
                                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-300 hover:bg-gradient-to-r hover:from-[#7C3AED] hover:to-[#C026D3] hover:text-white hover:border-transparent' 
                                  : 'bg-white border-violet-200/80 text-[#7C3AED] hover:bg-gradient-to-r hover:from-[#7C3AED] hover:to-[#C026D3] hover:text-white hover:border-transparent shadow-xs')
                          }`}
                          title="এই দিনের রিপোর্ট টেলিগ্রাম গ্রুপে পাঠান"
                        >
                          {isRowSending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
