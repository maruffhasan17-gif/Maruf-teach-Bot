import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, KeyRound, Fuel, Copy, Check, RefreshCw, Power,
  ArrowLeft, Lock, AlertTriangle, ExternalLink, RotateCcw,
  CheckCircle2, Layers, BookOpen, Activity,
  X, ChevronRight, Sparkles, Grid
} from 'lucide-react';
import { NetworkLogo, AssetLogo } from './TreasuryDepositPage';
import MerchantApiHub from './MerchantApiHub';

const DEFAULT_CATALOG_PREVIEW = [
  { vaultKey: 'USDT_BEP20', asset: 'USDT', network: 'BEP20', label: 'USDT (BNB Smart Chain)', shortLabel: 'BEP20', gasSymbol: 'BNB', estGasPerTx: '0.00015 BNB', recommendedGasDeposit: '0.01 BNB', recommended: true },
  { vaultKey: 'USDT_TON', asset: 'USDT', network: 'TON', label: 'USDT (TON Network)', shortLabel: 'TON', gasSymbol: 'TON', estGasPerTx: '0.045 TON', recommendedGasDeposit: '1.0 TON' },
  { vaultKey: 'GRAM_TON', asset: 'GRAM', network: 'TON', label: 'GRAM / TON (TON Network)', shortLabel: 'TON / GRAM', gasSymbol: 'TON', estGasPerTx: '0.008 TON', recommendedGasDeposit: '0.5 TON' },
  { vaultKey: 'USDT_ARBITRUM', asset: 'USDT', network: 'ARBITRUM', label: 'USDT (Arbitrum One)', shortLabel: 'ARB', gasSymbol: 'ETH', estGasPerTx: '0.00004 ETH', recommendedGasDeposit: '0.003 ETH' },
  { vaultKey: 'USDT_POLYGON', asset: 'USDT', network: 'POLYGON', label: 'USDT (Polygon POS)', shortLabel: 'POLYGON', gasSymbol: 'POL', estGasPerTx: '0.005 POL', recommendedGasDeposit: '1.0 POL' },
  { vaultKey: 'USDT_AVAXC', asset: 'USDT', network: 'AVAXC', label: 'USDT (Avalanche C-Chain)', shortLabel: 'AVAX-C', gasSymbol: 'AVAX', estGasPerTx: '0.001 AVAX', recommendedGasDeposit: '0.1 AVAX' },
  { vaultKey: 'USDT_ERC20', asset: 'USDT', network: 'ERC20', label: 'USDT (Ethereum Mainnet)', shortLabel: 'ERC20', gasSymbol: 'ETH', estGasPerTx: '0.0015 ETH', recommendedGasDeposit: '0.02 ETH' },
  { vaultKey: 'USDT_TRC20', asset: 'USDT', network: 'TRC20', label: 'USDT (TRON TRC20)', shortLabel: 'TRC20', gasSymbol: 'TRX', estGasPerTx: '15–28 TRX', recommendedGasDeposit: '100 TRX' }
];

function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  const styles = {
    paid: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    queued: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    processing: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/30',
    held_duplicate: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    awaiting_funds: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
    rejected: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    failed: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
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
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[s] || 'bg-slate-500/15 text-slate-500 border-slate-500/30'}`}>
      {labels[s] || status}
    </span>
  );
}

/**
 * Full-Page TrustPay Zero-Trust Crypto Auto-Payout API Management Console (/api-management)
 * - No popup! Opens directly inside its own dedicated page.
 * - Shows a full-page Network & Crypto Selector Grid first; selecting any USDT network or GRAM opens its vault console.
 * - Crisp Light Mode & Dark Mode styling.
 */
export default function ApiPayoutManager({ useThemeHook, apiBase }) {
  const themeObj = useThemeHook ? useThemeHook() : { theme: 'dark' };
  const isDark = themeObj.isDark !== undefined ? themeObj.isDark : themeObj.theme === 'dark';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedVaultKey = (searchParams.get('vault') || '').toUpperCase();

  const [catalog, setCatalog] = useState(DEFAULT_CATALOG_PREVIEW);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [data, setData] = useState(null);
  const [loadingVault, setLoadingVault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('bots'); // bots | queue | guide | logs
  const [apiMode, setApiMode] = useState('multi'); // 'multi' (Unlimited Bot APIs) | 'vaults' (Legacy Per-Network Vaults)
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

  // Modals (Sweep & Bot Token Binding)
  const [sweepModal, setSweepModal] = useState(false);
  const [sweepDest, setSweepDest] = useState('');
  const [sweepAmt, setSweepAmt] = useState('');
  const [approveBotModal, setApproveBotModal] = useState(null);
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

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent) setLoadingCatalog(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/catalog`);
      const json = await res.json();
      if (json?.success && Array.isArray(json.catalog) && json.catalog.length > 0) {
        setCatalog(json.catalog);
      }
    } catch (_) {
      // Keep default preview list cleanly
    } finally {
      if (!silent) setLoadingCatalog(false);
    }
  }, [apiBase]);

  const loadVault = useCallback(async (vaultKey, silent = false) => {
    if (!vaultKey) return;
    if (!silent) setLoadingVault(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(vaultKey)}`);
      const vRes = await res.json();
      if (vRes?.success) {
        setData(vRes);
        if (vRes.vault) {
          setCfgForm({
            maxPerTx: String(vRes.vault.maxPerTx ?? 25),
            dailyLimit: String(vRes.vault.dailyLimit ?? 500),
            webhookUrl: vRes.vault.webhookUrl || 'https://qiro-pay.onrender.com/api/webhooks/trustpay-payout'
          });
        }
      } else if (!silent) {
        notify(vRes?.error || 'Could not load vault', 'err');
      }
    } catch (e) {
      if (!silent) notify(e.message || 'Network error loading vault', 'err');
    } finally {
      if (!silent) setLoadingVault(false);
    }
  }, [apiBase]);

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  useEffect(() => {
    setRevealedCreds(null);
    if (selectedVaultKey) {
      setData(null);
      loadVault(selectedVaultKey, false);
    } else {
      setData(null);
    }
  }, [selectedVaultKey, loadVault]);

  useEffect(() => {
    if (!selectedVaultKey) return;
    const t = setInterval(() => loadVault(selectedVaultKey, true), 12000);
    return () => clearInterval(t);
  }, [selectedVaultKey, loadVault]);

  const handleInitVault = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(selectedVaultKey)}/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Initialization failed');
      setRevealedCreds(res.revealedCredentials);
      notify('Zero-Trust API Vault & 20-char TP Secret Key created!');
      await Promise.all([loadVault(selectedVaultKey, true), loadCatalog(true)]);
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
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(selectedVaultKey)}/rotate-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Rotate failed');
      setRevealedCreds(res.revealedCredentials);
      notify('New 20-char TP Secret Key & HMAC Secret generated!');
      await loadVault(selectedVaultKey, true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePatch = async (patch, successMsg = 'Updated live!') => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(selectedVaultKey)}/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Update failed');
      notify(successMsg);
      await Promise.all([loadVault(selectedVaultKey, true), loadCatalog(true)]);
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
      loadVault(selectedVaultKey, true);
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
      notify('Payout rejected & signed webhook sent to bot for refund!');
      loadVault(selectedVaultKey, true);
    } catch (e) {
      notify(e.message, 'err');
    }
  };

  const handleSweep = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(selectedVaultKey)}/sweep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: sweepDest.trim(), amount: Number(sweepAmt) })
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error || 'Sweep failed');
      setSweepModal(false);
      setSweepAmt('');
      notify(`Swept successfully! Tx: ${String(res.txHash || '').slice(0, 14)}...`);
      loadVault(selectedVaultKey, true);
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
      await loadVault(selectedVaultKey, true);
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
      loadVault(selectedVaultKey, true);
    } catch (e) {
      notify(e.message, 'err');
    }
  };

  const handleRevokeBoundBot = async () => {
    if (!window.confirm('Revoke & unbind this bot immediately? All payout calls from it will be blocked!')) return;
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/payout-api/vault/${encodeURIComponent(selectedVaultKey)}/revoke-bot`, {
        method: 'POST'
      }).then(r => r.json());
      if (!res.success) throw new Error(res.error);
      notify('Bound bot revoked immediately!');
      loadVault(selectedVaultKey, true);
    } catch (e) {
      notify(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  // Adaptive Light / Dark Surfaces
  const cardCls = isDark
    ? 'bg-[#101524] border-white/[0.08] text-white'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-sm';
  const insetCls = isDark
    ? 'bg-black/30 border-white/[0.07]'
    : 'bg-slate-50 border-slate-200/80';
  const inputCls = isDark
    ? 'bg-black/35 border-white/10 text-white placeholder:text-slate-500 focus:border-indigo-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const subText = isDark ? 'text-slate-300' : 'text-slate-700';
  const dividerCls = isDark ? 'divide-white/[0.06]' : 'divide-slate-200/80';

  const catalogItem = data?.catalog || catalog.find(c => c.vaultKey === selectedVaultKey);
  const vault = data?.vault;
  const balances = data?.balances;
  const queue = data?.queue || [];
  const logs = data?.logs || [];
  const botRequests = data?.botRequests || [];
  const pendingBotCount = botRequests.filter(r => r.status === 'pending').length;
  const heldCount = queue.filter(q => q.status === 'held_duplicate' || q.status === 'awaiting_funds').length;
  const endpointUrl = `${(apiBase || 'https://trustpay-bot.com').replace(/\/+$/, '')}/api/v1/payout/send`;

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-[150] max-w-md">
          <div className={`px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl text-xs font-bold flex items-center gap-2 ${
            toast.type === 'err'
              ? 'bg-rose-600 border-rose-400 text-white'
              : 'bg-emerald-600 border-emerald-400 text-white'
          }`}>
            {toast.type === 'err' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      {/* ==================== VIEW 1: UNLIMITED MULTI-BOT API HUB (DEFAULT) OR LEGACY VAULTS ==================== */}
      {!selectedVaultKey ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/bot-wallet')}
                className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                  isDark ? 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
                }`}
              >
                <ArrowLeft size={18} />
              </button>
              <div>
                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-indigo-500">
                  <ShieldCheck size={14} /> TrustPay Zero-Trust API Center
                </div>
                <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {apiMode === 'multi' ? 'Merchant Bot APIs (Unlimited)' : 'Select Crypto & Network API Vault'}
                </h1>
              </div>
            </div>

            <div className={`inline-flex p-1 rounded-2xl border self-start ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setApiMode('multi')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  apiMode === 'multi'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow'
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unlimited Bot APIs
              </button>
              <button
                type="button"
                onClick={() => setApiMode('vaults')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  apiMode === 'vaults'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow'
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Network Vaults
              </button>
            </div>
          </div>

          {apiMode === 'multi' ? (
            <MerchantApiHub isDark={isDark} apiBase={apiBase} />
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <p className={`text-xs font-medium ${mutedText}`}>
                  Choose any USDT network or GRAM below to open its isolated Zero-Trust API Management, Deposit Vault, Gas Status &amp; Bot Requests.
                </p>
                <button
                  type="button"
                  onClick={() => loadCatalog(false)}
                  className={`h-10 px-4 rounded-2xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer active:scale-95 shrink-0 ${
                    isDark ? 'bg-white/[0.05] border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
                  }`}
                >
                  <RefreshCw size={13} className={loadingCatalog ? 'animate-spin text-indigo-500' : ''} />
                  <span>Refresh Networks</span>
                </button>
              </div>

          {/* 8-NETWORK RESPONSIVE GRID */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {catalog.map((item) => (
              <button
                key={item.vaultKey}
                type="button"
                onClick={() => setSearchParams({ vault: item.vaultKey })}
                className={`text-left rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all active:scale-[0.985] cursor-pointer group ${
                  isDark
                    ? 'bg-[#101524] hover:bg-[#161D33] border-white/[0.08] hover:border-indigo-500/50'
                    : 'bg-white hover:bg-indigo-50/40 border-slate-200 hover:border-indigo-400 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="relative">
                      <AssetLogo asset={item.asset} size={44} />
                      <div className={`absolute -bottom-1 -right-1 rounded-full ring-2 ${isDark ? 'ring-[#101524]' : 'ring-white'}`}>
                        <NetworkLogo networkId={item.network} size={20} />
                      </div>
                    </div>

                    {item.initialized ? (
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                        item.enabled
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      }`}>
                        {item.enabled ? 'API ON' : 'API OFF'}
                      </span>
                    ) : (
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        isDark ? 'bg-white/[0.06] text-slate-400 border-white/10' : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        Setup Vault
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {item.label}
                      </h3>
                    </div>
                    {item.recommended && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[9.5px] font-black uppercase">
                        QIRO PAY Recommended
                      </span>
                    )}
                  </div>
                </div>

                <div className={`pt-3 border-t space-y-2 ${isDark ? 'border-white/[0.07]' : 'border-slate-100'}`}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`inline-flex items-center gap-1 font-medium ${mutedText}`}>
                      <Fuel size={12} className="text-amber-500" /> Gas Coin
                    </span>
                    <span className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {item.gasSymbol} ({item.estGasPerTx})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={mutedText}>Total Paid</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {Number(item.totalPaidAmount || 0).toFixed(2)} {item.asset}
                    </span>
                  </div>
                  <div className="pt-1 flex items-center justify-between text-xs font-black text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition">
                    <span>Open API Management</span>
                    <ChevronRight size={15} />
                  </div>
                </div>
              </button>
            ))}
          </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== VIEW 2: SELECTED NETWORK FULL API MANAGEMENT CONSOLE ==================== */
        <div className="space-y-6">
          {/* TOP HEADER BAR */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className={`h-10 px-3.5 rounded-2xl border flex items-center gap-1.5 text-xs font-bold transition active:scale-95 cursor-pointer ${
                  isDark ? 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
                }`}
              >
                <Grid size={14} />
                <span>All Networks</span>
              </button>
              <div>
                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-indigo-500">
                  <ShieldCheck size={13} /> Zero-Trust International Auto-Payout API
                </div>
                <h1 className={`text-2xl font-black tracking-tight flex items-center gap-2.5 mt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {catalogItem && <AssetLogo asset={catalogItem.asset} size={28} />}
                  <span>{catalogItem ? catalogItem.label : selectedVaultKey}</span>
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedVaultKey}
                onChange={(e) => setSearchParams({ vault: e.target.value })}
                className={`h-10 px-3.5 rounded-xl border text-xs font-bold outline-none cursor-pointer ${
                  isDark ? 'bg-[#101524] border-white/15 text-white' : 'bg-white border-slate-300 text-slate-800 shadow-sm'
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
                onClick={() => loadVault(selectedVaultKey, false)}
                className={`h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                  isDark ? 'bg-white/[0.05] border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
                }`}
              >
                <RefreshCw size={13} className={loadingVault ? 'animate-spin text-indigo-500' : ''} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {loadingVault && !data ? (
            <div className={`rounded-3xl border p-12 text-center ${cardCls}`}>
              <RefreshCw size={24} className="animate-spin mx-auto text-indigo-500 mb-2" />
              <p className={`text-xs font-semibold ${mutedText}`}>Loading Zero-Trust API Vault...</p>
            </div>
          ) : !data?.initialized ? (
            /* INITIALIZATION SCREEN */
            <div className={`rounded-3xl border p-8 max-w-2xl mx-auto text-center space-y-5 ${cardCls}`}>
              <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-xl shadow-indigo-600/30">
                <Lock size={28} />
              </div>
              <div>
                <h2 className="text-xl font-black">Initialize Isolated {catalogItem?.label} API Vault</h2>
                <p className={`text-xs mt-2 leading-relaxed max-w-lg mx-auto ${mutedText}`}>
                  Zero-Trust Isolation creates a brand-new dedicated API hot wallet (AES-256-GCM encrypted at rest, completely separate from your main TrustPay Treasury) and generates an exact <b>20-character Secret API Key starting with TP</b> + HMAC-SHA256 Signing Secret.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-left max-w-lg mx-auto">
                <div className={`p-3.5 rounded-2xl border ${insetCls}`}>
                  <span className="text-[10px] font-bold uppercase text-indigo-500">Required Payout Asset</span>
                  <p className="text-sm font-black mt-0.5">{catalogItem?.asset} ({catalogItem?.shortLabel})</p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${insetCls}`}>
                  <span className="text-[10px] font-bold uppercase text-amber-500">Required Gas Fee Coin</span>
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
            /* FULL MANAGEMENT CONSOLE */
            <div className="space-y-6">
              {/* ONE-TIME REVEALED CREDENTIALS */}
              {revealedCreds && (
                <div className="rounded-3xl bg-gradient-to-br from-emerald-950 to-slate-950 border-2 border-emerald-500/60 p-5 space-y-4 shadow-2xl text-white">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <KeyRound size={20} />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-emerald-300">
                          Save Your Secret API Credentials Now (Shown Once Only!)
                        </h3>
                        <p className="text-[11.5px] text-emerald-100/80 mt-0.5">
                          Put these strictly inside your bot server&apos;s Environment Variables (TRUSTPAY_API_KEY &amp; TRUSTPAY_HMAC_SECRET). Stored strictly as SHA-256 hash on our server.
                        </p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setRevealedCreds(null)} className="text-slate-400 hover:text-white cursor-pointer">
                      <X size={18} />
                    </button>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-black/50 border border-emerald-500/30">
                      <span className="text-[10px] font-black uppercase text-emerald-400">Secret API Key (20 Chars · Starts with TP)</span>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <code className="text-sm font-black font-mono text-white tracking-wider break-all">{revealedCreds.apiKey}</code>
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
                        <code className="text-[11px] font-mono text-cyan-200 truncate">{revealedCreds.hmacSecret}</code>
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

              {/* TOP ROW: MASTER ON/OFF + ISOLATED VAULT DEPOSIT & GAS */}
              <div className="grid lg:grid-cols-3 gap-4">
                <div className={`rounded-3xl border p-5 space-y-4 ${cardCls}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className={`text-[10.5px] font-bold uppercase tracking-wider ${mutedText}`}>API Master Switch</span>
                      <p className={`text-lg font-black mt-0.5 ${vault.enabled ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {vault.enabled ? 'ACTIVE (LIVE)' : 'SWITCHED OFF'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdatePatch({ enabled: !vault.enabled }, `API ${!vault.enabled ? 'ENABLED' : 'PAUSED'}!`)}
                      className={`h-11 px-4 rounded-2xl font-black text-xs flex items-center gap-2 transition active:scale-95 cursor-pointer ${
                        vault.enabled
                          ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                          : 'bg-slate-700 text-white hover:bg-slate-600'
                      }`}
                    >
                      <Power size={15} />
                      <span>{vault.enabled ? 'API ON' : 'API OFF'}</span>
                    </button>
                  </div>

                  <div className={`p-3.5 rounded-2xl border space-y-2 ${insetCls}`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase ${mutedText}`}>Secret API Key (SHA-256)</span>
                      <span className="text-[10px] font-mono font-bold text-indigo-500">20 Chars · TP</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs font-mono font-bold">{vault.apiKeyMasked}</code>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRotateKey}
                        className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={11} /> Rotate
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className={`p-2.5 rounded-2xl border ${insetCls}`}>
                      <span className={`text-[10px] block ${mutedText}`}>Total Paid</span>
                      <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {Number(vault.totalPaidAmount || 0).toFixed(2)} {catalogItem?.asset}
                      </span>
                    </div>
                    <div className={`p-2.5 rounded-2xl border ${insetCls}`}>
                      <span className={`text-[10px] block ${mutedText}`}>Today Used</span>
                      <span className="text-sm font-black font-mono">
                        {Number(vault.dailyUsed || 0).toFixed(2)} / {vault.dailyLimit}
                      </span>
                    </div>
                  </div>

                  {/* BOUND BOT LOCK STATUS */}
                  <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    vault.boundBotApproved
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-amber-500/10 border-amber-500/30'
                  }`}>
                    <div className="min-w-0">
                      <span className={`text-[9.5px] font-black uppercase tracking-wider block ${mutedText}`}>
                        Authorized Bot Lock
                      </span>
                      {vault.boundBotApproved ? (
                        <p className="text-xs font-black text-emerald-600 dark:text-emerald-300 truncate mt-0.5">
                          🔒 @{vault.boundBotUsername || vault.boundBotName} (ID {vault.boundBotId})
                        </p>
                      ) : (
                        <p className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                          No Bot Bound — Waiting Request
                        </p>
                      )}
                    </div>
                    {vault.boundBotApproved ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRevokeBoundBot}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-[10.5px] font-bold shrink-0 cursor-pointer"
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

                {/* ISOLATED API VAULT WALLET DEPOSIT (CRYPTO + GAS) */}
                <div className={`lg:col-span-2 rounded-3xl border p-5 space-y-4 ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-500">
                        Isolated API Vault Wallet (Deposit Crypto + Gas Here)
                      </span>
                      <p className={`text-xs mt-0.5 ${mutedText}`}>
                        Deposit <b>{catalogItem?.asset}</b> AND gas fee coin (<b>{catalogItem?.gasSymbol}</b>) to this exact {catalogItem?.shortLabel} address.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSweepModal(true)}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        isDark ? 'bg-white/[0.06] border-white/10 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Sweep / Withdraw Vault
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                      isDark
                        ? 'bg-gradient-to-br from-emerald-500/12 to-teal-500/5 border-emerald-500/25'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}>
                      <div>
                        <span className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-300 uppercase">
                          Payout Balance ({catalogItem?.asset})
                        </span>
                        <p className="text-2xl font-black font-mono mt-1">{balances?.cryptoFormatted || '0.0000'}</p>
                        <span className={`text-[10.5px] ${mutedText}`}>Network: {catalogItem?.shortLabel}</span>
                      </div>
                      <AssetLogo asset={catalogItem?.asset} size={42} />
                    </div>

                    <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                      balances?.gasReady
                        ? (isDark ? 'bg-cyan-500/10 border-cyan-500/25' : 'bg-cyan-50/70 border-cyan-200')
                        : (isDark ? 'bg-amber-500/12 border-amber-500/35' : 'bg-amber-50/80 border-amber-200')
                    }`}>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Fuel size={12} className="text-amber-500" />
                          <span className="text-[10.5px] font-bold text-amber-600 dark:text-amber-300 uppercase">
                            Gas Fee ({catalogItem?.gasSymbol})
                          </span>
                        </div>
                        <p className="text-2xl font-black font-mono mt-1">{balances?.gasFormatted || '0.0000'}</p>
                        <span className={`text-[10.5px] ${mutedText}`}>
                          Est: {catalogItem?.estGasPerTx}/tx · Min {catalogItem?.recommendedGasDeposit}
                        </span>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                        balances?.gasReady
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      }`}>
                        {balances?.gasReady ? 'GAS READY' : 'DEPOSIT GAS'}
                      </span>
                    </div>
                  </div>

                  {/* DEPOSIT ADDRESS BOX */}
                  <div className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${insetCls}`}>
                    <div className="min-w-0">
                      <span className={`text-[10px] font-bold uppercase block ${mutedText}`}>
                        Vault Deposit Address ({catalogItem?.shortLabel} — Both {catalogItem?.asset} &amp; {catalogItem?.gasSymbol})
                      </span>
                      <code className="text-xs sm:text-[13px] font-mono font-bold text-indigo-600 dark:text-cyan-300 break-all mt-0.5 block">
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
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center ${
                          isDark ? 'bg-white/[0.07] border-white/10 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                        title="View on Explorer"
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* ZERO-TRUST FIREWALL RULES */}
              <div className={`rounded-3xl border p-5 space-y-4 ${cardCls}`}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-sm font-black flex items-center gap-2">
                    <ShieldCheck size={16} className="text-emerald-500" />
                    Zero-Trust Firewall Rules &amp; Fairness Controls
                  </h2>
                  <div className="flex flex-wrap items-center gap-4">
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
                    <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Max Per-Tx ({catalogItem?.asset})</label>
                    <input
                      type="number"
                      step="0.5"
                      value={cfgForm.maxPerTx}
                      onChange={(e) => setCfgForm(p => ({ ...p, maxPerTx: e.target.value }))}
                      className={`w-full h-10 px-3 rounded-xl border text-xs font-mono font-bold outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Daily Cap ({catalogItem?.asset})</label>
                    <input
                      type="number"
                      step="1"
                      value={cfgForm.dailyLimit}
                      onChange={(e) => setCfgForm(p => ({ ...p, dailyLimit: e.target.value }))}
                      className={`w-full h-10 px-3 rounded-xl border text-xs font-mono font-bold outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Bot Callback Webhook URL</label>
                    <input
                      type="url"
                      value={cfgForm.webhookUrl}
                      onChange={(e) => setCfgForm(p => ({ ...p, webhookUrl: e.target.value }))}
                      placeholder="https://qiro-pay.onrender.com/api/webhooks/trustpay-payout"
                      className={`w-full h-10 px-3 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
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

              {/* BOTTOM TABS */}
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
                              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
                        }`}
                      >
                        <Icon size={14} />
                        <span>{t.label}</span>
                        {t.badge > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                            {t.badge} {t.badgeLabel}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* TAB: BOT REQUESTS */}
                {tab === 'bots' && (
                  <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                    {botRequests.length === 0 ? (
                      <div className="py-12 px-4 text-center space-y-2">
                        <ShieldCheck size={28} className="mx-auto text-indigo-500 opacity-75" />
                        <p className="text-xs font-bold">No Bot Connection Requests Yet</p>
                        <p className={`text-[11px] max-w-md mx-auto ${mutedText}`}>
                          When a bot owner sets your 20-char TP Key &amp; HMAC Secret in their server Environment Variables and clicks &ldquo;Check API&rdquo;, their pending request appears right here so you can Accept &amp; bind their official BOT_TOKEN.
                        </p>
                      </div>
                    ) : (
                      <div className={`divide-y ${dividerCls}`}>
                        {botRequests.map(req => (
                          <div key={req.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-black">{req.botName}</span>
                                {req.botUsername && <span className="text-xs font-mono text-indigo-500">@{req.botUsername}</span>}
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                                  req.status === 'approved'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                    : req.status === 'rejected'
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                }`}>
                                  {req.status}
                                </span>
                              </div>
                              <p className={`text-[11px] font-mono truncate ${mutedText}`}>
                                Webhook: {req.webhookUrl || 'N/A'} · IP: {req.requestIp || 'N/A'}
                              </p>
                              <p className={`text-[10.5px] font-mono ${mutedText}`}>
                                Token Hash: {req.botTokenHash ? `${req.botTokenHash.slice(0, 18)}...` : 'Pending'} · {new Date(req.createdAt).toLocaleString()}
                              </p>
                            </div>

                            {req.status === 'pending' && (
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => { setApproveBotToken(''); setApproveBotModal(req); }}
                                  className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black cursor-pointer active:scale-95 flex items-center gap-1.5"
                                >
                                  <Lock size={13} />
                                  <span>Accept &amp; Bind BOT_TOKEN</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRejectBotReq(req.id)}
                                  className="h-9 px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold cursor-pointer active:scale-95"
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

                {/* TAB: QUEUE & HOLDS */}
                {tab === 'queue' && (
                  <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                    {queue.length === 0 ? (
                      <div className={`py-12 text-center text-xs ${mutedText}`}>
                        No API payout requests yet for {catalogItem?.label}.
                      </div>
                    ) : (
                      <div className={`divide-y ${dividerCls}`}>
                        {queue.map(item => (
                          <div key={item.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                                  {Number(item.amount).toFixed(4)} {item.asset}
                                </span>
                                <StatusBadge status={item.status} />
                                <span className={`text-[10.5px] font-bold ${mutedText}`}>
                                  {item.sourceBot} · User #{item.externalUserId || 'N/A'}
                                </span>
                                {item.priority === 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[9.5px] font-black">
                                    FIRST-TIME PRIORITY
                                  </span>
                                )}
                              </div>
                              <p className={`text-xs font-mono break-all ${subText}`}>{item.address}</p>
                              {item.holdReason && <p className="text-[11px] text-amber-600 dark:text-amber-300 font-medium">{item.holdReason}</p>}
                              <div className={`flex items-center gap-3 text-[10.5px] font-mono ${mutedText}`}>
                                <span>ID: {item.id}</span>
                                {item.txHash && (
                                  <a
                                    href={item.explorerUrl || `${catalogItem?.explorerTx}${item.txHash}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-indigo-500 hover:underline inline-flex items-center gap-1"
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
                                  className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black cursor-pointer active:scale-95"
                                >
                                  Release &amp; Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReject(item.id)}
                                  className="h-9 px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold cursor-pointer active:scale-95"
                                >
                                  Reject &amp; Refund
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB: SETUP GUIDE */}
                {tab === 'guide' && (
                  <div className={`rounded-3xl border p-6 space-y-5 ${cardCls}`}>
                    <div>
                      <h3 className="text-base font-black flex items-center gap-2">
                        <Sparkles size={16} className="text-indigo-500" />
                        How to Connect QIRO PAY or Any Telegram Bot (Zero-Trust Env-Var Flow)
                      </h3>
                      <p className={`text-xs mt-1 ${mutedText}`}>
                        4 Zero-Trust steps for 100% hacker-proof, Bot-Token-bound automated payouts.
                      </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-3 text-xs">
                      <div className={`p-4 rounded-2xl border space-y-1.5 ${insetCls}`}>
                        <span className="text-[10px] font-black text-emerald-500 uppercase">Step 1 · Fund Isolated Vault</span>
                        <p className={`leading-relaxed ${subText}`}>
                          Deposit <b>{catalogItem?.asset}</b> AND gas coin (<b>{catalogItem?.gasSymbol}</b>, recommended {catalogItem?.recommendedGasDeposit}) into your API Vault address above, then turn <b>API ON</b>.
                        </p>
                      </div>
                      <div className={`p-4 rounded-2xl border space-y-1.5 ${insetCls}`}>
                        <span className="text-[10px] font-black text-indigo-500 uppercase">Step 2 · Set Server Environment Variables</span>
                        <p className={`leading-relaxed ${subText}`}>
                          In Render / <code>.env</code> of QIRO PAY (or any bot), set <code>TRUSTPAY_API_URL</code>, <code>TRUSTPAY_API_KEY</code> (20-char <code>TP...</code>), and <code>TRUSTPAY_HMAC_SECRET</code>.
                        </p>
                      </div>
                      <div className={`p-4 rounded-2xl border space-y-1.5 ${insetCls}`}>
                        <span className="text-[10px] font-black text-cyan-500 uppercase">Step 3 · Click Check → Bind BOT_TOKEN</span>
                        <p className={`leading-relaxed ${subText}`}>
                          Tap <b>Check API</b> in QIRO PAY Admin. Approve the incoming request under <b>Bot Requests</b> here and enter that bot&apos;s official Telegram <code>BOT_TOKEN</code>.
                        </p>
                      </div>
                      <div className={`p-4 rounded-2xl border space-y-1.5 ${insetCls}`}>
                        <span className="text-[10px] font-black text-amber-500 uppercase">Step 4 · Signed Callback &amp; Proof</span>
                        <p className={`leading-relaxed ${subText}`}>
                          TrustPay validates address, holds duplicate addresses so first-time users go first, pays 1-by-1, and fires a signed webhook to <b>{vault.webhookUrl || 'your bot'}</b> with TxHash &amp; Explorer URL.
                        </p>
                      </div>
                    </div>

                    <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${insetCls}`}>
                      <div className="min-w-0">
                        <span className={`text-[10px] font-bold uppercase block ${mutedText}`}>POST Payout Endpoint URL</span>
                        <code className="text-xs font-mono font-bold text-indigo-600 dark:text-emerald-300 break-all">{endpointUrl}</code>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyVal(endpointUrl, 'epUrl', 'Endpoint URL copied!')}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-xs font-bold text-white shrink-0 cursor-pointer"
                      >
                        {copiedId === 'epUrl' ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <pre className="p-4 rounded-2xl bg-[#0B1020] border border-slate-800 text-[11px] font-mono text-cyan-200 overflow-x-auto leading-relaxed">
{`// Environment Variables on Your Bot Server:
TRUSTPAY_API_URL=${endpointUrl}
TRUSTPAY_API_KEY=TPXXXXXXXXXXXXXXXXXX
TRUSTPAY_HMAC_SECRET=<64-char-hex-secret>

// Every Payout Request Signs BOTH HMAC Secret + Official BOT_TOKEN:
X-TP-API-KEY: process.env.TRUSTPAY_API_KEY
X-TP-TIMESTAMP: <unix_seconds>
X-TP-NONCE: <random_hex>
X-TP-SIGNATURE: HMAC_SHA256(TRUSTPAY_HMAC_SECRET, ts + "." + nonce + "." + rawBody)
X-TP-BOT-SIGNATURE: HMAC_SHA256(BOT_TOKEN, ts + "." + nonce + "." + rawBody)
X-TP-IDEMPOTENCY-KEY: <unique_order_id>`}
                    </pre>
                  </div>
                )}

                {/* TAB: AUDIT LOGS */}
                {tab === 'logs' && (
                  <div className={`rounded-3xl border overflow-hidden ${cardCls}`}>
                    {logs.length === 0 ? (
                      <div className={`py-10 text-center text-xs ${mutedText}`}>No security audit events yet.</div>
                    ) : (
                      <div className={`divide-y ${dividerCls}`}>
                        {logs.map(l => (
                          <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300">{l.action}</span>
                              <p className={`text-[11px] font-mono truncate mt-0.5 ${mutedText}`}>
                                {JSON.stringify(l.details || {})}
                              </p>
                            </div>
                            <span className={`text-[10.5px] font-mono shrink-0 ${mutedText}`}>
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
        </div>
      )}

      {/* APPROVE & BIND BOT_TOKEN MODAL */}
      {approveBotModal && (
        <div onClick={() => setApproveBotModal(null)} className="fixed inset-0 z-[135] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form onClick={e => e.stopPropagation()} onSubmit={handleApproveBotSubmit} className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock size={17} className="text-emerald-500" />
                <h3 className="text-base font-black">Accept &amp; Bind Bot Token</h3>
              </div>
              <button type="button" onClick={() => setApproveBotModal(null)} className={mutedText + ' cursor-pointer'}><X size={16} /></button>
            </div>
            <div className={`p-3 rounded-2xl border text-xs space-y-1 ${insetCls}`}>
              <p className="font-bold">{approveBotModal.botName} {approveBotModal.botUsername ? `(@${approveBotModal.botUsername})` : ''}</p>
              <p className={`text-[11px] ${mutedText}`}>
                Enter this bot&apos;s official Telegram <b>BOT_TOKEN</b>. TrustPay verifies it live via Telegram API, matches its cryptographic hash, encrypts it with AES-256-GCM, and blocks ALL requests from any other bot as FAKE.
              </p>
            </div>
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Official Telegram BOT_TOKEN</label>
              <input
                type="password"
                required
                value={approveBotToken}
                onChange={e => setApproveBotToken(e.target.value)}
                placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxx"
                className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs cursor-pointer disabled:opacity-50"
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
              <button type="button" onClick={() => setSweepModal(false)} className={mutedText + ' cursor-pointer'}><X size={16} /></button>
            </div>
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Destination {catalogItem?.shortLabel} Address</label>
              <input
                type="text"
                required
                value={sweepDest}
                onChange={e => setSweepDest(e.target.value)}
                placeholder="Paste your receiving wallet address"
                className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${mutedText}`}>Amount ({catalogItem?.asset})</label>
              <input
                type="number"
                step="0.0001"
                required
                value={sweepAmt}
                onChange={e => setSweepAmt(e.target.value)}
                placeholder={`Available: ${balances?.cryptoFormatted || '0.00'}`}
                className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Broadcasting...' : 'Confirm Vault Sweep'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
