import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Zap,
  Send,
  Sparkles,
  Users,
  Check,
  CheckCircle2,
  X,
  Clock,
  ArrowDownToLine,
  Loader2,
  Search,
  Shuffle,
  Smartphone,
  Image as ImageIcon,
  Link as LinkIcon,
  Upload,
  Layers,
  AlertTriangle
} from 'lucide-react';

// =========================================================================
// SHARED HELPERS (SELF-CONTAINED — ZERO EXTERNAL APP.JSX COUPLING)
// =========================================================================
function formatTimestamp(ts) {
  if (!ts) return 'Just now';
  try {
    if (ts._seconds) {
      return new Date(ts._seconds * 1000).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    const d = new Date(ts);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  } catch (_) {}
  return 'Recent';
}

// Strict DOMParser allowlist sanitizer for Telegram HTML Broadcast Preview (zero XSS bypass!)
function sanitizeTelegramPreviewHtml(rawHtml) {
  const str = String(rawHtml || '');
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  const ALLOWED_TAGS = new Set([
    'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'CODE', 'PRE', 'BLOCKQUOTE', 'A', 'BR', 'SPAN', 'TG-SPOILER'
  ]);
  const doc = new DOMParser().parseFromString(str, 'text/html');
  const walk = (node) => {
    if (node.nodeType === 3) {
      return document.createTextNode(node.nodeValue || '');
    }
    if (node.nodeType !== 1) return null;
    const tag = node.tagName.toUpperCase();
    if (!ALLOWED_TAGS.has(tag)) {
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT'].includes(tag)) {
        return null;
      }
      const frag = document.createDocumentFragment();
      for (const child of Array.from(node.childNodes)) {
        const cleanChild = walk(child);
        if (cleanChild) frag.appendChild(cleanChild);
      }
      return frag;
    }
    const safeTag = tag === 'TG-SPOILER' ? 'span' : tag.toLowerCase();
    const el = document.createElement(safeTag);
    if (tag === 'TG-SPOILER') {
      el.className = 'bg-slate-600/80 text-transparent hover:text-white rounded px-1 transition';
    }
    if (tag === 'A') {
      const rawHref = String(node.getAttribute('href') || '').trim();
      try {
        const u = new URL(rawHref);
        if (u.protocol === 'https:' || u.protocol === 'http:') {
          el.setAttribute('href', u.href);
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
      } catch (_) {}
    }
    for (const child of Array.from(node.childNodes)) {
      const cleanChild = walk(child);
      if (cleanChild) el.appendChild(cleanChild);
    }
    return el;
  };
  const container = document.createElement('div');
  for (const child of Array.from(doc.body.childNodes)) {
    const cleanChild = walk(child);
    if (cleanChild) container.appendChild(cleanChild);
  }
  return container.innerHTML;
}

function useNullHook() {
  return null;
}

function getPearlTokens(isDark) {
  return {
    pod: isDark
      ? 'bg-[#111022]/95 border border-violet-500/20 text-violet-50 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.55)]'
      : 'bg-white border border-violet-200/70 text-[#1E1B4B] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)]',
    softPod: isDark
      ? 'bg-[#171530]/85 border border-violet-500/15 text-violet-100'
      : 'bg-[#FAF8FF] border border-violet-200/65 text-[#1E1B4B]',
    heading: isDark ? 'text-white' : 'text-[#1E1B4B]',
    muted: isDark ? 'text-violet-200/65' : 'text-[#64618A]',
    divider: isDark ? 'border-violet-500/15' : 'border-violet-100',
    input: isDark
      ? 'bg-[#171530] border-violet-500/25 text-white placeholder:text-violet-300/45 focus:border-violet-400'
      : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-[#8A85AD] focus:bg-white focus:border-violet-400 focus:ring-2 focus:ring-violet-200/60'
  };
}

function LotusWatermark({ isDark }) {
  return (
    <svg
      viewBox="0 0 220 180"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -right-4 -bottom-4 w-48 h-40 transition-opacity ${
        isDark ? 'opacity-[0.09] text-violet-300' : 'opacity-[0.15] text-violet-400'
      }`}
    >
      <path
        d="M110 158C110 158 76 122 76 80C76 52 94 26 110 12C126 26 144 52 144 80C144 122 110 158 110 158Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M110 158C110 158 52 132 38 88C30 62 40 38 56 26C78 44 98 86 110 158Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M110 158C110 158 168 132 182 88C190 62 180 38 164 26C142 44 122 86 110 158Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M110 158C110 158 34 148 16 116C26 98 54 96 82 114"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M110 158C110 158 186 148 204 116C194 98 166 96 138 114"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M110 26V154" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

function PearlToast({ show, type, message, onClose }) {
  if (!show || !message) return null;
  const isError = type === 'error';
  return (
    <div
      className={`fixed bottom-20 lg:bottom-6 right-5 z-[1000] max-w-md inline-flex items-center gap-2.5 px-4 py-3 rounded-full text-xs font-black text-white shadow-[0_14px_34px_-8px_rgba(15,23,42,0.45)] ${
        isError
          ? 'bg-gradient-to-r from-rose-600 to-pink-600'
          : 'bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981]'
      }`}
    >
      <span className="w-2 h-2 rounded-full bg-white/90 animate-pulse shrink-0" />
      <span className="leading-snug">{message}</span>
      {typeof onClose === 'function' && (
        <button
          type="button"
          onClick={onClose}
          className="ml-1 p-1 rounded-full hover:bg-white/20 transition-colors cursor-pointer shrink-0"
          aria-label="Dismiss notification"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}

// =========================================================================
// 1. FRAUD LOGS & SECURITY AUDIT VIEW
// =========================================================================
export function FraudLogsView({ useThemeHook, apiBase = '', useBotDataHook }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { theme: 'light' };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';
  const tk = getPearlTokens(isDark);

  const resolvedBotHook = typeof useBotDataHook === 'function' ? useBotDataHook : useNullHook;
  const externalBot = resolvedBotHook();

  const [localData, setLocalData] = useState({ failedScreenshots: [] });
  const [localRefreshing, setLocalRefreshing] = useState(false);
  const [localLoaded, setLocalLoaded] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  const fetchStandaloneStats = useCallback(async (isManual = false) => {
    if (externalBot) return;
    if (isManual) setLocalRefreshing(true);
    try {
      let res;
      try {
        res = await fetch(`${apiBase}/api/stats?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        if (apiBase !== 'https://maruf-teach-bot.onrender.com') {
          res = await fetch(`https://maruf-teach-bot.onrender.com/api/stats?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        } else {
          throw err;
        }
      }
      const json = await res.json();
      if (json) setLocalData(json);
    } catch (_) {
    } finally {
      setLocalLoaded(true);
      if (isManual) setLocalRefreshing(false);
    }
  }, [apiBase, externalBot]);

  useEffect(() => {
    if (!externalBot) {
      fetchStandaloneStats(false);
    }
  }, [externalBot, fetchStandaloneStats]);

  const data = externalBot?.data || localData;
  const refreshing = externalBot ? Boolean(externalBot.refreshing) : localRefreshing;
  const refresh = externalBot?.refresh || (() => fetchStandaloneStats(true));

  const incidents = Array.isArray(data?.failedScreenshots) ? data.failedScreenshots : [];
  const filteredIncidents = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter((f) =>
      String(f.userId || '').toLowerCase().includes(q) ||
      String(f.trxId || '').toLowerCase().includes(q) ||
      String(f.reason || '').toLowerCase().includes(q)
    );
  }, [incidents, searchFilter]);

  const isSecure = incidents.length === 0;

  return (
    <div className="space-y-5 pb-8 tp-tab-in">
      {/* Top Botanical Pearl Hero Pod */}
      <div className={`relative overflow-hidden p-5 sm:p-6 rounded-[28px] ${tk.pod}`}>
        <LotusWatermark isDark={isDark} />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-extrabold border ${
                  isDark
                    ? 'bg-[#1A1736] border-violet-400/25 text-violet-300'
                    : 'bg-white border-violet-200/80 text-violet-700 shadow-[0_6px_18px_-8px_rgba(109,40,217,0.22)]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isSecure ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`} />
                Security &amp; Firewall · Audit Feed
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black border ${
                  isSecure
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : isDark
                      ? 'bg-rose-500/15 border-rose-400/30 text-rose-300'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {isSecure ? <ShieldCheck size={12} /> : <AlertTriangle size={12} />}
                {isSecure ? 'System Secure · 0 Alerts' : `${incidents.length} Alert${incidents.length > 1 ? 's' : ''} Logged`}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-[18px] border flex items-center justify-center shrink-0 ${
                  isSecure
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                    : isDark
                      ? 'bg-rose-500/15 border-rose-400/25 text-rose-300'
                      : 'bg-rose-50 border-rose-200/80 text-rose-600'
                }`}
              >
                <ShieldAlert size={22} />
              </div>
              <div>
                <h2 className={`text-xl md:text-2xl font-black tracking-tight ${tk.heading}`}>
                  Security Logs &amp; Fraud Detection
                </h2>
                <p className={`text-xs mt-0.5 leading-relaxed ${tk.muted}`}>
                  Audit logs for suspicious transactions, duplicate TrxIDs, and failed payment submissions.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative">
              <Search size={14} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${tk.muted}`} />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter User ID or TrxID..."
                className={`pl-9 pr-4 py-2 rounded-full border text-xs font-bold outline-none transition-all w-52 ${tk.input}`}
              />
            </div>

            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="pl-2 pr-4 py-2 rounded-full bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_22px_-8px_rgba(16,185,129,0.5)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                {refreshing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              </span>
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Audit Table Pearl Pod */}
      <div className={`rounded-[28px] overflow-hidden ${tk.pod}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead
              className={`border-b ${
                isDark
                  ? 'bg-[#171530]/90 border-violet-500/20 text-violet-200/75'
                  : 'bg-[#FAF8FF] border-violet-100 text-[#64618A]'
              }`}
            >
              <tr>
                <th className="px-5 py-4 font-black uppercase tracking-wider text-[10.5px]">Event Type</th>
                <th className="px-5 py-4 font-black uppercase tracking-wider text-[10.5px]">Target User</th>
                <th className="px-5 py-4 font-black uppercase tracking-wider text-[10.5px]">TrxID / Details</th>
                <th className="px-5 py-4 font-black uppercase tracking-wider text-[10.5px]">Timestamp</th>
                <th className="px-5 py-4 font-black uppercase tracking-wider text-[10.5px] text-right">Severity</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-violet-500/12' : 'divide-violet-100/80'}`}>
              {filteredIncidents.map((f, i) => (
                <tr
                  key={`${f.trxId || f.userId || 'inc'}-${i}`}
                  className={`transition-colors ${
                    isDark ? 'hover:bg-violet-500/8' : 'hover:bg-[#FAF8FF]'
                  }`}
                >
                  <td className="px-5 py-4">
                    <span className={`font-black inline-flex items-center gap-2 ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
                      <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      Failed / Duplicate TrxID
                    </span>
                  </td>
                  <td className={`px-5 py-4 font-mono font-black ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                    {f.userId || 'N/A'}
                  </td>
                  <td className={`px-5 py-4 font-mono font-semibold ${tk.heading}`}>
                    {f.trxId || f.reason || 'Verification Failed'}
                  </td>
                  <td className={`px-5 py-4 font-mono text-[11px] ${tk.muted}`}>
                    {formatTimestamp(f.timestamp)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                        isDark
                          ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      High Alert
                    </span>
                  </td>
                </tr>
              ))}
              {filteredIncidents.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <div
                        className={`w-12 h-12 rounded-[18px] border flex items-center justify-center ${
                          isDark
                            ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-600'
                        }`}
                      >
                        {!externalBot && !localLoaded ? (
                          <Loader2 size={20} className="animate-spin text-violet-500" />
                        ) : (
                          <ShieldCheck size={22} />
                        )}
                      </div>
                      <p className={`text-xs font-extrabold ${tk.heading}`}>
                        {!externalBot && !localLoaded
                          ? 'Scanning security audit logs...'
                          : searchFilter.trim()
                            ? 'No fraud logs match your current filter.'
                            : 'No fraud incidents or failed transactions detected. System secure!'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. MOCK SMS & TRXID SIMULATOR TOOL VIEW
// =========================================================================
export function MockTrxToolView({ useThemeHook, apiBase = '' }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { theme: 'light' };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';
  const tk = getPearlTokens(isDark);

  const [trxId, setTrxId] = useState('');
  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState('bKash');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const generateRandomTrx = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const len = method === 'bKash' ? 10 : 8;
    let res = '';
    for (let i = 0; i < len; i++) res += chars.charAt(Math.floor(Math.random() * chars.length));
    setTrxId(res);
  };

  const handleSimulate = async (e) => {
    e.preventDefault();
    if (!trxId || !amount) {
      alert('Enter TrxID and Amount');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/create-mock-trx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trxId: trxId.trim().toUpperCase(),
          amount: parseFloat(amount),
          method
        })
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5 pb-8 tp-tab-in">
      {/* Header Pearl Pod */}
      <div className={`relative overflow-hidden p-5 sm:p-6 rounded-[28px] ${tk.pod}`}>
        <LotusWatermark isDark={isDark} />

        <div className="relative z-10 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-extrabold border ${
                isDark
                  ? 'bg-[#1A1736] border-violet-400/25 text-violet-300'
                  : 'bg-white border-violet-200/80 text-violet-700 shadow-[0_6px_18px_-8px_rgba(109,40,217,0.22)]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
              SMS Webhook Sandbox
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black border ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <Smartphone size={12} /> bKash &amp; Nagad Ready
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_22px_-6px_rgba(168,85,247,0.52)] shrink-0">
              <Zap size={22} />
            </div>
            <div>
              <h2 className={`text-xl md:text-2xl font-black tracking-tight ${tk.heading}`}>
                Mock SMS &amp; TrxID Simulator
              </h2>
              <p className={`text-xs mt-0.5 leading-relaxed ${tk.muted}`}>
                Simulate incoming bKash or Nagad payment SMS directly into bot database for end-to-end testing.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Simulator Form Pearl Pod */}
      <form onSubmit={handleSimulate} className={`p-6 sm:p-7 rounded-[28px] space-y-6 ${tk.pod}`}>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-8">
            <label className={`block text-[11px] font-black uppercase tracking-wider mb-2 ${tk.muted}`}>
              TrxID (Alphanumeric · {method === 'bKash' ? '10' : '8'} Chars)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                placeholder={method === 'bKash' ? 'e.g. 9B7X2K4L10' : 'e.g. 9B7X2K4L'}
                className={`w-full px-4 py-3 rounded-2xl font-mono font-black text-sm border outline-none uppercase tracking-wider transition-all ${tk.input}`}
                required
              />
              <button
                type="button"
                onClick={generateRandomTrx}
                className={`px-4 py-3 rounded-full text-xs font-black whitespace-nowrap cursor-pointer border inline-flex items-center gap-1.5 transition-all active:scale-95 ${
                  isDark
                    ? 'bg-violet-500/20 text-violet-200 border-violet-400/30 hover:bg-violet-500/30'
                    : 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100'
                }`}
              >
                <Shuffle size={13} /> Random
              </button>
            </div>
          </div>

          <div className="sm:col-span-4">
            <label className={`block text-[11px] font-black uppercase tracking-wider mb-2 ${tk.muted}`}>
              Amount (BDT)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`w-full px-4 py-3 rounded-2xl font-mono font-black text-sm border outline-none transition-all ${tk.input}`}
              required
            />
          </div>
        </div>

        <div>
          <label className={`block text-[11px] font-black uppercase tracking-wider mb-2.5 ${tk.muted}`}>
            Payment Provider
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMethod('bKash')}
              className={`p-3.5 rounded-[20px] text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-2.5 ${
                method === 'bKash'
                  ? isDark
                    ? 'bg-pink-500/20 border-pink-400 text-pink-200 shadow-[0_8px_20px_-8px_rgba(236,72,153,0.45)]'
                    : 'bg-pink-50 border-pink-400 text-pink-700 shadow-[0_8px_20px_-10px_rgba(236,72,153,0.3)]'
                  : `${tk.softPod} hover:border-violet-300`
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  method === 'bKash' ? 'bg-pink-500' : isDark ? 'bg-violet-400/30' : 'bg-violet-200'
                }`}
              />
              bKash (10 Chars)
            </button>

            <button
              type="button"
              onClick={() => setMethod('nagad')}
              className={`p-3.5 rounded-[20px] text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-2.5 ${
                method === 'nagad'
                  ? isDark
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-[0_8px_20px_-8px_rgba(245,158,11,0.45)]'
                    : 'bg-amber-50 border-amber-400 text-amber-700 shadow-[0_8px_20px_-10px_rgba(245,158,11,0.3)]'
                  : `${tk.softPod} hover:border-violet-300`
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  method === 'nagad' ? 'bg-amber-500' : isDark ? 'bg-violet-400/30' : 'bg-violet-200'
                }`}
              />
              Nagad (8 Chars)
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-5 rounded-full font-black text-xs uppercase tracking-wider bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] hover:brightness-105 active:scale-[0.99] text-white shadow-[0_14px_30px_-10px_rgba(168,85,247,0.58)] flex items-center justify-center gap-2.5 cursor-pointer transition-all disabled:opacity-50"
        >
          <span className="w-7 h-7 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
          </span>
          <span>{loading ? 'Simulating Webhook...' : 'Simulate & Store TrxID'}</span>
        </button>

        {result && (
          <div
            className={`p-4 rounded-[22px] border text-xs font-mono space-y-1.5 ${
              isDark
                ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className={`font-black flex items-center gap-1.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
              <CheckCircle2 size={15} /> Simulated Successfully!
            </div>
            <div>TrxID: <b>{result.trxId}</b></div>
            <div>Amount: <b>৳{result.amount} BDT</b></div>
            <div>
              Auto Verified: <b>{result.autoVerified ? 'YES' : 'Stored in database waiting for user input'}</b>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

// =========================================================================
// 3. BROADCAST CENTER — 20 CUSTOM EDITABLE TEMPLATES & ANIMATED EMOJI BOT DM
// =========================================================================
const INITIAL_20_TEMPLATES = [
  {
    id: 'tpl_1',
    number: 1,
    category: 'Rate & Promo',
    badge: '🔥 Hot Rate',
    title: '🔥 ১. আজকের সেরা ক্রিপ্টো রেট আপডেট (Best Rate Alert)',
    message: `<b>🔥 আজকের সেরা ক্রিপ্টো রেট আপডেট! (Market Update)</b>\n\n<blockquote>💎 <b>Asset:</b> <code>TON / USDT / GRAM</code>\n📈 <b>Buy &amp; Sell:</b> <code>সর্বোচ্চ মার্কেট রেট চালু!</code>\n🏦 <b>Gateway:</b> <code>bKash &amp; Nagad (Personal)</code>\n⚡️ <b>Delivery:</b> <code>Instant Auto Transfer</code></blockquote>\n\n🚀 <i>আজই সেরা রেটে ক্রিপ্টো ক্রয়-বিক্রয় করতে নিচের বাটনে ক্লিক করে ওয়েব অ্যাপ ওপেন করুন!</i>`
  },
  {
    id: 'tpl_2',
    number: 2,
    category: 'Instant Cashout',
    badge: '⚡️ Instant Payout',
    title: '⚡️ ২. ইনস্ট্যান্ট বিকাশ ও নগদ উইথড্র চালু (Instant Cashout Live)',
    message: `<b>⚡️ ইনস্ট্যান্ট বিকাশ ও নগদ ক্যাশআউট চালু! (Fast Payout)</b>\n\n<blockquote>💰 <b>Service:</b> <code>Instant Fiat Withdrawal</code>\n🏦 <b>Gateway:</b> <code>bKash &amp; Nagad</code>\n⏰ <b>Processing Time:</b> <code>১ – ৫ মিনিট</code>\n✅ <b>Status:</b> <code>100% Active &amp; Online</code></blockquote>\n\n💸 <i>আপনার ওয়ালেট ব্যালেন্স এখনই দ্রুত বিকাশ বা নগদে উত্তোলন করে নিন!</i>`
  },
  {
    id: 'tpl_3',
    number: 3,
    category: 'Crypto Buy/Sell',
    badge: '💎 Auto Crypto',
    title: '💎 ৩. TON ও USDT ইনস্ট্যান্ট অন-চেইন বাই (Instant Crypto Buy)',
    message: `<b>💎 ওয়েব অ্যাপ ব্যালেন্স দিয়ে ১ ক্লিকে ক্রিপ্টো কিনুন!</b>\n\n<blockquote>🪙 <b>Available Coins:</b> <code>TON, USDT &amp; GRAM</code>\n⚡️ <b>Transfer Mode:</b> <code>Direct On-Chain Auto Send</code>\n📩 <b>Receiver:</b> <code>Any TON / Tonkeeper Wallet</code>\n🌐 <b>Confirmation:</b> <code>Within Seconds!</code></blockquote>\n\n🚀 <i>অ্যাড মানি করে অ্যাপ ব্যালেন্স থেকে সরাসরি আপনার ওয়ালেটে ক্রিপ্টো নিয়ে নিন!</i>`
  },
  {
    id: 'tpl_4',
    number: 4,
    category: 'Deposit & Bonus',
    badge: '💰 Auto Deposit',
    title: '💰 ৪. অটোমেটিক অ্যাড মানি চালু (1-Second Auto Deposit)',
    message: `<b>💰 অটোমেটিক ব্যালেন্স ডিপোজিট চালু আছে! (Auto Add Money)</b>\n\n<blockquote>🏦 <b>Payment Methods:</b> <code>bKash &amp; Nagad Send Money</code>\n📝 <b>Verification:</b> <code>SMS TrxID Auto-Verify</code>\n⚡️ <b>Credit Speed:</b> <code>মাত্র ১ সেকেন্ডে ব্যালেন্স যুক্ত!</code>\n🛡 <b>Security:</b> <code>100% Safe &amp; Protected</code></blockquote>\n\n✨ <i>টাকা পাঠিয়ে সঠিক TrxID সাবমিট করলেই স্বয়ংক্রিয়ভাবে আপনার ব্যালেন্সে টাকা জমা হয়ে যাবে!</i>`
  },
  {
    id: 'tpl_5',
    number: 5,
    category: 'Deposit & Bonus',
    badge: '🎁 Special Bonus',
    title: '🎉 ৫. স্পেশাল বোনাস ও ক্যাশব্যাক অফার (Bonus Announcement)',
    message: `<b>🎉 ধামাকা বোনাস ও স্পেশাল অফার! (Special Reward!)</b>\n\n<blockquote>🎁 <b>Offer Type:</b> <code>Active Trader Bonus</code>\n💲 <b>Reward:</b> <code>স্পেশাল ব্যালেন্স রিওয়ার্ড</code>\n💎 <b>Eligible For:</b> <code>TON, USDT &amp; GRAM Traders</code>\n🔥 <b>Validity:</b> <code>সীমিত সময়ের জন্য!</code></blockquote>\n\n👑 <i>এখনই লেনদেন সম্পন্ন করে আপনার স্পেশাল বোনাস লুফে নিন!</i>`
  },
  {
    id: 'tpl_6',
    number: 6,
    category: 'System & Security',
    badge: '🚀 System Update',
    title: '🚀 ৬. ওয়েব অ্যাপ সুপার-ফাস্ট আপডেট (Web App Speed Upgrade)',
    message: `<b>🚀 Trust Pay ওয়েব অ্যাপ এখন আরও সুপার-ফাস্ট!</b>\n\n<blockquote>✨ <b>UI Experience:</b> <code>Ultra-Smooth &amp; Fast Loading</code>\n⚡️ <b>Wallet Sync:</b> <code>Real-Time Instant Balance</code>\n🔄 <b>Blockchain Engine:</b> <code>Upgraded Auto-Detection</code>\n✅ <b>System Status:</b> <code>All Services 100% Online</code></blockquote>\n\n💎 <i>নতুন অভিজ্ঞতা পেতে এখনই নিচের বাটনে ট্যাপ করে অ্যাপে প্রবেশ করুন!</i>`
  },
  {
    id: 'tpl_7',
    number: 7,
    category: 'Rate & Promo',
    badge: '📈 High Sell Rate',
    title: '📈 ৭. ক্রিপ্টো বিক্রিতে বাড়তি রেট! (High Crypto Sell Rate)',
    message: `<b>📈 আপনার USDT, TON ও GRAM বিক্রি করুন সর্বোচ্চ দামে!</b>\n\n<blockquote>💲 <b>Sell Rate:</b> <code>আজকের মার্কেটে সর্বোচ্চ দাম!</code>\n📩 <b>Method:</b> <code>1-Click TonConnect / Direct Send</code>\n💰 <b>Balance Credit:</b> <code>সাথে সাথে টাকা যুক্ত হয়</code>\n🏦 <b>Cashout:</b> <code>bKash &amp; Nagad Instant</code></blockquote>\n\n🔥 <i>দেরি না করে আপনার ওয়ালেটের ক্রিপ্টো বিক্রি করে সেরা মূল্যে ক্যাশআউট করে নিন!</i>`
  },
  {
    id: 'tpl_8',
    number: 8,
    category: 'Instant Cashout',
    badge: '🏦 All Paid',
    title: '🏦 ৮. সকল পেন্ডিং উইথড্র পেমেন্ট সম্পন্ন (All Withdrawals Cleared)',
    message: `<b>💰 সকল পেন্ডিং উইথড্র সফলভাবে পেমেন্ট করা হয়েছে!</b>\n\n<blockquote>✅ <b>Payout Status:</b> <code>All Pending Cashouts Cleared!</code>\n🏦 <b>Gateways:</b> <code>bKash &amp; Nagad</code>\n🌐 <b>Live Proofs:</b> <code>@TrustPay_payout</code>\n⚡️ <b>Next Batch:</b> <code>Instant Processing Active</code></blockquote>\n\n🎉 <i>যারা উইথড্র দিয়েছিলেন অনুগ্রহ করে নিজের বিকাশ/নগদ অ্যাকাউন্ট চেক করুন এবং নতুন উইথড্র দিন!</i>`
  },
  {
    id: 'tpl_9',
    number: 9,
    category: 'Support & Community',
    badge: '🔔 Payout Channel',
    title: '🔔 ৯. লাইভ পেআউট প্রুফ চ্যানেল আপডেট (Join Payout Channel)',
    message: `<b>🔔 প্রতিদিনের লাইভ পেমেন্ট প্রুফ দেখুন আমাদের অফিসিয়াল চ্যানেলে!</b>\n\n<blockquote>🌐 <b>Payout Channel:</b> <code>@TrustPay_payout</code>\n💸 <b>Updates:</b> <code>প্রতিটি উইথড্র ও ক্রিপ্টো ডেলিভারির লাইভ প্রুফ</code>\n🛡 <b>Transparency:</b> <code>১০০% স্বচ্ছ ও বিশ্বস্ত লেনদেন</code>\n⭐️ <b>Community:</b> <code>হাজারো সন্তুষ্ট ট্রেডার</code></blockquote>\n\n🚀 <i>আমাদের সকল লাইভ পেমেন্ট আপডেট দেখতে পেআউট চ্যানেলে যুক্ত থাকুন!</i>`
  },
  {
    id: 'tpl_10',
    number: 10,
    category: 'Crypto Buy/Sell',
    badge: '🪙 GRAM Special',
    title: '🪙 ১০. GRAM ও TON গ্যাস ফি অফার (GRAM & TON Gas Promo)',
    message: `<b>🪙 আপনার ওয়ালেটে TON গ্যাস ফি বা GRAM প্রয়োজন?</b>\n\n<blockquote>💎 <b>Minimum Buy:</b> <code>মাত্র ২০ টাকা থেকে শুরু!</code>\n⚡️ <b>On-Chain Speed:</b> <code>৫ সেকেন্ডে ওয়ালেটে জমা</code>\n📩 <b>Supported Wallets:</b> <code>Tonkeeper, MyTonWallet, Telegram Wallet</code>\n✅ <b>Availability:</b> <code>২৪ ঘণ্টা অটোমেটিক ডেলিভারি</code></blockquote>\n\n🚀 <i>যেকোনো এয়ারড্রপ বা ট্রানজেকশনের জন্য মুহূর্তেই TON ও GRAM কিনে নিন!</i>`
  },
  {
    id: 'tpl_11',
    number: 11,
    category: 'System & Security',
    badge: '🛡 Security Alert',
    title: '🛡 ১১. অ্যাকাউন্ট নিরাপত্তা ও সতর্কবার্তা (Security Notice)',
    message: `<b>🛡 আপনার অ্যাকাউন্ট ও ওয়ালেট নিরাপত্তার জরুরি বার্তা!</b>\n\n<blockquote>⚠️ <b>সতর্কতা ১:</b> <code>আমাদের কোনো অ্যাডমিন কখনো আপনার ওয়ালেটের Secret Phrase চায় না।</code>\n🔒 <b>সতর্কতা ২:</b> <code>সবসময় আমাদের অফিসিয়াল বট ও ওয়েব অ্যাপের মাধ্যমে লেনদেন করুন।</code>\n✅ <b>সাপোর্ট:</b> <code>যেকোনো প্রয়োজনে অ্যাপের ভেতরের সাপোর্ট অপশন ব্যবহার করুন।</code></blockquote>\n\n🛡 <i>নিরাপদে লেনদেন করুন, Trust Pay সবসময় আপনার পাশে আছে!</i>`
  },
  {
    id: 'tpl_12',
    number: 12,
    category: 'System & Security',
    badge: '⏰ Maintenance',
    title: '⏰ ১২. সাময়িক সার্ভার রক্ষণাবেক্ষণ নোটিশ (Maintenance Notice)',
    message: `<b>⏰ জরুরি সার্ভার আপগ্রেড ও রক্ষণাবেক্ষণ নোটিশ!</b>\n\n<blockquote>⏳ <b>Status:</b> <code>Scheduled Server Upgrade</code>\n🔄 <b>Purpose:</b> <code>ব্লকচেইন ও পেমেন্ট গেটওয়ে ফাস্ট করার কাজ চলছে</code>\n🛡 <b>User Balance:</b> <code>সকল ইউজারের ব্যালেন্স ১০০% নিরাপদ ও অক্ষত আছে</code></blockquote>\n\n✨ <i>খুব অল্প সময়ের মধ্যেই কাজ শেষ করে আমরা আবার লাইভ হচ্ছি। সাথে থাকার জন্য ধন্যবাদ!</i>`
  },
  {
    id: 'tpl_13',
    number: 13,
    category: 'System & Security',
    badge: '✅ Back Online',
    title: '✅ ১৩. সার্ভার মেইনটেন্যান্স শেষ — বট আবার লাইভ! (Back Online)',
    message: `<b>🎉 সার্ভার আপগ্রেড সম্পন্ন — আমরা আবার পুরোপুরি লাইভ!</b>\n\n<blockquote>✅ <b>Web App:</b> <code>100% Online &amp; Active</code>\n⚡️ <b>Auto Deposit:</b> <code>Instant SMS Verification Ready</code>\n💎 <b>Crypto Buy/Sell:</b> <code>Instant On-Chain Active</code>\n🏦 <b>Withdrawals:</b> <code>bKash &amp; Nagad Open</code></blockquote>\n\n🚀 <i>আপনাদের ধৈর্যের জন্য ধন্যবাদ! এখনই ওয়েব অ্যাপ ওপেন করে নির্বিঘ্নে লেনদেন করুন।</i>`
  },
  {
    id: 'tpl_14',
    number: 14,
    category: 'Support & Community',
    badge: '🎁 User Guide',
    title: '🎁 ১৪. নতুন ইউজারদের জন্য সহজ লেনদেন গাইড (Quick Trading Guide)',
    message: `<b>🎁 Trust Pay-তে কীভাবে সহজে লেনদেন করবেন? (Quick Guide)</b>\n\n<blockquote>💰 <b>১. Add Money:</b> <code>বিকাশ/নগদে সেন্ড মানি করে TrxID দিলেই অটো ব্যালেন্স যোগ হবে।</code>\n💎 <b>২. Buy Crypto:</b> <code>ব্যালেন্স দিয়ে TON, USDT বা GRAM কিনলে সরাসরি ওয়ালেটে যাবে।</code>\n🔄 <b>৩. Sell Crypto:</b> <code>ওয়ালেট কানেক্ট করে ক্রিপ্টো সেন্ড করলেই ব্যালেন্সে টাকা যোগ হবে।</code>\n💸 <b>৪. Withdraw:</b> <code>যেকোনো সময় বিকাশ বা নগদে ক্যাশআউট করে নিন!</code></blockquote>\n\n🚀 <i>আজই আপনার প্রথম লেনদেন শুরু করুন!</i>`
  },
  {
    id: 'tpl_15',
    number: 15,
    category: 'Support & Community',
    badge: '📞 24/7 Support',
    title: '📞 ১৫. ২৪/৭ লাইভ কাস্টমার সাপোর্ট চালু (24/7 Customer Support)',
    message: `<b>📞 যেকোনো প্রয়োজনে আমাদের ২৪/৭ কাস্টমার সাপোর্ট আপনার পাশে!</b>\n\n<blockquote>🎧 <b>Support Mode:</b> <code>In-App Live Ticket &amp; Direct Reply</code>\n⏰ <b>Response Time:</b> <code>খুবই দ্রুত সমাধান</code>\n📝 <b>Help Topics:</b> <code>TrxID, Deposit, Buy/Sell ও Withdrawal</code></blockquote>\n\n✨ <i>লেনদেন সংক্রান্ত যেকোনো প্রশ্ন থাকলে ওয়েব অ্যাপের Support অপশন থেকে মেসেজ দিন, অ্যাডমিন সরাসরি আপনার বটে উত্তর দেবেন!</i>`
  },
  {
    id: 'tpl_16',
    number: 16,
    category: 'Rate & Promo',
    badge: '💸 Low Minimum',
    title: '💸 ১৬. মাত্র ২০ টাকা থেকে ক্রিপ্টো ক্রয় চালু! (Low Minimum Buy)',
    message: `<b>💸 এখন মাত্র ২০ টাকা থেকেই ক্রিপ্টো কেনা-বেচা শুরু করুন!</b>\n\n<blockquote>💲 <b>Minimum Crypto Buy:</b> <code>মাত্র ৳২০ BDT!</code>\n💎 <b>Assets:</b> <code>TON, USDT &amp; GRAM</code>\n⚡️ <b>Delivery:</b> <code>Instant On-Chain Transfer</code>\n🏦 <b>Payment:</b> <code>bKash &amp; Nagad</code></blockquote>\n\n🔥 <i>ছোট বা বড় যেকোনো অ্যামাউন্টের ক্রিপ্টো লেনদেন করুন সম্পূর্ণ অটোমেটিক সিস্টেমে!</i>`
  },
  {
    id: 'tpl_17',
    number: 17,
    category: 'Support & Community',
    badge: '⭐️ Thank You',
    title: '⭐️ ১৭. সম্মানিত ইউজারদের প্রতি ধন্যবাদ বার্তা (Thank You Traders)',
    message: `<b>👑 Trust Pay পরিবারের সকল সদস্যকে আন্তরিক ধন্যবাদ!</b>\n\n<blockquote>⭐️ <b>Milestone:</b> <code>হাজারো সফল অটোমেটিক লেনদেন সম্পন্ন!</code>\n💎 <b>Our Promise:</b> <code>সবচেয়ে দ্রুত পেমেন্ট এবং সেরা মার্কেট রেট</code>\n🛡 <b>Trust &amp; Safety:</b> <code>১০০% অটোমেটেড ও নিরাপদ প্ল্যাটফর্ম</code></blockquote>\n\n🎉 <i>আপনাদের আস্থা ও ভালোবাসাই আমাদের এগিয়ে যাওয়ার অনুপ্রেরণা। সাথে থাকার জন্য ধন্যবাদ!</i>`
  },
  {
    id: 'tpl_18',
    number: 18,
    category: 'Crypto Buy/Sell',
    badge: '🔄 TonConnect',
    title: '🔄 ১৮. ১-ক্লিক Tonkeeper ওয়ালেট কানেক্ট সেল (1-Click Wallet Sell)',
    message: `<b>🔄 Tonkeeper বা Telegram Wallet কানেক্ট করে ১ ক্লিকে ক্রিপ্টো বিক্রি করুন!</b>\n\n<blockquote>📩 <b>Feature:</b> <code>1-Click TonConnect Auto Sell</code>\n💎 <b>Supported:</b> <code>TON, USDT (Jetton) &amp; GRAM</code>\n⚡️ <b>Verification:</b> <code>অটোমেটিক অন-চেইন ভেরিফিকেশন</code>\n💰 <b>Instant Credit:</b> <code>সাথে সাথে BDT ব্যালেন্সে টাকা জমা!</code></blockquote>\n\n🚀 <i>কপি-পেস্টের ঝামেলা ছাড়াই ওয়ালেট কানেক্ট করে মুহূর্তেই ক্রিপ্টো সেল করুন!</i>`
  },
  {
    id: 'tpl_19',
    number: 19,
    category: 'System & Security',
    badge: '⚠️ Info Notice',
    title: '⚠️ ১৯. সঠিক TrxID ও নাম্বার ব্যবহারের অনুরোধ (Accurate Info Tip)',
    message: `<b>⚠️ দ্রুত ও নির্ভুল লেনদেনের জন্য জরুরি নির্দেশনা!</b>\n\n<blockquote>📝 <b>Add Money:</b> <code>টাকা পাঠানোর পর এসএমএস থেকে সঠিক TrxID ও সঠিক টাকার পরিমাণ লিখুন।</code>\n🏦 <b>Withdraw:</b> <code>ক্যাশআউট করার সময় আপনার সচল বিকাশ বা নগদ পার্সোনাল নাম্বারটি পুনরায় চেক করুন।</code>\n⚡️ <b>Result:</b> <code>সঠিক তথ্য দিলে ১ সেকেন্ডেই কাজ সম্পন্ন হবে!</code></blockquote>\n\n✅ <i>নির্ভুল তথ্য দিন, সুপার-ফাস্ট সার্ভিস উপভোগ করুন!</i>`
  },
  {
    id: 'tpl_20',
    number: 20,
    category: 'Rate & Promo',
    badge: '👑 Weekend Promo',
    title: '👑 ২০. উইকেন্ড ধামাকা ট্রেডিং অফার! (Weekend Special Offer)',
    message: `<b>👑 উইকেন্ড স্পেশাল ধামাকা! আনলিমিটেড ক্রিপ্টো এক্সচেঞ্জ চালু!</b>\n\n<blockquote>🔥 <b>Special Offer:</b> <code>উইকেন্ড ভিআইপি রেট ও ফাস্ট ক্যাশআউট</code>\n💎 <b>Coins Ready:</b> <code>Full Reserve of TON, USDT &amp; GRAM</code>\n💸 <b>Payouts:</b> <code>Instant bKash &amp; Nagad Cashout</code>\n🎉 <b>Service:</b> <code>২৪ ঘণ্টা নন-স্টপ অটোমেটিক সার্ভিস</code></blockquote>\n\n🚀 <i>এখনই নিচের বাটনে ক্লিক করে ওয়েব অ্যাপে ঢুকে আজকের সেরা রেট দেখে নিন!</i>`
  }
];

const ANIMATED_EMOJI_PALETTE = [
  { char: '⚡️', label: 'Zap' },
  { char: '🔥', label: 'Fire' },
  { char: '💎', label: 'Gem' },
  { char: '💰', label: 'Money Bag' },
  { char: '💲', label: 'Dollar' },
  { char: '💸', label: 'Flying Cash' },
  { char: '🪙', label: 'Coin' },
  { char: '🚀', label: 'Rocket' },
  { char: '🏦', label: 'Bank' },
  { char: '📩', label: 'Wallet/Addr' },
  { char: '🌐', label: 'Globe' },
  { char: '✅', label: 'Check' },
  { char: '❌', label: 'Cross' },
  { char: '⏳', label: 'Hourglass' },
  { char: '⏰', label: 'Clock' },
  { char: '🔔', label: 'Bell' },
  { char: '📢', label: 'Megaphone' },
  { char: '🎁', label: 'Gift' },
  { char: '🎉', label: 'Party' },
  { char: '✨', label: 'Sparkles' },
  { char: '👤', label: 'User' },
  { char: '🪪', label: 'ID Card' },
  { char: '📞', label: 'Support' },
  { char: '📝', label: 'Note' },
  { char: '📉', label: 'Fee/Down' },
  { char: '📈', label: 'Rate Up' },
  { char: '🔄', label: 'Swap' },
  { char: '🛡', label: 'Shield' },
  { char: '⚠️', label: 'Warning' },
  { char: '⭐️', label: 'Star' },
  { char: '👑', label: 'Crown' }
];

export function BroadcastCenterView({ useBotDataHook, useThemeHook, apiBase = '' }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { theme: 'light' };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';
  const tk = getPearlTokens(isDark);

  const resolvedBotHook = typeof useBotDataHook === 'function' ? useBotDataHook : useNullHook;
  const botHookVal = resolvedBotHook();
  const botStats = botHookVal?.data || { users: [] };

  const [templates, setTemplates] = useState(INITIAL_20_TEMPLATES);
  const [selectedId, setSelectedId] = useState('tpl_1');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editorTitle, setEditorTitle] = useState(INITIAL_20_TEMPLATES[0].title);
  const [editorBadge, setEditorBadge] = useState(INITIAL_20_TEMPLATES[0].badge);
  const [editorMessage, setEditorMessage] = useState(INITIAL_20_TEMPLATES[0].message);

  const [target, setTarget] = useState('all');
  const [targetUserId, setTargetUserId] = useState('');
  const [includeWebAppButton, setIncludeWebAppButton] = useState(true);
  const [includePayoutButton, setIncludePayoutButton] = useState(false);
  const [alsoSendToPayoutChannel, setAlsoSendToPayoutChannel] = useState(false);
  const [customButtonText, setCustomButtonText] = useState('');
  const [customButtonUrl, setCustomButtonUrl] = useState('');

  // Dual Image Broadcast Attachment States (Method 1: Image URL Link | Method 2: Direct Image File Upload)
  const [imageMode, setImageMode] = useState('url'); // 'url' | 'upload'
  const [broadcastImageUrl, setBroadcastImageUrl] = useState('');
  const [broadcastImageBase64, setBroadcastImageBase64] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');

  const [sending, setSending] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [toast, setToast] = useState({ show: false, type: 'success', message: '' });
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  const showToast = (type, message) => {
    setToast({ show: true, type, message });
    setTimeout(() => setToast({ show: false, type: 'success', message: '' }), 4500);
  };

  const handleImageFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'দয়া করে একটি সঠিক ছবি (PNG, JPG, WEBP বা GIF) সিলেক্ট করুন!');
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      showToast('error', 'ছবির সাইজ ৭ MB এর কম হতে হবে!');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setBroadcastImageBase64(String(ev.target?.result || ''));
      setUploadedFileName(file.name);
      showToast('success', `ছবি আপলোড প্রস্তুত: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const activeImagePreviewSrc =
    imageMode === 'upload'
      ? broadcastImageBase64
      : broadcastImageUrl.trim() && /^https?:\/\//i.test(broadcastImageUrl.trim())
        ? broadcastImageUrl.trim()
        : '';

  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const res = await fetch(`${apiBase}/api/admin/broadcast/templates?_t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.templates) && json.templates.length > 0) {
            setTemplates(json.templates);
            const first = json.templates.find((t) => t.id === selectedId) || json.templates[0];
            if (first) {
              setEditorTitle(first.title);
              setEditorBadge(first.badge);
              setEditorMessage(first.message);
            }
          }
          if (Array.isArray(json.logs)) {
            setLogs(json.logs);
          }
        }
      } catch (e) {
        console.warn('Template fetch fallback to built-in 20 templates:', e.message);
      }
    };
    loadTemplates();
  }, [apiBase]);

  const handleSelectTemplate = (tpl) => {
    setSelectedId(tpl.id);
    setEditorTitle(tpl.title);
    setEditorBadge(tpl.badge);
    setEditorMessage(tpl.message);
    setBroadcastResult(null);
  };

  const handleInsertEmoji = (emojiChar) => {
    const textarea = document.getElementById('broadcast-msg-editor');
    if (textarea) {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const nextMsg = editorMessage.slice(0, start) + emojiChar + editorMessage.slice(end);
      setEditorMessage(nextMsg);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + emojiChar.length, start + emojiChar.length);
      }, 10);
    } else {
      setEditorMessage((prev) => prev + ' ' + emojiChar);
    }
  };

  const handleWrapTag = (openTag, closeTag) => {
    const textarea = document.getElementById('broadcast-msg-editor');
    if (!textarea) {
      setEditorMessage((prev) => `${prev}\n${openTag}Text${closeTag}`);
      return;
    }
    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const selected = editorMessage.slice(start, end) || 'লেখা লিখুন';
    const nextMsg = editorMessage.slice(0, start) + openTag + selected + closeTag + editorMessage.slice(end);
    setEditorMessage(nextMsg);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    }, 10);
  };

  const handleSaveCurrentTemplate = async () => {
    setSavingTemplate(true);
    try {
      const updatedList = templates.map((t) =>
        t.id === selectedId
          ? { ...t, title: editorTitle, badge: editorBadge, message: editorMessage }
          : t
      );
      setTemplates(updatedList);

      const res = await fetch(`${apiBase}/api/admin/broadcast/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templates: updatedList })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save template');
      showToast('success', `Template #${updatedList.find((t) => t.id === selectedId)?.number || ''} saved to database!`);
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleResetTemplates = async () => {
    if (!window.confirm('আপনি কি ২০টি কাস্টম মেসেজ টেমপ্লেট ডিফল্ট অবস্থায় রিসেট করতে চান?')) return;
    setSavingTemplate(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/broadcast/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetAll: true })
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.templates)) {
        setTemplates(json.templates);
        const curr = json.templates.find((t) => t.id === selectedId) || json.templates[0];
        if (curr) {
          setEditorTitle(curr.title);
          setEditorBadge(curr.badge);
          setEditorMessage(curr.message);
        }
        showToast('success', 'All 20 templates restored to default!');
      }
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSendBroadcast = async () => {
    if (!editorMessage.trim()) {
      showToast('error', 'মেসেজ খালি রাখা যাবে না!');
      return;
    }
    if (target === 'single' && !targetUserId.trim()) {
      showToast('error', 'সিঙ্গেল ইউজারের জন্য সঠিক Telegram User ID দিন!');
      return;
    }

    const confirmText =
      target === 'single'
        ? `আপনি কি ইউজার আইডি (${targetUserId.trim()})-তে এই অ্যানিমেটেড মেসেজটি পাঠাতে চান?`
        : `আপনি কি বটের সকল ইউজারের কাছে এই অ্যানিমেটেড ব্রডকাস্ট মেসেজটি পাঠাতে চান?`;
    if (!window.confirm(confirmText)) return;

    setSending(true);
    setBroadcastResult(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/broadcast/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: editorMessage,
          target,
          targetUserId: targetUserId.trim(),
          includeWebAppButton,
          includePayoutButton,
          customButtonText: customButtonText.trim(),
          customButtonUrl: customButtonUrl.trim(),
          alsoSendToPayoutChannel,
          templateTitle: editorTitle,
          imageUrl: imageMode === 'url' ? broadcastImageUrl.trim() : '',
          imageBase64: imageMode === 'upload' ? broadcastImageBase64 : ''
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Broadcast failed');
      }
      setBroadcastResult(json);
      if (json.log) {
        setLogs((prev) => [json.log, ...prev.slice(0, 14)]);
      }
      showToast('success', `সফলভাবে ${json.sentCount} জন ইউজারের কাছে প্রিমিয়াম অ্যানিমেটেড মেসেজ পাঠানো হয়েছে!`);
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setSending(false);
    }
  };

  // Count how many animated emojis are in editorMessage
  const animatedEmojiCount = useMemo(() => {
    let count = 0;
    for (const item of ANIMATED_EMOJI_PALETTE) {
      const base = item.char.replace(/\uFE0F/g, '');
      const matches = editorMessage.split(base).length - 1;
      if (matches > 0) count += matches;
    }
    return count;
  }, [editorMessage]);

  const categories = [
    'All',
    'Rate & Promo',
    'Instant Cashout',
    'Crypto Buy/Sell',
    'Deposit & Bonus',
    'System & Security',
    'Support & Community'
  ];

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const matchCat = selectedCategory === 'All' || t.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q) ||
        t.badge.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [templates, selectedCategory, searchQuery]);

  const totalUsersCount = Array.isArray(botStats?.users)
    ? botStats.users.filter((u) => u.id !== '12345' && u.id !== '123456789').length
    : 0;
  const withBalanceUsersCount = Array.isArray(botStats?.users)
    ? botStats.users.filter((u) => (parseFloat(u.balance) || 0) > 0).length
    : 0;

  return (
    <div className="space-y-5 pb-8 tp-tab-in">
      <PearlToast
        show={toast.show}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast({ ...toast, show: false })}
      />

      {/* 1. Botanical Pearl Header + Quick Template Selector Pod */}
      <div className={`relative overflow-hidden rounded-[28px] p-5 sm:p-6 space-y-4 ${tk.pod}`}>
        <LotusWatermark isDark={isDark} />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] flex items-center justify-center text-white shadow-[0_10px_24px_-6px_rgba(168,85,247,0.52)] shrink-0">
              <Send size={21} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className={`text-lg sm:text-xl font-black tracking-tight ${tk.heading}`}>
                  Telegram Bot Broadcast Studio
                </h1>
                <span className="px-3 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white uppercase tracking-wider inline-flex items-center gap-1 shadow-[0_6px_16px_-6px_rgba(168,85,247,0.5)]">
                  <Sparkles size={11} /> Animated &lt;tg-emoji&gt;
                </span>
              </div>
              <p className={`text-[11.5px] font-medium mt-0.5 ${tk.muted}`}>
                বাম পাশে মেসেজ ও ছবি সাজান এবং ডান পাশে লাইভ টেলিগ্রাম প্রিভিউ দেখে ১ ক্লিকেই ব্রডকাস্ট করুন (স্ক্রল করার ঝামেলা নেই!)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div
              className={`px-3.5 py-1.5 rounded-full border inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-[#171530] border-violet-400/25 text-violet-200'
                  : 'bg-violet-50 border-violet-200/80 text-violet-800'
              }`}
            >
              <Users size={14} className={isDark ? 'text-violet-300' : 'text-violet-600'} />
              <span className="text-xs font-black">{totalUsersCount} Users</span>
            </div>

            <div
              className={`px-3.5 py-1.5 rounded-full border inline-flex items-center gap-1.5 ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <Sparkles size={14} />
              <span className="text-xs font-black">{animatedEmojiCount} Emojis</span>
            </div>

            <button
              type="button"
              onClick={() => setTemplateDrawerOpen((prev) => !prev)}
              className={`px-4 py-1.5 rounded-full text-xs font-black border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                templateDrawerOpen
                  ? 'bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white border-transparent shadow-[0_10px_22px_-8px_rgba(168,85,247,0.55)]'
                  : isDark
                    ? 'bg-[#171530] border-violet-400/30 text-violet-200 hover:bg-violet-500/20'
                    : 'bg-white border-violet-200/90 text-violet-700 hover:bg-violet-50 shadow-[0_6px_16px_-8px_rgba(109,40,217,0.2)]'
              }`}
            >
              <Layers size={13} />
              <span>{templateDrawerOpen ? '▲ টেমপ্লেট লিস্ট লুকান' : '📚 সব ২০টি টেমপ্লেট দেখুন'}</span>
            </button>
          </div>
        </div>

        {/* Horizontal Quick-Select Pills for all 20 Templates */}
        <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          <span className={`text-[10px] font-black uppercase tracking-wider shrink-0 mr-1 ${tk.muted}`}>
            Quick Templates:
          </span>
          {templates.map((tpl) => {
            const isSelected = tpl.id === selectedId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-black whitespace-nowrap transition-all cursor-pointer shrink-0 border inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white border-transparent shadow-[0_8px_18px_-6px_rgba(168,85,247,0.52)]'
                    : isDark
                      ? 'bg-[#171530] border-violet-500/20 text-violet-200/80 hover:text-white hover:border-violet-400/45'
                      : 'bg-[#FAF8FF] border-violet-200/75 text-[#1E1B4B] hover:bg-violet-50 hover:border-violet-300'
                }`}
              >
                <span>#{tpl.number}</span>
                <span>{tpl.badge}</span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Full 20-Template Drawer */}
        {templateDrawerOpen && (
          <div className={`relative z-10 p-4 rounded-[22px] border space-y-3 tp-tab-in ${tk.softPod}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition-all border ${
                      selectedCategory === cat
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white border-transparent'
                        : isDark
                          ? 'bg-[#111022] border-violet-500/20 text-violet-200/75 hover:text-white'
                          : 'bg-white border-violet-200/80 text-[#64618A] hover:text-[#1E1B4B]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="টেমপ্লেট খুঁজুন..."
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border outline-none ${tk.input}`}
                />
                <button
                  type="button"
                  onClick={handleResetTemplates}
                  disabled={savingTemplate}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer inline-flex items-center gap-1.5 transition-all disabled:opacity-50 ${
                    isDark
                      ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                      : 'bg-white border-violet-200 text-violet-700 hover:bg-violet-50'
                  }`}
                >
                  {savingTemplate ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                  Reset All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
              {filteredTemplates.map((tpl) => {
                const isSelected = tpl.id === selectedId;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      handleSelectTemplate(tpl);
                      setTemplateDrawerOpen(false);
                    }}
                    className={`p-3 rounded-[18px] border transition-all cursor-pointer ${
                      isSelected
                        ? isDark
                          ? 'bg-violet-500/20 border-violet-400'
                          : 'bg-violet-50 border-violet-400 shadow-[0_6px_16px_-8px_rgba(124,58,237,0.28)]'
                        : isDark
                          ? 'bg-[#111022] border-violet-500/15 hover:border-violet-400/40'
                          : 'bg-white border-violet-200/70 hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black mb-1">
                      <span className={isDark ? 'text-violet-300' : 'text-violet-700'}>
                        #{tpl.number} • {tpl.badge}
                      </span>
                      <span className={tk.muted}>{tpl.category}</span>
                    </div>
                    <div className={`text-xs font-black line-clamp-1 ${tk.heading}`}>{tpl.title}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Balanced Side-by-Side Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN (7 Cols): Message & Image Composer Pearl Pod */}
        <div className={`lg:col-span-7 rounded-[28px] p-5 sm:p-6 flex flex-col justify-between space-y-4 ${tk.pod}`}>
          <div className="space-y-4">
            {/* Title + Save Template Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="px-3 py-1 rounded-full text-[10.5px] font-black bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shrink-0">
                  #{templates.find((t) => t.id === selectedId)?.number || 1}
                </span>
                <input
                  type="text"
                  value={editorTitle}
                  onChange={(e) => setEditorTitle(e.target.value)}
                  placeholder="Template Title..."
                  className={`flex-1 px-4 py-2 rounded-full text-xs font-black border outline-none transition-all ${tk.input}`}
                />
              </div>

              <button
                type="button"
                onClick={handleSaveCurrentTemplate}
                disabled={savingTemplate}
                className="pl-2 pr-4 py-1.5 rounded-full text-[11px] font-black bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981] hover:brightness-105 active:scale-[0.98] text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.48)] inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                <span className="w-5 h-5 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                  {savingTemplate ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                </span>
                <span>{savingTemplate ? 'Saving...' : 'Save Template'}</span>
              </button>
            </div>

            {/* Compact Emoji Bar + HTML Formatting Toolbar */}
            <div className={`p-3.5 rounded-[22px] border space-y-2.5 ${tk.softPod}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-[11px] font-black inline-flex items-center gap-1.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                  <Sparkles size={13} className="text-amber-500" />
                  <span>ক্লিক করলেই অ্যানিমেটেড ইমোজি যুক্ত হবে:</span>
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<b>', '</b>')}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black border cursor-pointer transition-colors ${
                      isDark
                        ? 'bg-[#111022] border-violet-500/25 text-violet-200 hover:bg-violet-500/20'
                        : 'bg-white border-violet-200 text-[#1E1B4B] hover:bg-violet-50'
                    }`}
                  >
                    <b>B</b> Bold
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<blockquote>', '</blockquote>')}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition-colors ${
                      isDark
                        ? 'bg-[#111022] border-violet-500/25 text-violet-200 hover:bg-violet-500/20'
                        : 'bg-white border-violet-200 text-[#1E1B4B] hover:bg-violet-50'
                    }`}
                  >
                    ❝ Box
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<code>', '</code>')}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border cursor-pointer transition-colors ${
                      isDark
                        ? 'bg-[#111022] border-violet-500/25 text-violet-200 hover:bg-violet-500/20'
                        : 'bg-white border-violet-200 text-[#1E1B4B] hover:bg-violet-50'
                    }`}
                  >
                    &lt;/&gt; Code
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<i>', '</i>')}
                    className={`px-2.5 py-1 rounded-full text-[10px] italic font-bold border cursor-pointer transition-colors ${
                      isDark
                        ? 'bg-[#111022] border-violet-500/25 text-violet-200 hover:bg-violet-500/20'
                        : 'bg-white border-violet-200 text-[#1E1B4B] hover:bg-violet-50'
                    }`}
                  >
                    I Italic
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ANIMATED_EMOJI_PALETTE.map((item) => (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => handleInsertEmoji(item.char)}
                    title={`Insert Animated ${item.label} (${item.char})`}
                    className={`w-8 h-8 rounded-[12px] text-sm border transition-all hover:scale-110 active:scale-95 cursor-pointer flex items-center justify-center ${
                      isDark
                        ? 'bg-[#111022] border-violet-500/20 hover:border-violet-400'
                        : 'bg-white border-violet-200/75 hover:border-violet-400 shadow-[0_4px_10px_-6px_rgba(109,40,217,0.2)]'
                    }`}
                  >
                    <span>{item.char}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Message Editor Textarea */}
            <textarea
              id="broadcast-msg-editor"
              rows={6}
              value={editorMessage}
              onChange={(e) => setEditorMessage(e.target.value)}
              placeholder="আপনার ব্রডকাস্ট মেসেজ এখানে লিখুন অথবা উপর থেকে যেকোনো রেডি মেসেজ সিলেক্ট করুন..."
              className={`w-full p-4 rounded-[22px] text-xs font-semibold leading-relaxed border outline-none font-mono transition-all ${tk.input}`}
            />

            {/* Dual Image Attachment Section: Image URL Link OR Direct Image File Upload */}
            <div className={`p-4 rounded-[22px] border space-y-3 ${tk.softPod}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className={`text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                  <ImageIcon size={13} /> ব্রডকাস্ট ছবি / ব্যানার (Image Link অথবা Upload)
                </div>

                <div
                  className={`inline-flex items-center gap-1 p-1 rounded-full border ${
                    isDark ? 'bg-[#111022] border-violet-500/20' : 'bg-white border-violet-200/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setImageMode('url')}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-black transition-all cursor-pointer inline-flex items-center gap-1 ${
                      imageMode === 'url'
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-xs'
                        : tk.muted
                    }`}
                  >
                    <LinkIcon size={11} /> ১. Image Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode('upload')}
                    className={`px-3 py-1 rounded-full text-[10.5px] font-black transition-all cursor-pointer inline-flex items-center gap-1 ${
                      imageMode === 'upload'
                        ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white shadow-xs'
                        : tk.muted
                    }`}
                  >
                    <Upload size={11} /> ২. Image Upload
                  </button>
                </div>
              </div>

              {imageMode === 'url' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={broadcastImageUrl}
                    onChange={(e) => setBroadcastImageUrl(e.target.value)}
                    placeholder="ছবির সরাসরি লিংক পেস্ট করুন (https://.../banner.jpg বা .png)..."
                    className={`flex-1 px-4 py-2.5 rounded-full text-xs font-bold border outline-none transition-all ${tk.input}`}
                  />
                  {broadcastImageUrl && (
                    <button
                      type="button"
                      onClick={() => setBroadcastImageUrl('')}
                      className={`w-9 h-9 rounded-full text-xs font-black border cursor-pointer inline-flex items-center justify-center shrink-0 ${
                        isDark
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : 'bg-rose-50 text-rose-600 border-rose-200'
                      }`}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <label
                    className={`flex-1 px-4 py-2.5 rounded-full border-2 border-dashed text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      isDark
                        ? 'bg-[#111022] border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
                        : 'bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <ArrowDownToLine size={14} />
                    <span className="truncate">
                      {uploadedFileName ? `সিলেক্টেড: ${uploadedFileName}` : 'কম্পিউটার বা গ্যালারি থেকে ছবি আপলোড করুন'}
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageFileUpload} className="hidden" />
                  </label>
                  {broadcastImageBase64 && (
                    <button
                      type="button"
                      onClick={() => {
                        setBroadcastImageBase64('');
                        setUploadedFileName('');
                      }}
                      className={`px-3.5 py-2.5 rounded-full text-xs font-black border cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                        isDark
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : 'bg-rose-50 text-rose-600 border-rose-200'
                      }`}
                    >
                      <X size={12} /> সরান
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Target Audience & Inline Buttons Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Target Audience */}
              <div className={`p-4 rounded-[22px] border space-y-2.5 ${tk.softPod}`}>
                <div className={`text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                  <Users size={13} /> কাদের পাঠাবেন (Target Audience)
                </div>

                <div className="space-y-2">
                  <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'all'}
                      onChange={() => setTarget('all')}
                      className="accent-violet-600"
                    />
                    <span>সকল ইউজার ({totalUsersCount} Users)</span>
                  </label>

                  <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'with_balance'}
                      onChange={() => setTarget('with_balance')}
                      className="accent-violet-600"
                    />
                    <span>ব্যালেন্স থাকা ইউজার ({withBalanceUsersCount} Users)</span>
                  </label>

                  <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'single'}
                      onChange={() => setTarget('single')}
                      className="accent-violet-600"
                    />
                    <span>সিঙ্গেল ইউজার আইডি (Test DM)</span>
                  </label>
                </div>

                {target === 'single' && (
                  <input
                    type="text"
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    placeholder="User ID (e.g. 8799135330)"
                    className={`w-full px-3.5 py-2 rounded-full text-xs font-bold border outline-none ${tk.input}`}
                  />
                )}
              </div>

              {/* Inline Buttons & Channel Options */}
              <div className={`p-4 rounded-[22px] border space-y-2.5 ${tk.softPod}`}>
                <div className={`text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                  <Zap size={13} /> মেসেজের নিচের বাটন (Inline Buttons)
                </div>

                <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                  <input
                    type="checkbox"
                    checked={includeWebAppButton}
                    onChange={(e) => setIncludeWebAppButton(e.target.checked)}
                    className="accent-violet-600 w-3.5 h-3.5 rounded"
                  />
                  <span>&ldquo;🚀 Trust Pay ওপেন করুন&rdquo; বাটন</span>
                </label>

                <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                  <input
                    type="checkbox"
                    checked={includePayoutButton}
                    onChange={(e) => setIncludePayoutButton(e.target.checked)}
                    className="accent-violet-600 w-3.5 h-3.5 rounded"
                  />
                  <span>&ldquo;📢 পেআউট চ্যানেল&rdquo; বাটন</span>
                </label>

                <label className={`flex items-center gap-2.5 text-xs font-bold cursor-pointer ${tk.heading}`}>
                  <input
                    type="checkbox"
                    checked={alsoSendToPayoutChannel}
                    onChange={(e) => setAlsoSendToPayoutChannel(e.target.checked)}
                    className="accent-emerald-600 w-3.5 h-3.5 rounded"
                  />
                  <span>পেআউট চ্যানেলেও ফরওয়ার্ড করুন</span>
                </label>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <input
                    type="text"
                    value={customButtonText}
                    onChange={(e) => setCustomButtonText(e.target.value)}
                    placeholder="কাস্টম বাটন নাম"
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border outline-none ${tk.input}`}
                  />
                  <input
                    type="url"
                    value={customButtonUrl}
                    onChange={(e) => setCustomButtonUrl(e.target.value)}
                    placeholder="https://t.me/..."
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border outline-none ${tk.input}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 Cols): Live Telegram Preview + Send CTA + Delivery Logs */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          {/* Live Telegram Bot Phone-Style Preview Pearl Pod */}
          <div className={`rounded-[28px] p-5 space-y-4 ${tk.pod}`}>
            <div className="p-4 rounded-[22px] bg-[#0e1621] border border-sky-500/30 text-white space-y-3 shadow-inner">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-black text-sky-400">
                    📱 Live Telegram Bot Preview
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/25">
                  {animatedEmojiCount} Animated &lt;tg-emoji&gt;
                </span>
              </div>

              <style>{`
                .tg-preview-bubble blockquote {
                  border-left: 3px solid #38bdf8;
                  background: rgba(56, 189, 248, 0.1);
                  padding: 8px 12px;
                  border-radius: 8px;
                  margin: 8px 0;
                }
                .tg-preview-bubble code {
                  background: rgba(15, 23, 42, 0.75);
                  color: #7dd3fc;
                  padding: 1px 5px;
                  border-radius: 4px;
                  font-family: monospace;
                }
              `}</style>

              <div className="bg-[#182533] border border-slate-700/60 rounded-2xl overflow-hidden shadow-lg max-h-[340px] overflow-y-auto custom-scrollbar">
                {activeImagePreviewSrc && (
                  <img
                    src={activeImagePreviewSrc}
                    alt="Telegram Photo Preview"
                    className="w-full max-h-48 object-cover border-b border-slate-700/60"
                  />
                )}
                <div
                  className="tg-preview-bubble p-3.5 text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-100"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeTelegramPreviewHtml(editorMessage || '')
                  }}
                />
              </div>

              {/* Inline Keyboard Preview */}
              {(includeWebAppButton || includePayoutButton || (customButtonText && customButtonUrl)) && (
                <div className="space-y-1.5">
                  {(includeWebAppButton || includePayoutButton) && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {includeWebAppButton && (
                        <div className="py-2 px-3 rounded-xl bg-[#2b5278]/85 text-center text-xs font-bold text-white border border-sky-400/20">
                          🚀 Trust Pay ওপেন করুন
                        </div>
                      )}
                      {includePayoutButton && (
                        <div className="py-2 px-3 rounded-xl bg-[#2b5278]/85 text-center text-xs font-bold text-white border border-sky-400/20">
                          📢 পেআউট চ্যানেল
                        </div>
                      )}
                    </div>
                  )}
                  {customButtonText && customButtonUrl && (
                    <div className="py-2 px-3 rounded-xl bg-[#2b5278]/85 text-center text-xs font-bold text-white border border-sky-400/20">
                      {customButtonText}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Broadcast Status Banner */}
            {broadcastResult && (
              <div
                className={`p-3.5 rounded-[20px] border flex items-center justify-between gap-2 ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={20} className={isDark ? 'text-emerald-300 shrink-0' : 'text-emerald-600 shrink-0'} />
                  <div>
                    <div className={`text-xs font-black ${isDark ? 'text-white' : 'text-emerald-950'}`}>
                      {broadcastResult.message}
                    </div>
                    <div className={`text-[10.5px] font-bold mt-0.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      Targeted: <b>{broadcastResult.totalTargeted}</b> • Delivered: <b>{broadcastResult.sentCount}</b> • Unreachable: <b>{broadcastResult.failedCount}</b>
                      {broadcastResult.payoutChannelSent ? ' • Channel ✅' : ''}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Main Signature Violet-Magenta Pill Send Broadcast Button */}
            <button
              type="button"
              onClick={handleSendBroadcast}
              disabled={sending}
              className="w-full py-3.5 px-5 rounded-full font-black text-xs sm:text-sm tracking-wide bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] hover:brightness-105 active:scale-[0.99] text-white shadow-[0_14px_32px_-10px_rgba(168,85,247,0.58)] flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="w-7 h-7 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0">
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              </span>
              <span>
                {sending
                  ? 'Broadcasting Animated Message...'
                  : target === 'single'
                    ? `Send Test Message to User (${targetUserId || '...'})`
                    : target === 'with_balance'
                      ? `Broadcast to ${withBalanceUsersCount} Users With Balance`
                      : `Broadcast Animated Message to All ${totalUsersCount} Users`}
              </span>
            </button>
          </div>

          {/* Compact Recent Broadcast Delivery Logs Pearl Pod */}
          <div className={`rounded-[28px] p-5 flex-1 ${tk.pod}`}>
            <div className="flex items-center gap-2.5 mb-3">
              <div
                className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-violet-500/15 border-violet-400/25 text-violet-300'
                    : 'bg-violet-50 border-violet-200/80 text-violet-600'
                }`}
              >
                <Clock size={16} />
              </div>
              <h3 className={`font-black text-xs uppercase tracking-wider ${tk.heading}`}>
                Recent Broadcast Delivery Logs
              </h3>
            </div>

            {logs.length === 0 ? (
              <p className={`text-xs py-5 text-center font-semibold ${tk.muted}`}>
                No broadcasts sent in this session yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                {logs.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-[18px] border flex items-center justify-between gap-2 text-xs ${tk.softPod}`}
                  >
                    <div className="min-w-0">
                      <div className={`font-black truncate ${tk.heading}`}>{item.templateTitle}</div>
                      <div className={`text-[10.5px] mt-0.5 ${tk.muted}`}>
                        Target:{' '}
                        <span className={`font-extrabold uppercase ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                          {item.target}
                        </span>{' '}
                        • Delivered:{' '}
                        <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>{item.sentCount}</b>/{item.totalTargeted}
                        {item.payoutChannelSent ? ' • Channel ✅' : ''}
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold whitespace-nowrap shrink-0 ${tk.muted}`}>
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
