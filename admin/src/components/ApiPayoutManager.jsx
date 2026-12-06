import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, KeyRound, Fuel, Copy, Check, RefreshCw, Power,
  ArrowLeft, Lock, AlertTriangle, ExternalLink, RotateCcw,
  CheckCircle2, XCircle, Clock, Layers, BookOpen, Activity,
  Zap, Send, X, ChevronRight, Sparkles
} from 'lucide-react';
import { NetworkLogo, AssetLogo } from './TreasuryDepositPage';

function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  const styles = {
    paid: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    queued: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    processing: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    held_duplicate: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    awaiting_funds: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    rejected: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    failed: 'bg-rose-500/15 text-rose-400 border-rose-500/30'
  };
  const labels = {
    paid: 'Paid On-Chain',
    queued: 'Queued (#1 Priority)',
    processing: 'Sending...',
    held_duplicate: 'Held (Duplicate Addr)',
    awaiting_funds: 'Awaiting Vault Funds',
    rejected: 'Rejected',
    failed: 'Failed'
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[s] || 'bg-slate-500/15 text-slate-300 border-slate-500/30'}`}>
      {labels[s] || status}
    </span>
  );
}

/**
 * Beautiful Popup Modal opened when clicking the top "API" button in TrustPay's Wallet Section.
 * Lists all supported USDT networks + GRAM with gas coin labels and live vault status.
 */
export function ApiNetworkSelectorModal({ isOpen, onClose, apiBase, isDark = true }) {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetch(`${apiBase}/api/admin/payout-api/catalog`)
      .then(r => r.json())
      .then(d => { if (d?.success) setCatalog(d.catalog || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen, apiBase]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={e => e.stopPropagation()}
        className={`w-full max-w-xl rounded-[28px] border shadow-2xl overflow-hidden ${
          isDark
            ? 'bg-[#0C101B] border-white/10 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-600/20 via-purple-600/15 to-cyan-500/15">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">TrustPay Zero-Trust Payout API</h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Select USDT Network or GRAM to open isolated API Management
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 max-h-[70vh] overflow-y-auto space-y-2">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
              <RefreshCw size={20} className="animate-spin text-indigo-400" />
              <span>Loading Zero-Trust API Networks...</span>
            </div>
          ) : (
            catalog.map((item) => (
              <button
                key={item.vaultKey}
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/api-management?vault=${encodeURIComponent(item.vaultKey)}`);
                }}
                className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition active:scale-[0.99] cursor-pointer ${
                  isDark
                    ? 'bg-[#121726] hover:bg-[#171E33] border-white/[0.08] hover:border-indigo-500/45'
                    : 'bg-slate-50 hover:bg-indigo-50/70 border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <AssetLogo asset={item.asset} size={38} />
                    <div className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-[#121726]">
                      <NetworkLogo networkId={item.network} size={18} />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black truncate">{item.label}</span>
                      {item.recommended && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[9.5px] font-black text-emerald-400 uppercase">
                          QIRO PAY Default
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Fuel size={11} className="text-amber-400" />
                        Gas: <b className="text-slate-200">{item.gasSymbol}</b> ({item.estGasPerTx})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.initialized ? (
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                      item.enabled
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}>
                      {item.enabled ? 'API ON' : 'API OFF'}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/[0.06] text-slate-400 border border-white/10">
                      Setup
                    </span>
                  )}
                  <ChevronRight size={16} className="text-slate-500" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Dedicated TrustPay Zero-Trust Auto-Payout API Management Page (/api-management)
 */
export default function ApiPayoutManager({ useThemeHook, apiBase }) {
  const themeObj = useThemeHook ? useThemeHook() : { theme: 'dark' };
  const isDark = themeObj.isDark !== undefined ? themeObj.isDark : themeObj.theme !== 'light';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const vaultKey = (searchParams.get('vault') || 'USDT_BEP20').toUpperCase();

  const [catalog, setCatalog] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('queue'); // queue | guide | logs
  const [toast, setToast] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  // Revealed once upon vault creation / key rotation
  const [revealedCreds, setRevealedCreds] = useState(null);

  // Editable config state
  const [cfgForm, setCfgForm] = useState({
    maxPerTx: '25',
    dailyLimit: '500',
    webhookUrl: 'https://qiro-pay.onrender.com/api/webhooks/trustpay-payout'
  });

  // Emergency Sweep Modal & Bot Token Approval Modal
  const [sweepModal, setSweepModal] = useState(false);
  const [sweepDest, setSweepDest] = useState('');
  const [sweepAmt, setSweepAmt] = useState('');
  const [approveBotModal, setApproveBotModal] = useState(null); // reqDoc | null
  const [approveBotToken, setApproveBotToken] = useState('');

  const notify = (msg, type = 'ok') => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(p => (p && Date.now() - p.id >= 3200 ? null : p)), 3400);
  };

  const copyVal = (val, id, label = 'Copied!') => {
    if (!val) return;
    navigator.clipboard.writeText(String(val));
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2000);
    notify(label);
  };

  const loadVault = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [catRes, vRes] = await Promise.all([
        fetch(`${apiBase}/api/admin/payout-api/catalog`).then(r => r.json()),
        fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}`).then(r => r.json())
      ]);
      if (catRes?.success) setCatalog(catRes.catalog || []);
      if (vRes?.success) {
        setData(vRes);
        if (vRes.vault) {
          setCfgForm({
            maxPerTx: String(vRes.vault.maxPerTx ?? 25),
            dailyLimit: String(vRes.vault.dailyLimit ?? 500),
            webhookUrl: vRes.vault.webhookUrl || 'https://qiro-pay.onrender.com/api/webhooks/trustpay-payout'
          });
        }
      }
    } catch (e) {
      notify(e.message || 'Failed to load API vault', 'err');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBase, vaultKey]);

  useEffect(() => {
    setRevealedCreds(null);
    loadVault(false);
  }, [loadVault]);

  // Auto-refresh live queue every 12s
  useEffect(() => {
    const t = setInterval(() => loadVault(true), 12000);
    return () => clearInterval(t);
  }, [loadVault]);

  const handleInitVault = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Initialization failed');
      setRevealedCreds(res.revealedCredentials);
      notify('Zero-Trust API Vault & 20-char TP Secret Key created!');
      await loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRotateKey = async () => {
    if (!window.confirm('Rotate Secret API Key? Your old TP... key will stop working immediately!')) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}/rotate-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Rotate failed');
      setRevealedCreds(res.revealedCredentials);
      notify('New 20-char TP Secret Key & HMAC Secret generated!');
      await loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePatch = async (patch, successMsg = 'Updated live!') => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Update failed');
      notify(successMsg);
      await loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async (payoutId) => {
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/payout/${encodeURIComponent(payoutId)}/release`, {
        method: 'POST'
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error);
      notify('Released to calm FIFO payout queue!');
      loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    }
  };

  const handleReject = async (payoutId) => {
    const reason = window.prompt('Rejection reason (user will be refunded in calling bot):', 'Duplicate or suspicious payout request');
    if (reason === null) return;
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/payout/${encodeURIComponent(payoutId)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error);
      notify('Payout rejected & webhook sent to bot for refund!');
      loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    }
  };

  const handleSweep = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}/sweep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: sweepDest.trim(), amount: Number(sweepAmt) })
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Sweep failed');
      setSweepModal(false);
      setSweepAmt('');
      notify(`Swept successfully! Tx: ${String(res.txHash || '').slice(0, 14)}...`);
      loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveBotSubmit = async (e) => {
    e.preventDefault();
    if (!approveBotModal || !approveBotToken.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/bot-request/${encodeURIComponent(approveBotModal.id)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: approveBotToken.trim() })
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Bot token binding failed');
      setApproveBotModal(null);
      setApproveBotToken('');
      notify(`Approved & cryptographically locked to @${res.boundBot?.username || 'bot'}!`);
      await loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectBotReq = async (reqId) => {
    if (!window.confirm('Reject this bot connection request?')) return;
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/bot-request/${encodeURIComponent(reqId)}/reject`, {
        method: 'POST'
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error);
      notify('Bot connection request rejected.');
      loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    }
  };

  const handleRevokeBoundBot = async () => {
    if (!window.confirm('Revoke & unbind this bot immediately? All payout calls from it will be blocked!')) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}/revoke-bot`, {
        method: 'POST'
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error);
      notify('Bound bot revoked immediately!');
      loadVault(true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const catalogItem = data?.catalog;
  const vault = data?.vault;
  const balances = data?.balances;
  const queue = data?.queue || [];
  const logs = data?.logs || [];
  const botRequests = data?.botRequests || [];
  const pendingBotCount = botRequests.filter(r => r.status === 'pending').length;
  const heldCount = queue.filter(q => q.status === 'held_duplicate' || q.status === 'awaiting_funds').length;
  const endpointUrl = `${(apiBase || 'https://trustpay-bot.com').replace(/\/+$/, '')}/api/v1/payout/send`;

  const cardCls = isDark
    ? 'bg-[#101524] border-white/[0.08] text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-[150] max-w-md">
          <div className={`px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl text-xs font-bold flex items-center gap-2 ${
            toast.type === 'err'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-300'
          }`}>
            {toast.type === 'err' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      {/* TOP HEADER BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/bot-wallet')}
            className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
              isDark ? 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-indigo-400">
              <ShieldCheck size={13} /> Zero-Trust International Auto-Payout API
            </div>
            <h1 className={`text-2xl font-black tracking-tight flex items-center gap-2.5 mt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {catalogItem && <AssetLogo asset={catalogItem.asset} size={28} />}
              <span>{catalogItem ? catalogItem.label : vaultKey}</span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Network Switcher */}
          <select
            value={vaultKey}
            onChange={(e) => setSearchParams({ vault: e.target.value })}
            className={`h-10 px-3.5 rounded-xl border text-xs font-bold outline-none cursor-pointer ${
              isDark ? 'bg-[#101524] border-white/15 text-white' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            {catalog.map(c => (
              <option key={c.vaultKey} value={c.vaultKey}>
                {c.label} {c.enabled ? '● ON' : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadVault(false)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 ${
              isDark ? 'bg-white/[0.05] border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin text-indigo-400' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className={`rounded-3xl border p-12 text-center ${cardCls}`}>
          <RefreshCw size={24} className="animate-spin mx-auto text-indigo-400 mb-2" />
          <p className="text-xs font-semibold text-slate-400">Loading Zero-Trust API Vault...</p>
        </div>
      ) : !data?.initialized ? (
        /* INITIALIZATION SCREEN */
        <div className={`rounded-3xl border p-8 max-w-2xl mx-auto text-center space-y-5 ${cardCls}`}>
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-xl shadow-indigo-600/30">
            <Lock size={28} />
          </div>
          <div>
            <h2 className="text-xl font-black">Initialize Isolated {catalogItem?.label} API Vault</h2>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed max-w-lg mx-auto">
              Zero-Trust Isolation: This creates a brand-new dedicated API hot wallet (AES-256-GCM encrypted at rest, completely isolated from your main TrustPay Treasury) and generates an exact <b>20-character Secret API Key starting with TP</b> + HMAC-SHA256 Signing Secret.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-left max-w-lg mx-auto">
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/[0.07]">
              <span className="text-[10px] font-bold uppercase text-indigo-400">Required Payout Asset</span>
              <p className="text-sm font-black mt-0.5">{catalogItem?.asset} ({catalogItem?.shortLabel})</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/[0.07]">
              <span className="text-[10px] font-bold uppercase text-amber-400">Required Gas Fee Coin</span>
              <p className="text-sm font-black mt-0.5">{catalogItem?.gasSymbol} · {catalogItem?.estGasPerTx}/tx</p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleInitVault}
            className="h-12 px-7 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-sm shadow-xl shadow-indigo-600/30 active:scale-95 transition cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
          >
            <KeyRound size={16} />
            <span>{busy ? 'Generating AES-256 Vault & TP Key...' : 'Create Zero-Trust API Vault & Secret Key'}</span>
          </button>
        </div>
      ) : (
        /* FULL API MANAGEMENT CONSOLE */
        <div className="space-y-6">
          {/* ONE-TIME REVEALED SECRET API KEY & HMAC SECRET BANNER */}
          {revealedCreds && (
            <div className="rounded-3xl bg-gradient-to-br from-emerald-950/90 to-slate-950 border-2 border-emerald-500/50 p-5 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <KeyRound size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-emerald-300">
                      Save Your Secret API Credentials Now (Shown Once Only!)
                    </h3>
                    <p className="text-[11.5px] text-emerald-100/75 mt-0.5">
                      For Zero-Trust security, your 20-character Secret API Key is stored strictly as a one-way SHA-256 hash on our server. Copy both values into QIRO PAY Admin Panel now.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealedCreds(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-black/50 border border-emerald-500/30">
                  <span className="text-[10px] font-black uppercase text-emerald-400">Secret API Key (20 Chars · Starts with TP)</span>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <code className="text-sm font-black font-mono text-white tracking-wider break-all">
                      {revealedCreds.apiKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyVal(revealedCreds.apiKey, 'rawKey', '20-char TP Secret Key copied!')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black shrink-0 cursor-pointer"
                    >
                      {copiedId === 'rawKey' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/50 border border-cyan-500/30">
                  <span className="text-[10px] font-black uppercase text-cyan-400">HMAC-SHA256 Signing Secret</span>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <code className="text-[11px] font-mono text-cyan-200 truncate">
                      {revealedCreds.hmacSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyVal(revealedCreds.hmacSecret, 'rawHmac', 'HMAC Signing Secret copied!')}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 text-xs font-black shrink-0 cursor-pointer"
                    >
                      {copiedId === 'rawHmac' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TOP ROW: MASTER ON/OFF + VAULT DEPOSIT & GAS BALANCES */}
          <div className="grid lg:grid-cols-3 gap-4">
            {/* CARD 1: MASTER API KILL-SWITCH & SECRET KEY */}
            <div className={`rounded-3xl border p-5 space-y-4 ${cardCls}`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">API Master Switch</span>
                  <p className={`text-lg font-black mt-0.5 ${vault.enabled ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {vault.enabled ? 'ACTIVE (LIVE)' : 'SWITCHED OFF'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdatePatch({ enabled: !vault.enabled }, `API ${!vault.enabled ? 'ENABLED' : 'PAUSED'}!`)}
                  className={`h-11 px-4 rounded-2xl font-black text-xs flex items-center gap-2 transition active:scale-95 cursor-pointer ${
                    vault.enabled
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                      : 'bg-slate-700 text-white hover:bg-slate-600'
                  }`}
                >
                  <Power size={15} />
                  <span>{vault.enabled ? 'API ON' : 'API OFF'}</span>
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/[0.07] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Secret API Key (SHA-256 Hashed)</span>
                  <span className="text-[10px] font-mono text-indigo-400">20 Chars · TP</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono font-bold text-slate-200">{vault.apiKeyMasked}</code>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRotateKey}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-indigo-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={11} /> Rotate Key
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-center">
                <div className="p-2.5 rounded-2xl bg-black/25 border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">Total Paid</span>
                  <span className="text-sm font-black font-mono text-emerald-400">
                    {Number(vault.totalPaidAmount || 0).toFixed(2)} {catalogItem?.asset}
                  </span>
                </div>
                <div className="p-2.5 rounded-2xl bg-black/25 border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">Today Used</span>
                  <span className="text-sm font-black font-mono text-white">
                    {Number(vault.dailyUsed || 0).toFixed(2)} / {vault.dailyLimit}
                  </span>
                </div>
              </div>

              {/* CRYPTOGRAPHIC BOUND BOT TOKEN STATUS */}
              <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                vault.boundBotApproved
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-amber-500/10 border-amber-500/30'
              }`}>
                <div className="min-w-0">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 block">
                    Authorized Bot Lock
                  </span>
                  {vault.boundBotApproved ? (
                    <p className="text-xs font-black text-emerald-300 truncate mt-0.5">
                      🔒 @{vault.boundBotUsername || vault.boundBotName} (ID {vault.boundBotId})
                    </p>
                  ) : (
                    <p className="text-xs font-bold text-amber-300 mt-0.5">
                      No Bot Bound — Waiting for Request
                    </p>
                  )}
                </div>
                {vault.boundBotApproved ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRevokeBoundBot}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10.5px] font-bold shrink-0 cursor-pointer"
                  >
                    Revoke
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('bots')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10.5px] font-black shrink-0 cursor-pointer"
                  >
                    Requests ({pendingBotCount})
                  </button>
                )}
              </div>
            </div>

            {/* CARD 2: ISOLATED API WALLET DEPOSIT (CRYPTO + GAS FEE!) */}
            <div className={`lg:col-span-2 rounded-3xl border p-5 space-y-4 ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-400">
                    Isolated API Vault Wallet (Deposit Crypto + Gas Here)
                  </span>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Send <b>{catalogItem?.asset}</b> AND gas fee coin (<b>{catalogItem?.gasSymbol}</b>) to this exact {catalogItem?.shortLabel} address.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSweepModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  Sweep / Withdraw Vault
                </button>
              </div>

              {/* LIVE BALANCES: CRYPTO + GAS */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/12 to-teal-500/5 border border-emerald-500/25 flex items-center justify-between">
                  <div>
                    <span className="text-[10.5px] font-bold text-emerald-300 uppercase">Payout Balance ({catalogItem?.asset})</span>
                    <p className="text-2xl font-black font-mono text-white mt-1">
                      {balances?.cryptoFormatted || '0.0000'}
                    </p>
                    <span className="text-[10.5px] text-slate-400">Network: {catalogItem?.shortLabel}</span>
                  </div>
                  <AssetLogo asset={catalogItem?.asset} size={42} />
                </div>

                <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                  balances?.gasReady
                    ? 'bg-gradient-to-br from-cyan-500/12 to-blue-500/5 border-cyan-500/25'
                    : 'bg-gradient-to-br from-amber-500/15 to-rose-500/5 border-amber-500/35'
                }`}>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Fuel size={12} className="text-amber-400" />
                      <span className="text-[10.5px] font-bold text-amber-300 uppercase">Gas Fee ({catalogItem?.gasSymbol})</span>
                    </div>
                    <p className="text-2xl font-black font-mono text-white mt-1">
                      {balances?.gasFormatted || '0.0000'}
                    </p>
                    <span className="text-[10.5px] text-slate-300">
                      Est: {catalogItem?.estGasPerTx}/tx · Deposit {catalogItem?.recommendedGasDeposit}
                    </span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                    balances?.gasReady ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {balances?.gasReady ? 'GAS READY' : 'DEPOSIT GAS'}
                  </span>
                </div>
              </div>

              {/* DEPOSIT ADDRESS BOX */}
              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Vault Deposit Address ({catalogItem?.shortLabel} — Both {catalogItem?.asset} & {catalogItem?.gasSymbol})
                  </span>
                  <code className="text-xs sm:text-[13px] font-mono font-bold text-cyan-300 break-all mt-0.5 block">
                    {vault.walletAddress}
                  </code>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyVal(vault.walletAddress, 'vaultAddr', 'API Vault Deposit Address copied!')}
                    className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'vaultAddr' ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedId === 'vaultAddr' ? 'Copied' : 'Copy Address'}</span>
                  </button>
                  <a
                    href={`${catalogItem?.explorerAddr}${vault.walletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 w-9 rounded-xl bg-white/[0.07] hover:bg-white/15 flex items-center justify-center text-slate-300"
                    title="View on Explorer"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* ZERO-TRUST SECURITY RULES & LIMITS */}
          <div className={`rounded-3xl border p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-black flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-400" />
                Zero-Trust Firewall Rules & Fairness Controls
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vault.duplicateHoldEnabled}
                    onChange={(e) => handleUpdatePatch({ duplicateHoldEnabled: e.target.checked }, 'Duplicate-Address Hold updated!')}
                    className="accent-emerald-500 w-4 h-4"
                  />
                  <span>Hold Duplicate Address (First-Time Users First)</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vault.autoProcessEnabled}
                    onChange={(e) => handleUpdatePatch({ autoProcessEnabled: e.target.checked }, 'Calm Serialized Queue updated!')}
                    className="accent-indigo-500 w-4 h-4"
                  />
                  <span>Calm 1-by-1 Serialized Queue</span>
                </label>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdatePatch({
                  maxPerTx: Number(cfgForm.maxPerTx),
                  dailyLimit: Number(cfgForm.dailyLimit),
                  webhookUrl: cfgForm.webhookUrl
                }, 'Zero-Trust limits & webhook saved!');
              }}
              className="grid md:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Max Per-Tx ({catalogItem?.asset})</label>
                <input
                  type="number"
                  step="0.5"
                  value={cfgForm.maxPerTx}
                  onChange={(e) => setCfgForm(p => ({ ...p, maxPerTx: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-black/30 border border-white/10 text-xs font-mono font-bold text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Daily Cap ({catalogItem?.asset})</label>
                <input
                  type="number"
                  step="1"
                  value={cfgForm.dailyLimit}
                  onChange={(e) => setCfgForm(p => ({ ...p, dailyLimit: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-black/30 border border-white/10 text-xs font-mono font-bold text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Bot Callback Webhook URL</label>
                <input
                  type="url"
                  value={cfgForm.webhookUrl}
                  onChange={(e) => setCfgForm(p => ({ ...p, webhookUrl: e.target.value }))}
                  placeholder="https://qiro-pay.onrender.com/api/webhooks/trustpay-payout"
                  className="w-full h-10 px-3 rounded-xl bg-black/30 border border-white/10 text-xs font-mono text-white outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black active:scale-95 transition cursor-pointer"
              >
                Save Security Rules
              </button>
            </form>
          </div>

          {/* BOTTOM TABS: BOT REQUESTS | LIVE QUEUE & HOLDS | SETUP GUIDE | SECURITY LOGS */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { id: 'bots', label: `Bot Requests (${botRequests.length})`, badge: pendingBotCount, badgeLabel: 'Pending', icon: ShieldCheck },
                { id: 'queue', label: `Payout Queue & Holds (${queue.length})`, badge: heldCount, badgeLabel: 'Held', icon: Layers },
                { id: 'guide', label: 'Env-Var Setup Guide', icon: BookOpen },
                { id: 'logs', label: `Audit Logs (${logs.length})`, icon: Activity }
              ].map(t => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`h-10 px-4 rounded-2xl text-xs font-bold flex items-center gap-2 border transition cursor-pointer ${
                      tab === t.id
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/25'
                        : isDark
                          ? 'bg-[#101524] border-white/[0.08] text-slate-400 hover:text-white'
                          : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{t.label}</span>
                    {t.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                        {t.badge} {t.badgeLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB 0: INCOMING BOT CONNECTION REQUESTS (ACCEPT & BIND BOT_TOKEN) */}
            {tab === 'bots' && (
              <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                {botRequests.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <ShieldCheck size={28} className="mx-auto text-indigo-400 opacity-70" />
                    <p className="text-xs font-bold text-slate-300">No Bot Connection Requests Yet</p>
                    <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                      When a bot owner adds your 20-char TP Key & HMAC Secret into their server Environment Variables and clicks &ldquo;Check API Status&rdquo;, their request appears here for you to Accept & bind their official BOT_TOKEN.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {botRequests.map(req => (
                      <div key={req.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-white">{req.botName}</span>
                            {req.botUsername && (
                              <span className="text-xs font-mono text-indigo-300">@{req.botUsername}</span>
                            )}
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                              req.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                : req.status === 'rejected'
                                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            }`}>
                              {req.status}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-400 truncate">
                            Webhook: {req.webhookUrl || 'N/A'} · IP: {req.requestIp || 'N/A'}
                          </p>
                          <p className="text-[10.5px] font-mono text-slate-500">
                            Token Hash: {req.botTokenHash ? `${req.botTokenHash.slice(0, 18)}...` : 'Pending'} · {new Date(req.createdAt).toLocaleString()}
                          </p>
                        </div>

                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setApproveBotToken('');
                                setApproveBotModal(req);
                              }}
                              className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer active:scale-95 flex items-center gap-1.5"
                            >
                              <Lock size={13} />
                              <span>Accept & Bind BOT_TOKEN</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectBotReq(req.id)}
                              className="h-9 px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer active:scale-95"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: LIVE PAYOUT QUEUE & DUPLICATE HOLD REVIEW */}
            {tab === 'queue' && (
              <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                {queue.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No API payout requests yet for {catalogItem?.label}. Connect QIRO PAY or any bot using the Setup Instructions tab.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {queue.map(item => (
                      <div key={item.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black font-mono text-emerald-400">
                              {Number(item.amount).toFixed(4)} {item.asset}
                            </span>
                            <StatusBadge status={item.status} />
                            <span className="text-[10.5px] font-bold text-slate-400">
                              {item.sourceBot} · User #{item.externalUserId || 'N/A'}
                            </span>
                            {item.priority === 1 && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9.5px] font-black">
                                FIRST-TIME PRIORITY
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-slate-300 break-all">{item.address}</p>
                          {item.holdReason && (
                            <p className="text-[11px] text-amber-300 font-medium">{item.holdReason}</p>
                          )}
                          <div className="flex items-center gap-3 text-[10.5px] text-slate-500 font-mono">
                            <span>ID: {item.id}</span>
                            {item.txHash && (
                              <a
                                href={item.explorerUrl || `${catalogItem?.explorerTx}${item.txHash}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-indigo-400 hover:underline inline-flex items-center gap-1"
                              >
                                Tx: {item.txHash.slice(0, 14)}... <ExternalLink size={10} />
                              </a>
                            )}
                          </div>
                        </div>

                        {(item.status === 'held_duplicate' || item.status === 'awaiting_funds' || item.status === 'failed') && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRelease(item.id)}
                              className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer active:scale-95"
                            >
                              Release & Pay
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(item.id)}
                              className="h-9 px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer active:scale-95"
                            >
                              Reject & Refund
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: COMPLETE SETUP INSTRUCTIONS (QIRO PAY & EXTERNAL BOTS) */}
            {tab === 'guide' && (
              <div className={`rounded-3xl border p-6 space-y-5 ${cardCls}`}>
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <Sparkles size={16} className="text-indigo-400" />
                    How to Connect QIRO PAY or Any Telegram Bot to TrustPay Auto-Payout API
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Follow these 4 Zero-Trust steps for 100% secure, international-grade automated payouts.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-1.5">
                    <span className="text-[10px] font-black text-emerald-400 uppercase">Step 1 · Fund Isolated Vault</span>
                    <p className="text-slate-300 leading-relaxed">
                      Deposit <b>{catalogItem?.asset}</b> AND gas fee coin (<b>{catalogItem?.gasSymbol}</b>, recommended {catalogItem?.recommendedGasDeposit}) into your isolated API Vault address above. Never deposit more than your daily budget.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-1.5">
                    <span className="text-[10px] font-black text-indigo-400 uppercase">Step 2 · Set Server Environment Variables</span>
                    <p className="text-slate-300 leading-relaxed">
                      In your bot server (Render / <code>.env</code>), set <code>TRUSTPAY_API_URL</code>, <code>TRUSTPAY_API_KEY</code> (20-char <code>TP...</code>), and <code>TRUSTPAY_HMAC_SECRET</code>. Never put keys in the browser UI.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-1.5">
                    <span className="text-[10px] font-black text-cyan-400 uppercase">Step 3 · Click Check → Bind BOT_TOKEN</span>
                    <p className="text-slate-300 leading-relaxed">
                      Click <b>Check API Status</b> in QIRO PAY Admin. It sends a Pending Request here under <b>Bot Requests</b>. Accept it & enter that bot&apos;s official Telegram <code>BOT_TOKEN</code> — every payout will require a live cryptographic signature from that exact bot!
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-1.5">
                    <span className="text-[10px] font-black text-amber-400 uppercase">Step 4 · Signed Webhook Callback</span>
                    <p className="text-slate-300 leading-relaxed">
                      As soon as the blockchain confirms the tx, TrustPay sends a signed webhook back to <b>{vault.webhookUrl || 'your bot webhook'}</b> with <code>txHash</code> & explorer link so your bot automatically notifies both the user and payout channel!
                    </p>
                  </div>
                </div>

                {/* Endpoint Box */}
                <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">POST Payout Endpoint URL</span>
                    <code className="text-xs font-mono text-emerald-300 break-all">{endpointUrl}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyVal(endpointUrl, 'epUrl', 'Endpoint URL copied!')}
                    className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-white shrink-0 cursor-pointer"
                  >
                    {copiedId === 'epUrl' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                {/* Node.js Integration Code Example for Any Other Bot */}
                <div>
                  <span className="text-[11px] font-bold text-slate-400 block mb-1.5">
                    Node.js Zero-Trust Signed Payout Request (For Connecting Any Other Bot)
                  </span>
                  <pre className="p-4 rounded-2xl bg-[#060911] border border-white/10 text-[11px] font-mono text-cyan-200 overflow-x-auto leading-relaxed">
{`const crypto = require('crypto');
const axios = require('axios');

async function sendTrustPayPayout({ apiKey, hmacSecret, address, amount, orderId, userId, webhookUrl }) {
  const payload = JSON.stringify({
    address,
    amount,
    externalOrderId: orderId,
    userId: String(userId),
    sourceBot: 'MY_BOT',
    webhookUrl
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(12).toString('hex');
  const signature = crypto
    .createHmac('sha256', hmacSecret)
    .update(\`\${timestamp}.\${nonce}.\${payload}\`)
    .digest('hex');

  const { data } = await axios.post('${endpointUrl}', payload, {
    headers: {
      'Content-Type': 'application/json',
      'X-TP-API-KEY': apiKey,          // 20-char TP... Secret Key
      'X-TP-TIMESTAMP': timestamp,     // ±90s replay guard
      'X-TP-NONCE': nonce,             // Single-use nonce
      'X-TP-SIGNATURE': signature,     // HMAC-SHA256 integrity
      'X-TP-IDEMPOTENCY-KEY': orderId  // Zero double-pay lock
    }
  });
  return data;
}`}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB 3: IMMUTABLE SECURITY AUDIT LOGS */}
            {tab === 'logs' && (
              <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                {logs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">No security audit events yet.</div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {logs.map(l => (
                      <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-indigo-300">{l.action}</span>
                          <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {JSON.stringify(l.details || {})}
                          </p>
                        </div>
                        <span className="text-[10.5px] text-slate-500 font-mono shrink-0">
                          {new Date(l.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* APPROVE & BIND OFFICIAL TELEGRAM BOT TOKEN MODAL */}
      {approveBotModal && (
        <div onClick={() => setApproveBotModal(null)} className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form onClick={e => e.stopPropagation()} onSubmit={handleApproveBotSubmit} className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock size={17} className="text-emerald-400" />
                <h3 className="text-base font-black">Accept & Bind Bot Token</h3>
              </div>
              <button type="button" onClick={() => setApproveBotModal(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-3 rounded-2xl bg-black/30 border border-white/[0.08] text-xs space-y-1">
              <p className="text-white font-bold">{approveBotModal.botName} {approveBotModal.botUsername ? `(@${approveBotModal.botUsername})` : ''}</p>
              <p className="text-[11px] text-slate-400">
                Enter this bot&apos;s official Telegram <b>BOT_TOKEN</b>. TrustPay verifies it live via Telegram API, checks its cryptographic hash, encrypts it with AES-256-GCM, and blocks ALL requests from any other bot or hacker as FAKE.
              </p>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">Official Telegram BOT_TOKEN</label>
              <input
                type="password"
                required
                value={approveBotToken}
                onChange={e => setApproveBotToken(e.target.value)}
                placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full h-11 px-3.5 rounded-xl bg-black/35 border border-emerald-500/35 text-xs font-mono text-white outline-none focus:border-emerald-400"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Verifying with Telegram & Binding...' : 'Verify & Approve Bot Token'}
            </button>
          </form>
        </div>
      )}

      {/* EMERGENCY ADMIN SWEEP MODAL */}
      {sweepModal && (
        <div onClick={() => setSweepModal(false)} className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onClick={e => e.stopPropagation()} onSubmit={handleSweep} className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Sweep Funds from API Vault</h3>
              <button type="button" onClick={() => setSweepModal(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">Destination {catalogItem?.shortLabel} Address</label>
              <input
                type="text"
                required
                value={sweepDest}
                onChange={e => setSweepDest(e.target.value)}
                placeholder="Paste your receiving wallet address"
                className="w-full h-11 px-3.5 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">Amount ({catalogItem?.asset})</label>
              <input
                type="number"
                step="0.0001"
                required
                value={sweepAmt}
                onChange={e => setSweepAmt(e.target.value)}
                placeholder={`Available: ${balances?.cryptoFormatted || '0.00'}`}
                className="w-full h-11 px-3.5 rounded-xl bg-black/35 border border-white/10 text-xs font-mono text-white outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Broadcasting...' : 'Confirm Vault Sweep'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
