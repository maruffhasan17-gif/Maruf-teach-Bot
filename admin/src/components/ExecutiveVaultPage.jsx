import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  QrCode,
  ExternalLink,
  ShieldCheck,
  X,
  Wallet,
  Coins,
  Eye,
  EyeOff,
  Loader2
} from 'lucide-react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';

function fmtTime(ts) {
  if (!ts) return '—';
  const ms = ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : new Date(ts).getTime());
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function fmtRelativeTime(ts) {
  if (!ts) return '—';
  const ms = ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : new Date(ts).getTime());
  if (!ms || Number.isNaN(ms)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return fmtTime(ms);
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
        stroke="#A78BFA"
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

export default function ExecutiveVaultPage({ useBotDataHook, useOrdersDataHook, useThemeHook, apiBase }) {
  const navigate = useNavigate();
  const { data, refreshing, refresh } = useBotDataHook();
  const { orders, refreshing: ordersRefreshing, refreshOrders } = useOrdersDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  const [activityTab, setActivityTab] = useState('all'); // 'all' | 'deposits' | 'withdrawals'
  const [copiedKey, setCopiedKey] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });
  const [hideBalances, setHideBalances] = useState(false);

  // Modals (Zero Auto-Swap, ONLY 2 Real Networks: TON & BEP-20!)
  const [depositModal, setDepositModal] = useState({ open: false, net: 'TON', asset: 'GRAM', amount: '' });
  const [withdrawModal, setWithdrawModal] = useState({ open: false, net: 'TON', asset: 'GRAM', amount: '', totp: '' });
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3500);
  };

  const copyAddr = (txt, key, label) => {
    if (!txt) return;
    navigator.clipboard?.writeText(String(txt)).catch(() => {});
    setCopiedKey(key);
    showToast(`${label} copied`);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  const gramBal = parseFloat(data.gramBalance || data.tonNativeBalance || data.tonBalance || 0) || 0;
  const tonUsdt = parseFloat(data.tonUsdtBalance || 0) || 0;
  const bepUsdt = parseFloat(data.bep20UsdtBalance || 0) || 0;
  const bnbBal = parseFloat(data.evmBalance || data.networkBalances?.BEP20?.native || 0) || 0;
  const liveGramBdt = parseFloat(data.gramBuyRateBdt || data.gramRateBdt || 135) || 135;
  const liveUsdtBdt = parseFloat(data.usdtBuyRateBdt || data.usdtRateBdt || 130) || 130;
  const gramBdt = gramBal * liveGramBdt;
  const usdtBdt = (tonUsdt + bepUsdt) * liveUsdtBdt;
  const totalBdt = gramBdt + usdtBdt;
  const totalUsdEq = liveUsdtBdt > 0 ? totalBdt / liveUsdtBdt : 0;
  const gramPct = totalBdt > 0 ? Math.round((gramBdt / totalBdt) * 100) : 50;
  const { whole: totalBdtWhole, dec: totalBdtDec } = splitCurrency(totalBdt, 2);

  // Unified Modern Deposit & Withdraw Ledger
  const allLedgerRows = useMemo(() => {
    const getMs = (ts) => (ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0)));
    const deposits = (orders.sells || []).map((s, i) => ({
      id: s.id || `dep_${i}`,
      kind: 'DEPOSIT',
      asset: (s.asset || 'GRAM').toUpperCase(),
      network: (s.network || 'TON').toUpperCase(),
      amount: Number(s.cryptoAmount || s.amount || 0),
      bdt: Number(s.bdtAmount || 0),
      status: s.status || 'completed',
      hash: s.txHash || s.sellCode || s.id || '',
      ts: getMs(s.timestamp)
    }));
    const payouts = (orders.buys || []).filter(b => b.type !== 'add_money').map((b, i) => ({
      id: b.id || `wth_${i}`,
      kind: 'WITHDRAW',
      asset: (b.asset || 'GRAM').toUpperCase(),
      network: (b.network || 'TON').toUpperCase(),
      amount: Number(b.cryptoAmount || b.amount || 0),
      bdt: Number(b.bdtAmount || 0),
      status: b.status || 'pending',
      hash: b.txHash || b.trxId || b.id || '',
      ts: getMs(b.timestamp)
    }));
    return [...deposits, ...payouts].sort((a, b) => b.ts - a.ts);
  }, [orders.sells, orders.buys]);

  const depositCount = useMemo(() => allLedgerRows.filter(r => r.kind === 'DEPOSIT').length, [allLedgerRows]);
  const withdrawCount = useMemo(() => allLedgerRows.filter(r => r.kind === 'WITHDRAW').length, [allLedgerRows]);

  const ledgerRows = useMemo(() => {
    if (activityTab === 'deposits') return allLedgerRows.filter(r => r.kind === 'DEPOSIT').slice(0, 35);
    if (activityTab === 'withdrawals') return allLedgerRows.filter(r => r.kind === 'WITHDRAW').slice(0, 35);
    return allLedgerRows.slice(0, 40);
  }, [allLedgerRows, activityTab]);

  const executeTonkeeperDeposit = async () => {
    const amt = parseFloat(depositModal.amount);
    if (!amt || amt <= 0) return showToast('Enter a valid amount', true);
    if (!userTonAddress) return showToast('Connect Tonkeeper wallet in the sidebar first.', true);
    setBusy(true);
    try {
      let tx;
      if (depositModal.asset === 'GRAM' || depositModal.asset === 'TON') {
        tx = {
          validUntil: Math.floor(Date.now() / 1000) + 300,
          messages: [{ address: data.tonAddress, amount: Math.floor(amt * 1e9).toString() }]
        };
      } else {
        const r = await fetch(`${apiBase}/api/admin/build-deposit-tx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ asset: depositModal.asset, amount: amt, userAddress: userTonAddress })
        });
        const j = await r.json();
        if (!j.success && !j.tx) throw new Error(j.error || 'Failed to build transaction');
        tx = j.tx || j;
      }
      await tonConnectUI.sendTransaction(tx);
      setDepositModal({ ...depositModal, open: false, amount: '' });
      showToast('Deposit sent via Tonkeeper!');
      setTimeout(() => refresh(), 3000);
    } catch (e) {
      showToast(e.message || 'Deposit cancelled', true);
    } finally {
      setBusy(false);
    }
  };

  const executeWithdraw = async () => {
    const amt = parseFloat(withdrawModal.amount);
    const code = String(withdrawModal.totp || '').replace(/\D/g, '').trim();
    if (!amt || amt <= 0) return showToast('সঠিক Amount লিখুন।', true);
    if (code.length !== 6) return showToast('৬-ডিজিট Google Authenticator 2FA কোড দিন।', true);
    setBusy(true);
    try {
      const r = await fetch(`${apiBase}/api/withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          network: withdrawModal.net,
          asset: withdrawModal.asset,
          amount: amt,
          totpCode: code
        })
      });
      const j = await r.json();
      if (j.success) {
        setWithdrawModal({ open: false, net: 'TON', asset: 'GRAM', amount: '', totp: '' });
        showToast(j.message || 'Withdraw confirmed to Permanent Master Address!');
        setTimeout(() => { refresh(); refreshOrders(); }, 2500);
      } else {
        showToast(j.error || 'Withdrawal failed', true);
      }
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const isSyncing = refreshing || ordersRefreshing;

  const podSurface = isDark
    ? 'bg-[#121629]/95 border border-white/[0.08] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.65)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_14px_38px_-10px_rgba(109,40,217,0.11)]';

  const capsuleSurface = isDark
    ? 'bg-[#15192e]/90 border border-purple-400/20 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_6px_20px_-6px_rgba(109,40,217,0.10)]';

  const insetSurface = isDark
    ? 'bg-[#0d1020]/90 border border-white/[0.08]'
    : 'bg-[#FAF8FF] border border-purple-100/90';

  const modalSurface = isDark
    ? 'bg-[#12162a]/95 border border-purple-400/20 text-white shadow-[0_28px_70px_-14px_rgba(0,0,0,0.85)]'
    : 'bg-white/95 border border-purple-100 text-[#1E1B4B] shadow-[0_28px_70px_-14px_rgba(109,40,217,0.22)]';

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

      {/* 1. HERO RESERVE HEADER — BOTANICAL PEARL-GLASS (ZERO AUTO-SWAP!) */}
      <section
        className={`relative overflow-hidden rounded-[28px] p-5 sm:p-7 transition-colors ${
          isDark
            ? 'bg-gradient-to-br from-[#14172d] via-[#101325] to-[#17122b] border border-purple-400/15 shadow-[0_20px_48px_-16px_rgba(0,0,0,0.7)]'
            : 'bg-gradient-to-br from-[#FAF8FF] via-[#FFFFFF] to-[#F3EEFF] border border-purple-100/90 shadow-[0_16px_42px_-14px_rgba(109,40,217,0.12)]'
        }`}
      >
        <LotusWatermark isDark={isDark} />

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-16 -bottom-20 w-64 h-64 rounded-full blur-3xl ${
            isDark ? 'bg-purple-600/15' : 'bg-emerald-300/15'
          }`}
        />

        <div className="relative z-10 space-y-5">
          {/* Status Capsule + Circular QR & Refresh Buttons */}
          <div className="flex items-center justify-between gap-3">
            <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full ${capsuleSurface}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.75)] shrink-0 animate-pulse" />
              <span className="text-xs sm:text-[13px] font-extrabold tracking-tight text-purple-700 dark:text-purple-200">
                Direct Reserve · 2 Networks
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                title="View Vault QR Codes"
                className={`h-10 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-all active:scale-95 ${capsuleSurface} ${
                  isDark
                    ? 'text-purple-200 hover:border-purple-400/40'
                    : 'text-purple-700 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
              >
                <QrCode size={15} />
                <span className="hidden sm:inline">QR</span>
              </button>
              <button
                type="button"
                onClick={() => { refresh(); refreshOrders(); }}
                disabled={isSyncing}
                title="Refresh Vault Balances"
                className={`w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-all active:scale-90 disabled:opacity-70 ${capsuleSurface} ${
                  isDark
                    ? 'text-purple-200 hover:border-purple-400/40'
                    : 'text-purple-700 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
              >
                <RefreshCw size={16} className={isSyncing ? 'animate-spin text-purple-500' : ''} />
              </button>
            </div>
          </div>

          {/* Bold BDT/USD Treasury Total + Slim Dual-Color Allocation Bar */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-[13px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                Master Treasury Reserve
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
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isDark
                    ? 'bg-white/[0.06] text-slate-300'
                    : 'bg-white/90 text-slate-600 border border-purple-100/80'
                }`}
              >
                ≈ {hideBalances ? '••••' : `$${totalUsdEq.toFixed(2)} USD`}
              </span>
            </div>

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
              <span className="ml-2 text-xs font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-300">
                BDT
              </span>
            </div>

            {/* Slim Dual-Color Allocation Bar */}
            <div className="max-w-lg pt-1 space-y-1.5">
              <div
                className={`h-2 rounded-full overflow-hidden flex p-[1.5px] gap-[2px] ${
                  isDark ? 'bg-white/[0.08]' : 'bg-purple-100/90'
                }`}
              >
                <div
                  style={{ width: `${Math.max(4, Math.min(96, gramPct))}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] transition-all duration-500"
                />
                <div
                  style={{ width: `${Math.max(4, Math.min(96, 100 - gramPct))}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#00C896] transition-all duration-500"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-purple-700 dark:text-purple-300">
                  <span className="w-2 h-2 rounded-full bg-purple-600" />
                  {gramPct}% GRAM ({hideBalances ? '••' : gramBal.toFixed(3)})
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {100 - gramPct}% USDT ({hideBalances ? '••' : `$${(tonUsdt + bepUsdt).toFixed(2)}`})
                </span>
              </div>
            </div>
          </div>

          {/* Signature Emerald Deposit + Royal Violet-Magenta Withdraw (2FA) Pill Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setDepositModal({ open: true, net: 'TON', asset: 'GRAM', amount: '' })}
              className="group h-14 px-5 rounded-full bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] hover:brightness-105 text-white font-extrabold text-sm sm:text-[15px] inline-flex items-center justify-center gap-3 cursor-pointer shadow-[0_12px_28px_-6px_rgba(0,184,124,0.48)] transition-all duration-200 active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-y-0.5">
                <ArrowDownLeft size={16} strokeWidth={2.6} />
              </span>
              <span>Deposit</span>
            </button>

            <button
              type="button"
              onClick={() => setWithdrawModal({ open: true, net: 'TON', asset: 'GRAM', amount: '', totp: '' })}
              className="group h-14 px-5 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white font-extrabold text-sm sm:text-[15px] inline-flex items-center justify-center gap-3 cursor-pointer shadow-[0_12px_28px_-6px_rgba(147,51,234,0.45)] transition-all duration-200 active:scale-[0.98]"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={16} strokeWidth={2.6} />
              </span>
              <span>Withdraw (2FA)</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. CLEAN FLOATING WHITE 2-NETWORK POD (TON NETWORK + BNB SMART CHAIN BEP-20 ONLY!) */}
      <section className={`rounded-[28px] p-5 sm:p-6 ${podSurface}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-0">
          {/* NETWORK 1: TON NETWORK */}
          <div
            className={`space-y-4 md:pr-6 md:border-r ${
              isDark ? 'md:border-white/[0.08]' : 'md:border-purple-100/90'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-[15px] flex items-center justify-center shrink-0 ${
                    isDark
                      ? 'bg-purple-500/15 border border-purple-400/25 text-purple-300'
                      : 'bg-purple-50 border border-purple-200/80 text-purple-600'
                  }`}
                >
                  <Wallet size={20} strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#1E1B4B] dark:text-white truncate">
                    TON Network
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    GRAM &amp; USDT
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  title="TON QR Code"
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                    isDark
                      ? 'bg-white/[0.06] text-slate-300 hover:bg-purple-500/20 hover:text-purple-200'
                      : 'bg-purple-50 text-purple-600 hover:bg-purple-100'
                  }`}
                >
                  <QrCode size={14} />
                </button>
                <a
                  href={`https://tonviewer.com/${data.tonAddress || ''}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`h-8 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'bg-purple-500/15 text-purple-300 hover:bg-purple-500/25'
                      : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <span>Tonviewer</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl px-3.5 py-2.5 ${insetSurface}`}>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  GRAM / Gas
                </div>
                <div className="text-lg sm:text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white mt-0.5">
                  {hideBalances ? '••••' : gramBal.toFixed(3)}
                </div>
              </div>
              <div className={`rounded-2xl px-3.5 py-2.5 ${insetSurface}`}>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  TON USDT
                </div>
                <div className="text-lg sm:text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {hideBalances ? '••••' : `$${tonUsdt.toFixed(2)}`}
                </div>
              </div>
            </div>

            <div className={`px-3.5 py-2 rounded-2xl flex items-center justify-between gap-2 ${insetSurface}`}>
              <span className="text-[11px] font-mono truncate text-slate-600 dark:text-slate-300">
                {data.tonAddress || 'Loading...'}
              </span>
              <button
                type="button"
                onClick={() => copyAddr(data.tonAddress, 'ton', 'TON Address')}
                className={`h-7 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all active:scale-95 ${
                  copiedKey === 'ton'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : isDark
                      ? 'bg-purple-500/20 text-purple-200 hover:bg-purple-500/30'
                      : 'bg-white text-purple-700 border border-purple-200/80 hover:bg-purple-50'
                }`}
              >
                {copiedKey === 'ton' ? (
                  <>
                    <Check size={12} strokeWidth={2.8} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* NETWORK 2: BNB SMART CHAIN (BEP-20) */}
          <div
            className={`space-y-4 pt-6 border-t md:pt-0 md:border-t-0 md:pl-6 ${
              isDark ? 'border-white/[0.08]' : 'border-purple-100/90'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-[15px] flex items-center justify-center shrink-0 ${
                    isDark
                      ? 'bg-amber-500/15 border border-amber-400/25 text-amber-300'
                      : 'bg-amber-50 border border-amber-200/80 text-amber-600'
                  }`}
                >
                  <Coins size={20} strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#1E1B4B] dark:text-white truncate">
                    BNB Smart Chain (BEP-20)
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    USDT &amp; BNB
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  title="BEP-20 QR Code"
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                    isDark
                      ? 'bg-white/[0.06] text-slate-300 hover:bg-amber-500/20 hover:text-amber-200'
                      : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                  }`}
                >
                  <QrCode size={14} />
                </button>
                <a
                  href={`https://bscscan.com/address/${data.evmAddress || ''}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`h-8 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <span>BscScan</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl px-3.5 py-2.5 ${insetSurface}`}>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  BEP-20 USDT
                </div>
                <div className="text-lg sm:text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {hideBalances ? '••••' : `$${bepUsdt.toFixed(2)}`}
                </div>
              </div>
              <div className={`rounded-2xl px-3.5 py-2.5 ${insetSurface}`}>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  BNB Gas
                </div>
                <div className="text-lg sm:text-xl font-black tabular-nums text-[#1E1B4B] dark:text-white mt-0.5">
                  {hideBalances ? '••••' : bnbBal.toFixed(4)}
                </div>
              </div>
            </div>

            <div className={`px-3.5 py-2 rounded-2xl flex items-center justify-between gap-2 ${insetSurface}`}>
              <span className="text-[11px] font-mono truncate text-slate-600 dark:text-slate-300">
                {data.evmAddress || 'Loading...'}
              </span>
              <button
                type="button"
                onClick={() => copyAddr(data.evmAddress, 'evm', 'BEP-20 Address')}
                className={`h-7 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all active:scale-95 ${
                  copiedKey === 'evm'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : isDark
                      ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : 'bg-white text-amber-700 border border-amber-200/80 hover:bg-amber-50'
                }`}
              >
                {copiedKey === 'evm' ? (
                  <>
                    <Check size={12} strokeWidth={2.8} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CLEAN FLOATING WHITE DEPOSIT & WITHDRAW ACTIVITY POD */}
      <section className={`rounded-[28px] p-5 sm:p-6 space-y-4 ${podSurface}`}>
        {/* Pod Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#1E1B4B] dark:text-white">
              Deposit &amp; Withdraw Activity
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate('/usdt-vault')}
            className="h-9 px-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_8px_20px_-5px_rgba(147,51,234,0.48)] transition-all active:scale-95"
          >
            <span>USDT Sweep Vault</span>
            <ArrowUpRight size={14} strokeWidth={2.6} />
          </button>
        </div>

        {/* Animated Segmented Pill Tabs */}
        <div
          className={`p-1 rounded-full flex items-center gap-1 overflow-x-auto ${
            isDark
              ? 'bg-[#0c0f1d] border border-white/[0.07]'
              : 'bg-purple-50/90 border border-purple-100/90'
          }`}
        >
          {[
            { id: 'all', label: 'All Activity', count: allLedgerRows.length },
            { id: 'deposits', label: 'Deposits', count: depositCount },
            { id: 'withdrawals', label: 'Withdrawals', count: withdrawCount }
          ].map((t) => {
            const active = activityTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActivityTab(t.id)}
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

        {/* Sleek Inner Activity Rows */}
        <div
          key={activityTab}
          className={`tp-tab-in rounded-[22px] border overflow-hidden divide-y ${
            isDark
              ? 'bg-[#0d1020]/90 border-white/[0.07] divide-white/[0.06]'
              : 'bg-[#FCFBFD] border-purple-100/80 divide-purple-100/70'
          }`}
        >
          {ledgerRows.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-slate-400">
              No recent deposit or withdrawal activity.
            </div>
          ) : (
            ledgerRows.map((row) => {
              const isDone = row.status === 'completed' || row.status === 'paid';
              const isRejected = row.status === 'rejected';
              return (
                <div
                  key={row.id}
                  className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                    isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-purple-50/45'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isRejected
                          ? 'bg-rose-500/12 text-rose-500 ring-1 ring-rose-500/25'
                          : row.kind === 'DEPOSIT'
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/25'
                            : 'bg-purple-500/12 text-purple-600 dark:text-purple-300 ring-1 ring-purple-500/25'
                      }`}
                    >
                      {isRejected ? (
                        <X size={14} />
                      ) : !isDone ? (
                        <Clock size={14} />
                      ) : row.kind === 'DEPOSIT' ? (
                        <CheckCircle2 size={16} />
                      ) : (
                        <ArrowUpRight size={15} />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-[13px] font-black text-[#1E1B4B] dark:text-white">
                          {row.kind === 'DEPOSIT' ? 'Deposit' : 'Dispatch'} · {row.asset}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                            isDark
                              ? 'bg-white/[0.07] text-slate-300'
                              : 'bg-purple-50 text-purple-700 border border-purple-100'
                          }`}
                        >
                          {row.network}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono truncate max-w-[140px]">{row.hash || '—'}</span>
                        {row.hash && (
                          <button
                            type="button"
                            onClick={() => copyAddr(row.hash, row.id, 'Hash')}
                            title="Copy Hash"
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md cursor-pointer transition-colors ${
                              copiedKey === row.id
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : isDark
                                  ? 'hover:bg-white/[0.08] text-slate-400 hover:text-purple-300'
                                  : 'hover:bg-purple-100/70 text-slate-400 hover:text-purple-700'
                            }`}
                          >
                            {copiedKey === row.id ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        )}
                        <span>·</span>
                        <span title={fmtTime(row.ts)}>{fmtRelativeTime(row.ts)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs sm:text-[13px] font-black tabular-nums ${
                        row.kind === 'DEPOSIT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-purple-700 dark:text-purple-300'
                      }`}
                    >
                      {row.kind === 'DEPOSIT' ? '+' : '-'}{row.amount.toFixed(4)} {row.asset}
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
                      {row.status}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* FROSTED-GLASS DEPOSIT MODAL (ONLY 2 NETWORKS: TON & BEP-20) */}
      {depositModal.open && (
        <div
          className="fixed inset-0 z-50 bg-[#120d26]/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setDepositModal({ ...depositModal, open: false })}
        >
          <div
            className={`tp-modal-in w-full max-w-md rounded-[28px] p-6 space-y-5 backdrop-blur-xl ${modalSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#059669] to-[#00C896] text-white inline-flex items-center justify-center shadow-md">
                  <ArrowDownToLine size={17} />
                </span>
                <div>
                  <h3 className="text-base font-black tracking-tight">Deposit to Master Vault</h3>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Direct reserve · 2 Networks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDepositModal({ ...depositModal, open: false })}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                  isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-purple-50 hover:bg-purple-100 text-purple-700'
                }`}
              >
                <X size={16} />
              </button>
            </div>

            <div
              className={`grid grid-cols-2 gap-1.5 p-1 rounded-full ${
                isDark ? 'bg-[#0b0e1c] border border-white/[0.07]' : 'bg-purple-50 border border-purple-100'
              }`}
            >
              {['TON', 'BEP20'].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDepositModal({ ...depositModal, net: n, asset: n === 'TON' ? 'GRAM' : 'USDT' })}
                  className={`py-2 rounded-full text-xs font-extrabold cursor-pointer transition-all ${
                    depositModal.net === n
                      ? isDark
                        ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm'
                        : 'bg-white text-purple-700 shadow-sm'
                      : 'text-slate-500 hover:text-purple-600'
                  }`}
                >
                  {n === 'TON' ? 'TON Network' : 'BEP-20 (BSC)'}
                </button>
              ))}
            </div>

            <div className="text-center space-y-3.5">
              <div
                data-keep-light="true"
                className="inline-block p-3 rounded-[22px] bg-white border border-purple-100 shadow-[0_10px_28px_-10px_rgba(109,40,217,0.18)]"
              >
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(depositModal.net === 'TON' ? (data.tonAddress || '') : (data.evmAddress || ''))}`}
                  alt="Deposit QR"
                  className="w-40 h-40 rounded-xl bg-white"
                />
              </div>

              <div className={`px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2 ${insetSurface}`}>
                <span className="text-[11px] font-mono truncate">
                  {depositModal.net === 'TON' ? data.tonAddress : data.evmAddress}
                </span>
                <button
                  type="button"
                  onClick={() => copyAddr(depositModal.net === 'TON' ? data.tonAddress : data.evmAddress, 'dep_copy', 'Address')}
                  className={`h-7 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-all active:scale-95 ${
                    copiedKey === 'dep_copy'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-purple-600/12 text-purple-600 dark:text-purple-300 hover:bg-purple-600/20'
                  }`}
                >
                  {copiedKey === 'dep_copy' ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
            </div>

            {depositModal.net === 'TON' && (
              <div
                className={`pt-4 border-t space-y-3 ${
                  isDark ? 'border-white/[0.08]' : 'border-purple-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  {['GRAM', 'USDT'].map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setDepositModal({ ...depositModal, asset: a })}
                      className={`flex-1 py-2 rounded-full border text-xs font-extrabold cursor-pointer transition-all ${
                        depositModal.asset === a
                          ? 'border-purple-500 bg-purple-600/12 text-purple-700 dark:text-purple-300'
                          : insetSurface
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    placeholder={`Tonkeeper ${depositModal.asset} amount`}
                    value={depositModal.amount}
                    onChange={(e) => setDepositModal({ ...depositModal, amount: e.target.value })}
                    className={`flex-1 px-4 py-2.5 rounded-full text-xs font-bold outline-none focus:border-purple-500 ${insetSurface}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={executeTonkeeperDeposit}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#059669] to-[#00C896] hover:brightness-105 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95 disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Sending</span>
                      </>
                    ) : (
                      <span>Send</span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FROSTED-GLASS DIRECT 2FA WITHDRAW MODAL */}
      {withdrawModal.open && (
        <div
          className="fixed inset-0 z-50 bg-[#120d26]/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setWithdrawModal({ ...withdrawModal, open: false })}
        >
          <div
            className={`tp-modal-in w-full max-w-md rounded-[28px] p-6 space-y-5 backdrop-blur-xl ${modalSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white inline-flex items-center justify-center shadow-md">
                  <ArrowUpRight size={17} />
                </span>
                <div>
                  <h3 className="text-base font-black tracking-tight">Withdraw to Master Wallet</h3>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    2FA Protected · Permanent Server 1 Address
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWithdrawModal({ ...withdrawModal, open: false })}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                  isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-purple-50 hover:bg-purple-100 text-purple-700'
                }`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { net: 'TON', asset: 'GRAM', label: `GRAM (${gramBal.toFixed(2)})` },
                { net: 'TON', asset: 'USDT', label: `TON USDT ($${tonUsdt.toFixed(2)})` },
                { net: 'BEP20', asset: 'USDT', label: `BEP20 ($${bepUsdt.toFixed(2)})` }
              ].map((opt) => {
                const active = withdrawModal.net === opt.net && withdrawModal.asset === opt.asset;
                return (
                  <button
                    key={opt.net + opt.asset}
                    type="button"
                    onClick={() => setWithdrawModal({ ...withdrawModal, net: opt.net, asset: opt.asset })}
                    className={`py-2.5 px-2 rounded-2xl border text-[11px] font-extrabold cursor-pointer transition-all ${
                      active
                        ? 'border-purple-500 bg-purple-600/12 text-purple-700 dark:text-purple-300 shadow-xs'
                        : insetSurface
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Amount ({withdrawModal.asset})
                </label>
                <input
                  type="number"
                  step="any"
                  value={withdrawModal.amount}
                  onChange={(e) => setWithdrawModal({ ...withdrawModal, amount: e.target.value })}
                  placeholder="0.00"
                  className={`mt-1.5 w-full px-4 py-3 rounded-2xl text-lg font-black font-mono outline-none focus:border-purple-500 ${insetSurface}`}
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-purple-600 dark:text-purple-300 uppercase tracking-wider">
                  6-Digit Google Authenticator 2FA
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={withdrawModal.totp}
                  onChange={(e) => setWithdrawModal({ ...withdrawModal, totp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="000000"
                  className={`mt-1.5 w-full px-4 py-3 rounded-2xl text-center text-2xl font-black tracking-[0.35em] font-mono outline-none focus:border-purple-500 ${insetSurface}`}
                />
              </div>
            </div>

            <div
              className={`px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-[11px] font-bold ${
                isDark
                  ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-400/20'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
              }`}
            >
              <ShieldCheck size={16} className="shrink-0" />
              <span>Dispatches strictly to your permanent Master Address on Server 1.</span>
            </div>

            <button
              type="button"
              disabled={busy || !withdrawModal.amount || withdrawModal.totp.length !== 6}
              onClick={executeWithdraw}
              className="w-full h-12 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_26px_-6px_rgba(147,51,234,0.5)] transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <span>Confirm Withdraw with 2FA</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* FROSTED-GLASS QR MODAL (ONLY 2 OFFICIAL NETWORKS) */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#120d26]/55 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className={`tp-modal-in w-full max-w-md rounded-[28px] p-6 space-y-5 backdrop-blur-xl ${modalSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-white inline-flex items-center justify-center shadow-md">
                  <QrCode size={17} />
                </span>
                <div>
                  <h3 className="text-base font-black tracking-tight">Official Vault Addresses</h3>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    2 Active Reserve Networks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                  isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-purple-50 hover:bg-purple-100 text-purple-700'
                }`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              {[
                { label: 'TON Network (GRAM & USDT)', addr: data.tonAddress, key: 'q_ton' },
                { label: 'BNB Smart Chain BEP-20 (USDT & BNB)', addr: data.evmAddress, key: 'q_evm' }
              ].map((item) => (
                <div key={item.key} className={`p-3.5 rounded-2xl flex items-center gap-3.5 ${insetSurface}`}>
                  <div
                    data-keep-light="true"
                    className="p-1.5 rounded-xl bg-white border border-purple-100 shrink-0"
                  >
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(item.addr || '')}`}
                      alt={item.label}
                      className="w-16 h-16 rounded-lg bg-white"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="text-xs font-black">{item.label}</div>
                    <div className="text-[11px] font-mono truncate opacity-80">{item.addr || '—'}</div>
                    <button
                      type="button"
                      onClick={() => copyAddr(item.addr, item.key, item.label)}
                      className={`h-7 px-3 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all active:scale-95 ${
                        copiedKey === item.key
                          ? 'bg-emerald-500 text-white'
                          : 'bg-purple-600/12 text-purple-600 dark:text-purple-300 hover:bg-purple-600/20'
                      }`}
                    >
                      {copiedKey === item.key ? 'Copied ✓' : 'Copy Address'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
