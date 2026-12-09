import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound, Plus, Copy, Check, RefreshCw, Power, RotateCcw, Trash2,
  ShieldCheck, Clock, ExternalLink, Activity, X, AlertTriangle,
  ArrowDownLeft, ArrowUpRight, ArrowLeft, ChevronRight, Eye, EyeOff,
  Zap, CheckCircle2, Hash, Globe
} from 'lucide-react';

const EXPIRY_OPTIONS = [
  { key: '1m', label: '1 Month', sub: '30 Days' },
  { key: '3m', label: '3 Months', sub: '90 Days' },
  { key: '12m', label: '12 Months', sub: '365 Days' },
  { key: 'never', label: 'No Expiry', sub: 'Lifetime' }
];

// Real Official GRAM Blue Icon (#0098EA)
function GramIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <circle cx="28" cy="28" r="28" fill="#0098EA" />
      <circle cx="28" cy="28" r="27.25" stroke="white" strokeOpacity="0.22" strokeWidth="1.2" />
      <path d="M37.5603 15.6277H18.4386C14.9228 15.6277 12.6944 19.4202 14.4632 22.4861L26.2644 42.9409C27.0345 44.2765 28.9644 44.2765 29.7345 42.9409L41.5381 22.4861C43.3045 19.4251 41.0761 15.6277 37.5627 15.6277H37.5603ZM26.2548 36.8068L23.6847 31.8327L17.4833 20.7414C17.0742 20.0315 17.5795 19.1218 18.4362 19.1218H26.2524V36.8092L26.2548 36.8068ZM38.5108 20.739L32.3118 31.8351L29.7417 36.8068V19.1194H37.5579C38.4146 19.1194 38.9199 20.0291 38.5108 20.739Z" fill="white" />
    </svg>
  );
}

// Real Official USDT Tether Green Icon (#26A17B)
function UsdtIcon({ size = 24 }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width={size} height={size} className="shrink-0">
      <circle cx="28" cy="28" r="28" fill="#26A17B" />
      <path fill="#FFFFFF" d="M37.2,16H18.8c-0.4,0-0.8,0.3-0.8,0.8v4.8c0,0.4,0.3,0.8,0.8,0.8h6.4v3.1c-5.7,0.3-10,1.4-10,2.8c0,1.3,4.3,2.5,10,2.8v9.9c0,0.4,0.3,0.8,0.8,0.8h3.6c0.4,0,0.8-0.3,0.8-0.8v-9.9c5.7-0.3,10-1.4,10-2.8c0-1.3-4.3-2.5-10-2.8v-3.1h6.4c0.4,0,0.8-0.3,0.8-0.8v-4.8C38,16.3,37.6,16,37.2,16z M28,29.1c-4.9,0-8.6-0.8-8.6-1.8c0-1,3.7-1.8,8.6-1.8s8.6,0.8,8.6,1.8C36.6,28.3,32.9,29.1,28,29.1z" />
    </svg>
  );
}

function formatExpiry(expiresAt) {
  if (!expiresAt) return 'No Expiry';
  const d = new Date(Number(expiresAt));
  if (Number.isNaN(d.getTime())) return 'No Expiry';
  const leftDays = Math.ceil((Number(expiresAt) - Date.now()) / (24 * 60 * 60 * 1000));
  const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (leftDays <= 0) return `Expired (${dateStr})`;
  return `${dateStr} (${leftDays}d left)`;
}

function formatDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function MerchantApiHub({ isDark = true, apiBase }) {
  const cleanBase = (apiBase || 'https://trustpay-bot.com').replace(/\/+$/, '');
  const [apis, setApis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  // Dedicated Full-Page Detail View state
  const [selectedApiId, setSelectedApiId] = useState(null);
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [historyTab, setHistoryTab] = useState('all'); // all | deposits | withdraws | codes
  const [showKey, setShowKey] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [showPortalSecret, setShowPortalSecret] = useState(false);
  const [portalRequests, setPortalRequests] = useState([]);

  // Create API Modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newExpiry, setNewExpiry] = useState('1m');
  const [newMaxGram, setNewMaxGram] = useState('500');
  const [newMaxUsdt, setNewMaxUsdt] = useState('500');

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
      const [res, pRes] = await Promise.all([
        fetch(`${cleanBase}/api/admin/merchant-api/list`),
        fetch(`${cleanBase}/api/admin/merchant-api/portal-requests`)
      ]);
      const json = await res.json();
      if (json?.success && Array.isArray(json.apis)) {
        setApis(json.apis);
      }
      const pJson = await pRes.json().catch(() => null);
      if (pJson?.success && Array.isArray(pJson.requests)) {
        setPortalRequests(pJson.requests);
      }
    } catch (_) {
      notify('Failed to load API list', 'err');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [cleanBase]);

  const loadDetails = useCallback(async (apiId, silent = false) => {
    if (!apiId) return;
    if (!silent) setLoadingDetails(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/details`);
      const json = await res.json();
      if (json?.success) {
        setDetails(json);
      } else {
        notify(json?.error || 'Failed to load API details', 'err');
      }
    } catch (_) {
      notify('Network error loading details', 'err');
    } finally {
      if (!silent) setLoadingDetails(false);
    }
  }, [cleanBase]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedApiId) {
      setShowKey(false);
      setShowSecret(false);
      setHistoryTab('all');
      loadDetails(selectedApiId);
    } else {
      setDetails(null);
    }
  }, [selectedApiId, loadDetails]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return notify('Please enter an API Name', 'err');
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/create`, {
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
      notify('API Key & Isolated Wallets Created!');
      await loadList(true);
      // Open the newly created API's dedicated full page right away!
      setSelectedApiId(json.api.apiId);
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (apiId) => {
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/toggle`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Toggle failed');
      notify(`API is now ${json.status.toUpperCase()}`);
      loadList(true);
      if (selectedApiId === apiId) loadDetails(apiId, true);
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
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(api.apiId)}/rotate-key`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Rotate failed');
      notify('New API Key & Secret Generated!');
      loadList(true);
      if (selectedApiId === api.apiId) {
        await loadDetails(api.apiId, true);
        setShowKey(true);
      }
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateExpiry = async (apiId, planKey) => {
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(apiId)}/update-expiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiryPlan: planKey })
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Update failed');
      notify('Expiry updated successfully!');
      loadList(true);
      if (selectedApiId === apiId) loadDetails(apiId, true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleApprovePortal = async (reqItem) => {
    if (!window.confirm(`Confirm & grant dashboard access to ${reqItem.telegramName} (${reqItem.location} · IP ${reqItem.ip}) for "${reqItem.apiName}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/portal-requests/${encodeURIComponent(reqItem.id)}/approve`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Approve failed');
      notify('Approved! Secret Bot notified user.');
      loadList(true);
      if (selectedApiId) loadDetails(selectedApiId, true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectPortal = async (reqItem) => {
    if (!window.confirm(`Reject ${reqItem.telegramName}? Old Secret Key will be REMOVED and a brand-new 32–64 char Secret Key will be generated automatically.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/portal-requests/${encodeURIComponent(reqItem.id)}/reject`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Reject failed');
      notify('Rejected! Old Secret Key deleted & new 32–64 char Secret Key generated.');
      loadList(true);
      if (selectedApiId) {
        await loadDetails(selectedApiId, true);
        setShowPortalSecret(true);
      }
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRotatePortalSecret = async (api) => {
    if (!window.confirm(`Generate a brand-new 32–64 character Portal Secret Key for "${api.name}"?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(api.apiId)}/rotate-portal-secret`, { method: 'POST' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Rotate failed');
      notify('New 32–64 char Portal Secret Key generated!');
      if (selectedApiId) {
        await loadDetails(selectedApiId, true);
        setShowPortalSecret(true);
      }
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
      const res = await fetch(`${cleanBase}/api/admin/merchant-api/${encodeURIComponent(api.apiId)}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Delete failed');
      notify(`Deleted "${api.name}"`);
      setSelectedApiId(null);
      loadList(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const cardBg = isDark
    ? 'bg-slate-900/85 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const insetBg = isDark
    ? 'bg-slate-950/70 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const subText = isDark ? 'text-slate-400' : 'text-slate-500';

  const statusPill = (status) => {
    if (status === 'active') return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    if (status === 'expired') return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
  };

  // ==================== VIEW 2: FULL DEDICATED API DETAIL PAGE ====================
  if (selectedApiId) {
    const api = details?.api;
    const allTxs = details?.transactions || [];
    const depositTxs = allTxs.filter(t => t.type === 'deposit');
    const withdrawTxs = allTxs.filter(t => t.type === 'withdraw');
    const codes = details?.depositCodes || [];

    const visibleTxs = historyTab === 'deposits' ? depositTxs : historyTab === 'withdraws' ? withdrawTxs : allTxs;

    const endpoints = [
      { id: 'ep_base', label: 'Base URL', url: cleanBase },
      { id: 'ep_init', label: 'Deposit Init (Code & Address)', url: `${cleanBase}/api/v1/merchant/deposit/init` },
      { id: 'ep_gram', label: 'Auto-Verify GRAM (Comment)', url: `${cleanBase}/api/v1/merchant/deposit/verify-gram` },
      { id: 'ep_usdt', label: 'Auto-Verify USDT BEP20 (TX Hash)', url: `${cleanBase}/api/v1/merchant/deposit/verify-usdt` },
      { id: 'ep_wd', label: 'Auto-Withdraw (GRAM / USDT)', url: `${cleanBase}/api/v1/merchant/withdraw` },
      { id: 'ep_bal', label: 'Check Isolated Balance', url: `${cleanBase}/api/v1/merchant/balance` },
    ];

    return (
      <div className="space-y-5">
        {toast && (
          <div className={`fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl font-bold text-xs shadow-xl border flex items-center gap-2 ${
            toast.type === 'err' ? 'bg-rose-600 text-white border-rose-400' : 'bg-emerald-600 text-white border-emerald-400'
          }`}>
            {toast.type === 'err' ? <AlertTriangle size={14} /> : <Check size={14} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {/* Top Navigation & Controls */}
        <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedApiId(null)}
              className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 ${
                isDark ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <ArrowLeft size={14} />
              <span>API List</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black truncate">{api?.name || 'Loading...'}</h2>
                {api && (
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusPill(api.status)}`}>
                    {api.status}
                  </span>
                )}
              </div>
              {api && (
                <p className={`text-[11px] font-bold flex items-center gap-2 mt-0.5 ${subText}`}>
                  <span className="font-mono">{api.apiId}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1"><Clock size={11} /> {formatExpiry(api.expiresAt)}</span>
                </p>
              )}
            </div>
          </div>

          {api && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => loadDetails(selectedApiId)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <RefreshCw size={13} className={loadingDetails ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggle(api.apiId)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                  api.rawStatus === 'active'
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <Power size={13} />
                <span>{api.rawStatus === 'active' ? 'Pause' : 'Resume'}</span>
              </button>
              <select
                disabled={busy}
                value={api.expiryPlan || 'never'}
                onChange={(e) => handleUpdateExpiry(api.apiId, e.target.value)}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                {EXPIRY_OPTIONS.map(opt => (
                  <option key={opt.key} value={opt.key}>Expiry: {opt.label}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRotate(api)}
                className="px-3 py-2 rounded-xl text-xs font-bold border bg-indigo-500/15 border-indigo-500/30 text-indigo-600 dark:text-indigo-400 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Rotate Key</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDelete(api)}
                className="px-3 py-2 rounded-xl text-xs font-bold border bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {loadingDetails || !api ? (
          <div className={`rounded-2xl border p-14 text-center ${cardBg}`}>
            <RefreshCw size={26} className="animate-spin mx-auto text-indigo-500 mb-2" />
            <p className={`text-xs font-bold ${subText}`}>Fetching live on-chain balances & full API history...</p>
          </div>
        ) : (
          <>
            {/* 1. A-to-Z KPI Counters Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total API Hits', val: api.totalHits || 0, icon: Zap, accent: 'text-indigo-500 bg-indigo-500/12' },
                { label: 'Success Deposits', val: api.totalSuccessDeposits || depositTxs.length, icon: CheckCircle2, accent: 'text-emerald-500 bg-emerald-500/12' },
                { label: 'Success Withdraws', val: api.totalSuccessWithdraws || withdrawTxs.length, icon: ArrowUpRight, accent: 'text-fuchsia-500 bg-fuchsia-500/12' },
                { label: 'Generated Codes', val: codes.length, icon: Hash, accent: 'text-sky-500 bg-sky-500/12' }
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className={`rounded-2xl border p-4 flex items-center gap-3 ${cardBg}`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.accent}`}>
                      <Icon size={18} />
                    </div>
                    <div>
                      <p className={`text-[11px] font-bold ${subText}`}>{stat.label}</p>
                      <p className="text-xl font-black tabular-nums leading-tight mt-0.5">{stat.val}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. Isolated GRAM (TON) & USDT (BEP20) Wallet Cards with Real Icons */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* GRAM Wallet Card */}
              <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <GramIcon size={34} />
                    <div>
                      <h3 className="text-sm font-black">GRAM (TON Network)</h3>
                      <p className={`text-[11px] font-semibold ${subText}`}>Isolated Sub-Wallet</p>
                    </div>
                  </div>
                  <a
                    href={`https://tonviewer.com/${api.gramWalletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center gap-1"
                  >
                    <span>Tonviewer</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className={`p-3 rounded-xl border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase ${subText}`}>API Ledger Balance</p>
                    <p className="text-lg font-black tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">{Number(api.balanceGram || 0).toFixed(4)} GRAM</p>
                  </div>
                  <div className={`p-3 rounded-xl border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase ${subText}`}>Live On-Chain</p>
                    <p className="text-lg font-black tabular-nums mt-0.5">{Number(api.onChainGram || 0).toFixed(4)} GRAM</p>
                  </div>
                </div>
                <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${insetBg}`}>
                  <span className="font-mono truncate">{api.gramWalletAddress}</span>
                  <button
                    type="button"
                    onClick={() => copyText(api.gramWalletAddress, 'det_ton', 'GRAM TON address copied!')}
                    className="text-indigo-500 font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedId === 'det_ton' ? <Check size={13} /> : <Copy size={13} />}
                    <span>Copy</span>
                  </button>
                </div>
                <p className={`text-[11px] font-semibold ${subText}`}>
                  Total Deposited: <b>{api.totalDepositedGram} GRAM</b> · Total Withdrawn: <b>{api.totalWithdrawnGram} GRAM</b>
                </p>
              </div>

              {/* USDT BEP20 Wallet Card */}
              <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <UsdtIcon size={34} />
                    <div>
                      <h3 className="text-sm font-black">USDT (BSC BEP20)</h3>
                      <p className={`text-[11px] font-semibold ${subText}`}>Gas: {Number(api.onChainBnbGas || 0).toFixed(5)} BNB</p>
                    </div>
                  </div>
                  <a
                    href={`https://bscscan.com/address/${api.usdtWalletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
                  >
                    <span>BscScan</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className={`p-3 rounded-xl border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase ${subText}`}>API Ledger Balance</p>
                    <p className="text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">${Number(api.balanceUsdt || 0).toFixed(4)}</p>
                  </div>
                  <div className={`p-3 rounded-xl border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase ${subText}`}>Live On-Chain</p>
                    <p className="text-lg font-black tabular-nums mt-0.5">${Number(api.onChainUsdt || 0).toFixed(4)}</p>
                  </div>
                </div>
                <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${insetBg}`}>
                  <span className="font-mono truncate">{api.usdtWalletAddress}</span>
                  <button
                    type="button"
                    onClick={() => copyText(api.usdtWalletAddress, 'det_bsc', 'USDT BEP20 address copied!')}
                    className="text-indigo-500 font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedId === 'det_bsc' ? <Check size={13} /> : <Copy size={13} />}
                    <span>Copy</span>
                  </button>
                </div>
                <p className={`text-[11px] font-semibold ${subText}`}>
                  Total Deposited: <b>${api.totalDepositedUsdt}</b> · Total Withdrawn: <b>${api.totalWithdrawnUsdt}</b>
                </p>
              </div>
            </div>

            {/* 3. Copyable API Key, Webhook Secret & Endpoint URLs */}
            <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <h3 className="text-sm font-black flex items-center gap-2">
                <ShieldCheck size={16} className="text-indigo-500" />
                <span>API Credentials &amp; Endpoint URLs (1-Click Copy)</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* X-API-Key */}
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${insetBg}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-black uppercase text-indigo-500">X-API-Key</span>
                    <div className="flex items-center gap-2">
                      {api.apiKey ? (
                        <>
                          <button type="button" onClick={() => setShowKey(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${subText}`}>
                            {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{showKey ? 'Hide' : 'Show'}</span>
                          </button>
                          <button type="button" onClick={() => copyText(api.apiKey, 'c_key', 'API Key copied!')} className="text-xs font-black text-indigo-500 flex items-center gap-1 cursor-pointer">
                            {copiedId === 'c_key' ? <Check size={13} /> : <Copy size={13} />}
                            <span>Copy</span>
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => handleRotate(api)} className="text-[11px] font-bold text-amber-500 underline cursor-pointer">
                          Rotate once to enable copy
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-xs break-all select-all">
                    {api.apiKey ? (showKey ? api.apiKey : api.keyMasked) : api.keyMasked}
                  </p>
                </div>

                {/* HMAC Webhook Secret */}
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${insetBg}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-black uppercase text-fuchsia-500">Webhook / HMAC Secret</span>
                    <div className="flex items-center gap-2">
                      {api.webhookSecret && (
                        <>
                          <button type="button" onClick={() => setShowSecret(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${subText}`}>
                            {showSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{showSecret ? 'Hide' : 'Show'}</span>
                          </button>
                          <button type="button" onClick={() => copyText(api.webhookSecret, 'c_sec', 'Webhook Secret copied!')} className="text-xs font-black text-fuchsia-500 flex items-center gap-1 cursor-pointer">
                            {copiedId === 'c_sec' ? <Check size={13} /> : <Copy size={13} />}
                            <span>Copy</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-xs break-all select-all">
                    {api.webhookSecret ? (showSecret ? api.webhookSecret : 'TPS_••••••••••••••••••••••••') : '—'}
                  </p>
                </div>
              </div>

              {/* Merchant Portal 32–64 Char Secret Key */}
              <div className={`p-3.5 rounded-xl border space-y-1.5 ${insetBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-black uppercase text-amber-500">
                    🔐 Secret Bot Login Key (32–64 Chars · Telegram Bot Only)
                  </span>
                  <div className="flex items-center gap-2.5">
                    {api.portalSecretKey && (
                      <>
                        <button type="button" onClick={() => setShowPortalSecret(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer ${subText}`}>
                          {showPortalSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                          <span>{showPortalSecret ? 'Hide' : 'Show'}</span>
                        </button>
                        <button type="button" onClick={() => copyText(api.portalSecretKey, 'c_psec', 'Portal Secret Key copied!')} className="text-xs font-black text-amber-500 flex items-center gap-1 cursor-pointer">
                          {copiedId === 'c_psec' ? <Check size={13} /> : <Copy size={13} />}
                          <span>Copy</span>
                        </button>
                      </>
                    )}
                    <button type="button" disabled={busy} onClick={() => handleRotatePortalSecret(api)} className="text-[11px] font-black text-indigo-500 flex items-center gap-1 cursor-pointer">
                      <RotateCcw size={12} />
                      <span>{api.portalSecretKey ? 'Regenerate' : 'Generate Key'}</span>
                    </button>
                  </div>
                </div>
                <p className="font-mono text-xs break-all select-all">
                  {api.portalSecretKey ? (showPortalSecret ? api.portalSecretKey : (api.portalSecretMasked || '••••••••••••••••••••••••••••••••')) : 'Not generated yet — click Generate Key'}
                </p>
              </div>

              {/* Endpoint URLs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {endpoints.map((ep) => (
                  <div key={ep.id} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${insetBg}`}>
                    <div className="min-w-0">
                      <p className={`text-[10px] font-black uppercase ${subText}`}>{ep.label}</p>
                      <p className="font-mono text-[11px] truncate">{ep.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(ep.url, ep.id, `${ep.label} URL copied!`)}
                      className="px-2 py-1 rounded-lg bg-indigo-500/12 text-indigo-500 font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedId === ep.id ? <Check size={12} /> : <Copy size={12} />}
                      <span>Copy</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 3B. Portal Device Login Requests & Approvals for THIS API */}
            {(details?.portalSessions && details.portalSessions.length > 0) && (
              <div className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <ShieldCheck size={16} className="text-amber-500" />
                  <span>Secret Bot Login Devices &amp; Approvals ({details.portalSessions.length})</span>
                </h3>
                <div className="space-y-2.5">
                  {details.portalSessions.map((ps) => (
                    <div key={ps.id} className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${insetBg}`}>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm">{ps.telegramName}</span>
                          {ps.telegramUsername && <span className="text-indigo-500 font-bold">@{ps.telegramUsername}</span>}
                          <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${
                            ps.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                              : ps.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                          }`}>{ps.status}</span>
                        </div>
                        <p className={`text-[11px] ${subText}`}>
                          <b>TG ID:</b> {ps.telegramUserId} · <b>Location:</b> {ps.location} · <b>IP:</b> {ps.ip} ({ps.isp})
                        </p>
                        <p className={`text-[10.5px] ${subText}`}>
                          <b>Device:</b> {ps.platform} · {ps.screen || 'N/A'} · <b>TZ:</b> {ps.timezone || 'N/A'} · {formatDateTime(ps.requestedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {ps.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApprovePortal(ps)}
                            className="px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer"
                          >
                            ✓ Confirm
                          </button>
                        )}
                        {ps.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRejectPortal(ps)}
                            className="px-3.5 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow cursor-pointer"
                          >
                            ✕ Reject &amp; Rotate Key
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Full A-to-Z Tabbed History (All | Deposits | Withdrawals | Deposit Codes) */}
            <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Activity size={16} className="text-indigo-500" />
                  <span>Full A-to-Z Activity &amp; History</span>
                </h3>
                <div className={`inline-flex p-1 rounded-xl border ${insetBg}`}>
                  {[
                    { key: 'all', label: `All (${allTxs.length})` },
                    { key: 'deposits', label: `Deposits (${depositTxs.length})` },
                    { key: 'withdraws', label: `Withdraws (${withdrawTxs.length})` },
                    { key: 'codes', label: `Deposit Codes (${codes.length})` }
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setHistoryTab(t.key)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                        historyTab === t.key
                          ? 'bg-indigo-600 text-white shadow'
                          : `${subText} hover:opacity-100`
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {historyTab === 'codes' ? (
                codes.length === 0 ? (
                  <p className={`text-xs py-8 text-center ${subText}`}>No user deposit codes generated by this API yet.</p>
                ) : (
                  <div className="space-y-2">
                    {codes.map((c) => (
                      <div key={c.code} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${insetBg}`}>
                        <div className="flex items-center gap-2.5">
                          {c.asset === 'GRAM' ? <GramIcon size={24} /> : <UsdtIcon size={24} />}
                          <div>
                            <p className="font-mono font-black text-sm">{c.code}</p>
                            <p className={`text-[11px] ${subText}`}>
                              User: <b>{c.externalUserId}</b> · Created: {formatDateTime(c.createdAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {c.creditedAmount > 0 && (
                            <span className="font-black text-emerald-500">+{c.creditedAmount} {c.asset}</span>
                          )}
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                            c.status === 'used'
                              ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                              : 'bg-sky-500/15 text-sky-500 border-sky-500/30'
                          }`}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : visibleTxs.length === 0 ? (
                <p className={`text-xs py-8 text-center ${subText}`}>No transactions recorded in this tab yet.</p>
              ) : (
                <div className="space-y-2">
                  {visibleTxs.map((tx) => (
                    <div key={tx.id} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${insetBg}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        {tx.asset === 'GRAM' ? <GramIcon size={28} /> : <UsdtIcon size={28} />}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              tx.type === 'deposit'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400'
                            }`}>
                              {tx.type === 'deposit' ? 'Auto-Deposit' : 'Auto-Withdraw'}
                            </span>
                            <span className="font-black text-sm tabular-nums">
                              {tx.type === 'deposit' ? '+' : '-'}{tx.amount} {tx.asset}
                            </span>
                            <span className={`text-[10px] font-bold ${subText}`}>{formatDateTime(tx.createdAt)}</span>
                          </div>
                          <p className={`text-[11px] truncate mt-0.5 ${subText}`}>
                            User: <b>{tx.externalUserId}</b>
                            {tx.commentCode ? ` · Code: ${tx.commentCode}` : ''}
                            {tx.toAddress ? ` · To: ${tx.toAddress.slice(0, 10)}...${tx.toAddress.slice(-6)}` : ''}
                            {` · Status: ${tx.status}`}
                          </p>
                        </div>
                      </div>
                      {tx.txHash && (
                        <a
                          href={tx.asset === 'GRAM' ? `https://tonviewer.com/transaction/${tx.txHash}` : `https://bscscan.com/tx/${tx.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-500/12 text-indigo-500 font-bold text-[11px] flex items-center gap-1 shrink-0"
                        >
                          <span>Explorer TX</span>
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
    );
  }

  // ==================== VIEW 1: CLEAN VERTICAL ROW-BY-ROW API LIST ====================
  return (
    <div className="space-y-5">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl font-bold text-xs shadow-xl border flex items-center gap-2 ${
          toast.type === 'err' ? 'bg-rose-600 text-white border-rose-400' : 'bg-emerald-600 text-white border-emerald-400'
        }`}>
          {toast.type === 'err' ? <AlertTriangle size={14} /> : <Check size={14} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Action Bar */}
      <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
              UNLIMITED MULTI-BOT APIS
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
              {apis.length} Total Keys
            </span>
          </div>
          <p className={`text-xs mt-1.5 ${subText}`}>
            Click any API row below to open its full dedicated page with credentials, live GRAM/USDT wallets, API hits &amp; complete history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadList()}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 shadow-lg shadow-purple-600/25 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Create New API Key</span>
          </button>
        </div>
      </div>

      {/* PENDING PORTAL LOGIN APPROVALS BANNER */}
      {portalRequests.filter(r => r.status === 'pending').length > 0 && (
        <div className={`rounded-2xl border-2 border-amber-500/50 p-4 space-y-3 ${isDark ? 'bg-amber-500/10' : 'bg-amber-50'}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-amber-600 dark:text-amber-400 flex items-center gap-2">
              <AlertTriangle size={16} />
              <span>Pending Secret Bot Login Approvals ({portalRequests.filter(r => r.status === 'pending').length})</span>
            </h3>
          </div>
          <div className="space-y-2">
            {portalRequests.filter(r => r.status === 'pending').map((pr) => (
              <div key={pr.id} className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${cardBg}`}>
                <div className="space-y-0.5 min-w-0">
                  <p className="font-black text-sm">
                    {pr.apiName} — <span className="text-indigo-500">{pr.telegramName}</span> {pr.telegramUsername ? `(@${pr.telegramUsername})` : `(ID ${pr.telegramUserId})`}
                  </p>
                  <p className={`text-[11px] ${subText}`}>
                    📍 <b>{pr.location}</b> · IP: <code>{pr.ip}</code> ({pr.isp}) · 📱 {pr.platform} {pr.screen} · {pr.timezone}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleApprovePortal(pr)}
                    className="px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow cursor-pointer"
                  >
                    ✓ Confirm
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRejectPortal(pr)}
                    className="px-3.5 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow cursor-pointer"
                  >
                    ✕ Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Vertical Scrollable Row-by-Row API List */}
      {loading ? (
        <div className={`rounded-2xl border p-12 text-center ${cardBg}`}>
          <RefreshCw size={24} className="animate-spin mx-auto text-indigo-500 mb-2" />
          <p className={`text-xs font-bold ${subText}`}>Loading API Keys...</p>
        </div>
      ) : apis.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center space-y-3 ${cardBg}`}>
          <KeyRound size={36} className="mx-auto text-indigo-500 opacity-75" />
          <h3 className="text-base font-black">No Merchant API Keys Yet</h3>
          <p className={`text-xs max-w-md mx-auto ${subText}`}>
            Create unlimited isolated API keys with dedicated GRAM &amp; USDT BEP20 wallets.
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
        <div className={`rounded-2xl border overflow-hidden divide-y ${
          isDark ? 'bg-slate-900/85 border-slate-800 divide-slate-800' : 'bg-white border-slate-200 divide-slate-100 shadow-sm'
        }`}>
          {apis.map((api) => (
            <button
              key={api.apiId}
              type="button"
              onClick={() => setSelectedApiId(api.apiId)}
              className={`w-full px-4 py-3.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-4 text-left transition cursor-pointer group ${
                isDark ? 'hover:bg-slate-800/70' : 'hover:bg-indigo-50/50'
              }`}
            >
              {/* Left: Name + Status + Masked Key + Expiry */}
              <div className="flex items-center gap-3 min-w-[210px] flex-1">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <KeyRound size={17} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black truncate">{api.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${statusPill(api.status)}`}>
                      {api.status}
                    </span>
                  </div>
                  <div className={`flex items-center gap-2 text-[11px] mt-0.5 flex-wrap ${subText}`}>
                    <span className="font-mono">{api.keyMasked}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Clock size={11} /> {formatExpiry(api.expiresAt)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle: Real GRAM & USDT Icons + Balances + Hits & Deposits */}
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-[105px]">
                  <GramIcon size={20} />
                  <div>
                    <p className="text-xs font-black tabular-nums leading-tight">{Number(api.balanceGram || 0).toFixed(2)} GRAM</p>
                    <p className={`text-[10px] ${subText}`}>Isolated</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 min-w-[95px]">
                  <UsdtIcon size={20} />
                  <div>
                    <p className="text-xs font-black tabular-nums leading-tight">${Number(api.balanceUsdt || 0).toFixed(2)}</p>
                    <p className={`text-[10px] ${subText}`}>BEP20</p>
                  </div>
                </div>

                <div className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-3 ${insetBg}`}>
                  <span className="inline-flex items-center gap-1 text-indigo-500">
                    <Zap size={12} /> {api.totalHits || 0} Hits
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-500">
                    <CheckCircle2 size={12} /> {api.totalSuccessDeposits || 0} Dep
                  </span>
                </div>
              </div>

              {/* Right: Open Chevron */}
              <div className="flex items-center gap-1 text-xs font-black text-indigo-500 shrink-0 group-hover:translate-x-0.5 transition">
                <span>Open</span>
                <ChevronRight size={16} />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* CREATE NEW API MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className={`w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-2xl ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black flex items-center gap-2">
                <KeyRound size={18} className="text-indigo-500" />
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
    </div>
  );
}
