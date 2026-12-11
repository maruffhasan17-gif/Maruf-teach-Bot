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
  Fuel
} from 'lucide-react';

export default function UsdtBep20VaultPanel({ useThemeHook, apiBase = '' }) {
  const { isDark } = useThemeHook();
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
    setTimeout(() => setToast(p => (p && Date.now() - p.id >= 3500 ? null : p)), 3800);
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

  const cardClass = isDark
    ? 'bg-[#110E22]/90 border border-purple-900/35 text-slate-100'
    : 'bg-white border border-slate-200 text-slate-900 shadow-xs';
  const inputClass = isDark
    ? 'w-full px-3.5 py-2.5 rounded-xl bg-[#0A0816] border border-purple-900/40 text-white text-sm font-mono outline-none focus:border-emerald-500'
    : 'w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm font-mono outline-none focus:border-emerald-500';

  return (
    <div className="space-y-6 pb-10">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-sm font-bold flex items-center gap-2 ${
          toast.type === 'err'
            ? 'bg-rose-600 border-rose-400 text-white'
            : 'bg-emerald-600 border-emerald-400 text-white'
        }`}>
          {toast.type === 'err' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h1 className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                USDT (BEP-20) Zero-Trust Auto-Sweep Vault
              </h1>
              <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Per-User Encrypted Deposit Addresses • $0.05 Fee Deduction • Automated Gas-Sponsored Master Sweep
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadOverview(false)}
            disabled={loading}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleSweepAll}
            disabled={sweepingAll}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-black flex items-center gap-1.5 shadow-md hover:opacity-95 cursor-pointer disabled:opacity-60"
          >
            <Zap size={14} />
            <span>{sweepingAll ? 'Sweeping...' : 'Sweep All Pending Now'}</span>
          </button>
        </div>
      </div>

      {/* Low BNB Warning Banner */}
      {overview?.lowGasWarning && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-start gap-3">
          <AlertTriangle size={20} className="text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-black text-sm text-amber-200">Low BNB Gas Balance in Admin Sponsor Wallet!</p>
            <p className="mt-0.5">
              Gas Wallet <code className="font-mono">{overview.gasSponsorAddress}</code> currently has{' '}
              <b>{overview.gasWalletBnb} BNB</b>. Top up ~0.02 BNB on BSC (BEP-20) so automatic USDT sweeps continue smoothly.
            </p>
          </div>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold opacity-70 mb-1">
            <span>Master Wallet USDT</span>
            <Wallet size={15} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-black font-mono text-emerald-500">
            ${Number(overview?.masterWalletUsdt || 0).toLocaleString()}
          </p>
          <p className="text-[11px] opacity-60 mt-1">Cold Receiving Treasury (Public-Only)</p>
        </div>

        <div className={`p-4 rounded-2xl ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold opacity-70 mb-1">
            <span>Admin Gas Wallet BNB</span>
            <Fuel size={15} className={overview?.lowGasWarning ? 'text-amber-500' : 'text-sky-500'} />
          </div>
          <p className={`text-2xl font-black font-mono ${overview?.lowGasWarning ? 'text-amber-500' : 'text-sky-500'}`}>
            {Number(overview?.gasWalletBnb || 0).toFixed(5)} BNB
          </p>
          <button
            type="button"
            onClick={() => copyVal(overview?.gasSponsorAddress, 'gas')}
            className="mt-1 text-[11px] font-mono opacity-70 hover:opacity-100 flex items-center gap-1 cursor-pointer"
          >
            <span>{overview?.gasSponsorAddress ? `${overview.gasSponsorAddress.slice(0, 10)}...${overview.gasSponsorAddress.slice(-6)}` : 'Not Set'}</span>
            {copiedKey === 'gas' ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
          </button>
        </div>

        <div className={`p-4 rounded-2xl ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold opacity-70 mb-1">
            <span>Total Swept / Deposited</span>
            <ArrowRightLeft size={15} className="text-violet-500" />
          </div>
          <p className="text-2xl font-black font-mono">
            ${Number(overview?.stats?.totalSweptUsdt || 0).toLocaleString()}
          </p>
          <p className="text-[11px] opacity-60 mt-1">
            Deposited: ${Number(overview?.stats?.totalDepositedUsdt || 0).toLocaleString()} • {overview?.stats?.totalUserWallets || 0} Wallets
          </p>
        </div>

        <div className={`p-4 rounded-2xl ${cardClass}`}>
          <div className="flex items-center justify-between text-xs font-bold opacity-70 mb-1">
            <span>Pending Sweep Queue</span>
            <Zap size={15} className="text-fuchsia-500" />
          </div>
          <p className="text-2xl font-black font-mono">
            {overview?.stats?.pendingSweepCount || 0}
          </p>
          <p className="text-[11px] opacity-60 mt-1">
            Auto-Recovery runs every 90s
          </p>
        </div>
      </div>

      {/* Vault Settings Form */}
      <form onSubmit={handleSaveConfig} className={`p-5 rounded-2xl space-y-4 ${cardClass}`}>
        <div className="flex items-center justify-between border-b pb-3 border-slate-500/20">
          <div>
            <h2 className="text-base font-black">Master Receiving Address & Security Limits</h2>
            <p className="text-xs opacity-65">
              Set your personal Cold/TrustWallet/Binance BEP-20 Receiving Address (server NEVER stores its private key).
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
            <input
              type="checkbox"
              checked={autoSweepEnabled}
              onChange={(e) => setAutoSweepEnabled(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>Auto-Sweep ON</span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1.5 opacity-80">
            Master Receiving Address (BEP-20 Public Address Only)
          </label>
          <input
            type="text"
            value={masterReceivingAddress}
            onChange={(e) => setMasterReceivingAddress(e.target.value)}
            placeholder="0x..."
            required
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Network Fee ($)</label>
            <input type="number" step="0.01" min="0" max="2" value={networkFeeUsdt} onChange={(e) => setNetworkFeeUsdt(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Min Deposit ($)</label>
            <input type="number" step="0.1" min="0.5" max="100" value={minDepositUsdt} onChange={(e) => setMinDepositUsdt(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Min Sweep ($)</label>
            <input type="number" step="0.1" min="0.5" max="500" value={minSweepUsdt} onChange={(e) => setMinSweepUsdt(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Confirmations</label>
            <input type="number" step="1" min="3" max="30" value={confirmationsRequired} onChange={(e) => setConfirmationsRequired(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Max Gas (Gwei)</label>
            <input type="number" step="0.5" min="2" max="25" value={maxGasPriceGwei} onChange={(e) => setMaxGasPriceGwei(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1 opacity-75">Hourly Cap (BNB)</label>
            <input type="number" step="0.005" min="0.005" max="0.5" value={hourlyGasBudgetBnb} onChange={(e) => setHourlyGasBudgetBnb(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-black flex items-center gap-2 shadow-md hover:opacity-95 cursor-pointer disabled:opacity-60"
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Vault Settings'}</span>
          </button>
        </div>
      </form>

      {/* Pending Sweep Queue */}
      {Array.isArray(overview?.pendingSweeps) && overview.pendingSweeps.length > 0 && (
        <div className={`p-5 rounded-2xl ${cardClass}`}>
          <h2 className="text-sm font-black mb-3">Pending / Retry Sweeps ({overview.pendingSweeps.length})</h2>
          <div className="space-y-2">
            {overview.pendingSweeps.map((job) => (
              <div key={job.userId} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="text-xs">
                  <p className="font-bold">User ID: <span className="font-mono">{job.userId}</span> • <span className="uppercase text-amber-500">{job.status}</span> (retries: {job.retries})</p>
                  <p className="font-mono text-[11px] opacity-70">{job.address}</p>
                  {job.lastError && <p className="text-[11px] text-rose-400 mt-0.5">{job.lastError}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => handleSweepUser(job.userId)}
                  disabled={sweepingUserId === job.userId}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {sweepingUserId === job.userId ? 'Sweeping...' : 'Sweep Now'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Completed Sweeps Audit Log */}
      <div className={`p-5 rounded-2xl ${cardClass}`}>
        <h2 className="text-sm font-black mb-3">Recent Completed Auto-Sweeps</h2>
        {!overview?.recentSweeps?.length ? (
          <p className="text-xs opacity-60 py-6 text-center">No completed BEP-20 USDT sweeps recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="opacity-65 border-b border-slate-500/20">
                <tr>
                  <th className="py-2 pr-3">User ID</th>
                  <th className="py-2 pr-3">Amount Swept</th>
                  <th className="py-2 pr-3">Gas Used</th>
                  <th className="py-2 pr-3">From Deposit Wallet</th>
                  <th className="py-2 text-right">BscScan TX</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/15">
                {overview.recentSweeps.map((log) => (
                  <tr key={log.sweepTxHash}>
                    <td className="py-2.5 pr-3 font-mono font-bold">{log.userId}</td>
                    <td className="py-2.5 pr-3 font-mono font-black text-emerald-500">${log.usdtAmount} USDT</td>
                    <td className="py-2.5 pr-3 font-mono opacity-80">{log.gasSponsoredBnb} BNB</td>
                    <td className="py-2.5 pr-3 font-mono opacity-75">
                      {log.fromAddress ? `${log.fromAddress.slice(0, 8)}...${log.fromAddress.slice(-6)}` : '-'}
                    </td>
                    <td className="py-2.5 text-right">
                      <a
                        href={`https://bscscan.com/tx/${log.sweepTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-500 hover:underline font-mono font-bold"
                      >
                        <span>{log.sweepTxHash.slice(0, 10)}...</span>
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
