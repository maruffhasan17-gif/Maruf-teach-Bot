import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpRight,
  RefreshCw,
  Check,
  X,
  Copy,
  Users,
  TrendingUp,
  Clock,
  ChevronRight
} from 'lucide-react';

function fmtTime(ts) {
  if (!ts) return '—';
  const ms = ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : new Date(ts).getTime());
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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
  const usersCount = Array.isArray(data.users) ? data.users.length : 0;

  const approveBuy = async (id) => {
    if (!window.confirm('Approve and dispatch on-chain?')) return;
    setBusyId(id);
    try {
      const r = await fetch(`${apiBase}/api/admin/approve-buy`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
      });
      const j = await r.json();
      if (j.success) { showToast('Order approved & dispatched!'); refreshOrders(); refresh(); }
      else showToast(j.error || 'Failed', true);
    } finally { setBusyId(''); }
  };

  const rejectBuy = async (id) => {
    const reason = prompt('Rejection reason (optional):', 'Payment verification failed');
    if (reason === null) return;
    setBusyId(id);
    try {
      const r = await fetch(`${apiBase}/api/admin/reject-buy`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, reason })
      });
      const j = await r.json();
      if (j.success) { showToast('Order rejected & refunded.'); refreshOrders(); }
      else showToast(j.error || 'Failed', true);
    } finally { setBusyId(''); }
  };

  const divider = isDark ? 'border-white/[0.08]' : 'border-slate-200/80';
  const currentOrders = activeTab === 'gram' ? gramList : usdtList;

  return (
    <div className="space-y-7 pb-6">
      {toast.msg && (
        <div className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-extrabold text-white shadow-xl ${toast.err ? 'bg-rose-600' : 'bg-purple-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* 1. OPEN EDITORIAL HEADER (NO HEAVY CARD BOX!) */}
      <div className={`pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4 ${divider}`}>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-purple-600 dark:text-purple-400">
            Executive Overview
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-0.5">
            Welcome back, Maruf
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/treasury-deposit')}
            className="h-9 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
          >
            <ArrowDownToLine size={14} /> Deposit
          </button>
          <button
            type="button"
            onClick={() => navigate('/bot-wallet')}
            className={`h-9 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
              isDark ? 'border-white/10 hover:bg-white/5 text-white' : 'border-slate-200 hover:bg-slate-50 text-slate-900'
            }`}
          >
            <ArrowUpRight size={14} /> Vault
          </button>
          <button
            type="button"
            onClick={() => { refresh(); refreshOrders(); }}
            disabled={refreshing || ordersRefreshing}
            className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center cursor-pointer ${
              isDark ? 'border-white/10 hover:bg-white/5 text-slate-300' : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
            title="Refresh Live Data"
          >
            <RefreshCw size={14} className={(refreshing || ordersRefreshing) ? 'animate-spin text-purple-500' : ''} />
          </button>
        </div>
      </div>

      {/* 2. BORDERLESS EDITORIAL BALANCE LEDGER — LIVE GRAM & USDT RIGHT ON DASHBOARD! */}
      <div className={`grid grid-cols-2 lg:grid-cols-4 gap-y-5 pb-6 border-b ${divider}`}>
        <div className={`pr-4 lg:border-r ${divider}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            GRAM Balance
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
              {gramBal.toFixed(3)}
            </span>
            <span className="text-xs font-extrabold text-purple-600 dark:text-purple-400">GRAM</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            ≈ ৳{(gramBal * liveGramBdt).toLocaleString('en-US', { maximumFractionDigits: 0 })} · Rate ৳{liveGramBdt.toFixed(0)}
          </div>
        </div>

        <div className={`lg:px-6 lg:border-r ${divider}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            USDT Balance
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
              ${totalUsdt.toFixed(2)}
            </span>
            <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">USDT</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            TON ${tonUsdt.toFixed(2)} · BEP-20 ${bepUsdt.toFixed(2)}
          </div>
        </div>

        <div className={`pr-4 lg:px-6 lg:border-r ${divider}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Treasury Value
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
              ৳{totalBdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            ≈ ${(totalBdt / liveUsdtBdt).toFixed(2)} USD · {usersCount} Users
          </div>
        </div>

        <div className="lg:pl-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending Queue
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${(pendingBuys + pendingWithdraws) > 0 ? 'text-amber-500' : ''}`}>
              {pendingBuys + pendingWithdraws}
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">open</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-3">
            <button type="button" onClick={() => navigate('/buys')} className="hover:text-purple-600 cursor-pointer">Buys: {pendingBuys}</button>
            <button type="button" onClick={() => navigate('/withdraw')} className="hover:text-purple-600 cursor-pointer">Withdraws: {pendingWithdraws}</button>
          </div>
        </div>
      </div>

      {/* 3. SMOOTH SEGMENTED TABS FOR LIVE LEDGER (ZERO CARD SOUP!) */}
      <div>
        <div className={`flex items-center justify-between gap-3 border-b ${divider}`}>
          <div className="flex items-center gap-5 overflow-x-auto">
            {[
              { id: 'gram', label: `GRAM Feed (${gramList.length})` },
              { id: 'usdt', label: `USDT Feed (${usdtList.length})` },
              { id: 'withdrawals', label: `Fiat Withdrawals (${(orders.withdrawals || []).length})` }
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`pb-3 text-xs font-extrabold whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                    active
                      ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="pb-3 text-xs font-bold text-purple-600 dark:text-purple-400 inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer hover:underline"
          >
            Full History <ChevronRight size={14} />
          </button>
        </div>

        {/* ANIMATED TAB CONTENT */}
        <div key={activeTab} className="tp-tab-in mt-1">
          {activeTab === 'withdrawals' ? (
            <div className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
              {(orders.withdrawals || []).slice(0, 20).length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">No fiat withdrawals yet.</div>
              ) : (orders.withdrawals || []).slice(0, 20).map((w, i) => (
                <div key={w.id || i} className="py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] px-2 rounded-xl transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black">User {w.userId || '—'}</span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-600/10 text-purple-600 dark:text-purple-300 uppercase">
                        {w.method || 'BKASH'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      {w.number || w.account || '—'} · {fmtTime(w.timestamp)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black tabular-nums">৳{Number(w.amountBdt || w.amount || 0).toFixed(0)}</div>
                    <div className={`text-[10px] font-extrabold uppercase ${w.status === 'paid' || w.status === 'completed' ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {w.status || 'pending'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
              {currentOrders.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">No recent orders in this feed.</div>
              ) : currentOrders.map((o, idx) => {
                const isPending = o.kind === 'BUY' && (o.status === 'pending' || o.status === 'verified');
                const rowId = o.id || o.trxId || idx;
                return (
                  <div key={rowId} className="py-3.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] rounded-xl transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                        o.kind === 'BUY'
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                          : 'bg-purple-600/12 text-purple-600 dark:text-purple-400'
                      }`}>
                        {o.kind === 'BUY' ? 'IN' : 'OUT'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black tabular-nums">
                            {o.kind === 'BUY' ? '+' : '-'}{Number(o.cryptoAmount || o.amount || 0).toFixed(4)} {(o.asset || activeTab).toUpperCase()}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            User #{o.userId || '—'}
                          </span>
                          {o.method && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 uppercase">
                              {o.method}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-mono truncate max-w-[160px]">{o.trxId || '—'}</span>
                          {o.trxId && (
                            <button type="button" onClick={() => copyStr(o.trxId, rowId)} className="hover:text-purple-600 cursor-pointer">
                              {copiedId === rowId ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                            </button>
                          )}
                          <span>·</span>
                          <span>{fmtTime(o.timestamp)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-black tabular-nums">৳{Number(o.bdtAmount || o.amountBdt || 0).toFixed(0)}</div>
                        <div className={`text-[10px] font-extrabold uppercase ${
                          o.status === 'completed' || o.status === 'paid' ? 'text-emerald-500'
                            : o.status === 'rejected' ? 'text-rose-500' : 'text-amber-500'
                        }`}>
                          {o.status || 'pending'}
                        </div>
                      </div>

                      {isPending && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => approveBuy(o.id)}
                            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => rejectBuy(o.id)}
                            className="h-7 px-2 rounded-lg bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 text-[11px] font-black cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
