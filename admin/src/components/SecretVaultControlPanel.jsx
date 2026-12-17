import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield, ShieldAlert, ShieldCheck, Lock, Unlock, Activity, Users,
  RefreshCw, Save, AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound,
  Cpu, Layers, Clock, Copy, Check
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
    ? 'bg-[#0F0C24]/90 border-purple-900/40 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inputClass = isDark
    ? 'bg-[#090717] border-purple-800/50 text-white placeholder-slate-500 focus:border-violet-400'
    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-violet-600';

  const q = data?.queue || {};
  const isPaused = Boolean(q.emergencyPaused || q.tripped);

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-violet-500/20 text-violet-400 border border-violet-500/30">
              MASTER OWNER ONLY
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              ZERO-TRUST HARDENED
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight mt-1.5 flex items-center gap-2.5">
            <Shield className="text-violet-400" size={26} />
            Secret Master Vault &amp; Ops RBAC Command
          </h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            High-scale serialized payout queues, anomaly circuit breaker, Panel-1 Simple Ops Sub-Admin isolation &amp; immutable audit logs.
          </p>
        </div>
        <button
          onClick={() => loadOverview()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Live Telemetry
        </button>
      </div>

      {msg && (
        <div className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
          msg.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
            : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          {msg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Live Queue & Circuit Breaker KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>Auto-Payout Engine</span>
            {isPaused ? <Lock size={15} className="text-rose-400" /> : <Unlock size={15} className="text-emerald-400" />}
          </div>
          <div className={`text-xl font-black mt-2 ${isPaused ? 'text-rose-400' : 'text-emerald-400'}`}>
            {q.emergencyPaused ? 'EMERGENCY PAUSED' : q.tripped ? 'TRIPPED (LOCKED)' : 'ACTIVE & LIVE'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {q.tripReason || 'Zero nonce/seqno collisions'}
          </p>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>Live Queue Depth</span>
            <Layers size={15} className="text-sky-400" />
          </div>
          <div className="text-xl font-black mt-2 font-mono">
            TON: {q.tonQueueDepth ?? 0} · BSC: {q.evmQueueDepth ?? 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Processed: {q.totalProcessedTon ?? 0} TON · {q.totalProcessedBep20 ?? 0} BEP-20
          </p>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>Rolling 1-Min Velocity</span>
            <Activity size={15} className="text-amber-400" />
          </div>
          <div className="text-xl font-black mt-2 font-mono">
            ৳{Number(q.rolling1MinBdt || 0).toLocaleString()} / {q.rolling1MinTxCount ?? 0} TX
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Cap: ৳{Number(q.maxPerMinuteBdt || 0).toLocaleString()} · {q.maxPerMinuteTxCount ?? 0} TX/min
          </p>
        </div>

        <div className={`p-4 rounded-2xl border ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold text-slate-400">
            <span>Panel 1 (Simple Ops)</span>
            <Users size={15} className="text-violet-400" />
          </div>
          <div className={`text-xl font-black mt-2 ${data?.opsAccount?.enabled ? 'text-violet-400' : 'text-slate-400'}`}>
            {data?.opsAccount?.enabled ? 'ENABLED (ISOLATED)' : 'DISABLED'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {data?.opsAccount?.email || 'No Ops Sub-Admin configured'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Command Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Circuit Breaker & Kill Switch */}
        <div className={`p-5 rounded-3xl border space-y-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
                <ShieldAlert size={18} />
              </div>
              <div>
                <h2 className="font-black text-sm">Anomaly Circuit Breaker &amp; Kill-Switch</h2>
                <p className="text-[11px] text-slate-400">Instantly freeze or tune auto-payout burst limits</p>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              disabled={savingCb || q.emergencyPaused}
              onClick={() => handleToggleEmergencyPause(true)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lock size={14} /> Emergency Pause Payouts
            </button>
            <button
              type="button"
              disabled={savingCb || (!q.emergencyPaused && !q.tripped)}
              onClick={() => {
                if (window.confirm('Are you sure you want to RESUME automatic payouts and reset the security circuit breaker lock?')) {
                  handleToggleEmergencyPause(false);
                }
              }}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Unlock size={14} /> Resume &amp; Reset Lock
            </button>
          </div>

          <form onSubmit={handleSaveCbLimits} className="space-y-3 pt-2 border-t border-slate-700/30">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Max Auto-Payout / Min (BDT)</label>
                <input
                  type="number"
                  min="5000"
                  value={maxPerMinBdt}
                  onChange={e => setMaxPerMinBdt(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${inputClass}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Max Auto TXs / Min</label>
                <input
                  type="number"
                  min="5"
                  value={maxPerMinTx}
                  onChange={e => setMaxPerMinTx(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold outline-none ${inputClass}`}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCb}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save size={14} /> Save Circuit Breaker Limits
            </button>
          </form>
        </div>

        {/* 2. Panel 1: Simple TrustPay Ops Panel (Isolated Sub-Admin Account) */}
        <div className={`p-5 rounded-3xl border space-y-4 ${cardClass}`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
              <KeyRound size={18} />
            </div>
            <div>
              <h2 className="font-black text-sm">Panel 1: Simple Ops Sub-Admin Account</h2>
              <p className="text-[11px] text-slate-400">
                App control ONLY (Orders, Users, Cashouts, Tasks). ZERO access to Vault, Wallets, Sweeps, or APIs!
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveOpsAccount} className="space-y-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-violet-500/25 bg-violet-500/5 cursor-pointer">
              <span className="text-xs font-bold">Enable Simple Ops Panel Login</span>
              <input
                type="checkbox"
                checked={opsEnabled}
                onChange={e => setOpsEnabled(e.target.checked)}
                className="w-4 h-4 accent-violet-500"
              />
            </label>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Ops Panel Email</label>
              <input
                type="email"
                value={opsEmail}
                onChange={e => setOpsEmail(e.target.value)}
                placeholder="ops.manager@trustpay.com"
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold outline-none ${inputClass}`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Ops Panel Password {data?.opsAccount?.hasPassword ? '(leave blank to keep current)' : '(min 10 chars)'}
              </label>
              <div className="relative">
                <input
                  type={showOpsPass ? 'text' : 'password'}
                  value={opsPassword}
                  onChange={e => setOpsPassword(e.target.value)}
                  placeholder="Enter strong password..."
                  className={`w-full px-3 py-2 pr-9 rounded-xl border text-xs font-mono font-bold outline-none ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={() => setShowOpsPass(v => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showOpsPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingOps}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck size={14} /> Save &amp; Enforce Isolated Ops Role
            </button>
          </form>
        </div>
      </div>

      {/* Immutable Security Audit Log */}
      <div className={`p-5 rounded-3xl border ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Cpu size={18} className="text-violet-400" />
            <h2 className="font-black text-sm">Immutable Zero-Trust Security Audit Trail</h2>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Latest {(data?.auditLogs || []).length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-700/40 text-[10px] uppercase text-slate-400">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Actor / Role</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {(data?.auditLogs || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No security audit events recorded yet.
                  </td>
                </tr>
              ) : (
                (data.auditLogs || []).map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      <Clock size={11} className="inline mr-1 opacity-60" />
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : '-'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-bold">{log.actorEmail}</span>
                      <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                        log.actorRole === 'master'
                          ? 'bg-violet-500/20 text-violet-300'
                          : log.actorRole === 'ops'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}>
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-emerald-400">{log.action}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-300 max-w-[220px] truncate">{log.target || '-'}</td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-400">{log.ip || '-'}</td>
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
