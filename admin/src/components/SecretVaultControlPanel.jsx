import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield, ShieldAlert, ShieldCheck, Lock, Unlock, Activity, Users,
  RefreshCw, Save, AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound,
  Cpu, Layers, Clock, Copy, Check, Loader2
} from 'lucide-react';

export default function SecretVaultControlPanel({ useThemeHook, apiBase }) {
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);

  // Circuit Breaker Controls
  const [maxPerMinBdt, setMaxPerMinBdt] = useState('150000');
  const [maxPerMinTx, setMaxPerMinTx] = useState('120');
  const [savingCb, setSavingCb] = useState(false);

  // Ops Sub-Admin (Panel 1) Controls
  const [opsEnabled, setOpsEnabled] = useState(false);
  const [opsEmail, setOpsEmail] = useState('');
  const [opsPassword, setOpsPassword] = useState('');
  const [showOpsPass, setShowOpsPass] = useState(false);
  const [savingOps, setSavingOps] = useState(false);

  const [copiedRls, setCopiedRls] = useState(false);

  const authHeaders = () => {
    const t = localStorage.getItem('trustpay_admin_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {})
    };
  };

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/vault-security/overview`, {
        headers: authHeaders()
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setData(json);
        setMaxPerMinBdt(String(json.queue?.maxPerMinuteBdt ?? 150000));
        setMaxPerMinTx(String(json.queue?.maxPerMinuteTxCount ?? 120));
        setOpsEnabled(Boolean(json.opsAccount?.enabled));
        setOpsEmail(json.opsAccount?.email || '');
      } else {
        setMsg({ type: 'error', text: json.error || 'Failed to load Secret Vault telemetry.' });
      }
    } catch (e) {
      setMsg({ type: 'error', text: e.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(() => loadOverview(true), 12000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  const handleToggleEmergencyPause = async (nextPaused) => {
    setSavingCb(true);
    setMsg(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/vault-security/circuit-breaker`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          emergencyPaused: nextPaused,
          resetTrip: !nextPaused
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update failed');
      setMsg({
        type: 'success',
        text: nextPaused
          ? 'Emergency Kill-Switch ENABLED: All automatic crypto payouts are paused.'
          : 'Auto-Payouts RESUMED: Circuit breaker reset and live.'
      });
      await loadOverview(true);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setSavingCb(false);
    }
  };

  const handleSaveCbLimits = async (e) => {
    e.preventDefault();
    setSavingCb(true);
    setMsg(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/vault-security/circuit-breaker`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          maxPerMinuteBdt: Number(maxPerMinBdt),
          maxPerMinuteTxCount: Number(maxPerMinTx)
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update failed');
      setMsg({ type: 'success', text: 'Circuit Breaker velocity limits updated.' });
      await loadOverview(true);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setSavingCb(false);
    }
  };

  const handleSaveOpsAccount = async (e) => {
    e.preventDefault();
    setSavingOps(true);
    setMsg(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/vault-security/ops-account`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          enabled: opsEnabled,
          email: opsEmail.trim(),
          password: opsPassword
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save Ops Sub-Admin');
      setOpsPassword('');
      setMsg({ type: 'success', text: json.message || 'Simple Ops Panel (Sub-Admin) credentials updated!' });
      await loadOverview(true);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setSavingOps(false);
    }
  };

  const cardClass = isDark
    ? 'bg-[#111022]/95 border-violet-500/20 text-slate-100 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)]'
    : 'bg-white border-violet-200/70 text-[#1E1B4B] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)]';
  const inputClass = isDark
    ? 'bg-[#090816] border-violet-500/25 text-white placeholder-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
    : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder-slate-400 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15';
  const headingText = isDark ? 'text-white' : 'text-[#1E1B4B]';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const dividerBorder = isDark ? 'border-violet-500/15' : 'border-violet-100';

  const q = data?.queue || {};
  const isPaused = Boolean(q.emergencyPaused || q.tripped);

  return (
    <div className="space-y-6 pb-12 tp-page-in">
      {/* Header Pearl Pod */}
      <div className={`p-5 sm:p-6 rounded-[28px] border flex flex-wrap items-center justify-between gap-4 relative overflow-hidden ${cardClass}`}>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -right-12 -top-12 w-52 h-52 rounded-full blur-3xl ${
            isDark ? 'bg-violet-600/15' : 'bg-violet-300/25'
          }`}
        />
        <div className="relative flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)]">
            <Shield size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                isDark
                  ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                  : 'bg-violet-50 text-violet-700 border-violet-200/80'
              }`}>
                MASTER OWNER ONLY
              </span>
              <span className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/90'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                ZERO-TRUST HARDENED
              </span>
            </div>
            <h1 className={`text-xl sm:text-2xl font-black tracking-tight mt-1.5 ${headingText}`}>
              Secret Master Vault &amp; Ops RBAC Command
            </h1>
            <p className={`text-xs mt-1 max-w-2xl ${mutedText}`}>
              High-scale serialized payout queues, anomaly circuit breaker, Panel-1 Simple Ops Sub-Admin isolation &amp; immutable audit logs.
            </p>
          </div>
        </div>
        <button
          onClick={() => loadOverview()}
          disabled={loading}
          className="relative h-11 px-5 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black flex items-center gap-2 cursor-pointer disabled:opacity-55 transition shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)]"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>{loading ? 'Syncing Telemetry...' : 'Refresh Live Telemetry'}</span>
        </button>
      </div>

      {msg && (
        <div className={`px-4 py-3.5 rounded-[22px] border flex items-center gap-2.5 text-xs font-bold tp-tab-in ${
          msg.type === 'success'
            ? (isDark
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700 shadow-[0_8px_22px_-12px_rgba(16,185,129,0.3)]')
            : (isDark
                ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-700 shadow-[0_8px_22px_-12px_rgba(225,29,72,0.28)]')
        }`}>
          {msg.type === 'success' ? <CheckCircle2 size={16} className="shrink-0" /> : <AlertTriangle size={16} className="shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Live Queue & Circuit Breaker KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-5 rounded-[28px] border transition-all ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>Auto-Payout Engine</span>
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              isPaused
                ? (isDark ? 'bg-rose-500/15 border-rose-500/25 text-rose-400' : 'bg-rose-50 border-rose-200/80 text-rose-600')
                : (isDark ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600')
            }`}>
              {isPaused ? <Lock size={17} /> : <Unlock size={17} />}
            </div>
          </div>
          <div className={`text-lg sm:text-xl font-black mt-3 tracking-tight ${
            isPaused
              ? (isDark ? 'text-rose-400' : 'text-rose-600')
              : (isDark ? 'text-emerald-400' : 'text-emerald-600')
          }`}>
            {q.emergencyPaused ? 'EMERGENCY PAUSED' : q.tripped ? 'TRIPPED (LOCKED)' : 'ACTIVE & LIVE'}
          </div>
          <p className={`text-[11px] font-medium mt-1 ${mutedText}`}>
            {q.tripReason || 'Zero nonce/seqno collisions'}
          </p>
        </div>

        <div className={`p-5 rounded-[28px] border transition-all ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>Live Queue Depth</span>
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-sky-500/15 border-sky-500/25 text-sky-400' : 'bg-sky-50 border-sky-200/80 text-sky-600'
            }`}>
              <Layers size={17} />
            </div>
          </div>
          <div className={`text-lg sm:text-xl font-black mt-3 font-mono tracking-tight ${headingText}`}>
            TON: {q.tonQueueDepth ?? 0} · BSC: {q.evmQueueDepth ?? 0}
          </div>
          <p className={`text-[11px] font-medium mt-1 ${mutedText}`}>
            Processed: {q.totalProcessedTon ?? 0} TON · {q.totalProcessedBep20 ?? 0} BEP-20
          </p>
        </div>

        <div className={`p-5 rounded-[28px] border transition-all ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>Rolling 1-Min Velocity</span>
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-amber-500/15 border-amber-500/25 text-amber-400' : 'bg-amber-50 border-amber-200/80 text-amber-500'
            }`}>
              <Activity size={17} />
            </div>
          </div>
          <div className={`text-lg sm:text-xl font-black mt-3 font-mono tracking-tight ${headingText}`}>
            <span className="text-violet-600 dark:text-violet-400">৳</span>{Number(q.rolling1MinBdt || 0).toLocaleString()} / {q.rolling1MinTxCount ?? 0} TX
          </div>
          <p className={`text-[11px] font-medium mt-1 ${mutedText}`}>
            Cap: ৳{Number(q.maxPerMinuteBdt || 0).toLocaleString()} · {q.maxPerMinuteTxCount ?? 0} TX/min
          </p>
        </div>

        <div className={`p-5 rounded-[28px] border transition-all ${cardClass}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>Panel 1 (Simple Ops)</span>
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-violet-500/15 border-violet-500/25 text-violet-400' : 'bg-violet-50 border-violet-200/80 text-violet-600'
            }`}>
              <Users size={17} />
            </div>
          </div>
          <div className={`text-lg sm:text-xl font-black mt-3 tracking-tight ${
            data?.opsAccount?.enabled
              ? (isDark ? 'text-violet-400' : 'text-violet-600')
              : mutedText
          }`}>
            {data?.opsAccount?.enabled ? 'ENABLED (ISOLATED)' : 'DISABLED'}
          </div>
          <p className={`text-[11px] font-medium mt-1 truncate ${mutedText}`}>
            {data?.opsAccount?.email || 'No Ops Sub-Admin configured'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Command Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Circuit Breaker & Kill Switch */}
        <div className={`p-6 rounded-[28px] border space-y-5 ${cardClass}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-rose-500/15 border-rose-500/25 text-rose-400'
                  : 'bg-rose-50 border-rose-200/80 text-rose-600'
              }`}>
                <ShieldAlert size={20} />
              </div>
              <div>
                <h2 className={`font-black text-base tracking-tight ${headingText}`}>Anomaly Circuit Breaker &amp; Kill-Switch</h2>
                <p className={`text-[11.5px] ${mutedText}`}>Instantly freeze or tune auto-payout burst limits</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={savingCb || q.emergencyPaused}
              onClick={() => handleToggleEmergencyPause(true)}
              className="flex-1 h-11 px-4 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-105 active:scale-[0.98] disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition shadow-[0_10px_24px_-8px_rgba(225,29,72,0.45)]"
            >
              {savingCb ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
              <span>Emergency Pause Payouts</span>
            </button>
            <button
              type="button"
              disabled={savingCb || (!q.emergencyPaused && !q.tripped)}
              onClick={() => {
                if (window.confirm('Are you sure you want to RESUME automatic payouts and reset the security circuit breaker lock?')) {
                  handleToggleEmergencyPause(false);
                }
              }}
              className="flex-1 h-11 px-4 rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#14B8A6] hover:brightness-105 active:scale-[0.98] disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)]"
            >
              {savingCb ? <Loader2 size={14} className="animate-spin" /> : <Unlock size={14} />}
              <span>Resume &amp; Reset Lock</span>
            </button>
          </div>

          <form onSubmit={handleSaveCbLimits} className={`space-y-4 pt-4 border-t ${dividerBorder}`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${mutedText}`}>Max Auto-Payout / Min (BDT)</label>
                <input
                  type="number"
                  min="5000"
                  value={maxPerMinBdt}
                  onChange={e => setMaxPerMinBdt(e.target.value)}
                  className={`w-full h-11 px-3.5 rounded-2xl border text-xs font-mono font-bold outline-none transition ${inputClass}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${mutedText}`}>Max Auto TXs / Min</label>
                <input
                  type="number"
                  min="5"
                  value={maxPerMinTx}
                  onChange={e => setMaxPerMinTx(e.target.value)}
                  className={`w-full h-11 px-3.5 rounded-2xl border text-xs font-mono font-bold outline-none transition ${inputClass}`}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCb}
              className="w-full h-11 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition shadow-[0_10px_24px_-8px_rgba(124,58,237,0.48)]"
            >
              {savingCb ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{savingCb ? 'Saving Limits...' : 'Save Circuit Breaker Limits'}</span>
            </button>
          </form>
        </div>

        {/* 2. Panel 1: Simple TrustPay Ops Panel (Isolated Sub-Admin Account) */}
        <div className={`p-6 rounded-[28px] border space-y-5 ${cardClass}`}>
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-violet-500/15 border-violet-500/25 text-violet-400'
                : 'bg-violet-50 border-violet-200/80 text-violet-600'
            }`}>
              <KeyRound size={20} />
            </div>
            <div>
              <h2 className={`font-black text-base tracking-tight ${headingText}`}>Panel 1: Simple Ops Sub-Admin Account</h2>
              <p className={`text-[11.5px] ${mutedText}`}>
                App control ONLY (Orders, Users, Cashouts, Tasks). ZERO access to Vault, Wallets, Sweeps, or APIs!
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveOpsAccount} className="space-y-3.5">
            <label className={`flex items-center justify-between p-3.5 rounded-2xl border cursor-pointer transition ${
              isDark
                ? 'border-violet-500/25 bg-violet-500/10 hover:bg-violet-500/15'
                : 'border-violet-200/80 bg-violet-50/70 hover:bg-violet-50'
            }`}>
              <span className={`text-xs font-bold ${headingText}`}>Enable Simple Ops Panel Login</span>
              <input
                type="checkbox"
                checked={opsEnabled}
                onChange={e => setOpsEnabled(e.target.checked)}
                className="w-4 h-4 accent-violet-600 cursor-pointer"
              />
            </label>

            <div>
              <label className={`block text-[11px] font-bold mb-1.5 ${mutedText}`}>Ops Panel Email</label>
              <input
                type="email"
                value={opsEmail}
                onChange={e => setOpsEmail(e.target.value)}
                placeholder="ops.manager@trustpay.com"
                className={`w-full h-11 px-3.5 rounded-2xl border text-xs font-bold outline-none transition ${inputClass}`}
              />
            </div>

            <div>
              <label className={`block text-[11px] font-bold mb-1.5 ${mutedText}`}>
                Ops Panel Password {data?.opsAccount?.hasPassword ? '(leave blank to keep current)' : '(min 10 chars)'}
              </label>
              <div className="relative">
                <input
                  type={showOpsPass ? 'text' : 'password'}
                  value={opsPassword}
                  onChange={e => setOpsPassword(e.target.value)}
                  placeholder="Enter strong password..."
                  className={`w-full h-11 px-3.5 pr-10 rounded-2xl border text-xs font-mono font-bold outline-none transition ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={() => setShowOpsPass(v => !v)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition ${
                    isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-[#1E1B4B]'
                  }`}
                >
                  {showOpsPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingOps}
              className="w-full h-11 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition shadow-[0_10px_24px_-8px_rgba(124,58,237,0.48)]"
            >
              {savingOps ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={15} />}
              <span>{savingOps ? 'Enforcing Isolated Role...' : 'Save & Enforce Isolated Ops Role'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Immutable Security Audit Log */}
      <div className={`p-6 rounded-[28px] border ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-violet-500/15 border-violet-500/25 text-violet-400'
                : 'bg-violet-50 border-violet-200/80 text-violet-600'
            }`}>
              <Cpu size={18} />
            </div>
            <div>
              <h2 className={`font-black text-base tracking-tight ${headingText}`}>Immutable Zero-Trust Security Audit Trail</h2>
              <p className={`text-[11px] ${mutedText}`}>Cryptographically logged master &amp; ops control actions</p>
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-[11px] font-mono font-bold border ${
            isDark
              ? 'bg-violet-500/10 border-violet-500/20 text-violet-300'
              : 'bg-violet-50 border-violet-200/80 text-violet-700'
          }`}>
            Latest {(data?.auditLogs || []).length} events
          </span>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b text-[10px] font-black uppercase tracking-wider ${
                isDark ? 'border-violet-500/20 text-slate-400' : 'border-violet-100 text-slate-500'
              }`}>
                <th className="py-2.5 pr-3">Time</th>
                <th className="py-2.5 pr-3">Actor / Role</th>
                <th className="py-2.5 pr-3">Action</th>
                <th className="py-2.5 pr-3">Target</th>
                <th className="py-2.5">IP</th>
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-violet-500/10' : 'divide-y divide-violet-100/80'}>
              {(data?.auditLogs || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className={`py-8 text-center font-medium ${mutedText}`}>
                    No security audit events recorded yet.
                  </td>
                </tr>
              ) : (
                (data.auditLogs || []).map((log) => (
                  <tr key={log.id} className={isDark ? 'hover:bg-violet-500/[0.06] transition-colors' : 'hover:bg-violet-50/50 transition-colors'}>
                    <td className={`py-3 pr-3 font-mono text-[11px] whitespace-nowrap ${mutedText}`}>
                      <Clock size={11} className="inline mr-1.5 opacity-60" />
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : '-'}
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`font-bold ${headingText}`}>{log.actorEmail}</span>
                      <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                        log.actorRole === 'master'
                          ? (isDark ? 'bg-violet-500/20 text-violet-300 border-violet-500/30' : 'bg-violet-50 text-violet-700 border-violet-200')
                          : log.actorRole === 'ops'
                            ? (isDark ? 'bg-sky-500/20 text-sky-300 border-sky-500/30' : 'bg-sky-50 text-sky-700 border-sky-200')
                            : (isDark ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200')
                      }`}>
                        {log.actorRole}
                      </span>
                    </td>
                    <td className={`py-3 pr-3 font-mono font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{log.action}</td>
                    <td className={`py-3 pr-3 font-mono text-[11px] max-w-[220px] truncate ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{log.target || '-'}</td>
                    <td className={`py-3 font-mono text-[11px] ${mutedText}`}>{log.ip || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
