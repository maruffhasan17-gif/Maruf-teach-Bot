import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound, Plus, Copy, Check, RefreshCw, Power, RotateCcw, Trash2,
  ShieldCheck, Clock, Wallet, ExternalLink, Activity, X, AlertTriangle,
  ArrowDownLeft, ArrowUpRight, Layers
} from 'lucide-react';

const EXPIRY_OPTIONS = [
  { key: '1m', label: '1 Month', sub: '30 Days' },
  { key: '3m', label: '3 Months', sub: '90 Days' },
  { key: '12m', label: '12 Months', sub: '365 Days' },
  { key: 'never', label: 'No Expiry', sub: 'Lifetime' }
];

function formatExpiry(expiresAt) {
  if (!expiresAt) return 'No Expiry (Lifetime)';
  const d = new Date(Number(expiresAt));
  if (Number.isNaN(d.getTime())) return 'No Expiry';
  const leftDays = Math.ceil((Number(expiresAt) - Date.now()) / (24 * 60 * 60 * 1000));
  const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (leftDays <= 0) return `Expired (${dateStr})`;
  return `${dateStr} (${leftDays}d left)`;
}

export default function MerchantApiHub({ isDark = true, apiBase }) {
  const [apis, setApis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  // Create API Modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newExpiry, setNewExpiry] = useState('1m');
  const [newMaxGram, setNewMaxGram] = useState('500');
  const [newMaxUsdt, setNewMaxUsdt] = useState('500');

  // One-time revealed credentials modal
  const [revealed, setRevealed] = useState(null);

  // Selected API detail view
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const notify = (msg, type = 'ok') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(p => (p && Date.now() - p.id >= 3200 ? null : p)), 3400);
  };

  const copyText = (val, id, label = 'Copied!') => {
    if (!val) return;
    navigator.clipboard.writeText(String(val));
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
    notify(label);
  };

  const loadList = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/list`);
      const json = await res.json();
      if (json?.success && Array.isArray(json.apis)) {
        setApis(json.apis);
      }
    } catch (e) {
      notify('Failed to load API list', 'err');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return notify('Please enter an API Name', 'err');
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          expiryPlan: newExpiry,
          maxWithdrawGram: Number(newMaxGram || 500),
          maxWithdrawUsdt: Number(newMaxUsdt || 500)
        })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Creation failed');
      setShowCreate(false);
      setNewName('');
      setRevealed({
        title: `New API Created: ${json.api.name}`,
        apiKey: json.oneTimeCredentials.apiKey,
        webhookSecret: json.oneTimeCredentials.webhookSecret,
        gramWallet: json.api.gramWalletAddress,
        usdtWallet: json.api.usdtWalletAddress
      });
      notify('API Key & Isolated Wallets Created!');
      loadList(true);
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const openDetails = async (apiId) => {
    setLoadingDetails(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/details`);
      const json = await res.json();
      if (json?.success) {
        setSelectedDetails(json);
      } else {
        notify(json?.error || 'Could not load API details', 'err');
      }
    } catch (e) {
      notify('Network error loading details', 'err');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleToggle = async (apiId) => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/toggle`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Toggle failed');
      notify(`API is now ${json.status.toUpperCase()}`);
      loadList(true);
      if (selectedDetails?.api?.apiId === apiId) openDetails(apiId);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async (api) => {
    if (!window.confirm(`Rotate API key for "${api.name}"? The old key will stop working immediately.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/${encodeURIComponent(api.apiId)}/rotate-key`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Rotate failed');
      setRevealed({
        title: `Rotated Credentials: ${api.name}`,
        apiKey: json.oneTimeCredentials.apiKey,
        webhookSecret: json.oneTimeCredentials.webhookSecret,
        gramWallet: api.gramWalletAddress,
        usdtWallet: api.usdtWalletAddress
      });
      notify('New API Key Generated!');
      loadList(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateExpiry = async (apiId, planKey) => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/update-expiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiryPlan: planKey })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Update failed');
      notify('Expiry updated successfully!');
      loadList(true);
      if (selectedDetails?.api?.apiId === apiId) openDetails(apiId);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (api) => {
    if (!window.confirm(`Permanently delete API "${api.name}"? Make sure its isolated wallet balances are 0 first.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/merchant-api/${encodeURIComponent(api.apiId)}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Delete failed');
      notify(`Deleted "${api.name}"`);
      if (selectedDetails?.api?.apiId === api.apiId) setSelectedDetails(null);
      loadList(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const cardBg = isDark
    ? 'bg-slate-900/80 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const subText = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl font-bold text-xs shadow-xl border flex items-center gap-2 ${
          toast.type === 'err'
            ? 'bg-rose-600 text-white border-rose-400'
            : 'bg-emerald-600 text-white border-emerald-400'
        }`}>
          {toast.type === 'err' ? <AlertTriangle size={14} /> : <Check size={14} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header Action Bar */}
      <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
              ZERO-TRUST MULTI-TENANT
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {apis.length} Active / Total APIs
            </span>
          </div>
          <h2 className="text-xl font-black mt-2 flex items-center gap-2">
            <KeyRound size={20} className="text-indigo-400" />
            <span>Unlimited Bot API Keys & Isolated Wallets</span>
          </h2>
          <p className={`text-xs mt-1 ${subText}`}>
            Each API key gets its own dedicated AES-256-GCM encrypted TON (GRAM) & BSC (USDT BEP20) wallet and isolated balance ledger. Zero cross-bot mixing.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadList()}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              isDark ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 hover:from-indigo-500 hover:to-fuchsia-500 shadow-lg shadow-purple-600/30 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Create New API Key</span>
          </button>
        </div>
      </div>

      {/* API List Grid */}
      {loading ? (
        <div className={`rounded-2xl border p-12 text-center ${cardBg}`}>
          <RefreshCw size={24} className="animate-spin mx-auto text-indigo-400 mb-2" />
          <p className={`text-xs font-bold ${subText}`}>Loading Merchant APIs...</p>
        </div>
      ) : apis.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center space-y-3 ${cardBg}`}>
          <KeyRound size={36} className="mx-auto text-indigo-400 opacity-70" />
          <h3 className="text-base font-black">No Merchant API Keys Yet</h3>
          <p className={`text-xs max-w-md mx-auto ${subText}`}>
            Click "Create New API Key" to generate an isolated GRAM + USDT BEP20 auto-deposit & auto-withdraw API for any external bot.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 to-fuchsia-600 cursor-pointer"
          >
            + Create First API Key
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {apis.map((api) => {
            const statusColor = api.status === 'active'
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              : api.status === 'expired'
                ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/30';

            return (
              <div key={api.apiId} className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
                {/* Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black truncate">{api.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusColor}`}>
                        {api.status}
                      </span>
                    </div>
                    <p className={`text-[11px] font-mono mt-1 ${subText}`}>
                      Key: {api.keyMasked} · ID: {api.apiId}
                    </p>
                    <p className={`text-[11px] font-bold mt-1 flex items-center gap-1 ${api.expired ? 'text-rose-400' : subText}`}>
                      <Clock size={12} />
                      <span>{formatExpiry(api.expiresAt)}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetails(api.apiId)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/25 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Activity size={13} />
                    <span>Live & TXs</span>
                  </button>
                </div>

                {/* Isolated Wallet Balances */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className={`rounded-xl p-3 border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <p className="text-[10px] font-black uppercase text-sky-400">Isolated GRAM (TON)</p>
                    <p className="text-lg font-black tabular-nums mt-0.5">{Number(api.balanceGram || 0).toFixed(4)} GRAM</p>
                    <p className={`text-[10px] mt-0.5 ${subText}`}>
                      In: {api.totalDepositedGram} · Out: {api.totalWithdrawnGram}
                    </p>
                  </div>
                  <div className={`rounded-xl p-3 border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <p className="text-[10px] font-black uppercase text-emerald-400">Isolated USDT (BEP20)</p>
                    <p className="text-lg font-black tabular-nums mt-0.5">${Number(api.balanceUsdt || 0).toFixed(4)}</p>
                    <p className={`text-[10px] mt-0.5 ${subText}`}>
                      In: ${api.totalDepositedUsdt} · Out: ${api.totalWithdrawnUsdt}
                    </p>
                  </div>
                </div>

                {/* Dedicated Isolated Addresses */}
                <div className="space-y-1.5 text-[11px]">
                  <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="font-bold text-sky-400 shrink-0">TON:</span>
                    <span className="font-mono truncate opacity-85">{api.gramWalletAddress}</span>
                    <button
                      type="button"
                      onClick={() => copyText(api.gramWalletAddress, `ton_${api.apiId}`, 'GRAM TON address copied!')}
                      className="text-indigo-400 hover:text-indigo-300 shrink-0 cursor-pointer"
                    >
                      {copiedId === `ton_${api.apiId}` ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                  <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="font-bold text-emerald-400 shrink-0">BEP20:</span>
                    <span className="font-mono truncate opacity-85">{api.usdtWalletAddress}</span>
                    <button
                      type="button"
                      onClick={() => copyText(api.usdtWalletAddress, `bsc_${api.apiId}`, 'USDT BEP20 address copied!')}
                      className="text-indigo-400 hover:text-indigo-300 shrink-0 cursor-pointer"
                    >
                      {copiedId === `bsc_${api.apiId}` ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(api.apiId)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                        api.rawStatus === 'active'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                          : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      }`}
                    >
                      <Power size={12} />
                      <span>{api.rawStatus === 'active' ? 'Pause' : 'Resume'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRotate(api)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border bg-indigo-500/10 border-indigo-500/30 text-indigo-400 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>Rotate Key</span>
                    </button>
                    <select
                      disabled={busy}
                      value={api.expiryPlan || 'never'}
                      onChange={(e) => handleUpdateExpiry(api.apiId, e.target.value)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                      }`}
                    >
                      {EXPIRY_OPTIONS.map(opt => (
                        <option key={opt.key} value={opt.key}>Renew: {opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(api)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE NEW API MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black flex items-center gap-2">
                <KeyRound size={18} className="text-indigo-400" />
                <span>Create New Bot API Key</span>
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">API / Bot Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. TrustPay Partner Bot"
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Expiry Duration / Validity</label>
              <div className="grid grid-cols-2 gap-2">
                {EXPIRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setNewExpiry(opt.key)}
                    className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                      newExpiry === opt.key
                        ? isDark
                          ? 'bg-indigo-600/30 border-indigo-400 text-white shadow-sm'
                          : 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/25'
                        : isDark
                          ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <p className="text-xs font-black">{opt.label}</p>
                    <p className={`text-[10px] font-semibold ${newExpiry === opt.key ? 'text-indigo-100' : 'opacity-70'}`}>{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold mb-1">Max GRAM / Withdraw</label>
                <input
                  type="number"
                  value={newMaxGram}
                  onChange={(e) => setNewMaxGram(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs border outline-none ${
                    isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Max USDT / Withdraw</label>
                <input
                  type="number"
                  value={newMaxUsdt}
                  onChange={(e) => setNewMaxUsdt(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs border outline-none ${
                    isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 shadow-lg cursor-pointer"
            >
              {busy ? 'Generating Isolated Wallets & Key...' : 'Generate API Key & Isolated Wallets'}
            </button>
          </form>
        </div>
      )}

      {/* ONE-TIME REVEALED CREDENTIALS MODAL */}
      {revealed && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-emerald-400 flex items-center gap-2">
                <ShieldCheck size={18} />
                <span>{revealed.title}</span>
              </h3>
              <button type="button" onClick={() => setRevealed(null)} className="p-1 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className={`p-3 rounded-xl border text-xs font-bold ${
              isDark
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}>
              ⚠️ Zero-Trust Notice: Save this API Key & Secret NOW! We only store a SHA-256 hash — it will never be shown again.
            </div>
            {[
              { label: 'X-API-Key', val: revealed.apiKey, id: 'rev_key' },
              { label: 'HMAC Webhook Secret', val: revealed.webhookSecret, id: 'rev_sec' },
              { label: 'Dedicated GRAM (TON) Wallet', val: revealed.gramWallet, id: 'rev_ton' },
              { label: 'Dedicated USDT (BEP20) Wallet', val: revealed.usdtWallet, id: 'rev_bsc' }
            ].map((row) => (
              <div key={row.id} className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black uppercase text-indigo-400">{row.label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(row.val, row.id, `${row.label} copied!`)}
                    className="text-xs font-bold text-indigo-400 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === row.id ? <Check size={13} /> : <Copy size={13} />}
                    <span>Copy</span>
                  </button>
                </div>
                <p className="font-mono text-xs break-all select-all">{row.val}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRevealed(null)}
              className="w-full py-2.5 rounded-xl text-xs font-black bg-emerald-600 text-white cursor-pointer"
            >
              I Have Saved These Credentials
            </button>
          </div>
        </div>
      )}

      {/* LIVE DETAILS & TRANSACTIONS MODAL */}
      {(selectedDetails || loadingDetails) && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border p-6 space-y-4 shadow-2xl ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                <Wallet size={18} className="text-indigo-400" />
                <span>{selectedDetails?.api?.name || 'Loading...'} — Isolated Live Wallet & TXs</span>
              </h3>
              <button type="button" onClick={() => setSelectedDetails(null)} className="p-1 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {loadingDetails ? (
              <div className="py-12 text-center">
                <RefreshCw size={24} className="animate-spin mx-auto text-indigo-400" />
              </div>
            ) : selectedDetails?.api && (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <p className="text-[10px] font-black text-sky-400 uppercase">On-Chain GRAM</p>
                    <p className="text-base font-black mt-0.5">{selectedDetails.api.onChainGram} GRAM</p>
                    <p className={`text-[10px] ${subText}`}>Ledger: {selectedDetails.api.balanceGram}</p>
                  </div>
                  <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <p className="text-[10px] font-black text-emerald-400 uppercase">On-Chain USDT</p>
                    <p className="text-base font-black mt-0.5">${selectedDetails.api.onChainUsdt}</p>
                    <p className={`text-[10px] ${subText}`}>Ledger: ${selectedDetails.api.balanceUsdt}</p>
                  </div>
                  <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <p className="text-[10px] font-black text-amber-400 uppercase">BEP20 Gas (BNB)</p>
                    <p className="text-base font-black mt-0.5">{selectedDetails.api.onChainBnbGas} BNB</p>
                    <p className={`text-[10px] ${subText}`}>Needed for USDT payouts</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider opacity-75">Recent Deposits & Withdrawals</h4>
                  {(!selectedDetails.transactions || selectedDetails.transactions.length === 0) ? (
                    <p className={`text-xs py-6 text-center ${subText}`}>No transactions recorded for this API yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedDetails.transactions.map((tx) => (
                        <div key={tx.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              tx.type === 'deposit' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-fuchsia-500/15 text-fuchsia-400'
                            }`}>
                              {tx.type === 'deposit' ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                            </span>
                            <div className="min-w-0">
                              <p className="font-black truncate">
                                {tx.type === 'deposit' ? 'Auto-Deposit' : 'Auto-Withdraw'} · {tx.amount} {tx.asset}
                              </p>
                              <p className={`text-[10px] truncate ${subText}`}>
                                User: {tx.externalUserId} {tx.commentCode ? `· Code: ${tx.commentCode}` : ''} · {tx.status}
                              </p>
                            </div>
                          </div>
                          {tx.txHash && (
                            <a
                              href={tx.asset === 'GRAM' ? `https://tonviewer.com/transaction/${tx.txHash}` : `https://bscscan.com/tx/${tx.txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-400 font-bold text-[10px] flex items-center gap-1 shrink-0"
                            >
                              <span>TX</span>
                              <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
