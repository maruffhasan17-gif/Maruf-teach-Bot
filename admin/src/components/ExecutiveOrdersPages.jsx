import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingCart,
  Repeat,
  CreditCard,
  RefreshCw,
  Search,
  Check,
  CheckCircle2,
  X,
  XCircle,
  Clock,
  Copy,
  Loader2,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Phone
} from 'lucide-react';

// ============================================================================
// SHARED HELPERS (Preserving 100% parity with App.jsx)
// ============================================================================

function formatBdPhone(num) {
  if (!num) return 'N/A';
  let str = String(num).trim();
  if (str.startsWith('+880')) str = '0' + str.slice(4);
  else if (str.startsWith('880')) str = '0' + str.slice(3);
  else if (str.startsWith('1') && str.length === 10) str = '0' + str;
  return str;
}

function formatTimestamp(ts) {
  if (!ts) return 'Just now';
  try {
    if (ts._seconds) {
      return new Date(ts._seconds * 1000).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  } catch {
    // fallback below
  }
  return 'Recent';
}

function formatLocaleTimestamp(ts) {
  if (!ts) return 'Just now';
  try {
    if (ts._seconds) return new Date(ts._seconds * 1000).toLocaleString();
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString();
  } catch {
    // fallback below
  }
  return 'Just now';
}

function getPodSurface(isDark) {
  return isDark
    ? 'tp-pod rounded-[28px] bg-[#120F24]/88 border border-violet-400/16 shadow-[0_20px_48px_-18px_rgba(0,0,0,0.75)]'
    : 'tp-pod rounded-[28px] bg-white/95 border border-violet-100/90 shadow-[0_14px_40px_-14px_rgba(109,40,217,0.12),0_2px_8px_-2px_rgba(30,27,75,0.04)]';
}

function getCardSurface(isDark) {
  return isDark
    ? 'rounded-[24px] bg-[#141029]/90 border border-violet-400/16 hover:border-violet-400/35 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.72)]'
    : 'rounded-[24px] bg-white/95 border border-violet-100/90 hover:border-violet-300/80 shadow-[0_12px_30px_-14px_rgba(109,40,217,0.12),0_2px_6px_-2px_rgba(30,27,75,0.04)]';
}

function getCapsuleSurface(isDark) {
  return isDark
    ? 'bg-[#1A1533]/90 border border-violet-400/20 text-violet-100'
    : 'bg-[#FAF8FF] border border-violet-100/90 text-[#1E1B4B]';
}

function OrdersToast({ show, type = 'success', message, isDark, onClose }) {
  if (!show || !message) return null;
  const isSuccess = type === 'success';
  return (
    <div
      className={`tp-modal-in fixed bottom-24 lg:bottom-6 right-4 sm:right-6 z-50 max-w-md flex items-center gap-3 px-4 py-3 rounded-full border backdrop-blur-2xl text-xs sm:text-[13px] font-extrabold shadow-[0_18px_40px_-12px_rgba(21,17,43,0.45)] ${
        isSuccess
          ? isDark
            ? 'bg-[#0C261F]/95 border-emerald-400/35 text-emerald-200'
            : 'bg-white/95 border-emerald-200 text-emerald-800'
          : isDark
            ? 'bg-[#2A0E19]/95 border-rose-400/35 text-rose-200'
            : 'bg-white/95 border-rose-200 text-rose-700'
      }`}
    >
      <span
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
          isSuccess
            ? 'bg-emerald-500/15 text-emerald-500'
            : 'bg-rose-500/15 text-rose-500'
        }`}
      >
        {isSuccess ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
      </span>
      <span className="leading-snug">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="ml-1 w-6 h-6 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function MethodPill({ method, isDark }) {
  const normalized = String(method || 'bKash').toLowerCase();
  const isNagad = normalized === 'nagad';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
        isNagad
          ? isDark
            ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
            : 'bg-amber-50 text-amber-700 border-amber-200'
          : isDark
            ? 'bg-pink-500/15 text-pink-300 border-pink-400/30'
            : 'bg-pink-50 text-pink-700 border-pink-200'
      }`}
    >
      {normalized}
    </span>
  );
}

// ============================================================================
// 1. BUY ORDERS VIEW
// ============================================================================

export function BuyOrdersView({ useOrdersDataHook, useThemeHook, apiBase }) {
  const hookRes = useOrdersDataHook('buys') || {};
  const orders = hookRes.orders || {};
  const buysList = useMemo(() => (Array.isArray(orders.buys) ? orders.buys : []), [orders.buys]);
  const refresh = hookRes.refresh || hookRes.refreshOrders || (() => {});
  const refreshing = Boolean(hookRes.refreshing);

  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [busyId, setBusyId] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const toastTimerRef = useRef(null);

  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ show: true, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3600);
  };

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const copyValue = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text)).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const pendingCount = useMemo(
    () => buysList.filter(b => b.status === 'pending' || b.status === 'verified').length,
    [buysList]
  );
  const completedCount = useMemo(
    () => buysList.filter(b => b.status === 'completed').length,
    [buysList]
  );
  const rejectedCount = useMemo(
    () => buysList.filter(b => b.status === 'rejected').length,
    [buysList]
  );
  const totalPaidBdt = useMemo(
    () => buysList.reduce((acc, b) => acc + (Number(b.totalBdt || b.amountBdt || 0) || 0), 0),
    [buysList]
  );

  const filteredBuys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buysList.filter(b => {
      const matchFilter =
        filter === 'all'
          ? true
          : filter === 'pending'
            ? b.status === 'pending' || b.status === 'verified'
            : b.status === filter;
      const matchSearch = !q
        ? true
        : String(b.trxId || '').toLowerCase().includes(q) ||
          String(b.id || '').toLowerCase().includes(q) ||
          String(b.userId || '').toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });
  }, [buysList, filter, search]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredBuys.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [filteredBuys.length]);

  const handleApprove = async (id) => {
    if (
      !window.confirm(
        "Approve this crypto order? Net crypto after gas fee will be sent automatically on-chain with memo 'TrustPay'."
      )
    ) {
      return;
    }
    setBusyId(id);
    setBusyAction('approve');
    try {
      const res = await fetch(`${apiBase}/api/admin/approve-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Order approved and crypto sent on-chain!', 'success');
        refresh();
      } else {
        showToast(data.error || 'Approval failed.', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setBusyId('');
      setBusyAction('');
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt('Enter rejection reason (optional):', 'Payment verification failed');
    if (reason === null) return;
    setBusyId(id);
    setBusyAction('reject');
    try {
      const res = await fetch(`${apiBase}/api/admin/reject-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Order rejected and BDT refunded to user.', 'success');
        refresh();
      } else {
        showToast(data.error || 'Rejection failed.', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setBusyId('');
      setBusyAction('');
    }
  };

  const podSurface = getPodSurface(isDark);
  const cardSurface = getCardSurface(isDark);
  const capsuleSurface = getCapsuleSurface(isDark);

  const filterTabs = [
    { key: 'all', label: 'All', count: buysList.length },
    { key: 'pending', label: 'Pending', count: pendingCount, urgent: pendingCount > 0 },
    { key: 'completed', label: 'Completed', count: completedCount },
    { key: 'rejected', label: 'Rejected', count: rejectedCount }
  ];

  return (
    <div className="space-y-6">
      <OrdersToast
        {...toast}
        isDark={isDark}
        onClose={() => setToast(prev => ({ ...prev, show: false }))}
      />

      {/* Hero Pearl Pod Header & KPI Summary */}
      <section className={`${podSurface} p-5 sm:p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-13 h-13 rounded-[18px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-violet-500/15 border border-violet-400/28 text-violet-300'
                  : 'bg-violet-50 border border-violet-200/80 text-violet-600'
              }`}
            >
              <ShoppingCart size={23} strokeWidth={2.1} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                  Crypto Buy Orders
                </h2>
                {pendingCount > 0 && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${
                      isDark
                        ? 'bg-amber-500/18 text-amber-300 border border-amber-400/30'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    {pendingCount} Awaiting Dispatch
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                Review customer purchase requests and dispatch on-chain crypto with 1-click.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="tp-pill-btn self-start sm:self-auto h-10 pl-2.5 pr-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(147,51,234,0.5)] cursor-pointer disabled:opacity-70"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
              {refreshing ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={12.5} />
              )}
            </span>
            <span>{refreshing ? 'Syncing...' : 'Refresh Orders'}</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="tp-stagger grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-violet-500/18 text-violet-300 border border-violet-400/25'
                  : 'bg-violet-50 text-violet-600 border border-violet-200/80'
              }`}
            >
              <ShoppingCart size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Buys
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {buysList.length}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-amber-500/18 text-amber-300 border border-amber-400/25'
                  : 'bg-amber-50 text-amber-600 border border-amber-200/80'
              }`}
            >
              <Clock size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pending
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {pendingCount}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/25'
                  : 'bg-emerald-50 text-emerald-600 border border-emerald-200/80'
              }`}
            >
              <CheckCircle2 size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Completed
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {completedCount}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-fuchsia-500/18 text-fuchsia-300 border border-fuchsia-400/25'
                  : 'bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-200/80'
              }`}
            >
              <Wallet size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Volume
              </div>
              <div className="text-lg sm:text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5 truncate">
                ৳{totalPaidBdt.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Pills & Search Pod */}
      <div className={`${podSurface} p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center`}>
        <div className="flex flex-wrap gap-2">
          {filterTabs.map(tab => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilter(tab.key);
                  setVisibleCount(CHUNK_SIZE);
                }}
                className={`tp-pill-btn px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C026D3] text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.52)]'
                    : isDark
                      ? 'bg-[#1A1533]/80 text-[#A9A2C6] hover:text-white border border-violet-400/15'
                      : 'bg-[#FAF8FF] text-[#5B5478] hover:text-[#1E1B4B] border border-violet-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : tab.urgent
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                        : isDark
                          ? 'bg-white/[0.08] text-violet-200'
                          : 'bg-violet-100/80 text-violet-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search TrxID or User ID..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setVisibleCount(CHUNK_SIZE);
            }}
            className={`pl-9 pr-4 py-2 rounded-full text-xs font-semibold border outline-none w-full md:w-72 transition-colors ${
              isDark
                ? 'bg-[#0E0B1D] border-violet-400/20 text-white placeholder:text-slate-500 focus:border-violet-400'
                : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500'
            }`}
          />
        </div>
      </div>

      {/* Smooth Tab Transition Content */}
      <div key={filter} className="tp-tab-in space-y-6">
        {/* Responsive Pearl Card Grid */}
        {filteredBuys.length > 0 && (
          <div className="tp-stagger grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
            {filteredBuys.slice(0, visibleCount).map((b, idx) => {
              const orderKey = b.id || b.trxId || `buy-${idx}`;
              const actionId = b.id || b.trxId;
              const isPending = b.status === 'pending' || b.status === 'verified';
              const isCompleted = b.status === 'completed';
              const isRejected = b.status === 'rejected';
              const isRowBusy = busyId === actionId;

              return (
                <div
                  key={orderKey}
                  className={`${cardSurface} p-4 transition-all duration-250 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-0.5`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <MethodPill method={b.method || 'bKash'} isDark={isDark} />

                    {isCompleted && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 ${
                          isDark
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <CheckCircle2 size={10} /> Completed
                      </span>
                    )}
                    {isPending && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 animate-pulse ${
                          isDark
                            ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <Clock size={10} /> Pending
                      </span>
                    )}
                    {isRejected && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 ${
                          isDark
                            ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                            : 'bg-rose-50 text-rose-600 border-rose-200'
                        }`}
                      >
                        <XCircle size={10} /> Rejected
                      </span>
                    )}
                  </div>

                  <div className="text-center py-1">
                    <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                      User:{' '}
                      <strong className="text-violet-600 dark:text-violet-300">{b.userId}</strong>
                    </div>
                    <div
                      className={`text-xl font-black font-mono tabular-nums tracking-tight my-1 ${
                        b.asset === 'USDT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#1E1B4B] dark:text-violet-300'
                      }`}
                    >
                      +{b.amount} {b.asset}
                    </div>
                    <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">
                      Paid:{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-black">
                        ৳{b.totalBdt || b.amountBdt || 0}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`pt-2.5 border-t space-y-2 ${
                      isDark ? 'border-violet-400/12' : 'border-violet-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => copyValue(b.trxId || b.id, `card-trx-${orderKey}`)}
                        title="Copy TrxID"
                        className="inline-flex items-center gap-1 truncate max-w-[125px] hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                      >
                        <span className="truncate">{b.trxId || b.id}</span>
                        {copiedKey === `card-trx-${orderKey}` ? (
                          <Check size={10} className="text-emerald-500 shrink-0" />
                        ) : (
                          <Copy size={10} className="opacity-60 shrink-0" />
                        )}
                      </button>
                      <span className="shrink-0">{formatTimestamp(b.timestamp)}</span>
                    </div>

                    {isPending && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleApprove(actionId)}
                          className="tp-pill-btn flex-1 py-1.5 px-2.5 rounded-full text-[10.5px] font-black bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white shadow-[0_8px_18px_-6px_rgba(0,184,124,0.55)] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {isRowBusy && busyAction === 'approve' ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Check size={11} strokeWidth={2.8} />
                          )}
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleReject(actionId)}
                          aria-label="Reject order"
                          className={`tp-pill-btn py-1.5 px-2.5 rounded-full text-[10.5px] font-black border inline-flex items-center justify-center cursor-pointer disabled:opacity-60 ${
                            isDark
                              ? 'bg-rose-500/15 text-rose-300 border-rose-400/30 hover:bg-rose-500/25'
                              : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {isRowBusy && busyAction === 'reject' ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <X size={11} strokeWidth={2.8} />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Executive Pearl Table */}
        <div className={`${podSurface} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead
                className={`border-b ${
                  isDark
                    ? 'bg-violet-500/[0.06] border-violet-400/14 text-[#9D96B8]'
                    : 'bg-[#FAF8FF] border-violet-100 text-[#64607D]'
                }`}
              >
                <tr>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">TrxID / Order</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">User ID</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Asset</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Crypto Amount</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Paid (BDT)</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Method</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Destination</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Status</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-violet-400/10' : 'divide-violet-100/80'}`}>
                {filteredBuys.slice(0, visibleCount).map((b, idx) => {
                  const orderKey = b.id || b.trxId || `buy-row-${idx}`;
                  const actionId = b.id || b.trxId;
                  const isPending = b.status === 'pending' || b.status === 'verified';
                  const isCompleted = b.status === 'completed';
                  const isRejected = b.status === 'rejected';
                  const gasFee = b.asset === 'USDT' ? 0.008 : 0.0015;
                  const netAmount = Math.max(
                    0.0001,
                    parseFloat(((b.amount || 0) - gasFee).toFixed(6))
                  );
                  const isRowBusy = busyId === actionId;

                  return (
                    <tr
                      key={orderKey}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-violet-500/[0.06]' : 'hover:bg-[#FAF8FF]'
                      }`}
                    >
                      <td className="p-4 font-mono font-bold text-violet-600 dark:text-violet-300">
                        <button
                          type="button"
                          onClick={() => copyValue(b.trxId || b.id, `row-trx-${orderKey}`)}
                          title="Copy TrxID"
                          className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                        >
                          <span>{b.trxId || b.id}</span>
                          {copiedKey === `row-trx-${orderKey}` ? (
                            <Check size={12} className="text-emerald-500" />
                          ) : (
                            <Copy size={11} className="opacity-50" />
                          )}
                        </button>
                      </td>
                      <td className="p-4 font-bold text-[#1E1B4B] dark:text-white">{b.userId}</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                            b.asset === 'USDT'
                              ? isDark
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isDark
                                ? 'bg-violet-500/15 text-violet-300 border-violet-400/25'
                                : 'bg-violet-50 text-violet-700 border-violet-200'
                          }`}
                        >
                          {b.asset}
                        </span>
                      </td>
                      <td className="p-4 font-bold tabular-nums">
                        <div className="text-[#1E1B4B] dark:text-white font-black">
                          {b.amount} {b.asset}
                        </div>
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          Net: {netAmount} {b.asset} (Fee: {gasFee})
                        </div>
                      </td>
                      <td className="p-4 font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        ৳{b.totalBdt || b.amountBdt || 0}
                      </td>
                      <td className="p-4">
                        <MethodPill method={b.method || 'bKash'} isDark={isDark} />
                      </td>
                      <td
                        className="p-4 font-mono text-slate-500 dark:text-slate-400 text-[11px] max-w-[155px]"
                        title={b.receiveAddress || 'N/A'}
                      >
                        {b.receiveAddress ? (
                          <button
                            type="button"
                            onClick={() => copyValue(b.receiveAddress, `addr-${orderKey}`)}
                            className="inline-flex items-center gap-1 max-w-full hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                          >
                            <span className="truncate">{b.receiveAddress}</span>
                            {copiedKey === `addr-${orderKey}` ? (
                              <Check size={11} className="text-emerald-500 shrink-0" />
                            ) : (
                              <Copy size={10} className="opacity-50 shrink-0" />
                            )}
                          </button>
                        ) : (
                          <span>N/A</span>
                        )}
                      </td>
                      <td className="p-4">
                        {isCompleted && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border inline-flex items-center gap-1 w-max ${
                              isDark
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            <CheckCircle2 size={12} /> Completed
                          </span>
                        )}
                        {isPending && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border inline-flex items-center gap-1 w-max animate-pulse ${
                              isDark
                                ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            <Clock size={12} /> Pending
                          </span>
                        )}
                        {isRejected && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border inline-flex items-center gap-1 w-max ${
                              isDark
                                ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                                : 'bg-rose-50 text-rose-600 border-rose-200'
                            }`}
                          >
                            <XCircle size={12} /> Rejected
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleApprove(actionId)}
                              className="tp-pill-btn pl-2 pr-3.5 py-1.5 rounded-full font-black text-[11px] bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white shadow-[0_8px_18px_-6px_rgba(0,184,124,0.52)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <span className="w-5 h-5 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
                                {isRowBusy && busyAction === 'approve' ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Check size={11} strokeWidth={2.8} />
                                )}
                              </span>
                              <span>Dispatch</span>
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleReject(actionId)}
                              className={`tp-pill-btn px-3 py-1.5 rounded-full font-black text-[11px] border inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                                isDark
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-400/30 hover:bg-rose-500/25'
                                  : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                              }`}
                            >
                              {isRowBusy && busyAction === 'reject' ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <X size={12} />
                              )}
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
                            Processed
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredBuys.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-10 text-center text-slate-500 font-bold">
                      No buy orders found matching this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {filteredBuys.length > CHUNK_SIZE && (
        <div className="py-4 flex flex-col items-center justify-center gap-2">
          {visibleCount < filteredBuys.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredBuys.length))}
              className="tp-pill-btn px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white font-black text-xs inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(147,51,234,0.48)] cursor-pointer"
            >
              <RefreshCw size={13} className="animate-spin" />
              <span>
                নিচে স্ক্রল করুন অথবা আরও অর্ডার দেখতে চাপুন ({visibleCount} / {filteredBuys.length})
              </span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              <span>সকল {filteredBuys.length}টি বাই অর্ডার লোড হয়েছে</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. SELL ORDERS VIEW
// ============================================================================

export function SellOrdersView({ useOrdersDataHook, useThemeHook }) {
  const hookRes = useOrdersDataHook('sells') || {};
  const orders = hookRes.orders || {};
  const sellsList = useMemo(() => (Array.isArray(orders.sells) ? orders.sells : []), [orders.sells]);
  const refresh = hookRes.refresh || hookRes.refreshOrders || (() => {});
  const refreshing = Boolean(hookRes.refreshing);

  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [assetFilter, setAssetFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  const copyValue = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text)).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const uniqueAssets = useMemo(() => {
    const set = new Set();
    sellsList.forEach(s => {
      const a = String(s.asset || 'GRAM').toUpperCase();
      if (a) set.add(a);
    });
    return ['all', ...Array.from(set)];
  }, [sellsList]);

  const filteredSells = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sellsList.filter(s => {
      const asset = String(s.asset || 'GRAM').toUpperCase();
      const matchAsset = assetFilter === 'all' ? true : asset === assetFilter;
      const matchSearch = !q
        ? true
        : String(s.id || '').toLowerCase().includes(q) ||
          String(s.userId || '').toLowerCase().includes(q) ||
          String(s.wallet || s.payoutNumber || '').toLowerCase().includes(q);
      return matchAsset && matchSearch;
    });
  }, [sellsList, assetFilter, search]);

  const totalPayoutBdt = useMemo(
    () =>
      sellsList.reduce(
        (acc, s) => acc + (Number(s.bdtAmount || s.totalBdt || s.estimatedTk || 0) || 0),
        0
      ),
    [sellsList]
  );

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredSells.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [filteredSells.length]);

  const podSurface = getPodSurface(isDark);
  const cardSurface = getCardSurface(isDark);
  const capsuleSurface = getCapsuleSurface(isDark);

  return (
    <div className="space-y-6">
      {/* Hero Pearl Pod Header */}
      <section className={`${podSurface} p-5 sm:p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-13 h-13 rounded-[18px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-cyan-500/15 border border-cyan-400/28 text-cyan-300'
                  : 'bg-cyan-50 border border-cyan-200/80 text-cyan-600'
              }`}
            >
              <Repeat size={23} strokeWidth={2.1} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                Crypto Sell Orders
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                Customer crypto sales history for bKash/Nagad wallet credit.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="tp-pill-btn self-start sm:self-auto h-10 pl-2.5 pr-4 rounded-full bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(0,184,124,0.5)] cursor-pointer disabled:opacity-70"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
              {refreshing ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={12.5} />
              )}
            </span>
            <span>{refreshing ? 'Syncing...' : 'Refresh Sales'}</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="tp-stagger grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-cyan-500/18 text-cyan-300 border border-cyan-400/25'
                  : 'bg-cyan-50 text-cyan-600 border border-cyan-200/80'
              }`}
            >
              <ArrowDownLeft size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Sell Orders
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {sellsList.length}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/25'
                  : 'bg-emerald-50 text-emerald-600 border border-emerald-200/80'
              }`}
            >
              <Wallet size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Credited Volume
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                ৳{totalPayoutBdt.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-violet-500/18 text-violet-300 border border-violet-400/25'
                  : 'bg-violet-50 text-violet-600 border border-violet-200/80'
              }`}
            >
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Settlement
              </div>
              <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 leading-tight mt-1">
                Auto Wallet Credit
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asset Filter Pills & Search */}
      <div className={`${podSurface} p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center`}>
        <div className="flex flex-wrap gap-2">
          {uniqueAssets.map(asset => {
            const active = assetFilter === asset;
            const label = asset === 'all' ? `All (${sellsList.length})` : asset;
            return (
              <button
                key={asset}
                type="button"
                onClick={() => {
                  setAssetFilter(asset);
                  setVisibleCount(CHUNK_SIZE);
                }}
                className={`tp-pill-btn px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C026D3] text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.5)]'
                    : isDark
                      ? 'bg-[#1A1533]/80 text-[#A9A2C6] hover:text-white border border-violet-400/15'
                      : 'bg-[#FAF8FF] text-[#5B5478] hover:text-[#1E1B4B] border border-violet-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search Order ID, User or Wallet..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setVisibleCount(CHUNK_SIZE);
            }}
            className={`pl-9 pr-4 py-2 rounded-full text-xs font-semibold border outline-none w-full md:w-72 transition-colors ${
              isDark
                ? 'bg-[#0E0B1D] border-violet-400/20 text-white placeholder:text-slate-500 focus:border-violet-400'
                : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500'
            }`}
          />
        </div>
      </div>

      {/* Tab-animated Content */}
      <div key={assetFilter} className="tp-tab-in space-y-6">
        {/* Responsive Card Grid */}
        {filteredSells.length > 0 && (
          <div className="tp-stagger grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
            {filteredSells.slice(0, visibleCount).map((s, idx) => {
              const rowKey = s.id || `sell-${idx}`;
              const walletOrRef = s.payoutNumber || s.wallet || s.id || 'N/A';

              return (
                <div
                  key={rowKey}
                  className={`${cardSurface} p-4 transition-all duration-250 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-0.5`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${
                        isDark
                          ? 'bg-violet-500/15 text-violet-300 border-violet-400/30'
                          : 'bg-violet-50 text-violet-700 border-violet-200'
                      }`}
                    >
                      {s.asset || 'GRAM'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      <CheckCircle2 size={10} /> Received
                    </span>
                  </div>

                  <div className="text-center py-1">
                    <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                      User:{' '}
                      <strong className="text-violet-600 dark:text-violet-300">
                        {s.userId || 'N/A'}
                      </strong>
                    </div>
                    <div className="text-xl font-black font-mono tabular-nums tracking-tight my-1 text-[#1E1B4B] dark:text-cyan-300">
                      {s.cryptoAmount || s.amount || 0} {s.asset || 'GRAM'}
                    </div>
                    <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">
                      Payout:{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-black">
                        ৳{s.bdtAmount || s.totalBdt || s.estimatedTk || 0}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`pt-2.5 border-t flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 font-mono ${
                      isDark ? 'border-violet-400/12' : 'border-violet-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => copyValue(walletOrRef, `sell-card-${rowKey}`)}
                      title="Copy reference"
                      className="inline-flex items-center gap-1 truncate max-w-[140px] hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                    >
                      <span className="truncate">{walletOrRef}</span>
                      {copiedKey === `sell-card-${rowKey}` ? (
                        <Check size={10} className="text-emerald-500 shrink-0" />
                      ) : (
                        <Copy size={10} className="opacity-55 shrink-0" />
                      )}
                    </button>
                    <span className="shrink-0">{formatTimestamp(s.timestamp)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Executive Pearl Table */}
        <div className={`${podSurface} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead
                className={`border-b ${
                  isDark
                    ? 'bg-violet-500/[0.06] border-violet-400/14 text-[#9D96B8]'
                    : 'bg-[#FAF8FF] border-violet-100 text-[#64607D]'
                }`}
              >
                <tr>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Order ID</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">User ID</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Sold Crypto</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Payout (BDT)</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Sender Wallet</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-violet-400/10' : 'divide-violet-100/80'}`}>
                {filteredSells.slice(0, visibleCount).map((s, idx) => {
                  const rowKey = s.id || `sell-row-${idx}`;
                  const formattedTime = formatLocaleTimestamp(s?.timestamp);

                  return (
                    <tr
                      key={rowKey}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-violet-500/[0.06]' : 'hover:bg-[#FAF8FF]'
                      }`}
                    >
                      <td className="p-4 font-mono font-bold text-cyan-600 dark:text-cyan-300">
                        <button
                          type="button"
                          onClick={() => copyValue(s.id, `sell-id-${rowKey}`)}
                          title="Copy Order ID"
                          className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                        >
                          <span>{s.id || 'N/A'}</span>
                          {copiedKey === `sell-id-${rowKey}` ? (
                            <Check size={11} className="text-emerald-500" />
                          ) : (
                            <Copy size={10} className="opacity-50" />
                          )}
                        </button>
                      </td>
                      <td className="p-4 font-bold text-[#1E1B4B] dark:text-white">
                        {s.userId || 'N/A'}
                      </td>
                      <td className="p-4 font-black tabular-nums text-[#1E1B4B] dark:text-white">
                        {s.amount || s.cryptoAmount || 0} {s.asset || 'TON'}
                      </td>
                      <td className="p-4 font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        ৳{s.estimatedTk || s.bdtAmount || s.totalBdt || 0} BDT
                      </td>
                      <td
                        className="p-4 font-mono text-slate-500 dark:text-slate-400 text-[11px] max-w-[165px]"
                        title={s.wallet || 'N/A'}
                      >
                        {s.wallet ? (
                          <button
                            type="button"
                            onClick={() => copyValue(s.wallet, `sell-w-${rowKey}`)}
                            className="inline-flex items-center gap-1 max-w-full hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                          >
                            <span className="truncate">{s.wallet}</span>
                            {copiedKey === `sell-w-${rowKey}` ? (
                              <Check size={11} className="text-emerald-500 shrink-0" />
                            ) : (
                              <Copy size={10} className="opacity-50 shrink-0" />
                            )}
                          </button>
                        ) : (
                          <span>N/A</span>
                        )}
                      </td>
                      <td className="p-4 text-right text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        {formattedTime}
                      </td>
                    </tr>
                  );
                })}
                {filteredSells.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500 font-bold">
                      No sell orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {filteredSells.length > CHUNK_SIZE && (
        <div className="py-4 flex flex-col items-center justify-center gap-2">
          {visibleCount < filteredSells.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredSells.length))}
              className="tp-pill-btn px-5 py-2.5 rounded-full bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white font-black text-xs inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(0,184,124,0.48)] cursor-pointer"
            >
              <RefreshCw size={13} className="animate-spin" />
              <span>
                নিচে স্ক্রল করুন অথবা আরও সেল দেখতে চাপুন ({visibleCount} / {filteredSells.length})
              </span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              <span>সকল {filteredSells.length}টি সেল অর্ডার লোড হয়েছে</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. FIAT WITHDRAWALS VIEW (STRICT PENDING BUTTONS & 0-PREFIX PHONES)
// ============================================================================

export function FiatWithdrawalsView({ useOrdersDataHook, useThemeHook, apiBase }) {
  const hookRes = useOrdersDataHook('withdrawals') || {};
  const orders = hookRes.orders || {};
  const withdrawalsList = useMemo(
    () => (Array.isArray(orders.withdrawals) ? orders.withdrawals : []),
    [orders.withdrawals]
  );
  const refresh = hookRes.refresh || hookRes.refreshOrders || (() => {});
  const refreshing = Boolean(hookRes.refreshing);

  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [tab, setTab] = useState('pending'); // 'pending' | 'all'
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [busyId, setBusyId] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const toastTimerRef = useRef(null);

  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ show: true, message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3600);
  };

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const copyPhone = (phone, key) => {
    if (!phone || phone === 'N/A') return;
    navigator.clipboard?.writeText(String(phone)).catch(() => {});
    setCopiedKey(key);
    showToast(`Copied ${phone}`, 'success');
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const pendingWithdrawals = useMemo(
    () => withdrawalsList.filter(w => w.status === 'pending' || !w.status),
    [withdrawalsList]
  );

  const paidCount = useMemo(
    () =>
      withdrawalsList.filter(
        w => w.status === 'completed' || w.status === 'approved' || w.status === 'paid'
      ).length,
    [withdrawalsList]
  );

  const pendingBdtVolume = useMemo(
    () =>
      pendingWithdrawals.reduce((acc, w) => {
        const info = w?.fiatWithdrawPending || w || {};
        return acc + (Number(info.amount || w.amount || 0) || 0);
      }, 0),
    [pendingWithdrawals]
  );

  const displayedList = useMemo(() => {
    const list = tab === 'pending' ? pendingWithdrawals : withdrawalsList;
    const q = search.trim();
    if (!q) return list;
    return list.filter(w => {
      const uStr = String(w.userId || '');
      const rawNum = String(w.number || w.fiatWithdrawPending?.number || '');
      const fmtNum = formatBdPhone(rawNum);
      return uStr.includes(q) || rawNum.includes(q) || fmtNum.includes(q);
    });
  }, [tab, pendingWithdrawals, withdrawalsList, search]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, displayedList.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [displayedList.length]);

  const handleApprove = async (withdrawId, userId) => {
    if (
      !window.confirm(
        `Approve cashout payout for User ${userId}? Receipt will be automatically posted to payout channel.`
      )
    ) {
      return;
    }
    const lockKey = withdrawId || userId;
    setBusyId(lockKey);
    setBusyAction('approve');
    try {
      const res = await fetch(`${apiBase}/api/admin/approve-withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, withdrawId })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Cashout approved and payment receipt posted to payout channel!', 'success');
        refresh();
      } else {
        showToast(data.error || 'Approval failed.', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setBusyId('');
      setBusyAction('');
    }
  };

  const handleReject = async (withdrawId, userId, refundAmt) => {
    const reason = window.prompt(
      'Enter rejection reason (optional):',
      'Invalid phone number or cashout issue'
    );
    if (reason === null) return;
    const lockKey = withdrawId || userId;
    setBusyId(lockKey);
    setBusyAction('reject');
    try {
      const res = await fetch(`${apiBase}/api/admin/reject-withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, withdrawId, refundAmt, reason })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Cashout rejected and BDT refunded to user account.', 'success');
        refresh();
      } else {
        showToast(data.error || 'Rejection failed.', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setBusyId('');
      setBusyAction('');
    }
  };

  const podSurface = getPodSurface(isDark);
  const cardSurface = getCardSurface(isDark);
  const capsuleSurface = getCapsuleSurface(isDark);

  return (
    <div className="space-y-6">
      <OrdersToast
        {...toast}
        isDark={isDark}
        onClose={() => setToast(prev => ({ ...prev, show: false }))}
      />

      {/* Hero Pearl Pod Header & KPI Strip */}
      <section className={`${podSurface} p-5 sm:p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-13 h-13 rounded-[18px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/15 border border-emerald-400/28 text-emerald-300'
                  : 'bg-emerald-50 border border-emerald-200/80 text-emerald-600'
              }`}
            >
              <CreditCard size={23} strokeWidth={2.1} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                  bKash &amp; Nagad Cashout Requests
                </h2>
                {pendingWithdrawals.length > 0 && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${
                      isDark
                        ? 'bg-rose-500/18 text-rose-300 border border-rose-400/30'
                        : 'bg-rose-50 text-rose-600 border border-rose-200'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                    {pendingWithdrawals.length} Pending Payouts
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                Customer BDT withdrawal requests. Once paid, approve to automatically dispatch payout receipts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="tp-pill-btn self-start sm:self-auto h-10 pl-2.5 pr-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(147,51,234,0.5)] cursor-pointer disabled:opacity-70"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
              {refreshing ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={12.5} />
              )}
            </span>
            <span>{refreshing ? 'Syncing...' : 'Refresh Queue'}</span>
          </button>
        </div>

        {/* KPI Summary */}
        <div className="tp-stagger grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-rose-500/18 text-rose-300 border border-rose-400/25'
                  : 'bg-rose-50 text-rose-600 border border-rose-200/80'
              }`}
            >
              <Clock size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pending Payouts
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight">
                  {pendingWithdrawals.length}
                </span>
                <span className="text-xs font-extrabold tabular-nums text-rose-600 dark:text-rose-300">
                  · ৳{pendingBdtVolume.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/25'
                  : 'bg-emerald-50 text-emerald-600 border border-emerald-200/80'
              }`}
            >
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Completed Payouts
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {paidCount}
              </div>
            </div>
          </div>

          <div className={`p-3.5 rounded-[20px] flex items-center gap-3 ${capsuleSurface}`}>
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-violet-500/18 text-violet-300 border border-violet-400/25'
                  : 'bg-violet-50 text-violet-600 border border-violet-200/80'
              }`}
            >
              <ArrowUpRight size={18} />
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Requests
              </div>
              <div className="text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white leading-tight mt-0.5">
                {withdrawalsList.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Tabs & Search */}
      <div className={`${podSurface} p-3.5 sm:p-4 flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center`}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('pending');
              setVisibleCount(CHUNK_SIZE);
            }}
            className={`tp-pill-btn px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer ${
              tab === 'pending'
                ? 'bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#EC4899] text-white shadow-[0_8px_22px_-6px_rgba(244,63,94,0.55)]'
                : isDark
                  ? 'bg-[#1A1533]/80 text-[#A9A2C6] hover:text-white border border-violet-400/15'
                  : 'bg-[#FAF8FF] text-[#5B5478] hover:text-[#1E1B4B] border border-violet-100'
            }`}
          >
            <Clock size={13} />
            <span>Pending Requests ({pendingWithdrawals.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('all');
              setVisibleCount(CHUNK_SIZE);
            }}
            className={`tp-pill-btn px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer ${
              tab === 'all'
                ? 'bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C026D3] text-white shadow-[0_8px_22px_-6px_rgba(124,58,237,0.52)]'
                : isDark
                  ? 'bg-[#1A1533]/80 text-[#A9A2C6] hover:text-white border border-violet-400/15'
                  : 'bg-[#FAF8FF] text-[#5B5478] hover:text-[#1E1B4B] border border-violet-100'
            }`}
          >
            <Repeat size={13} />
            <span>All History ({withdrawalsList.length})</span>
          </button>
        </div>

        <div className="relative">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-violet-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search phone or User ID..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setVisibleCount(CHUNK_SIZE);
            }}
            className={`pl-9 pr-4 py-2 rounded-full text-xs font-semibold border outline-none w-full md:w-72 transition-colors ${
              isDark
                ? 'bg-[#0E0B1D] border-violet-400/20 text-white placeholder:text-slate-500 focus:border-violet-400'
                : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500'
            }`}
          />
        </div>
      </div>

      {/* Smooth Tab-Animated Content */}
      <div key={tab} className="tp-tab-in space-y-6">
        {/* Responsive Pearl Card Grid */}
        {displayedList.length > 0 && (
          <div className="tp-stagger grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
            {displayedList.slice(0, visibleCount).map((w, idx) => {
              const info = w?.fiatWithdrawPending || w || {};
              const amount = info.amount || w.amount || 0;
              const rawNumber = info.number || w.number || 'N/A';
              const formattedNumber = formatBdPhone(rawNumber);
              const method = info.method || w.method || 'bKash';
              const isPending = w.status === 'pending' || !w.status;
              const isCompleted =
                w.status === 'completed' || w.status === 'approved' || w.status === 'paid';
              const isRejected = w.status === 'rejected' || w.status === 'refunded';
              const actionId = w.withdrawId || w.id;
              const rowKey = actionId || `${w.userId || 'u'}-${idx}`;
              const isRowBusy = busyId === (actionId || w.userId);

              return (
                <div
                  key={rowKey}
                  className={`${cardSurface} p-4 transition-all duration-250 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-0.5`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <MethodPill method={method} isDark={isDark} />

                    {isCompleted && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 ${
                          isDark
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <CheckCircle2 size={10} /> Paid
                      </span>
                    )}
                    {isPending && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 animate-pulse ${
                          isDark
                            ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                            : 'bg-rose-50 text-rose-600 border-rose-200'
                        }`}
                      >
                        <Clock size={10} /> Pending
                      </span>
                    )}
                    {isRejected && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border inline-flex items-center gap-1 ${
                          isDark
                            ? 'bg-slate-500/15 text-slate-300 border-slate-400/25'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        <XCircle size={10} /> Rejected
                      </span>
                    )}
                  </div>

                  <div className="text-center py-1">
                    <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                      User:{' '}
                      <strong className="text-violet-600 dark:text-violet-300">{w.userId}</strong>
                    </div>
                    <div className="text-xl font-black font-mono tabular-nums tracking-tight my-1 text-emerald-600 dark:text-emerald-400">
                      ৳ {amount} BDT
                    </div>
                    <button
                      type="button"
                      onClick={() => copyPhone(formattedNumber, `card-phone-${rowKey}`)}
                      title="Copy Number"
                      className={`mx-auto px-2.5 py-1 rounded-full text-xs font-mono font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isDark
                          ? 'bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                          : 'bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                      }`}
                    >
                      <Phone size={10.5} />
                      <span>{formattedNumber}</span>
                      {copiedKey === `card-phone-${rowKey}` ? (
                        <Check size={11} className="text-emerald-500" />
                      ) : (
                        <Copy size={10.5} className="opacity-65" />
                      )}
                    </button>
                  </div>

                  <div
                    className={`pt-2.5 border-t space-y-2 ${
                      isDark ? 'border-violet-400/12' : 'border-violet-100'
                    }`}
                  >
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono text-center">
                      {formatTimestamp(w.timestamp || w.createdAt)}
                    </div>

                    {isPending && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleApprove(actionId, w.userId)}
                          className="tp-pill-btn flex-1 py-1.5 px-2.5 rounded-full text-[10.5px] font-black bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white shadow-[0_8px_18px_-6px_rgba(0,184,124,0.55)] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          {isRowBusy && busyAction === 'approve' ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Check size={11} strokeWidth={2.8} />
                          )}
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => handleReject(actionId, w.userId, amount)}
                          aria-label="Reject and refund cashout"
                          className={`tp-pill-btn py-1.5 px-2.5 rounded-full text-[10.5px] font-black border inline-flex items-center justify-center cursor-pointer disabled:opacity-60 ${
                            isDark
                              ? 'bg-rose-500/15 text-rose-300 border-rose-400/30 hover:bg-rose-500/25'
                              : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {isRowBusy && busyAction === 'reject' ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <X size={11} strokeWidth={2.8} />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Executive Pearl Table */}
        <div className={`${podSurface} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead
                className={`border-b ${
                  isDark
                    ? 'bg-violet-500/[0.06] border-violet-400/14 text-[#9D96B8]'
                    : 'bg-[#FAF8FF] border-violet-100 text-[#64607D]'
                }`}
              >
                <tr>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">User ID</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Method</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Mobile Number</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Amount (BDT)</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Status</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider">Time</th>
                  <th className="p-4 font-black uppercase text-[10.5px] tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-violet-400/10' : 'divide-violet-100/80'}`}>
                {displayedList.slice(0, visibleCount).map((w, idx) => {
                  const info = w?.fiatWithdrawPending || w || {};
                  const amount = info.amount || w.amount || 0;
                  const rawNumber = info.number || w.number || 'N/A';
                  const formattedNumber = formatBdPhone(rawNumber);
                  const method = info.method || w.method || 'bKash';
                  const isPending = w.status === 'pending' || !w.status;
                  const isCompleted =
                    w.status === 'completed' || w.status === 'approved' || w.status === 'paid';
                  const isRejected = w.status === 'rejected' || w.status === 'refunded';
                  const actionId = w.withdrawId || w.id;
                  const rowKey = actionId || `${w.userId || 'u'}-row-${idx}`;
                  const isRowBusy = busyId === (actionId || w.userId);

                  return (
                    <tr
                      key={rowKey}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-violet-500/[0.06]' : 'hover:bg-[#FAF8FF]'
                      }`}
                    >
                      <td className="p-4 font-bold text-violet-600 dark:text-violet-300">
                        {w.userId}
                      </td>
                      <td className="p-4">
                        <MethodPill method={method} isDark={isDark} />
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => copyPhone(formattedNumber, `row-phone-${rowKey}`)}
                          title="Click to copy number"
                          className="font-mono font-black text-sm tracking-wide text-[#1E1B4B] dark:text-white inline-flex items-center gap-2 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                        >
                          <span className="select-all">{formattedNumber}</span>
                          {copiedKey === `row-phone-${rowKey}` ? (
                            <Check size={13} className="text-emerald-500" />
                          ) : (
                            <Copy size={12} className="opacity-50" />
                          )}
                        </button>
                      </td>
                      <td className="p-4 font-black tabular-nums text-emerald-600 dark:text-emerald-400 text-sm">
                        ৳{amount} BDT
                      </td>
                      <td className="p-4">
                        {isPending && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-black border inline-flex items-center gap-1 w-max animate-pulse ${
                              isDark
                                ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            <Clock size={11} /> Pending
                          </span>
                        )}
                        {isCompleted && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-black border inline-flex items-center gap-1 w-max ${
                              isDark
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            <CheckCircle2 size={11} /> Paid
                          </span>
                        )}
                        {isRejected && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-black border inline-flex items-center gap-1 w-max ${
                              isDark
                                ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                                : 'bg-rose-50 text-rose-600 border-rose-200'
                            }`}
                          >
                            <XCircle size={11} /> Refunded
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                        {formatTimestamp(w.timestamp || w.createdAt)}
                      </td>
                      <td className="p-4 text-right">
                        {/* CRITICAL: ONLY SHOW ACTIVE ACTION BUTTONS FOR PENDING REQUESTS */}
                        {isPending ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleApprove(actionId, w.userId)}
                              className="tp-pill-btn pl-2 pr-3.5 py-1.5 rounded-full font-black text-[11px] bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] text-white shadow-[0_8px_18px_-6px_rgba(0,184,124,0.52)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <span className="w-5 h-5 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
                                {isRowBusy && busyAction === 'approve' ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Check size={11} strokeWidth={2.8} />
                                )}
                              </span>
                              <span>Approve &amp; Pay</span>
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleReject(actionId, w.userId, amount)}
                              className={`tp-pill-btn px-3 py-1.5 rounded-full font-black text-[11px] border inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                                isDark
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-400/30 hover:bg-rose-500/25'
                                  : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                              }`}
                            >
                              {isRowBusy && busyAction === 'reject' ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <X size={12} />
                              )}
                              <span>Refund</span>
                            </button>
                          </div>
                        ) : (
                          <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                            {isCompleted ? '✓ Completed' : '✕ Refunded'}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {displayedList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-500 font-bold">
                      No cashout requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {displayedList.length > CHUNK_SIZE && (
        <div className="py-4 flex flex-col items-center justify-center gap-2">
          {visibleCount < displayedList.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, displayedList.length))}
              className="tp-pill-btn px-5 py-2.5 rounded-full bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#EC4899] text-white font-black text-xs inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(244,63,94,0.5)] cursor-pointer"
            >
              <RefreshCw size={13} className="animate-spin" />
              <span>
                নিচে স্ক্রল করুন অথবা আরও উইথড্র দেখতে চাপুন ({visibleCount} / {displayedList.length})
              </span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              <span>সকল {displayedList.length}টি ক্যাশআউট লোড হয়েছে</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
