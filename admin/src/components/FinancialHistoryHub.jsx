import React, { useState, useMemo, useEffect } from 'react';
import { 
  Coins, 
  ArrowUpRight, 
  ArrowDownLeft, 
  PlusCircle, 
  CreditCard, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Copy, 
  Check, 
  ExternalLink, 
  RefreshCw, 
  TrendingUp, 
  DollarSign, 
  Zap, 
  ArrowRight,
  ShieldCheck,
  Calendar,
  Sparkles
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
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const [whole, frac] = formatted.split('.');
  return { whole, frac };
};

export default function FinancialHistoryHub({ useOrdersDataHook, useBotDataHook, useThemeHook, apiBase }) {
  const { orders, refresh, refreshing } = useOrdersDataHook();
  const { data } = useBotDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'buys' | 'sells' | 'deposits' | 'withdrawals'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'completed' | 'pending' | 'rejected'
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [visibleCount, setVisibleCount] = useState(25);

  useEffect(() => {
    setVisibleCount(25);
  }, [activeTab, statusFilter, search]);

  const copyText = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const buysList = useMemo(() => orders.buys || [], [orders.buys]);
  const sellsList = useMemo(() => orders.sells || [], [orders.sells]);
  const withdrawalsList = useMemo(() => orders.withdrawals || [], [orders.withdrawals]);
  const depositsList = useMemo(() => orders.deposits || [], [orders.deposits]);

  // Financial Telemetry Computations
  const stats = useMemo(() => {
    // 1. Total Add Money / Deposits
    const depositTotalBdt = depositsList
      .filter(d => d.status === 'completed' || !d.status)
      .reduce((sum, d) => sum + (parseFloat(d.amount || d.totalBdt || 0) || 0), 0);

    // 2. Total Buys (Crypto Purchases)
    const buysCompleted = buysList.filter(b => b.status === 'completed' || b.status === 'paid');
    const buysTotalBdt = buysCompleted.reduce((sum, b) => sum + (parseFloat(b.totalBdt || b.amountBdt || 0) || 0), 0);
    const buysGram = buysCompleted
      .filter(b => (b.asset || '').toUpperCase() === 'GRAM' || (b.asset || '').toUpperCase() === 'TON')
      .reduce((sum, b) => sum + (parseFloat(b.amount || b.cryptoAmount || 0) || 0), 0);
    const buysUsdt = buysCompleted
      .filter(b => (b.asset || '').toUpperCase() === 'USDT')
      .reduce((sum, b) => sum + (parseFloat(b.amount || b.cryptoAmount || 0) || 0), 0);

    // 3. Total Sells (Crypto Sold by Users)
    const sellsCompleted = sellsList.filter(s => s.status === 'completed' || !s.status);
    const sellsTotalBdt = sellsCompleted.reduce((sum, s) => sum + (parseFloat(s.bdtAmount || s.totalBdt || s.estimatedTk || 0) || 0), 0);
    const sellsGram = sellsCompleted
      .filter(s => (s.asset || '').toUpperCase() === 'GRAM' || (s.asset || '').toUpperCase() === 'TON')
      .reduce((sum, s) => sum + (parseFloat(s.cryptoAmount || s.amount || 0) || 0), 0);
    const sellsUsdt = sellsCompleted
      .filter(s => (s.asset || '').toUpperCase() === 'USDT')
      .reduce((sum, s) => sum + (parseFloat(s.cryptoAmount || s.amount || 0) || 0), 0);

    // 4. Total Cashouts (Fiat Withdrawals)
    const withdrawalsCompleted = withdrawalsList.filter(w => w.status === 'approved' || w.status === 'completed');
    const withdrawalsTotalBdt = withdrawalsCompleted.reduce((sum, w) => sum + (parseFloat(w.amount || 0) || 0), 0);

    // Platform Net Estimated Revenue & Fixed Spread Profit
    // Fixed Buy: GRAM ৳160, USDT ৳130 | Fixed Sell: GRAM ৳120, USDT ৳118
    // Profit per unit: GRAM ৳40 TK, USDT ৳12 TK | Cashout fee: ৳10 TK per withdrawal
    const buysProfitBdt = (buysGram * 40) + (buysUsdt * 12);
    const sellsProfitBdt = (sellsGram * 40) + (sellsUsdt * 12);
    const cashoutFeesBdt = withdrawalsCompleted.length * 10;
    const estimatedSpreadProfitBdt = (buysProfitBdt + sellsProfitBdt + cashoutFeesBdt) || ((buysTotalBdt * 0.15) + (sellsTotalBdt * 0.10));
    const estimatedProfitUsd = estimatedSpreadProfitBdt / 130;

    return {
      depositTotalBdt,
      buysTotalBdt,
      buysGram,
      buysUsdt,
      sellsTotalBdt,
      sellsGram,
      sellsUsdt,
      withdrawalsTotalBdt,
      estimatedSpreadProfitBdt,
      estimatedProfitUsd,
      totalBuysCount: buysList.length,
      totalSellsCount: sellsList.length,
      totalDepositsCount: depositsList.length,
      totalWithdrawalsCount: withdrawalsList.length,
    };
  }, [buysList, sellsList, withdrawalsList, depositsList]);

  // Unified Chronological Stream
  const unifiedStream = useMemo(() => {
    const list = [];

    // Map Buys
    buysList.forEach(b => {
      const tsVal = b.timestamp?._seconds ? b.timestamp._seconds * 1000 : (typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp ? new Date(b.timestamp).getTime() : 0));
      list.push({
        id: b.id || b.trxId,
        type: 'buy',
        typeLabel: 'Crypto Buy',
        asset: b.asset || 'GRAM',
        cryptoAmount: b.amount || b.cryptoAmount || 0,
        bdtAmount: parseFloat(b.totalBdt || b.amountBdt || 0) || 0,
        usdEst: ((parseFloat(b.totalBdt || b.amountBdt || 0) || 0) / 125).toFixed(2),
        userId: b.userId || 'N/A',
        paymentMethod: b.method || b.paymentMethod || 'bKash',
        trxId: b.trxId || b.id || 'N/A',
        status: b.status || 'pending',
        timestamp: tsVal,
        destination: b.receiveAddress || b.wallet || ''
      });
    });

    // Map Sells
    sellsList.forEach(s => {
      const tsVal = s.timestamp?._seconds ? s.timestamp._seconds * 1000 : (typeof s.timestamp === 'number' ? s.timestamp : (s.timestamp ? new Date(s.timestamp).getTime() : 0));
      list.push({
        id: s.id || Math.random(),
        type: 'sell',
        typeLabel: 'Crypto Sell',
        asset: s.asset || 'GRAM',
        cryptoAmount: s.cryptoAmount || s.amount || 0,
        bdtAmount: parseFloat(s.bdtAmount || s.totalBdt || s.estimatedTk || 0) || 0,
        usdEst: ((parseFloat(s.bdtAmount || s.totalBdt || s.estimatedTk || 0) || 0) / 125).toFixed(2),
        userId: s.userId || 'N/A',
        paymentMethod: 'TON Wallet',
        trxId: s.sellCode || s.payoutNumber || s.trxId || s.id || 'N/A',
        status: s.status || 'completed',
        timestamp: tsVal,
        destination: s.wallet || ''
      });
    });

    // Map Deposits (Add Money)
    depositsList.forEach(d => {
      const tsVal = d.timestamp?._seconds ? d.timestamp._seconds * 1000 : (typeof d.timestamp === 'number' ? d.timestamp : (d.timestamp ? new Date(d.timestamp).getTime() : 0));
      list.push({
        id: d.id || d.trxId || Math.random(),
        type: 'deposit',
        typeLabel: 'Add Money',
        asset: 'BDT',
        cryptoAmount: 0,
        bdtAmount: parseFloat(d.amount || d.totalBdt || 0) || 0,
        usdEst: ((parseFloat(d.amount || d.totalBdt || 0) || 0) / 125).toFixed(2),
        userId: d.userId || 'N/A',
        paymentMethod: d.paymentMethod || 'bKash',
        trxId: d.trxId || d.id || 'N/A',
        status: d.status || 'completed',
        timestamp: tsVal,
        destination: 'Bot Balance'
      });
    });

    // Map Cashouts (Fiat Withdrawals)
    withdrawalsList.forEach(w => {
      const tsVal = w.timestamp?._seconds ? w.timestamp._seconds * 1000 : (typeof w.timestamp === 'number' ? w.timestamp : (w.timestamp ? new Date(w.timestamp).getTime() : 0));
      list.push({
        id: w.id || w.withdrawId,
        type: 'withdrawal',
        typeLabel: 'Fiat Cashout',
        asset: 'BDT',
        cryptoAmount: 0,
        bdtAmount: parseFloat(w.amount || 0) || 0,
        usdEst: ((parseFloat(w.amount || 0) || 0) / 125).toFixed(2),
        userId: w.userId || 'N/A',
        paymentMethod: w.method || 'bKash',
        trxId: w.trxId || w.number || w.id || 'N/A',
        status: w.status === 'approved' ? 'completed' : (w.status || 'pending'),
        timestamp: tsVal,
        destination: w.number || ''
      });
    });

    // Sort descending by timestamp
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [buysList, sellsList, depositsList, withdrawalsList]);

  // Filtered Stream
  const filteredList = useMemo(() => {
    return unifiedStream.filter(item => {
      // Tab filter
      if (activeTab === 'buys' && item.type !== 'buy') return false;
      if (activeTab === 'sells' && item.type !== 'sell') return false;
      if (activeTab === 'deposits' && item.type !== 'deposit') return false;
      if (activeTab === 'withdrawals' && item.type !== 'withdrawal') return false;

      // Status filter
      if (statusFilter !== 'all') {
        const itemStatus = (item.status || '').toLowerCase();
        if (statusFilter === 'completed' && !(itemStatus === 'completed' || itemStatus === 'paid' || itemStatus === 'approved')) return false;
        if (statusFilter === 'pending' && !(itemStatus === 'pending' || itemStatus === 'verified')) return false;
        if (statusFilter === 'rejected' && itemStatus !== 'rejected') return false;
      }

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTrx = String(item.trxId || '').toLowerCase().includes(q);
        const matchUser = String(item.userId || '').toLowerCase().includes(q);
        const matchDest = String(item.destination || '').toLowerCase().includes(q);
        const matchMethod = String(item.paymentMethod || '').toLowerCase().includes(q);
        const matchAsset = String(item.asset || '').toLowerCase().includes(q);
        if (!matchTrx && !matchUser && !matchDest && !matchMethod && !matchAsset) return false;
      }

      return true;
    });
  }, [unifiedStream, activeTab, statusFilter, search]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => (prev < filteredList.length ? prev + 25 : prev));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [filteredList.length]);

  const formatTime = (ts) => {
    if (!ts) return 'Recent';
    try {
      const d = new Date(ts);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return 'Recent';
    }
  };

  const pearlPod = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 shadow-[0_18px_42px_-16px_rgba(6,4,22,0.82)] backdrop-blur-xl'
    : 'bg-white/95 border border-violet-200/70 shadow-[0_14px_34px_-12px_rgba(124,58,237,0.13)] backdrop-blur-xl';

  const depositParts = splitCurrencyParts(stats.depositTotalBdt, 2);
  const buysParts = splitCurrencyParts(stats.buysTotalBdt, 2);
  const sellsParts = splitCurrencyParts(stats.sellsTotalBdt, 2);
  const profitParts = splitCurrencyParts(stats.estimatedSpreadProfitBdt, 2);

  return (
    <div className="space-y-6 tp-tab-in">
      
      {/* 1. Botanical Pearl-Glass Executive Header Pod */}
      <div className={`relative overflow-hidden rounded-[28px] p-6 md:p-7 ${pearlPod}`}>
        <BotanicalLotusWatermark
          className={`absolute -right-6 -bottom-8 w-56 h-48 ${
            isDark ? 'text-violet-400/15' : 'text-violet-400/20'
          }`}
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide border ${
                isDark
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                  : 'bg-white border-violet-200/80 text-[#7C3AED] shadow-[0_4px_12px_-4px_rgba(124,58,237,0.18)]'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                Comprehensive Multi-Stream Accounting
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-50/90 border-emerald-200/80 text-emerald-700'
              }`}>
                <Coins size={12} />
                {unifiedStream.length} Live Records
              </span>
            </div>

            <h1 className={`text-2xl md:text-3xl font-black tracking-tight ${
              isDark ? 'text-white' : 'text-[#1E1B4B]'
            }`}>
              Financial Records & Revenue Command Hub
            </h1>
            <p className={`text-xs md:text-sm max-w-2xl leading-relaxed ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}>
              Full audit logs for Buy orders, Sell orders, Add Money deposits, and Fiat cashouts with live USD & BDT metrics.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className={`px-5 py-2.5 rounded-full text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] ${
                refreshing
                  ? (isDark
                      ? 'bg-violet-500/20 border border-violet-500/30 text-violet-200 cursor-wait'
                      : 'bg-violet-100 border border-violet-200 text-[#7C3AED] cursor-wait')
                  : 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] hover:brightness-105 text-white shadow-[0_10px_24px_-8px_rgba(147,51,234,0.55)]'
              }`}
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>{refreshing ? 'Syncing Feeds...' : 'Refresh Feeds'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Top Financial Telemetry & Net Revenue (4-Card Pearl Pod Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        
        {/* Card 1: Deposits / Add Money */}
        <div className={`group p-5 rounded-[28px] flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  Total Add Money
                </div>
                <div className={`text-[10px] font-semibold mt-0.5 ${
                  isDark ? 'text-cyan-300/80' : 'text-cyan-600'
                }`}>
                  Verified Deposits
                </div>
              </div>
              <div className={`w-11 h-11 rounded-[18px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark
                  ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                  : 'bg-cyan-50/90 border-cyan-200/80 text-cyan-600'
              }`}>
                <PlusCircle size={20} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-1 tabular-nums">
              <span className={`text-xl font-black ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[28px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {depositParts.whole}
              </span>
              <span className={`text-base font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{depositParts.frac}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isDark
                  ? 'bg-white/[0.04] border-violet-500/20 text-slate-300'
                  : 'bg-violet-50/60 border-violet-200/70 text-slate-600'
              }`}>
                ≈ ${(stats.depositTotalBdt / 125).toFixed(2)} USD
              </span>
            </div>
          </div>

          <div className={`text-[11px] pt-3.5 mt-4 border-t flex items-center justify-between ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span className="font-semibold">Verified Count</span>
            <span className={`px-2.5 py-0.5 rounded-full font-extrabold ${
              isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-cyan-50 text-cyan-700'
            }`}>
              {stats.totalDepositsCount} orders
            </span>
          </div>
        </div>

        {/* Card 2: Crypto Purchases (Buys) */}
        <div className={`group p-5 rounded-[28px] flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  Crypto Buys
                </div>
                <div className={`text-[10px] font-semibold mt-0.5 ${
                  isDark ? 'text-violet-300/80' : 'text-[#7C3AED]'
                }`}>
                  Collected Inflow
                </div>
              </div>
              <div className={`w-11 h-11 rounded-[18px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                  : 'bg-violet-50/90 border-violet-200/80 text-[#7C3AED]'
              }`}>
                <ArrowUpRight size={20} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-1 tabular-nums">
              <span className={`text-xl font-black ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[28px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {buysParts.whole}
              </span>
              <span className={`text-base font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{buysParts.frac}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isDark
                  ? 'bg-white/[0.04] border-violet-500/20 text-slate-300'
                  : 'bg-violet-50/60 border-violet-200/70 text-slate-600'
              }`}>
                ≈ ${(stats.buysTotalBdt / 125).toFixed(2)} USD
              </span>
            </div>
          </div>

          <div className={`text-[11px] pt-3.5 mt-4 border-t flex items-center justify-between gap-2 ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span className="font-semibold shrink-0">Dispatched</span>
            <span className={`font-extrabold font-mono truncate ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
              {stats.buysGram.toFixed(1)} GRAM • {stats.buysUsdt.toFixed(1)} USDT
            </span>
          </div>
        </div>

        {/* Card 3: Crypto Sales (Sells) */}
        <div className={`group p-5 rounded-[28px] flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${pearlPod}`}>
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  Crypto Sells
                </div>
                <div className={`text-[10px] font-semibold mt-0.5 ${
                  isDark ? 'text-emerald-300/80' : 'text-emerald-600'
                }`}>
                  Paid Out Volume
                </div>
              </div>
              <div className={`w-11 h-11 rounded-[18px] flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-50/90 border-emerald-200/80 text-emerald-600'
              }`}>
                <ArrowDownLeft size={20} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-1 tabular-nums">
              <span className={`text-xl font-black ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>৳</span>
              <span className={`text-[28px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {sellsParts.whole}
              </span>
              <span className={`text-base font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{sellsParts.frac}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isDark
                  ? 'bg-white/[0.04] border-violet-500/20 text-slate-300'
                  : 'bg-violet-50/60 border-violet-200/70 text-slate-600'
              }`}>
                ≈ ${(stats.sellsTotalBdt / 125).toFixed(2)} USD
              </span>
            </div>
          </div>

          <div className={`text-[11px] pt-3.5 mt-4 border-t flex items-center justify-between gap-2 ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span className="font-semibold shrink-0">Acquired Vault</span>
            <span className={`font-extrabold font-mono truncate ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
              {stats.sellsGram.toFixed(1)} GRAM • {stats.sellsUsdt.toFixed(1)} USDT
            </span>
          </div>
        </div>

        {/* Card 4: Net Platform Revenue & Margin (Featured Vivid Squircle) */}
        <div className={`group p-5 rounded-[28px] flex flex-col justify-between relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 ${pearlPod}`}>
          <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full blur-2xl pointer-events-none ${
            isDark ? 'bg-fuchsia-500/15' : 'bg-violet-300/25'
          }`} />
          <div className="relative z-10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                  isDark ? 'text-violet-300' : 'text-[#7C3AED]'
                }`}>
                  <Sparkles size={12} /> Net Platform Revenue
                </div>
                <span className={`inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider border ${
                  isDark
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-amber-50 text-amber-700 border-amber-200/80'
                }`}>
                  SPREAD + FEES
                </span>
              </div>
              <div className="w-11 h-11 rounded-[18px] flex items-center justify-center shrink-0 bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.55)] transition-transform duration-200 group-hover:scale-105">
                <TrendingUp size={20} />
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-1 tabular-nums">
              <span className={`text-xl font-black ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`}>৳</span>
              <span className={`text-[28px] leading-none font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {profitParts.whole}
              </span>
              <span className={`text-base font-bold ${isDark ? 'text-slate-500' : 'text-slate-400/85'}`}>
                .{profitParts.frac}
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
              }`}>
                ≈ ${stats.estimatedProfitUsd.toFixed(2)} USD
              </span>
              <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>• Net Margins</span>
            </div>
          </div>

          <div className={`relative z-10 text-[11px] pt-3.5 mt-4 border-t flex items-center justify-between ${
            isDark ? 'border-violet-500/15 text-slate-400' : 'border-violet-100 text-slate-500'
          }`}>
            <span className="font-semibold">Cashout Volume</span>
            <span className={`font-extrabold font-mono ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
              ৳{stats.withdrawalsTotalBdt.toLocaleString()} BDT
            </span>
          </div>
        </div>

      </div>

      {/* 3. Pill-Shaped Stream Switcher Tabs & Search Capsules */}
      <div className={`p-4 md:p-5 rounded-[28px] ${pearlPod}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          
          {/* Stream Switcher Pill Tabs */}
          <div className={`flex flex-wrap items-center gap-1.5 p-1.5 rounded-full border ${
            isDark
              ? 'bg-[#0b0a18]/90 border-violet-500/20'
              : 'bg-[#F6F3FF]/90 border-violet-200/70'
          }`}>
            {[
              { id: 'all', label: `All Streams (${unifiedStream.length})` },
              { id: 'buys', label: `Crypto Buys (${stats.totalBuysCount})` },
              { id: 'sells', label: `Crypto Sells (${stats.totalSellsCount})` },
              { id: 'deposits', label: `Add Money (${stats.totalDepositsCount})` },
              { id: 'withdrawals', label: `Fiat Cashouts (${stats.totalWithdrawalsCount})` },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-4 rounded-full font-extrabold text-xs transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white shadow-[0_6px_16px_-4px_rgba(147,51,234,0.55)]'
                    : isDark
                      ? 'text-slate-400 hover:text-white hover:bg-violet-500/10'
                      : 'text-slate-600 hover:text-[#1E1B4B] hover:bg-white/90'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Status & Search Capsules */}
          <div className="flex flex-wrap items-center gap-2.5">
            
            {/* Status Filter Capsule */}
            <div className="relative flex items-center">
              <Filter size={13} className={`absolute left-3.5 pointer-events-none ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`} />
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className={`py-2.5 pl-9 pr-4 rounded-full text-xs font-bold border outline-none transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#0b0a18]/90 border-violet-500/25 text-slate-200 focus:border-violet-400'
                    : 'bg-[#FBF9FF] border-violet-200/80 text-[#1E1B4B] focus:border-violet-400 focus:ring-2 focus:ring-violet-500/15'
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed / Paid</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {/* Search Capsule */}
            <div className="relative flex-1 sm:flex-initial min-w-[240px]">
              <Search size={14} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-violet-400' : 'text-[#7C3AED]'}`} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search TrxID, User, Gateway..."
                className={`w-full py-2.5 pl-10 pr-9 rounded-full text-xs font-bold border outline-none transition-all font-mono ${
                  isDark
                    ? 'bg-[#0b0a18]/90 border-violet-500/25 text-white placeholder-slate-500 focus:border-violet-400'
                    : 'bg-[#FBF9FF] border-violet-200/80 text-[#1E1B4B] placeholder-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/15'
                }`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold cursor-pointer transition-colors ${
                    isDark ? 'bg-violet-500/20 text-violet-200 hover:bg-violet-500/35' : 'bg-violet-100 text-[#7C3AED] hover:bg-violet-200'
                  }`}
                >
                  ✕
                </button>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* 4. Sleek Botanical Pearl-Glass Live Ledger Pod */}
      <div
        key={`${activeTab}-${statusFilter}`}
        className={`rounded-[28px] overflow-hidden tp-tab-in ${pearlPod}`}
      >
        {/* Top Live Ledger Strip (matching Image 2 Live Payouts header) */}
        <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'border-violet-500/15 bg-violet-500/[0.04]' : 'border-violet-100 bg-[#FBF9FF]/80'
        }`}>
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.75)]" />
            <h2 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
              Live Transaction Stream
            </h2>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
              isDark
                ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                : 'bg-white border-violet-200/80 text-[#7C3AED]'
            }`}>
              {filteredList.length} matching
            </span>
          </div>

          <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}>
            <ShieldCheck size={14} className={isDark ? 'text-emerald-400' : 'text-emerald-600'} />
            <span>Chronological Multi-Stream Audit</span>
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b ${
                isDark
                  ? 'bg-[#0d0c1d]/80 border-violet-500/15 text-slate-400'
                  : 'bg-[#F8F5FF]/70 border-violet-100 text-slate-500'
              }`}>
                <th className="py-3.5 px-5 font-extrabold uppercase text-[10px] tracking-wider">Date & Time</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">Stream Type</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">User ID</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">Asset / Gateway</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">Crypto / Amount</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">Total BDT</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">USD Est.</th>
                <th className="py-3.5 px-4 font-extrabold uppercase text-[10px] tracking-wider">TrxID / Reference</th>
                <th className="py-3.5 px-5 font-extrabold uppercase text-[10px] tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-violet-500/10' : 'divide-violet-100/80'}`}>
              {filteredList.slice(0, visibleCount).map((item, idx) => {
                const isCopied = copiedKey === `${item.id}_${idx}`;
                const isBuy = item.type === 'buy';
                const isSell = item.type === 'sell';
                const isDep = item.type === 'deposit';
                const isWd = item.type === 'withdrawal';

                const statusLower = (item.status || '').toLowerCase();
                const isCompleted = statusLower === 'completed' || statusLower === 'paid' || statusLower === 'approved';
                const isPending = statusLower === 'pending' || statusLower === 'verified';
                const isRejected = statusLower === 'rejected';

                return (
                  <tr 
                    key={`${item.id}_${idx}`}
                    className={`transition-colors ${
                      isDark ? 'hover:bg-violet-500/[0.06]' : 'hover:bg-violet-50/45'
                    }`}
                  >
                    {/* Timestamp with subtle status dot */}
                    <td className={`py-3.5 px-5 font-mono text-[11px] whitespace-nowrap ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <div className="flex items-center gap-2.5">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                          isCompleted
                            ? (isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600')
                            : isPending
                            ? (isDark ? 'bg-amber-500/15 border-amber-500/35 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-600')
                            : (isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-600')
                        }`}>
                          {isCompleted && <Check size={12} strokeWidth={2.75} />}
                          {isPending && <Clock size={12} />}
                          {isRejected && <XCircle size={12} />}
                          {!isCompleted && !isPending && !isRejected && <Clock size={12} />}
                        </span>
                        <span>{formatTime(item.timestamp)}</span>
                      </div>
                    </td>

                    {/* Stream Type Pill Badge */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        isBuy 
                          ? (isDark ? 'bg-violet-500/15 text-violet-300 border-violet-500/30' : 'bg-violet-50 text-[#7C3AED] border-violet-200/80')
                          : isSell
                          ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80')
                          : isDep
                          ? (isDark ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' : 'bg-cyan-50 text-cyan-700 border-cyan-200/80')
                          : (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200/80')
                      }`}>
                        {isBuy && <ArrowUpRight size={11} />}
                        {isSell && <ArrowDownLeft size={11} />}
                        {isDep && <PlusCircle size={11} />}
                        {isWd && <CreditCard size={11} />}
                        <span>{item.typeLabel}</span>
                      </span>
                    </td>

                    {/* User ID */}
                    <td className={`py-3.5 px-4 font-mono font-bold whitespace-nowrap ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                      ID {item.userId}
                    </td>

                    {/* Asset & Gateway */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className={`font-black ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>{item.asset}</span>
                        <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] border ${
                          isDark
                            ? 'bg-white/[0.04] border-violet-500/15 text-slate-400'
                            : 'bg-slate-50 border-violet-100 text-slate-500'
                        }`}>
                          {item.paymentMethod}
                        </span>
                      </div>
                    </td>

                    {/* Crypto Amount */}
                    <td className={`py-3.5 px-4 font-mono font-black whitespace-nowrap ${isDark ? 'text-violet-200' : 'text-[#7C3AED]'}`}>
                      {item.cryptoAmount > 0 ? `${item.cryptoAmount} ${item.asset}` : '—'}
                    </td>

                    {/* BDT Amount */}
                    <td className={`py-3.5 px-4 font-mono font-black text-[13px] whitespace-nowrap tabular-nums ${
                      isDark ? 'text-emerald-400' : 'text-emerald-600'
                    }`}>
                      ৳{item.bdtAmount.toLocaleString()}
                    </td>

                    {/* USD Estimate */}
                    <td className={`py-3.5 px-4 font-mono text-[11px] whitespace-nowrap tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      ${item.usdEst}
                    </td>

                    {/* TrxID / Ref with Pill Copy Button */}
                    <td className={`py-3.5 px-4 font-mono text-[11px] whitespace-nowrap ${isDark ? 'text-slate-300' : 'text-[#1E1B4B]'}`}>
                      <div className="flex items-center gap-1.5">
                        <span className="truncate max-w-[130px] font-semibold">{item.trxId}</span>
                        <button
                          type="button"
                          onClick={() => copyText(item.trxId, `${item.id}_${idx}`)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer transition-all ${
                            isCopied
                              ? (isDark ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                              : (isDark ? 'bg-white/[0.04] border-violet-500/25 text-violet-300 hover:bg-violet-500/20' : 'bg-white border-violet-200/80 text-[#7C3AED] hover:bg-violet-50')
                          }`}
                          title="Copy TrxID"
                        >
                          {isCopied ? <Check size={11} /> : <Copy size={11} />}
                          <span>{isCopied ? 'Copied' : 'TX'}</span>
                        </button>
                      </div>
                    </td>

                    {/* Status Pill Badge */}
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      {isCompleted && (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border ${
                          isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                        }`}>
                          <CheckCircle2 size={12} /> Completed
                        </span>
                      )}
                      {isPending && (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border animate-pulse ${
                          isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200/80'
                        }`}>
                          <Clock size={12} /> Pending
                        </span>
                      )}
                      {isRejected && (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black border ${
                          isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200/80'
                        }`}>
                          <XCircle size={12} /> Rejected
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={9} className={`py-14 text-center font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    No transactions match the selected stream or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {visibleCount < filteredList.length && (
          <div className={`p-4 text-center border-t ${
            isDark ? 'border-violet-500/15 bg-[#0d0c1d]/60' : 'border-violet-100 bg-[#FBF9FF]/70'
          }`}>
            <button
              type="button"
              onClick={() => setVisibleCount(c => c + 25)}
              className={`px-5 py-2 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                isDark
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-200 hover:bg-violet-500/25'
                  : 'bg-white border-violet-200/80 text-[#7C3AED] shadow-xs hover:bg-violet-50'
              }`}
            >
              Load more transactions (Showing {visibleCount} of {filteredList.length}) ↓
            </button>
          </div>
        )}

        {/* Footer Count */}
        <div className={`px-5 py-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
          isDark
            ? 'border-violet-500/15 bg-[#0d0c1d]/80 text-slate-400'
            : 'border-violet-100 bg-[#F8F5FF]/70 text-slate-500'
        }`}>
          <span>Showing {Math.min(visibleCount, filteredList.length)} of {filteredList.length} matching ({unifiedStream.length} total)</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Auto-Refreshed every 20 seconds
          </span>
        </div>
      </div>

    </div>
  );
}
