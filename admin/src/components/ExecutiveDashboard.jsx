import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Check,
  CheckCircle2,
  X,
  Copy,
  Users,
  Clock,
  Wallet,
  Sparkles,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';

function fmtTime(ts) {
  if (!ts) return '—';
  const ms = ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : new Date(ts).getTime());
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning!';
  if (hr < 17) return 'Good afternoon!';
  return 'Good evening!';
}

function splitCurrency(val, decimals = 2) {
  const safe = Number.isFinite(val) ? val : 0;
  const fixed = safe.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  const [whole, dec] = fixed.split('.');
  return { whole: whole || '0', dec: dec || '00' };
}

function LotusWatermark({ isDark }) {
  return (
    <svg
      viewBox="0 0 260 240"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -top-4 -right-4 w-56 sm:w-72 h-56 sm:h-72 transition-opacity duration-500 ${
        isDark ? 'opacity-[0.12]' : 'opacity-[0.22]'
      }`}
    >
      <g
        stroke={isDark ? '#A78BFA' : '#A78BFA'}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M150 185 C150 135, 165 88, 198 58 C206 96, 194 148, 150 185 Z" />
        <path d="M150 185 C132 136, 134 86, 158 46 C178 86, 178 138, 150 185 Z" />
        <path d="M150 185 C115 152, 95 112, 98 72 C132 95, 150 136, 150 185 Z" />
        <path d="M150 185 C172 152, 206 122, 240 108 C222 146, 190 174, 150 185 Z" />
        <path d="M150 185 C112 174, 78 156, 54 130 C92 132, 126 154, 150 185 Z" />
        <path d="M150 185 C182 184, 214 176, 238 158 C214 190, 182 200, 150 185 Z" />
        <path d="M150 185 C120 198, 88 202, 62 188 C94 178, 124 178, 150 185 Z" />
        <path d="M150 185 C144 205, 134 220, 122 232" strokeDasharray="3 4" />
        <path d="M214 68 C222 44, 224 26, 218 12 C206 24, 202 44, 214 68 Z" />
        <path d="M214 68 C202 92, 186 126, 150 185" strokeOpacity="0.55" />
      </g>
    </svg>
  );
}

export default function ExecutiveDashboard({ useBotDataHook, useOrdersDataHook, useThemeHook, apiBase }) {
  const navigate = useNavigate();
  const { data, refreshing, refresh } = useBotDataHook();
  const { orders, refreshing: ordersRefreshing, refreshOrders } = useOrdersDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('gram');
  const [copiedId, setCopiedId] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });
  const [busyId, setBusyId] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [hideBalances, setHideBalances] = useState(false);

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3200);
  };

  const copyStr = (txt, id) => {
    navigator.clipboard?.writeText(String(txt || '')).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1500);
  };

  // LIVE GRAM & USDT BALANCES RIGHT ON DASHBOARD
  const gramBal = parseFloat(data.gramBalance || data.tonNativeBalance || data.tonBalance || 0) || 0;
  const tonUsdt = parseFloat(data.tonUsdtBalance || 0) || 0;
  const bepUsdt = parseFloat(data.bep20UsdtBalance || 0) || 0;
  const totalUsdt = tonUsdt + bepUsdt;
  const liveGramBdt = parseFloat(data.gramBuyRateBdt || data.gramRateBdt || 135) || 135;
  const liveUsdtBdt = parseFloat(data.usdtBuyRateBdt || data.usdtRateBdt || 130) || 130;
  const totalBdt = gramBal * liveGramBdt + totalUsdt * liveUsdtBdt;
  const totalUsdEq = liveUsdtBdt > 0 ? totalBdt / liveUsdtBdt : 0;
  const { whole: totalBdtWhole, dec: totalBdtDec } = splitCurrency(totalBdt, 2);

  const getMs = (ts) => (ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0)));

  const gramList = useMemo(() => {
    const buys = (orders.buys || []).filter(b => b.type !== 'add_money' && ['GRAM', 'TON'].includes((b.asset || '').toUpperCase())).map(b => ({ ...b, kind: 'BUY' }));
    const sells = (orders.sells || []).filter(s => ['GRAM', 'TON'].includes((s.asset || 'GRAM').toUpperCase())).map(s => ({ ...s, kind: 'SELL', trxId: s.sellCode || s.id }));
    return [...buys, ...sells].sort((a, b) => getMs(b.timestamp) - getMs(a.timestamp)).slice(0, 40);
  }, [orders.buys, orders.sells]);

  const usdtList = useMemo(() => {
    const buys = (orders.buys || []).filter(b => (b.asset || '').toUpperCase() === 'USDT').map(b => ({ ...b, kind: 'BUY' }));
    const sells = (orders.sells || []).filter(s => (s.asset || '').toUpperCase() === 'USDT').map(s => ({ ...s, kind: 'SELL', trxId: s.sellCode || s.id }));
    return [...buys, ...sells].sort((a, b) => getMs(b.timestamp) - getMs(a.timestamp)).slice(0, 40);
  }, [orders.buys, orders.sells]);

  const pendingBuys = (orders.buys || []).filter(b => b.status === 'pending' || b.status === 'verified').length;
  const pendingWithdraws = (orders.withdrawals || []).filter(w => !w.status || w.status === 'pending').length;
  const totalPending = pendingBuys + pendingWithdraws;
  const usersCount = Array.isArray(data.users) ? data.users.length : 0;

  const approveBuy = async (id) => {
    if (!window.confirm('Approve and dispatch on-chain?')) return;
    setBusyId(id);
    setBusyAction('approve');
    try {
      const r = await fetch(`${apiBase}/api/admin/approve-buy`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
      });
      const j = await r.json();
      if (j.success) { showToast('Order approved & dispatched!'); refreshOrders(); refresh(); }
      else showToast(j.error || 'Failed', true);
    } finally { setBusyId(''); setBusyAction(''); }
  };

  const rejectBuy = async (id) => {
    const reason = prompt('Rejection reason (optional):', 'Payment verification failed');
    if (reason === null) return;
    setBusyId(id);
    setBusyAction('reject');
    try {
      const r = await fetch(`${apiBase}/api/admin/reject-buy`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, reason })
      });
      const j = await r.json();
      if (j.success) { showToast('Order rejected & refunded.'); refreshOrders(); }
      else showToast(j.error || 'Failed', true);
    } finally { setBusyId(''); setBusyAction(''); }
  };

  const isSyncing = refreshing || ordersRefreshing;
  const currentOrders = activeTab === 'gram' ? gramList : usdtList;

  const podSurface = isDark
    ? 'bg-[#121629]/95 border border-white/[0.08] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.65)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_14px_38px_-10px_rgba(109,40,217,0.11)]';

  const capsuleSurface = isDark
    ? 'bg-[#15192e]/90 border border-purple-400/20 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_6px_20px_-6px_rgba(109,40,217,0.10)]';

  return (
    <div className="space-y-6 pb-8">
      {toast.msg && (
        <div
          className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full text-xs font-extrabold text-white shadow-xl backdrop-blur-md transition-all ${
            toast.err
              ? 'bg-gradient-to-r from-rose-600 to-pink-600'
              : 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* 1. HERO TOP SECTION — TRUSTPAY BOTANICAL PEARL-GLASS */}
      <section
        className={`relative overflow-hidden rounded-[28px] p-5 sm:p-7 transition-colors ${
          isDark
            ? 'bg-gradient-to-br from-[#14172d] via-[#101325] to-[#17122b] border border-purple-400/15 shadow-[0_20px_48px_-16px_rgba(0,0,0,0.7)]'
            : 'bg-gradient-to-br from-[#FAF8FF] via-[#FFFFFF] to-[#F3EEFF] border border-purple-100/90 shadow-[0_16px_42px_-14px_rgba(109,40,217,0.12)]'
        }`}
      >
        <LotusWatermark isDark={isDark} />

        {/* Ambient pastel radial glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-16 -bottom-20 w-64 h-64 rounded-full blur-3xl ${
            isDark ? 'bg-purple-600/15' : 'bg-emerald-300/15'
          }`}
        />

        <div className="relative z-10 space-y-5">
          {/* Top Greeting Capsule + Circular Refresh */}
          <div className="flex items-center justify-between gap-3">
            <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full ${capsuleSurface}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.75)] shrink-0 animate-pulse" />
              <span className="text-xs sm:text-[13px] font-extrabold tracking-tight text-purple-700 dark:text-purple-200">
                {getGreeting()} Boss Maruf &lt;/&gt;
              </span>
            </div>

            <button
              type="button"
              onClick={() => { refresh(); refreshOrders(); }}
              disabled={isSyncing}
              title="Refresh Live Data"
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-all active:scale-90 disabled:opacity-70 ${capsuleSurface} ${
                isDark
                  ? 'text-purple-200 hover:border-purple-400/40'
                  : 'text-purple-700 hover:border-purple-300 hover:bg-purple-50/50'
              }`}
            >
              <RefreshCw
                size={16}
                className={`transition-transform ${isSyncing ? 'animate-spin text-purple-500' : ''}`}
              />
            </button>
          </div>

          {/* Crisp Hero Balance Block */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-[13px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                Total Treasury Value
              </span>
              <button
                type="button"
                onClick={() => setHideBalances(v => !v)}
                title={hideBalances ? 'Show Balances' : 'Hide Balances'}
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-all active:scale-90 ${capsuleSurface} text-purple-600 dark:text-purple-300`}
              >
                {hideBalances ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
              <span
                className={`ml-auto sm:ml-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isDark
                    ? 'bg-white/[0.06] text-slate-300'
                    : 'bg-white/90 text-slate-600 border border-purple-100/80'
                }`}
              >
                ≈ {hideBalances ? '••••' : `$${totalUsdEq.toFixed(2)} USD`}
              </span>
            </div>

            {/* Big Deep Indigo Figure with Muted Decimals */}
            <div className="flex items-baseline flex-wrap gap-x-1">
              <span className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400 mr-1">
                ৳
              </span>
              {hideBalances ? (
                <span className="text-4xl sm:text-5xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                  ••••••
                </span>
              ) : (
                <>
                  <span className="text-4xl sm:text-5xl font-black tracking-tight tabular-nums text-[#1E1B4B] dark:text-white">
                    {totalBdtWhole}
                  </span>
                  <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-400/85 dark:text-slate-400/80">
                    .{totalBdtDec}
                  </span>
                </>
              )}
            </div>

            {/* LIVE GRAM BALANCE & USDT BALANCE CAPSULES RIGHT UNDERNEATH */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-purple-600 to-fuchsia-500 shrink-0" />
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-300">
                    GRAM
                  </span>
                  <span className="text-sm sm:text-[15px] font-black tabular-nums text-[#1E1B4B] dark:text-white">
                    {hideBalances ? '••••' : gramBal.toFixed(3)}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    · {hideBalances ? '••' : `৳${(gramBal * liveGramBdt).toLocaleString('en-US', { maximumFractionDigits: 0 })}`} (৳{liveGramBdt.toFixed(0)})
                  </span>
                </div>
              </div>

              <div className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 shrink-0" />
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    USDT
                  </span>
                  <span className="text-sm sm:text-[15px] font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                    {hideBalances ? '••••' : `$${totalUsdt.toFixed(2)}`}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    · TON {hideBalances ? '••' : `$${tonUsdt.toFixed(2)}`} · BEP-20 {hideBalances ? '••' : `$${bepUsdt.toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2 SIGNATURE PILL GRADIENT CTAS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/treasury-deposit')}
              className="group h-14 px-5 rounded-full bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] hover:brightness-105 text-white font-extrabold text-sm sm:text-[15px] inline-flex items-center justify-center gap-3 cursor-pointer shadow-[0_12px_28px_-6px_rgba(0,184,124,0.48)] transition-all duration-200 active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={16} strokeWidth={2.6} />
              </span>
              <span>Deposit Crypto</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/bot-wallet')}
              className="group h-14 px-5 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white font-extrabold text-sm sm:text-[15px] inline-flex items-center justify-center gap-3 cursor-pointer shadow-[0_12px_28px_-6px_rgba(147,51,234,0.45)] transition-all duration-200 active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:translate-y-0.5">
                <ArrowDownLeft size={16} strokeWidth={2.6} />
              </span>
              <span>Treasury Vault</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. CLEAN FLOATING WHITE QUICK-ACTION POD */}
      <section className={`rounded-[28px] p-5 sm:p-6 ${podSurface}`}>
        <div className="grid grid-cols-4 gap-3 sm:gap-5">
          {/* Action 1: Vault */}
          <button
            type="button"
            onClick={() => navigate('/bot-wallet')}
            className="group flex flex-col items-center gap-2 cursor-pointer transition-transform active:scale-95"
          >
            <div
              className={`w-14 h-14 sm:w-15 sm:h-15 rounded-[18px] flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${
                isDark
                  ? 'bg-emerald-500/12 border border-emerald-400/25 text-emerald-400'
                  : 'bg-emerald-50 border border-emerald-200/80 text-emerald-600'
              }`}
            >
              <Wallet size={23} strokeWidth={2.1} />
            </div>
            <span className="text-xs sm:text-[13px] font-extrabold text-[#1E1B4B] dark:text-slate-200">
              Vault
            </span>
          </button>

          {/* Action 2: Deposit */}
          <button
            type="button"
            onClick={() => navigate('/treasury-deposit')}
            className="group flex flex-col items-center gap-2 cursor-pointer transition-transform active:scale-95"
          >
            <div
              className={`w-14 h-14 sm:w-15 sm:h-15 rounded-[18px] flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${
                isDark
                  ? 'bg-amber-500/12 border border-amber-400/25 text-amber-400'
                  : 'bg-amber-50 border border-amber-200/80 text-amber-600'
              }`}
            >
              <ArrowDownToLine size={23} strokeWidth={2.1} />
            </div>
            <span className="text-xs sm:text-[13px] font-extrabold text-[#1E1B4B] dark:text-slate-200">
              Deposit
            </span>
          </button>

          {/* Action 3: AI 3D (Signature Gradient Squircle) */}
          <button
            type="button"
            onClick={() => navigate('/community')}
            className="group flex flex-col items-center gap-2 cursor-pointer transition-transform active:scale-95"
          >
            <div className="w-14 h-14 sm:w-15 sm:h-15 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_24px_-5px_rgba(147,51,234,0.5)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:brightness-105">
              <Sparkles size={23} strokeWidth={2.1} />
            </div>
            <span className="text-xs sm:text-[13px] font-extrabold text-purple-700 dark:text-purple-300">
              AI 3D
            </span>
          </button>

          {/* Action 4: Users + Pending Count Badge */}
          <button
            type="button"
            onClick={() => navigate('/users')}
            className="group flex flex-col items-center gap-2 cursor-pointer transition-transform active:scale-95"
          >
            <div className="relative">
              <div
                className={`w-14 h-14 sm:w-15 sm:h-15 rounded-[18px] flex items-center justify-center transition-all duration-200 group-hover:-translate-y-0.5 ${
                  isDark
                    ? 'bg-purple-500/12 border border-purple-400/25 text-purple-300'
                    : 'bg-purple-50 border border-purple-200/80 text-purple-600'
                }`}
              >
                <Users size={23} strokeWidth={2.1} />
              </div>
              {totalPending > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[#121629]">
                  {totalPending}
                </span>
              )}
            </div>
            <span className="text-xs sm:text-[13px] font-extrabold text-[#1E1B4B] dark:text-slate-200">
              Users
            </span>
          </button>
        </div>

        {/* Sleek Inline Pending Queue Strip (Preserves 1-tap Buys & Withdraws access + User total) */}
        <div
          className={`mt-4 pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-bold ${
            isDark ? 'border-white/[0.07] text-slate-400' : 'border-purple-100/80 text-slate-500'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${totalPending > 0 ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
            <span>
              {totalPending > 0 ? `${totalPending} open in queue` : 'Queue all clear'} · {usersCount} users
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/buys')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                pendingBuys > 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25'
                  : isDark
                    ? 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
              }`}
            >
              Buys: {pendingBuys}
            </button>
            <button
              type="button"
              onClick={() => navigate('/withdraw')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                pendingWithdraws > 0
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25'
                  : isDark
                    ? 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
              }`}
            >
              Withdraws: {pendingWithdraws}
            </button>
          </div>
        </div>
      </section>

      {/* 3. CLEAN FLOATING WHITE LIVE ACTIVITY POD */}
      <section className={`rounded-[28px] p-5 sm:p-6 space-y-4 ${podSurface}`}>
        {/* Pod Header: Live Green Dot + Title + Violet Pill Full History Button */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#1E1B4B] dark:text-white">
              Live Activity
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="h-9 px-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_8px_20px_-5px_rgba(147,51,234,0.48)] transition-all active:scale-95"
          >
            <span>Full History</span>
            <ArrowUpRight size={14} strokeWidth={2.6} />
          </button>
        </div>

        {/* Sleek Segmented Pill Switcher */}
        <div
          className={`p-1 rounded-full flex items-center gap-1 overflow-x-auto ${
            isDark
              ? 'bg-[#0c0f1d] border border-white/[0.07]'
              : 'bg-purple-50/90 border border-purple-100/90'
          }`}
        >
          {[
            { id: 'gram', label: 'GRAM Feed', count: gramList.length },
            { id: 'usdt', label: 'USDT Feed', count: usdtList.length },
            { id: 'withdrawals', label: 'Fiat Withdrawals', count: (orders.withdrawals || []).length }
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex-1 min-w-fit px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ${
                  active
                    ? isDark
                      ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm'
                      : 'bg-white text-[#4C1D95] shadow-[0_4px_14px_-4px_rgba(109,40,217,0.22)]'
                    : isDark
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-500 hover:text-purple-700'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    active
                      ? isDark
                        ? 'bg-white/20 text-white'
                        : 'bg-purple-100 text-purple-700'
                      : isDark
                        ? 'bg-white/[0.06] text-slate-400'
                        : 'bg-white/80 text-slate-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clean Inner Activity Rows */}
        <div
          key={activeTab}
          className={`tp-tab-in rounded-[22px] border overflow-hidden divide-y ${
            isDark
              ? 'bg-[#0d1020]/90 border-white/[0.07] divide-white/[0.06]'
              : 'bg-[#FCFBFD] border-purple-100/80 divide-purple-100/70'
          }`}
        >
          {activeTab === 'withdrawals' ? (
            (orders.withdrawals || []).slice(0, 20).length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-slate-400">
                No fiat withdrawals yet.
              </div>
            ) : (
              (orders.withdrawals || []).slice(0, 20).map((w, i) => {
                const isDone = w.status === 'paid' || w.status === 'completed';
                return (
                  <div
                    key={w.id || i}
                    className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-purple-50/45'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-emerald-500/12 text-emerald-500 ring-1 ring-emerald-500/25'
                            : 'bg-amber-500/12 text-amber-500 ring-1 ring-amber-500/25'
                        }`}
                      >
                        {isDone ? <CheckCircle2 size={16} /> : <Clock size={15} />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-[13px] font-black text-purple-700 dark:text-purple-300">
                            User #{w.userId || '—'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-600/10 text-purple-700 dark:text-purple-300 uppercase">
                            {w.method || 'BKASH'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                          {w.number || w.account || '—'} · {fmtTime(w.timestamp)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        ৳{Number(w.amountBdt || w.amount || 0).toFixed(0)}
                      </div>
                      <div
                        className={`text-[10px] font-extrabold uppercase ${
                          isDone ? 'text-emerald-500' : 'text-amber-500'
                        }`}
                      >
                        {w.status || 'pending'}
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : currentOrders.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-slate-400">
              No recent orders in this feed.
            </div>
          ) : (
            currentOrders.map((o, idx) => {
              const isPending = o.kind === 'BUY' && (o.status === 'pending' || o.status === 'verified');
              const isDone = o.status === 'completed' || o.status === 'paid';
              const isRejected = o.status === 'rejected';
              const rowId = o.id || o.trxId || idx;
              const isRowBusy = busyId === o.id;

              return (
                <div
                  key={rowId}
                  className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-purple-50/45'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Green/Violet Checkmark Circle */}
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isRejected
                          ? 'bg-rose-500/12 text-rose-500 ring-1 ring-rose-500/25'
                          : o.kind === 'BUY'
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/25'
                            : 'bg-purple-500/12 text-purple-600 dark:text-purple-300 ring-1 ring-purple-500/25'
                      }`}
                    >
                      {isRejected ? (
                        <X size={15} />
                      ) : isPending ? (
                        <Clock size={15} />
                      ) : (
                        <CheckCircle2 size={16} />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-[13px] font-black tabular-nums text-purple-700 dark:text-purple-300">
                          {o.kind === 'BUY' ? '+' : '-'}{Number(o.cryptoAmount || o.amount || 0).toFixed(4)} {(o.asset || activeTab).toUpperCase()}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-400">
                          · ID #{o.userId || '—'}
                        </span>
                        {o.method && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                              isDark
                                ? 'bg-white/[0.07] text-slate-300'
                                : 'bg-purple-50 text-purple-700 border border-purple-100'
                            }`}
                          >
                            {o.method}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono truncate max-w-[155px]">{o.trxId || '—'}</span>
                        {o.trxId && (
                          <button
                            type="button"
                            onClick={() => copyStr(o.trxId, rowId)}
                            title="Copy TrxID"
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md cursor-pointer transition-colors ${
                              copiedId === rowId
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : isDark
                                  ? 'hover:bg-white/[0.08] text-slate-400 hover:text-purple-300'
                                  : 'hover:bg-purple-100/70 text-slate-400 hover:text-purple-700'
                            }`}
                          >
                            {copiedId === rowId ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        )}
                        <span>·</span>
                        <span className="truncate">{fmtTime(o.timestamp)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-11 sm:pl-0">
                    <div className="text-left sm:text-right">
                      <div className="text-xs sm:text-[13px] font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        ৳{Number(o.bdtAmount || o.amountBdt || 0).toFixed(0)}
                      </div>
                      <div
                        className={`text-[10px] font-extrabold uppercase ${
                          isDone
                            ? 'text-emerald-500'
                            : isRejected
                              ? 'text-rose-500'
                              : 'text-amber-500'
                        }`}
                      >
                        {o.status || 'pending'}
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => approveBuy(o.id)}
                          className="h-8 px-3.5 rounded-full bg-gradient-to-r from-[#059669] to-[#00B87C] hover:brightness-105 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-95 disabled:opacity-60"
                        >
                          {isRowBusy && busyAction === 'approve' ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Check size={12} strokeWidth={2.8} />
                          )}
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => rejectBuy(o.id)}
                          title="Reject Order"
                          className="h-8 w-8 rounded-full bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                        >
                          {isRowBusy && busyAction === 'reject' ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <X size={13} strokeWidth={2.6} />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
