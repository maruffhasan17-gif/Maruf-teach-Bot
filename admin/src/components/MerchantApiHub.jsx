import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound, Plus, Copy, Check, RefreshCw, Power, RotateCcw, Trash2,
  ShieldCheck, Clock, ExternalLink, Activity, X, AlertTriangle,
  ArrowDownLeft, ArrowUpRight, ArrowLeft, ChevronRight, Eye, EyeOff,
  Zap, CheckCircle2, Hash, Globe, Loader2, Search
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
  const [searchQuery, setSearchQuery] = useState('');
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
    ? 'bg-[#111022]/95 border-violet-500/20 text-white shadow-[0_18px_40px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md'
    : 'bg-white/95 border-violet-200/70 text-[#1E1B4B] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] backdrop-blur-md';
  const insetBg = isDark
    ? 'bg-[#0B0A18]/80 border-violet-500/15'
    : 'bg-[#FAF9FF] border-violet-100/90';
  const subText = isDark ? 'text-slate-400' : 'text-[#5B587E]';
  const headingText = isDark ? 'text-white' : 'text-[#1E1B4B]';
  const inputBg = isDark
    ? 'bg-[#0B0A18]/90 border-violet-500/20 text-white placeholder:text-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
    : 'bg-[#FAF9FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-500/15';

  const statusPill = (status) => {
    if (status === 'active') {
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200/90';
    }
    if (status === 'expired') {
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200/90';
    }
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-amber-50 text-amber-700 border-amber-200/90';
  };

  const statusDot = (status) => {
    if (status === 'active') return 'bg-emerald-500';
    if (status === 'expired') return 'bg-rose-500';
    return 'bg-amber-500';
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
      <div className="space-y-5 tp-page-in">
        {toast && (
          <div className={`fixed top-5 right-5 z-50 px-4 py-2.5 rounded-full font-extrabold text-xs shadow-xl border flex items-center gap-2 tp-tab-in ${
            toast.type === 'err'
              ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-300/50'
              : 'bg-gradient-to-r from-[#059669] to-[#00C896] text-white border-emerald-300/50'
          }`}>
            {toast.type === 'err' ? <AlertTriangle size={14} /> : <Check size={14} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {/* Top Navigation & Controls Pearl Pod */}
        <div className={`rounded-[28px] border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3.5 ${cardBg}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedApiId(null)}
              className={`px-3.5 py-2 rounded-full border text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-[#171530] border-violet-500/25 text-violet-100 hover:bg-violet-500/20'
                  : 'bg-[#FAF9FF] border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50'
              }`}
            >
              <ArrowLeft size={14} />
              <span>API List</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className={`text-lg font-black tracking-tight truncate ${headingText}`}>{api?.name || 'Loading...'}</h2>
                {api && (
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border inline-flex items-center gap-1.5 ${statusPill(api.status)}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot(api.status)}`} />
                    {api.status}
                  </span>
                )}
              </div>
              {api && (
                <p className={`text-[11px] font-bold flex items-center gap-2 mt-0.5 flex-wrap ${subText}`}>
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
                className={`px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
                  isDark
                    ? 'bg-[#171530] border-violet-500/25 text-violet-100 hover:bg-violet-500/20'
                    : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50/70'
                }`}
              >
                <RefreshCw size={13} className={loadingDetails ? 'animate-spin text-violet-500' : 'text-violet-500'} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggle(api.apiId)}
                className={`px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-55 ${
                  api.rawStatus === 'active'
                    ? (isDark ? 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25' : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100')
                    : (isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25' : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100')
                }`}
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Power size={13} />}
                <span>{api.rawStatus === 'active' ? 'Pause' : 'Resume'}</span>
              </button>
              <select
                disabled={busy}
                value={api.expiryPlan || 'never'}
                onChange={(e) => handleUpdateExpiry(api.apiId, e.target.value)}
                className={`px-3 py-2 rounded-full text-xs font-extrabold border outline-none cursor-pointer transition ${
                  isDark
                    ? 'bg-[#171530] border-violet-500/25 text-violet-100'
                    : 'bg-white border-violet-200/80 text-[#1E1B4B]'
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
                className={`px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-55 ${
                  isDark
                    ? 'bg-violet-500/15 border-violet-500/30 text-violet-300 hover:bg-violet-500/25'
                    : 'bg-violet-50 border-violet-200/90 text-violet-700 hover:bg-violet-100'
                }`}
              >
                <RotateCcw size={13} />
                <span>Rotate Key</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDelete(api)}
                className={`px-3.5 py-2 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-55 ${
                  isDark
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                    : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                }`}
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {loadingDetails || !api ? (
          <div className={`rounded-[28px] border p-14 text-center ${cardBg}`}>
            <Loader2 size={28} className="animate-spin mx-auto text-violet-500 mb-2.5" />
            <p className={`text-xs font-bold ${subText}`}>Fetching live on-chain balances &amp; full API history...</p>
          </div>
        ) : (
          <>
            {/* 1. A-to-Z KPI Counters Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {[
                {
                  label: 'Total API Hits',
                  val: api.totalHits || 0,
                  icon: Zap,
                  accent: isDark
                    ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                    : 'bg-violet-50 border-violet-200/80 text-violet-600'
                },
                {
                  label: 'Success Deposits',
                  val: api.totalSuccessDeposits || depositTxs.length,
                  icon: CheckCircle2,
                  accent: isDark
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                },
                {
                  label: 'Success Withdraws',
                  val: api.totalSuccessWithdraws || withdrawTxs.length,
                  icon: ArrowUpRight,
                  accent: isDark
                    ? 'bg-fuchsia-500/15 border-fuchsia-500/30 text-fuchsia-300'
                    : 'bg-fuchsia-50 border-fuchsia-200/80 text-fuchsia-600'
                },
                {
                  label: 'Generated Codes',
                  val: codes.length,
                  icon: Hash,
                  accent: isDark
                    ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                    : 'bg-sky-50 border-sky-200/80 text-sky-600'
                }
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className={`rounded-[24px] border p-4 flex items-center gap-3.5 ${cardBg}`}>
                    <div className={`w-11 h-11 rounded-[16px] border flex items-center justify-center shrink-0 ${stat.accent}`}>
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-[11px] font-bold truncate ${subText}`}>{stat.label}</p>
                      <p className={`text-2xl font-black tabular-nums leading-tight mt-0.5 ${headingText}`}>{stat.val}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. Isolated GRAM (TON) & USDT (BEP20) Wallet Cards with Real Icons */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* GRAM Wallet Card */}
              <div className={`rounded-[28px] border p-5 sm:p-6 space-y-3.5 ${cardBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`p-1 rounded-[16px] border ${
                      isDark ? 'bg-sky-500/10 border-sky-500/25' : 'bg-sky-50 border-sky-200/80'
                    }`}>
                      <GramIcon size={32} />
                    </div>
                    <div>
                      <h3 className={`text-sm font-black tracking-tight ${headingText}`}>GRAM (TON Network)</h3>
                      <p className={`text-[11px] font-semibold ${subText}`}>Isolated Sub-Wallet</p>
                    </div>
                  </div>
                  <a
                    href={`https://tonviewer.com/${api.gramWalletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border flex items-center gap-1 transition ${
                      isDark
                        ? 'bg-sky-500/15 border-sky-500/30 text-sky-300 hover:bg-sky-500/25'
                        : 'bg-sky-50 border-sky-200/80 text-sky-700 hover:bg-sky-100'
                    }`}
                  >
                    <span>Tonviewer</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className={`p-3.5 rounded-[20px] border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase tracking-wide ${subText}`}>API Ledger Balance</p>
                    <p className={`text-lg font-black tabular-nums mt-1 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>{Number(api.balanceGram || 0).toFixed(4)} GRAM</p>
                  </div>
                  <div className={`p-3.5 rounded-[20px] border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase tracking-wide ${subText}`}>Live On-Chain</p>
                    <p className={`text-lg font-black tabular-nums mt-1 ${headingText}`}>{Number(api.onChainGram || 0).toFixed(4)} GRAM</p>
                  </div>
                </div>
                <div className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs ${insetBg}`}>
                  <span className="font-mono truncate">{api.gramWalletAddress}</span>
                  <button
                    type="button"
                    onClick={() => copyText(api.gramWalletAddress, 'det_ton', 'GRAM TON address copied!')}
                    className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer transition ${
                      isDark
                        ? 'bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
                        : 'bg-violet-50 text-[#7C3AED] hover:bg-violet-100'
                    }`}
                  >
                    {copiedId === 'det_ton' ? <Check size={12} /> : <Copy size={12} />}
                    <span>Copy</span>
                  </button>
                </div>
                <p className={`text-[11px] font-semibold ${subText}`}>
                  Total Deposited: <b className={headingText}>{api.totalDepositedGram} GRAM</b> · Total Withdrawn: <b className={headingText}>{api.totalWithdrawnGram} GRAM</b>
                </p>
              </div>

              {/* USDT BEP20 Wallet Card */}
              <div className={`rounded-[28px] border p-5 sm:p-6 space-y-3.5 ${cardBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`p-1 rounded-[16px] border ${
                      isDark ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-emerald-50 border-emerald-200/80'
                    }`}>
                      <UsdtIcon size={32} />
                    </div>
                    <div>
                      <h3 className={`text-sm font-black tracking-tight ${headingText}`}>USDT (BSC BEP20)</h3>
                      <p className={`text-[11px] font-semibold ${subText}`}>Gas: {Number(api.onChainBnbGas || 0).toFixed(5)} BNB</p>
                    </div>
                  </div>
                  <a
                    href={`https://bscscan.com/address/${api.usdtWalletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border flex items-center gap-1 transition ${
                      isDark
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-emerald-50 border-emerald-200/80 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <span>BscScan</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className={`p-3.5 rounded-[20px] border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase tracking-wide ${subText}`}>API Ledger Balance</p>
                    <p className={`text-lg font-black tabular-nums mt-1 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>${Number(api.balanceUsdt || 0).toFixed(4)}</p>
                  </div>
                  <div className={`p-3.5 rounded-[20px] border ${insetBg}`}>
                    <p className={`text-[10px] font-black uppercase tracking-wide ${subText}`}>Live On-Chain</p>
                    <p className={`text-lg font-black tabular-nums mt-1 ${headingText}`}>${Number(api.onChainUsdt || 0).toFixed(4)}</p>
                  </div>
                </div>
                <div className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs ${insetBg}`}>
                  <span className="font-mono truncate">{api.usdtWalletAddress}</span>
                  <button
                    type="button"
                    onClick={() => copyText(api.usdtWalletAddress, 'det_bsc', 'USDT BEP20 address copied!')}
                    className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer transition ${
                      isDark
                        ? 'bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
                        : 'bg-violet-50 text-[#7C3AED] hover:bg-violet-100'
                    }`}
                  >
                    {copiedId === 'det_bsc' ? <Check size={12} /> : <Copy size={12} />}
                    <span>Copy</span>
                  </button>
                </div>
                <p className={`text-[11px] font-semibold ${subText}`}>
                  Total Deposited: <b className={headingText}>${api.totalDepositedUsdt}</b> · Total Withdrawn: <b className={headingText}>${api.totalWithdrawnUsdt}</b>
                </p>
              </div>
            </div>

            {/* 3. Copyable API Key, Webhook Secret & Endpoint URLs */}
            <div className={`rounded-[28px] border p-5 sm:p-6 space-y-4 ${cardBg}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                    : 'bg-violet-50 border-violet-200/80 text-violet-600'
                }`}>
                  <ShieldCheck size={17} />
                </div>
                <h3 className={`text-sm font-black tracking-tight ${headingText}`}>
                  API Credentials &amp; Endpoint URLs (1-Click Copy)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* X-API-Key */}
                <div className={`p-4 rounded-[20px] border space-y-2 ${insetBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10.5px] font-black uppercase tracking-wide ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>X-API-Key</span>
                    <div className="flex items-center gap-2">
                      {api.apiKey ? (
                        <>
                          <button type="button" onClick={() => setShowKey(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-80 ${subText}`}>
                            {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{showKey ? 'Hide' : 'Show'}</span>
                          </button>
                          <button type="button" onClick={() => copyText(api.apiKey, 'c_key', 'API Key copied!')} className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                            isDark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-[#7C3AED]'
                          }`}>
                            {copiedId === 'c_key' ? <Check size={12} /> : <Copy size={12} />}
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
                <div className={`p-4 rounded-[20px] border space-y-2 ${insetBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10.5px] font-black uppercase tracking-wide ${isDark ? 'text-fuchsia-300' : 'text-fuchsia-600'}`}>Webhook / HMAC Secret</span>
                    <div className="flex items-center gap-2">
                      {api.webhookSecret && (
                        <>
                          <button type="button" onClick={() => setShowSecret(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-80 ${subText}`}>
                            {showSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{showSecret ? 'Hide' : 'Show'}</span>
                          </button>
                          <button type="button" onClick={() => copyText(api.webhookSecret, 'c_sec', 'Webhook Secret copied!')} className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                            isDark ? 'bg-fuchsia-500/15 text-fuchsia-300' : 'bg-fuchsia-50 text-fuchsia-600'
                          }`}>
                            {copiedId === 'c_sec' ? <Check size={12} /> : <Copy size={12} />}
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
              <div className={`p-4 rounded-[20px] border space-y-2 ${insetBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-[10.5px] font-black uppercase tracking-wide ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                    🔐 Secret Bot Login Key (32–64 Chars · Telegram Bot Only)
                  </span>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {api.portalSecretKey && (
                      <>
                        <button type="button" onClick={() => setShowPortalSecret(s => !s)} className={`text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-80 ${subText}`}>
                          {showPortalSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                          <span>{showPortalSecret ? 'Hide' : 'Show'}</span>
                        </button>
                        <button type="button" onClick={() => copyText(api.portalSecretKey, 'c_psec', 'Portal Secret Key copied!')} className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                          isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'
                        }`}>
                          {copiedId === 'c_psec' ? <Check size={12} /> : <Copy size={12} />}
                          <span>Copy</span>
                        </button>
                      </>
                    )}
                    <button type="button" disabled={busy} onClick={() => handleRotatePortalSecret(api)} className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-55 ${
                      isDark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-[#7C3AED]'
                    }`}>
                      {busy ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                      <span>{api.portalSecretKey ? 'Regenerate' : 'Generate Key'}</span>
                    </button>
                  </div>
                </div>
                <p className="font-mono text-xs break-all select-all">
                  {api.portalSecretKey ? (showPortalSecret ? api.portalSecretKey : (api.portalSecretMasked || '••••••••••••••••••••••••••••••••')) : 'Not generated yet — click Generate Key'}
                </p>
              </div>

              {/* Endpoint URLs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {endpoints.map((ep) => (
                  <div key={ep.id} className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[18px] border text-xs ${insetBg}`}>
                    <div className="min-w-0">
                      <p className={`text-[10px] font-black uppercase tracking-wide ${subText}`}>{ep.label}</p>
                      <p className="font-mono text-[11px] truncate mt-0.5">{ep.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(ep.url, ep.id, `${ep.label} URL copied!`)}
                      className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer transition ${
                        isDark
                          ? 'bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
                          : 'bg-violet-50 text-[#7C3AED] hover:bg-violet-100'
                      }`}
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
              <div className={`rounded-[28px] border p-5 sm:p-6 space-y-3.5 ${cardBg}`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                    isDark ? 'bg-amber-500/15 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200/80 text-amber-600'
                  }`}>
                    <ShieldCheck size={17} />
                  </div>
                  <h3 className={`text-sm font-black tracking-tight ${headingText}`}>
                    Secret Bot Login Devices &amp; Approvals ({details.portalSessions.length})
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {details.portalSessions.map((ps) => (
                    <div key={ps.id} className={`p-4 rounded-[20px] border flex flex-wrap items-center justify-between gap-3 text-xs ${insetBg}`}>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-black text-sm ${headingText}`}>{ps.telegramName}</span>
                          {ps.telegramUsername && <span className={`font-bold ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>@{ps.telegramUsername}</span>}
                          <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${
                            ps.status === 'approved'
                              ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                              : ps.status === 'rejected'
                                ? (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200')
                                : (isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200')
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
                            className="px-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] to-[#00C896] hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(5,150,105,0.5)] active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                          >
                            {busy ? <Loader2 size={12} className="animate-spin" /> : null}
                            <span>✓ Confirm</span>
                          </button>
                        )}
                        {ps.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRejectPortal(ps)}
                            className="px-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.45)] active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                          >
                            {busy ? <Loader2 size={12} className="animate-spin" /> : null}
                            <span>✕ Reject &amp; Rotate Key</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Full A-to-Z Tabbed History (All | Deposits | Withdrawals | Deposit Codes) */}
            <div className={`rounded-[28px] border p-5 sm:p-6 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                  }`}>
                    <Activity size={17} />
                  </div>
                  <h3 className={`text-sm font-black tracking-tight ${headingText}`}>
                    Full A-to-Z Activity &amp; History
                  </h3>
                </div>
                <div className={`inline-flex p-1 rounded-full border flex-wrap gap-0.5 ${insetBg}`}>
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
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-black transition-all cursor-pointer ${
                        historyTab === t.key
                          ? 'bg-gradient-to-r from-[#7C3AED] to-[#C026D3] text-white shadow-sm'
                          : `${subText} hover:opacity-100`
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div key={historyTab} className="tp-tab-in">
                {historyTab === 'codes' ? (
                  codes.length === 0 ? (
                    <p className={`text-xs py-10 text-center font-semibold ${subText}`}>No user deposit codes generated by this API yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {codes.map((c) => (
                        <div key={c.code} className={`p-3.5 rounded-[20px] border flex flex-wrap items-center justify-between gap-2 text-xs ${insetBg}`}>
                          <div className="flex items-center gap-3">
                            {c.asset === 'GRAM' ? <GramIcon size={26} /> : <UsdtIcon size={26} />}
                            <div>
                              <p className={`font-mono font-black text-sm ${headingText}`}>{c.code}</p>
                              <p className={`text-[11px] ${subText}`}>
                                User: <b>{c.externalUserId}</b> · Created: {formatDateTime(c.createdAt)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {c.creditedAmount > 0 && (
                              <span className="font-black tabular-nums text-emerald-500">+{c.creditedAmount} {c.asset}</span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                              c.status === 'used'
                                ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                                : (isDark ? 'bg-sky-500/15 text-sky-300 border-sky-500/30' : 'bg-sky-50 text-sky-700 border-sky-200')
                            }`}>
                              {c.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : visibleTxs.length === 0 ? (
                  <p className={`text-xs py-10 text-center font-semibold ${subText}`}>No transactions recorded in this tab yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {visibleTxs.map((tx) => (
                      <div key={tx.id} className={`p-3.5 rounded-[20px] border flex flex-wrap items-center justify-between gap-3 text-xs ${insetBg}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          {tx.asset === 'GRAM' ? <GramIcon size={28} /> : <UsdtIcon size={28} />}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                                tx.type === 'deposit'
                                  ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80')
                                  : (isDark ? 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25' : 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80')
                              }`}>
                                {tx.type === 'deposit' ? 'Auto-Deposit' : 'Auto-Withdraw'}
                              </span>
                              <span className={`font-black text-sm tabular-nums ${headingText}`}>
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
                            className={`px-3 py-1.5 rounded-full font-extrabold text-[11px] border flex items-center gap-1 shrink-0 transition ${
                              isDark
                                ? 'bg-violet-500/15 border-violet-500/25 text-violet-300 hover:bg-violet-500/25'
                                : 'bg-white border-violet-200/80 text-[#7C3AED] hover:bg-violet-50'
                            }`}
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
            </div>
          </>
        )}
      </div>
    );
  }

  // ==================== VIEW 1: CLEAN VERTICAL ROW-BY-ROW API LIST ====================
  return (
    <div className="space-y-5 tp-page-in">
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-2.5 rounded-full font-extrabold text-xs shadow-xl border flex items-center gap-2 tp-tab-in ${
          toast.type === 'err'
            ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white border-rose-300/50'
            : 'bg-gradient-to-r from-[#059669] to-[#00C896] text-white border-emerald-300/50'
        }`}>
          {toast.type === 'err' ? <AlertTriangle size={14} /> : <Check size={14} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Action Bar Pearl Pod */}
      <div className={`rounded-[28px] border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(147,51,234,0.55)] shrink-0">
            <KeyRound size={21} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                isDark
                  ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                  : 'bg-violet-50 text-[#7C3AED] border-violet-200/80'
              }`}>
                UNLIMITED MULTI-BOT APIS
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {apis.length} Total Keys
              </span>
            </div>
            <p className={`text-xs mt-1.5 font-medium ${subText}`}>
              Click any API row below to open its full dedicated page with credentials, live GRAM/USDT wallets, API hits &amp; complete history.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => loadList()}
            className={`px-4 py-2.5 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
              isDark
                ? 'bg-[#171530] border-violet-500/25 text-violet-100 hover:bg-violet-500/20'
                : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50/70 shadow-xs'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-violet-500' : 'text-violet-500'} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-full text-xs font-black text-white bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 shadow-[0_12px_26px_-8px_rgba(147,51,234,0.55)] active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
              <Plus size={13} />
            </span>
            <span>Create New API Key</span>
          </button>
        </div>
      </div>

      {/* PENDING PORTAL LOGIN APPROVALS BANNER */}
      {portalRequests.filter(r => r.status === 'pending').length > 0 && (
        <div className={`rounded-[28px] border-2 p-5 space-y-3.5 backdrop-blur-md ${
          isDark
            ? 'bg-amber-500/10 border-amber-500/40 shadow-[0_14px_34px_-14px_rgba(245,158,11,0.25)]'
            : 'bg-amber-50/90 border-amber-300/80 shadow-[0_14px_34px_-14px_rgba(245,158,11,0.2)]'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
              isDark ? 'bg-amber-500/20 border-amber-400/30 text-amber-300' : 'bg-white border-amber-200 text-amber-600'
            }`}>
              <AlertTriangle size={17} />
            </div>
            <h3 className={`text-sm font-black ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
              Pending Secret Bot Login Approvals ({portalRequests.filter(r => r.status === 'pending').length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {portalRequests.filter(r => r.status === 'pending').map((pr) => (
              <div key={pr.id} className={`p-4 rounded-[20px] border flex flex-wrap items-center justify-between gap-3 text-xs ${cardBg}`}>
                <div className="space-y-0.5 min-w-0">
                  <p className={`font-black text-sm ${headingText}`}>
                    {pr.apiName} — <span className={isDark ? 'text-violet-300' : 'text-[#7C3AED]'}>{pr.telegramName}</span> {pr.telegramUsername ? `(@${pr.telegramUsername})` : `(ID ${pr.telegramUserId})`}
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
                    className="px-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] to-[#00C896] hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(5,150,105,0.5)] active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : null}
                    <span>✓ Confirm</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRejectPortal(pr)}
                    className="px-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.45)] active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : null}
                    <span>✕ Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SEARCH BAR + HIGHEST VAULT BALANCE SORTING */}
      {!loading && apis.length > 0 && (
        <div className={`rounded-[22px] border px-4 py-2.5 flex items-center gap-3 ${cardBg}`}>
          <Search size={16} className="text-violet-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Merchant Name or Merchant ID (e.g. Smm panel, api_...)..."
            className={`w-full bg-transparent text-xs font-bold outline-none ${headingText} placeholder:opacity-55`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 rounded-full hover:bg-violet-500/15 text-slate-400 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border shrink-0 whitespace-nowrap ${insetBg} ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
            Top Balance First
          </span>
        </div>
      )}

      {/* Vertical Scrollable Row-by-Row API List (Sorted by Highest Vault Balance First!) */}
      {loading ? (
        <div className={`rounded-[28px] border p-14 text-center ${cardBg}`}>
          <Loader2 size={26} className="animate-spin mx-auto text-violet-500 mb-2.5" />
          <p className={`text-xs font-bold ${subText}`}>Loading API Keys...</p>
        </div>
      ) : apis.length === 0 ? (
        <div className={`rounded-[28px] border p-14 text-center space-y-3.5 ${cardBg}`}>
          <div className={`w-14 h-14 rounded-[20px] mx-auto border flex items-center justify-center ${
            isDark ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-violet-600'
          }`}>
            <KeyRound size={26} />
          </div>
          <h3 className={`text-base font-black ${headingText}`}>No Merchant API Keys Yet</h3>
          <p className={`text-xs max-w-md mx-auto ${subText}`}>
            Create unlimited isolated API keys with dedicated GRAM &amp; USDT BEP20 wallets.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-6 py-2.5 rounded-full text-xs font-black text-white bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 shadow-[0_12px_26px_-8px_rgba(147,51,234,0.55)] active:scale-[0.98] transition-all cursor-pointer"
          >
            + Create First API Key
          </button>
        </div>
      ) : (() => {
        const q = searchQuery.trim().toLowerCase();
        const sortedFiltered = [...apis]
          .sort((a, b) => {
            const valA = Number(a.balanceUsdt || 0) + Number(a.balanceGram || 0) * 1.1;
            const valB = Number(b.balanceUsdt || 0) + Number(b.balanceGram || 0) * 1.1;
            if (valB !== valA) return valB - valA;
            return Number(b.totalHits || 0) - Number(a.totalHits || 0);
          })
          .filter((api) => {
            if (!q) return true;
            return (
              String(api.name || '').toLowerCase().includes(q) ||
              String(api.apiId || '').toLowerCase().includes(q) ||
              String(api.keyMasked || '').toLowerCase().includes(q)
            );
          });

        if (sortedFiltered.length === 0) {
          return (
            <div className={`rounded-[28px] border p-10 text-center ${cardBg}`}>
              <p className={`text-xs font-bold ${subText}`}>No merchant matched "{searchQuery}".</p>
            </div>
          );
        }

        return (
        <div className={`rounded-[28px] border overflow-hidden divide-y ${
          isDark
            ? 'bg-[#111022]/95 border-violet-500/20 divide-violet-500/15 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md'
            : 'bg-white/95 border-violet-200/70 divide-violet-100/90 shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] backdrop-blur-md'
        }`}>
          {sortedFiltered.map((api, idx) => (
            <button
              key={api.apiId}
              type="button"
              onClick={() => setSelectedApiId(api.apiId)}
              className={`w-full px-5 py-4 flex flex-wrap md:flex-nowrap items-center justify-between gap-4 text-left transition-all cursor-pointer group ${
                isDark ? 'hover:bg-violet-500/10' : 'hover:bg-[#FAF8FF]'
              }`}
            >
              {/* Left: Serial # + Name + Status + ID & Masked Key + Expiry */}
              <div className="flex items-center gap-3.5 min-w-[210px] flex-1">
                <div className="relative w-11 h-11 rounded-[16px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(147,51,234,0.5)]">
                  <span className="text-xs font-black">#{idx + 1}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-sm font-black truncate ${headingText}`}>{api.name}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase border inline-flex items-center gap-1 ${statusPill(api.status)}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDot(api.status)}`} />
                      {api.status}
                    </span>
                  </div>
                  <div className={`flex items-center gap-2 text-[11px] mt-0.5 flex-wrap ${subText}`}>
                    <span className="font-mono font-bold text-violet-500">{api.apiId}</span>
                    <span>·</span>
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
                <div className="flex items-center gap-2 min-w-[110px]">
                  <GramIcon size={22} />
                  <div>
                    <p className={`text-xs font-black tabular-nums leading-tight ${headingText}`}>{Number(api.balanceGram || 0).toFixed(2)} GRAM</p>
                    <p className={`text-[10px] font-semibold ${subText}`}>Isolated</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-[100px]">
                  <UsdtIcon size={22} />
                  <div>
                    <p className={`text-xs font-black tabular-nums leading-tight ${headingText}`}>${Number(api.balanceUsdt || 0).toFixed(2)}</p>
                    <p className={`text-[10px] font-semibold ${subText}`}>BEP20</p>
                  </div>
                </div>

                <div className={`px-3 py-1.5 rounded-full border text-[11px] font-extrabold flex items-center gap-3 ${insetBg}`}>
                  <span className={`inline-flex items-center gap-1 tabular-nums ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                    <Zap size={12} /> {api.totalHits || 0} Hits
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-emerald-500">
                    <CheckCircle2 size={12} /> {api.totalSuccessDeposits || 0} Dep
                  </span>
                </div>
              </div>

              {/* Right: Open Chevron Pill */}
              <div className={`px-3 py-1.5 rounded-full border text-xs font-black flex items-center gap-1 shrink-0 transition-all group-hover:translate-x-0.5 ${
                isDark
                  ? 'bg-violet-500/12 border-violet-500/25 text-violet-300 group-hover:bg-violet-500/25'
                  : 'bg-violet-50/80 border-violet-200/80 text-[#7C3AED] group-hover:bg-violet-100'
              }`}>
                <span>Open</span>
                <ChevronRight size={15} />
              </div>
            </button>
          ))}
        </div>
        );
      })()}

      {/* CREATE NEW API MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#0B081A]/65 backdrop-blur-md flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className={`w-full max-w-md rounded-[28px] border p-6 space-y-4 tp-modal-in ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-[15px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(147,51,234,0.5)]">
                  <KeyRound size={17} />
                </div>
                <h3 className={`text-lg font-black tracking-tight ${headingText}`}>
                  Create New Bot API Key
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={`w-8 h-8 rounded-full border flex items-center justify-center transition cursor-pointer ${
                  isDark
                    ? 'bg-[#171530] border-violet-500/25 text-slate-300 hover:text-white'
                    : 'bg-[#FAF9FF] border-violet-200/80 text-[#5B587E] hover:text-[#1E1B4B]'
                }`}
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-violet-200/85' : 'text-[#3B366B]'}`}>API / Bot Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. TrustPay Partner Bot"
                className={`w-full px-3.5 py-2.5 rounded-2xl text-sm font-semibold border outline-none transition ${inputBg}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-violet-200/85' : 'text-[#3B366B]'}`}>Expiry Duration / Validity</label>
              <div className="grid grid-cols-2 gap-2.5">
                {EXPIRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setNewExpiry(opt.key)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.98] cursor-pointer ${
                      newExpiry === opt.key
                        ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] border-transparent text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.5)]'
                        : isDark
                          ? 'bg-[#0B0A18]/80 border-violet-500/15 text-slate-300 hover:border-violet-400/40'
                          : 'bg-[#FAF9FF] border-violet-200/75 text-[#1E1B4B] hover:border-violet-300'
                    }`}
                  >
                    <p className="text-xs font-black">{opt.label}</p>
                    <p className={`text-[10px] font-semibold mt-0.5 ${newExpiry === opt.key ? 'text-violet-100' : 'opacity-70'}`}>{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${isDark ? 'text-violet-200/85' : 'text-[#3B366B]'}`}>Max GRAM / Withdraw</label>
                <input
                  type="number"
                  value={newMaxGram}
                  onChange={(e) => setNewMaxGram(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-black tabular-nums border outline-none transition ${inputBg}`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${isDark ? 'text-violet-200/85' : 'text-[#3B366B]'}`}>Max USDT / Withdraw</label>
                <input
                  type="number"
                  value={newMaxUsdt}
                  onChange={(e) => setNewMaxUsdt(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-black tabular-nums border outline-none transition ${inputBg}`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 px-5 rounded-full text-xs font-black text-white bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 shadow-[0_12px_26px_-8px_rgba(147,51,234,0.55)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              <span>{busy ? 'Generating Isolated Wallets & Key...' : 'Generate API Key & Isolated Wallets'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
