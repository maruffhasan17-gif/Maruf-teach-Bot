import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Zap,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Save,
  Wallet,
  ArrowRightLeft,
  Fuel,
  Loader2,
  SlidersHorizontal
} from 'lucide-react';

// Subtle botanical lotus watermark matching TrustPay Pearl-Glass design language
function LotusWatermark({ className = '' }) {
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M110 170C110 170 72 142 66 96C62 66 86 38 110 22C134 38 158 66 154 96C148 142 110 170 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 50 154 28 114C16 92 24 66 44 54C66 74 86 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 170 154 192 114C204 92 196 66 176 54C154 74 134 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path d="M110 24V170" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

export default function UsdtBep20VaultPanel({ useThemeHook, apiBase = '' }) {
  const themeCtx = useThemeHook();
  const isDark = themeCtx?.isDark ?? themeCtx?.theme === 'dark';
  const cleanBase = String(apiBase || '').replace(/\/$/, '');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sweepingAll, setSweepingAll] = useState(false);
  const [sweepingUserId, setSweepingUserId] = useState('');
  const [overview, setOverview] = useState(null);
  const [toast, setToast] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  // Editable config fields
  const [masterReceivingAddress, setMasterReceivingAddress] = useState('');
  const [networkFeeUsdt, setNetworkFeeUsdt] = useState('0.05');
  const [minDepositUsdt, setMinDepositUsdt] = useState('1');
  const [minSweepUsdt, setMinSweepUsdt] = useState('1');
  const [confirmationsRequired, setConfirmationsRequired] = useState('6');
  const [maxGasPriceGwei, setMaxGasPriceGwei] = useState('10');
  const [hourlyGasBudgetBnb, setHourlyGasBudgetBnb] = useState('0.05');
  const [autoSweepEnabled, setAutoSweepEnabled] = useState(true);

  const notify = (msg, type = 'ok') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast((p) => (p && Date.now() - p.id >= 3500 ? null : p)), 3800);
  };

  const copyVal = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1600);
    notify('Copied to clipboard');
  };

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/usdt-vault/overview`, { credentials: 'include' });
      const data = await res.json();
      if (data?.success) {
        setOverview(data);
        if (data.config) {
          setMasterReceivingAddress(data.config.masterReceivingAddress || '');
          setNetworkFeeUsdt(String(data.config.networkFeeUsdt ?? 0.05));
          setMinDepositUsdt(String(data.config.minDepositUsdt ?? 1));
          setMinSweepUsdt(String(data.config.minSweepUsdt ?? 1));
          setConfirmationsRequired(String(data.config.confirmationsRequired ?? 6));
          setMaxGasPriceGwei(String(data.config.maxGasPriceGwei ?? 10));
          setHourlyGasBudgetBnb(String(data.config.hourlyGasBudgetBnb ?? 0.05));
          setAutoSweepEnabled(data.config.autoSweepEnabled !== false);
        }
      } else {
        notify(data?.error || 'Failed to load USDT Vault', 'err');
      }
    } catch (_) {
      notify('Network error loading USDT Vault', 'err');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [cleanBase]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/usdt-vault/config`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterReceivingAddress: masterReceivingAddress.trim(),
          networkFeeUsdt: parseFloat(networkFeeUsdt),
          minDepositUsdt: parseFloat(minDepositUsdt),
          minSweepUsdt: parseFloat(minSweepUsdt),
          confirmationsRequired: parseInt(confirmationsRequired, 10),
          maxGasPriceGwei: parseFloat(maxGasPriceGwei),
          hourlyGasBudgetBnb: parseFloat(hourlyGasBudgetBnb),
          autoSweepEnabled
        })
      });
      const data = await res.json();
      if (data?.success) {
        notify('USDT BEP-20 Vault configuration saved!');
        loadOverview(true);
      } else {
        notify(data?.error || 'Could not save config', 'err');
      }
    } catch (_) {
      notify('Failed to save configuration', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSweepAll = async () => {
    setSweepingAll(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/usdt-vault/sweep-all`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await res.json();
      if (data?.success) {
        const s = data.summary || {};
        notify(`Sweep complete: ${s.swept || 0}/${s.processed || 0} swept (${s.totalUsdtSwept || 0} USDT)`);
        loadOverview(true);
      } else {
        notify(data?.error || 'Sweep failed', 'err');
      }
    } catch (_) {
      notify('Sweep request failed', 'err');
    } finally {
      setSweepingAll(false);
    }
  };

  const handleSweepUser = async (uid) => {
    setSweepingUserId(uid);
    try {
      const res = await fetch(`${cleanBase}/api/admin/usdt-vault/sweep-user`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid })
      });
      const data = await res.json();
      if (data?.success) {
        notify(`Swept ${data.outcome?.usdtAmount || 0} USDT from user ${uid}!`);
        loadOverview(true);
      } else {
        notify(data?.outcome?.error || data?.outcome?.reason || data?.error || 'Nothing to sweep', 'err');
      }
    } catch (_) {
      notify('Single sweep failed', 'err');
    } finally {
      setSweepingUserId('');
    }
  };

  // TrustPay Botanical Pearl-Glass styling primitives
  const pearlPod = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 rounded-[28px] shadow-[0_16px_40px_-14px_rgba(0,0,0,0.65)] text-slate-100'
    : 'bg-white border border-violet-200/70 rounded-[28px] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] text-[#1E1B4B]';

  const softInset = isDark
    ? 'bg-[#0B0A18]/90 border border-violet-500/20'
    : 'bg-[#F8F6FE]/90 border border-violet-200/65';

  const inputClass = isDark
    ? 'w-full h-11 px-3.5 rounded-2xl bg-[#0B0A18] border border-violet-500/25 text-white text-xs sm:text-sm font-mono font-bold outline-none focus:border-violet-400 transition-colors'
    : 'w-full h-11 px-3.5 rounded-2xl bg-[#F8F6FE] border border-violet-200/80 text-[#1E1B4B] text-xs sm:text-sm font-mono font-bold outline-none focus:border-violet-500 focus:bg-white transition-colors';

  const pillBtn = isDark
    ? 'bg-[#181630] hover:bg-[#1E1B3B] border border-violet-500/25 text-slate-100'
    : 'bg-white hover:bg-violet-50/70 border border-violet-200/80 text-[#1E1B4B] shadow-[0_6px_18px_-8px_rgba(109,40,217,0.18)]';

  return (
    <div className="tp-tab-in space-y-6 pb-10">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-full shadow-xl text-xs font-extrabold flex items-center gap-2 ${
            toast.type === 'err'
              ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-[0_14px_30px_-8px_rgba(225,29,72,0.5)]'
              : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-[0_14px_30px_-8px_rgba(16,185,129,0.5)]'
          }`}
        >
          {toast.type === 'err' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* PEARL-GLASS HERO HEADER */}
      <div className={`relative overflow-hidden p-5 sm:p-6 ${pearlPod}`}>
        <LotusWatermark
          className={`absolute -right-6 -top-6 w-52 h-48 ${
            isDark ? 'text-violet-400/[0.06]' : 'text-violet-400/[0.14]'
          }`}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(16,185,129,0.45)]">
              <ShieldCheck size={23} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                    autoSweepEnabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      autoSweepEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  {autoSweepEnabled ? 'Auto-Sweep Active' : 'Auto-Sweep Paused'}
                </span>
                <span className="text-[11px] font-bold text-violet-600 dark:text-violet-300">
                  Zero-Trust BEP-20 Vault
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                USDT (BEP-20) Zero-Trust Auto-Sweep Vault
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Per-User Encrypted Deposit Addresses • $0.05 Fee Deduction • Automated Gas-Sponsored Master Sweep
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadOverview(false)}
              disabled={loading}
              className={`h-10 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-65 ${pillBtn}`}
            >
              {loading ? (
                <Loader2 size={14} className="animate-spin text-violet-600 dark:text-violet-400" />
              ) : (
                <RefreshCw size={14} className="text-violet-600 dark:text-violet-400" />
              )}
              <span>{loading ? 'Loading...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={handleSweepAll}
              disabled={sweepingAll}
              className="h-10 px-5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                {sweepingAll ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
              </span>
              <span>{sweepingAll ? 'Sweeping...' : 'Sweep All Pending Now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* LOW BNB GAS WARNING BANNER */}
      {overview?.lowGasWarning && (
        <div
          className={`p-4 sm:p-5 rounded-[24px] border flex flex-wrap items-start justify-between gap-3 ${
            isDark
              ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
              : 'bg-amber-50/95 border-amber-300/80 text-amber-900 shadow-[0_10px_26px_-12px_rgba(245,158,11,0.28)]'
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle size={18} />
            </span>
            <div className="text-xs leading-relaxed">
              <p className="font-black text-sm">Low BNB Gas Balance in Admin Sponsor Wallet!</p>
              <p className="mt-0.5 opacity-90">
                Gas Wallet <code className="font-mono font-bold">{overview.gasSponsorAddress}</code> currently has{' '}
                <b>{overview.gasWalletBnb} BNB</b>. Top up ~0.02 BNB on BSC (BEP-20) so automatic USDT sweeps continue smoothly.
              </p>
            </div>
          </div>
          {overview.gasSponsorAddress && (
            <button
              type="button"
              onClick={() => copyVal(overview.gasSponsorAddress, 'gasWarn')}
              className="px-3.5 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copiedKey === 'gasWarn' ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedKey === 'gasWarn' ? 'Copied' : 'Copy Gas Address'}</span>
            </button>
          )}
        </div>
      )}

      {/* TOP 4 KPI PEARL PODS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Master Wallet USDT */}
        <div className={`p-5 flex flex-col justify-between gap-3 ${pearlPod}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Master Wallet USDT
            </span>
            <span className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400 flex items-center justify-center">
              <Wallet size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-black tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
              ${Number(overview?.masterWalletUsdt || 0).toLocaleString()}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
              Cold Receiving Treasury (Public-Only)
            </p>
          </div>
        </div>

        {/* KPI 2: Admin Gas Wallet BNB */}
        <div className={`p-5 flex flex-col justify-between gap-3 ${pearlPod}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Admin Gas Wallet BNB
            </span>
            <span
              className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${
                overview?.lowGasWarning
                  ? 'bg-amber-50 border-amber-200/80 text-amber-600 dark:bg-amber-500/15 dark:border-amber-500/25 dark:text-amber-400'
                  : 'bg-sky-50 border-sky-200/80 text-sky-600 dark:bg-sky-500/15 dark:border-sky-500/25 dark:text-sky-400'
              }`}
            >
              <Fuel size={16} />
            </span>
          </div>
          <div>
            <p
              className={`text-2xl font-black tabular-nums tracking-tight ${
                overview?.lowGasWarning
                  ? 'text-amber-500'
                  : 'text-[#1E1B4B] dark:text-sky-300'
              }`}
            >
              {Number(overview?.gasWalletBnb || 0).toFixed(5)}{' '}
              <span className="text-xs font-extrabold opacity-75">BNB</span>
            </p>
            <button
              type="button"
              onClick={() => copyVal(overview?.gasSponsorAddress, 'gas')}
              className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-violet-50 text-violet-700 border border-violet-200/70 hover:bg-violet-100/70 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/25 transition-colors cursor-pointer"
            >
              <span>
                {overview?.gasSponsorAddress
                  ? `${overview.gasSponsorAddress.slice(0, 8)}...${overview.gasSponsorAddress.slice(-6)}`
                  : 'Not Set'}
              </span>
              {copiedKey === 'gas' ? (
                <Check size={11} className="text-emerald-500" />
              ) : (
                <Copy size={11} />
              )}
            </button>
          </div>
        </div>

        {/* KPI 3: Total Swept / Deposited */}
        <div className={`p-5 flex flex-col justify-between gap-3 ${pearlPod}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Swept / Deposited
            </span>
            <span className="w-9 h-9 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center">
              <ArrowRightLeft size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-black tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
              ${Number(overview?.stats?.totalSweptUsdt || 0).toLocaleString()}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
              Deposited: ${Number(overview?.stats?.totalDepositedUsdt || 0).toLocaleString()} •{' '}
              {overview?.stats?.totalUserWallets || 0} Wallets
            </p>
          </div>
        </div>

        {/* KPI 4: Pending Sweep Queue */}
        <div className={`p-5 flex flex-col justify-between gap-3 ${pearlPod}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending Sweep Queue
            </span>
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(147,51,234,0.45)]">
              <Zap size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-black tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
              {overview?.stats?.pendingSweepCount || 0}
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
              Auto-Recovery runs every 90s
            </p>
          </div>
        </div>
      </div>

      {/* VAULT SETTINGS PEARL POD */}
      <form onSubmit={handleSaveConfig} className={`p-6 space-y-5 ${pearlPod}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-violet-200/60 dark:border-violet-500/15">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal size={18} />
            </span>
            <div>
              <h2 className="text-base font-black text-[#1E1B4B] dark:text-white">
                Master Receiving Address & Security Limits
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Set your personal Cold/TrustWallet/Binance BEP-20 Receiving Address (server NEVER stores its private key).
              </p>
            </div>
          </div>

          {/* Accessible Tactile Auto-Sweep Switch */}
          <label
            className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full border cursor-pointer select-none transition-colors ${
              autoSweepEnabled
                ? 'bg-emerald-50/90 border-emerald-200/90 text-emerald-700 dark:bg-emerald-500/12 dark:border-emerald-500/30 dark:text-emerald-300'
                : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-white/[0.04] dark:border-white/10 dark:text-slate-300'
            }`}
          >
            <span className="relative inline-flex items-center">
              <input
                type="checkbox"
                checked={autoSweepEnabled}
                onChange={(e) => setAutoSweepEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <span className="w-9 h-5 rounded-full bg-slate-300 dark:bg-slate-700 peer-checked:bg-emerald-500 transition-colors block" />
              <span className="absolute left-0.5 top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform peer-checked:translate-x-4" />
            </span>
            <span className="text-xs font-black">Auto-Sweep {autoSweepEnabled ? 'ON' : 'OFF'}</span>
          </label>
        </div>

        <div>
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Master Receiving Address (BEP-20 Public Address Only)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={masterReceivingAddress}
              onChange={(e) => setMasterReceivingAddress(e.target.value)}
              placeholder="0x..."
              required
              className={inputClass}
            />
            {masterReceivingAddress && (
              <button
                type="button"
                onClick={() => copyVal(masterReceivingAddress, 'master')}
                className={`h-11 px-3.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${pillBtn}`}
                title="Copy Master Receiving Address"
              >
                {copiedKey === 'master' ? (
                  <Check size={14} className="text-emerald-500" />
                ) : (
                  <Copy size={14} className="text-violet-600 dark:text-violet-400" />
                )}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Network Fee ($)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="2"
              value={networkFeeUsdt}
              onChange={(e) => setNetworkFeeUsdt(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Min Deposit ($)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="100"
              value={minDepositUsdt}
              onChange={(e) => setMinDepositUsdt(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Min Sweep ($)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="500"
              value={minSweepUsdt}
              onChange={(e) => setMinSweepUsdt(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Confirmations
            </label>
            <input
              type="number"
              step="1"
              min="3"
              max="30"
              value={confirmationsRequired}
              onChange={(e) => setConfirmationsRequired(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Max Gas (Gwei)
            </label>
            <input
              type="number"
              step="0.5"
              min="2"
              max="25"
              value={maxGasPriceGwei}
              onChange={(e) => setMaxGasPriceGwei(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5">
              Hourly Cap (BNB)
            </label>
            <input
              type="number"
              step="0.005"
              min="0.005"
              max="0.5"
              value={hourlyGasBudgetBnb}
              onChange={(e) => setHourlyGasBudgetBnb(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
            Public-address-only vault: cold treasury private keys never touch the server.
          </span>

          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
              {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            </span>
            <span>{saving ? 'Saving...' : 'Save Vault Settings'}</span>
          </button>
        </div>
      </form>

      {/* PENDING SWEEP QUEUE PEARL POD */}
      {Array.isArray(overview?.pendingSweeps) && overview.pendingSweeps.length > 0 && (
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                Pending / Retry Sweeps
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/30">
              {overview.pendingSweeps.length} Queued
            </span>
          </div>

          <div className="space-y-2.5">
            {overview.pendingSweeps.map((job) => {
              const isSweepingThis = sweepingUserId === job.userId;
              return (
                <div
                  key={job.userId}
                  className={`p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 ${softInset}`}
                >
                  <div className="text-xs space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#1E1B4B] dark:text-white">
                        User ID: <span className="font-mono text-violet-600 dark:text-violet-300">{job.userId}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                        {job.status} · retries: {job.retries}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all">
                      {job.address}
                    </p>
                    {job.lastError && (
                      <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">
                        {job.lastError}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSweepUser(job.userId)}
                    disabled={isSweepingThis}
                    className="h-9 px-4 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.45)] transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isSweepingThis ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Zap size={13} />
                    )}
                    <span>{isSweepingThis ? 'Sweeping...' : 'Sweep Now'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* RECENT COMPLETED AUTO-SWEEPS AUDIT LOG PEARL POD */}
      <div className={`p-6 space-y-4 ${pearlPod}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
              Recent Completed Auto-Sweeps
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-violet-50 text-violet-700 border border-violet-200/70 dark:bg-violet-500/12 dark:text-violet-300 dark:border-violet-500/25">
            {overview?.recentSweeps?.length || 0} Records
          </span>
        </div>

        {loading && !overview ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-400">
            <Loader2 size={20} className="animate-spin text-violet-500" />
            <span>Loading BEP-20 sweep audit log...</span>
          </div>
        ) : !overview?.recentSweeps?.length ? (
          <div className={`py-8 px-4 rounded-2xl text-center space-y-1.5 ${softInset}`}>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              No completed BEP-20 USDT sweeps recorded yet.
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Completed gas-sponsored sweeps will appear here with verified BscScan TX links.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-violet-200/60 dark:border-violet-500/15">
                <tr>
                  <th className="py-2.5 pr-3 font-extrabold">User ID</th>
                  <th className="py-2.5 pr-3 font-extrabold">Amount Swept</th>
                  <th className="py-2.5 pr-3 font-extrabold">Gas Used</th>
                  <th className="py-2.5 pr-3 font-extrabold">From Deposit Wallet</th>
                  <th className="py-2.5 text-right font-extrabold">BscScan TX</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-200/45 dark:divide-violet-500/15">
                {overview.recentSweeps.map((log) => (
                  <tr
                    key={log.sweepTxHash}
                    className="hover:bg-violet-50/45 dark:hover:bg-violet-500/[0.05] transition-colors"
                  >
                    <td className="py-3 pr-3">
                      <span className="inline-flex items-center gap-2 font-mono font-extrabold text-[#1E1B4B] dark:text-slate-100">
                        <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                        <span>{log.userId}</span>
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ${log.usdtAmount} USDT
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {log.gasSponsoredBnb} BNB
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-500 dark:text-slate-400">
                      {log.fromAddress
                        ? `${log.fromAddress.slice(0, 8)}...${log.fromAddress.slice(-6)}`
                        : '-'}
                    </td>
                    <td className="py-3 text-right">
                      <a
                        href={`https://bscscan.com/tx/${log.sweepTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-mono font-extrabold bg-white border border-violet-200/80 text-violet-700 hover:border-violet-400 dark:bg-violet-500/10 dark:border-violet-500/30 dark:text-violet-300 transition-colors"
                      >
                        <span>TX</span>
                        <span className="opacity-70">{log.sweepTxHash.slice(0, 6)}…</span>
                        <ExternalLink size={11} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
