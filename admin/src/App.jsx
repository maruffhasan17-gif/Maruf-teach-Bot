import React, { useState, useEffect, useMemo, useRef, useCallback, createContext, useContext } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Wallet, 
  ShoppingCart, 
  Repeat, 
  CreditCard, 
  Users, 
  Settings, 
  ShieldAlert, 
  Zap, 
  Sun, 
  Moon, 
  Copy, 
  CheckCircle2, 
  XCircle, 
  ExternalLink, 
  PlusCircle, 
  RefreshCw, 
  Search, 
  Filter, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowDownToLine, 
  Send, 
  Check, 
  X, 
  AlertTriangle, 
  TrendingUp, 
  Clock, 
  Sparkles, 
  Sliders, 
  LogOut, 
  ChevronRight, 
  Info, 
  Shield,
  Gem,
  Coins,
  CircleDollarSign,
  DollarSign,
  ArrowRight,
  Crown,
  Ban,
  Unlock,
  Lock,
  ArrowUpDown,
  MinusCircle,
  BadgeCheck,
  Fuel,
  ShieldCheck,
  Activity,
  QrCode,
  Trophy,
  Gift,
  Menu
} from 'lucide-react';
import { TonConnectUIProvider, TonConnectButton, useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';
import { 
  InfographicConcentricRings, 
  InfographicBarChart, 
  InfographicWaveChart, 
  InfographicRadarGauge, 
  InfographicPillSliders, 
  InfographicLineChart 
} from './components/DashboardCharts';
import TreasuryDepositPage, { NetworkLogo, AssetLogo, ExchangeLogo } from './components/TreasuryDepositPage';
import FinancialHistoryHub from './components/FinancialHistoryHub';
import DailyProfitLedger from './components/DailyProfitLedger';
import TasksAdsManager from './components/TasksAdsManager';
import ApiPayoutManager from './components/ApiPayoutManager';
import UsdtBep20VaultPanel from './components/UsdtBep20VaultPanel';
import SecretVaultControlPanel from './components/SecretVaultControlPanel';
import SystemAndApiHub from './components/SystemAndApiHub';
import AiCommunityHub from './components/AiCommunityHub';
import brandLogo from './assets/logo.png';

export const API_BASE = (function() {
  if (typeof window === 'undefined') return 'https://tp-admin-maruf.onrender.com';
  if (window.__TP_API_BASE) return String(window.__TP_API_BASE).replace(/\/+$/, '');
  if (window.location.protocol === 'file:' || window.location.hostname === 'appassets.androidplatform.net') return 'https://tp-admin-maruf.onrender.com';
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') return '';
  if (window.location.hostname.includes('trustpay-bot.com') || window.location.hostname.includes('onrender.com')) return window.location.origin;
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  return 'https://tp-admin-maruf.onrender.com';
})();

export const ADMIN_TOKEN_KEY = 'trustpay_admin_token';
export const ADMIN_EMAIL_KEY = 'trustpay_admin_email';
export const ADMIN_ROLE_KEY = 'trustpay_admin_role';

export function isMobileDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || navigator.vendor || window.opera || '';
  const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS|FxiOS|Telegram/i;
  if (mobileRegex.test(ua)) return true;
  if (window.Telegram?.WebApp?.initData) return true;
  if (window.innerWidth < 900 && ('ontouchstart' in window || navigator.maxTouchPoints > 1)) return true;
  return false;
}

// Automatically attach Admin Bearer Token ONLY to trusted same-origin / API_BASE backend requests
if (typeof window !== 'undefined' && !window.__trustpayFetchWrapped) {
  window.__trustpayFetchWrapped = true;
  const originalFetch = window.fetch.bind(window);
  const trustedOrigins = new Set([window.location.origin]);
  try { trustedOrigins.add(new URL(API_BASE, window.location.origin).origin); } catch (_) {}
  window.fetch = async (input, init = {}) => {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    let isTrustedApiCall = false;
    try {
      const parsed = new URL(urlStr, window.location.origin);
      isTrustedApiCall = trustedOrigins.has(parsed.origin) && parsed.pathname.startsWith('/api/');
    } catch (_) {
      isTrustedApiCall = false;
    }
    if (isTrustedApiCall) {
      const token = localStorage.getItem(ADMIN_TOKEN_KEY);
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input?.headers : undefined) || {});
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      init = { ...init, headers };
    }
    const response = await originalFetch(input, init);
    if (isTrustedApiCall && response.status === 401 && !urlStr.includes('/api/admin/login')) {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('trustpay-admin-unauth'));
    }
    return response;
  };
}

// Strict DOMParser allowlist sanitizer for Telegram HTML Broadcast Preview (zero XSS bypass!)
function sanitizeTelegramPreviewHtml(rawHtml) {
  const str = String(rawHtml || '');
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'CODE', 'PRE', 'BLOCKQUOTE', 'A', 'BR', 'SPAN', 'TG-SPOILER']);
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

// Theme Context for Light / Dark Mode
const ThemeContext = createContext({
  theme: 'dark',
  toggleTheme: () => {}
});

export const useTheme = () => useContext(ThemeContext);

// Format BD Phone number with leading 0
export function formatBdPhone(num) {
  if (!num) return 'N/A';
  let str = String(num).trim();
  if (str.startsWith('+880')) str = '0' + str.slice(4);
  else if (str.startsWith('880')) str = '0' + str.slice(3);
  else if (str.startsWith('1') && str.length === 10) str = '0' + str;
  return str;
}

// Format readable timestamp
export function formatTimestamp(ts) {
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
  } catch (e) {}
  return 'Recent';
}

// Lightweight pending counts hook for sidebar notification badges (0 heavy Firestore reads)
function usePendingCounts() {
  const [counts, setCounts] = useState({ pendingBuys: 0, pendingWithdrawals: 0 });

  useEffect(() => {
    let isMounted = true;
    const fetchCounts = async () => {
      try {
        let res = await fetch(`${API_BASE}/api/admin/pending-counts?_t=${Date.now()}`);
        if (!res.ok && API_BASE !== 'https://maruf-teach-bot.onrender.com') {
          res = await fetch(`https://maruf-teach-bot.onrender.com/api/admin/pending-counts?_t=${Date.now()}`);
        }
        if (res.ok) {
          const d = await res.json();
          if (isMounted && d) {
            setCounts({
              pendingBuys: d.pendingBuys || 0,
              pendingWithdrawals: d.pendingWithdrawals || 0
            });
          }
        }
      } catch (_) {}
    };

    fetchCounts();
    return () => {
      isMounted = false;
    };
  }, []);

  return counts;
}

// Dedicated User Database Hook (loads ONLY when viewing /users menu, 0 Firestore reads)
function useUsersData() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUsers = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      let res;
      try {
        res = await fetch(`${API_BASE}/api/admin/users?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        res = await fetch(`${API_BASE}/api/stats?_t=${Date.now()}`);
      }
      const json = await res.json();
      if (json && Array.isArray(json.users)) {
        setUsers(json.users);
      }
    } catch (err) {
      console.error("Error fetching users:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return { users, loading, refreshing, refresh: () => fetchUsers(true) };
}

// Global data hook (loads platform overview, balances & rates)
function useBotData() {
  const [data, setData] = useState({ 
    users: [], 
    failedScreenshots: [],
    tonBalance: "0.00", 
    tonNativeBalance: "0.00",
    tonUsdtBalance: "0.00",
    gramBalance: "0.00",
    evmBalance: "0.00", 
    evmAddress: "Loading...", 
    tonAddress: "Loading..." 
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      let res;
      try {
        res = await fetch(`${API_BASE}/api/stats?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        if (API_BASE !== 'https://maruf-teach-bot.onrender.com') {
          res = await fetch(`https://maruf-teach-bot.onrender.com/api/stats?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        } else {
          throw err;
        }
      }
      const json = await res.json();
      if (json) {
        if (!json.gramBalance || json.gramBalance === '0.00' || parseFloat(json.gramBalance) === 0) {
          json.gramBalance = json.tonNativeBalance || json.tonBalance || '0.00';
        }
        setData(json);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Error fetching stats:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData(false);
    // On-Demand Only: Loads once upon navigation, zero auto-polling to preserve Firestore read limits
  }, []);

  return { data, loading, refreshing, lastUpdated, refresh: () => fetchData(true) };
}

// Route-aware Lazy Orders Hook (loads ONLY requested tab: 'buys', 'sells', 'withdrawals', or full)
function useOrdersData(filterType = null) {
  const [orders, setOrders] = useState({ buys: [], sells: [], withdrawals: [], deposits: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchOrders = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const typeParam = filterType ? `?type=${filterType}` : '?';
      const refreshParam = isManual ? '&refresh=true' : '';
      const url = `${API_BASE}/api/admin/orders${typeParam}&_t=${Date.now()}${refreshParam}`;
      let res;
      try {
        res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        if (API_BASE !== 'https://maruf-teach-bot.onrender.com') {
          res = await fetch(`https://maruf-teach-bot.onrender.com/api/admin/orders${typeParam}&_t=${Date.now()}${refreshParam}`);
        } else {
          throw err;
        }
      }
      const json = await res.json();
      if (json) {
        setOrders(prev => ({
          buys: Array.isArray(json.buys) ? json.buys : (filterType && filterType !== 'buys' ? prev.buys : []),
          sells: Array.isArray(json.sells) ? json.sells : (filterType && filterType !== 'sells' ? prev.sells : []),
          withdrawals: Array.isArray(json.withdrawals) ? json.withdrawals : (filterType && filterType !== 'withdrawals' ? prev.withdrawals : []),
          deposits: Array.isArray(json.deposits) ? json.deposits : (filterType && filterType !== 'deposits' ? prev.deposits : [])
        }));
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Error fetching orders:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders(false);
    // On-Demand Only: Loads only the specific page's data when entering the page. Zero background burn!
  }, [filterType]);

  return { orders, loading, refreshing, lastUpdated, refresh: () => fetchOrders(true) };
}

// Toast notification component
function Toast({ show, type = 'success', message, onClose }) {
  if (!show) return null;
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border text-sm font-bold animate-in slide-in-from-bottom-5 duration-200 ${
      type === 'success' 
        ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200 backdrop-blur-md' 
        : 'bg-rose-950/90 border-rose-500/40 text-rose-200 backdrop-blur-md'
    }`}>
      {type === 'success' ? <CheckCircle2 size={18} className="text-emerald-400 shrink-0" /> : <XCircle size={18} className="text-rose-400 shrink-0" />}
      <span>{message}</span>
      <button onClick={onClose} className="ml-2 text-slate-400 hover:text-white cursor-pointer">
        <X size={15} />
      </button>
    </div>
  );
}

// Sidebar Component (Large Icons + Slide-Down Underneath Section Name Animation)
// =========================================================================
// Stable opaque browser device fingerprint for Zero-Trust Vault Armor (stored locally, zero invasive downloads)
function getAdminDeviceFp() {
  try {
    let fp = localStorage.getItem('tp_dev_fp_v1');
    if (!fp) {
      const raw = `${navigator.userAgent || ''}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone || ''}|${Math.random().toString(36).slice(2)}|${Date.now()}`;
      let h = 0;
      for (let i = 0; i < raw.length; i++) h = ((h << 5) - h + raw.charCodeAt(i)) | 0;
      fp = `tpfp_${Math.abs(h).toString(36)}_${Date.now().toString(36)}`;
      localStorage.setItem('tp_dev_fp_v1', fp);
    }
    return fp;
  } catch (_) {
    return 'tpfp_fallback';
  }
}

// 1. ULTRA-PREMIUM FINTECH SIDEBAR (EXPANDED 256PX LUXURY NAVIGATION)
// =========================================================================
function Sidebar({ onOpenCreateTrx, pendingBuysCount, pendingWithdrawCount, onLogout, adminRole = 'master', mobileOpen = false, onCloseMobile }) {
  const location = useLocation();
  useEffect(() => {
    if (mobileOpen && onCloseMobile) onCloseMobile();
  }, [location.pathname]);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const userTonAddress = useTonAddress();
  const isMaster = adminRole !== 'ops';

  // Hidden 5-Tap TrustPay Logo Trigger (Zero visible hint!) -> Opens Master Secret PIN + Free Google 2FA Modal
  const logoTapRef = useRef({ count: 0, firstAt: 0 });
  const [hiddenVaultOpen, setHiddenVaultOpen] = useState(false);
  const [hiddenVaultStep, setHiddenVaultStep] = useState('loading'); // 'loading' | 'unlock' | 'setup_pin' | 'setup_qr' | 'backup_codes' | 'unlocked'
  const [hiddenPin, setHiddenPin] = useState('');
  const [hiddenTotp, setHiddenTotp] = useState('');
  const [hiddenQr, setHiddenQr] = useState({ qrUrl: '', secret: '' });
  const [hiddenBackupCodes, setHiddenBackupCodes] = useState([]);
  const [hiddenErr, setHiddenErr] = useState('');
  const [hiddenBusy, setHiddenBusy] = useState(false);
  const [copied2faKey, setCopied2faKey] = useState(false);
  const [vaultRevealed] = useState(true);

  useEffect(() => {
    // App session is already authenticated with Google 2FA on Server 3 (no card-click decoy gate needed)
  }, [isMaster]);

  const openHiddenVaultGate = async () => {
    setHiddenVaultOpen(true);
    setHiddenErr('');
    setHiddenPin('');
    setHiddenTotp('');
    setHiddenVaultStep('loading');
    try {
      const res = await fetch(`${API_BASE}/api/admin/vault-armor/status`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const json = await res.json();
      if (json.decoyMode) {
        setHiddenVaultOpen(false);
        return;
      }
      // ZERO-KEY ADMIN PANEL: NEVER show any QR or Setup Key in Admin Panel — ONLY ask for the live 6-digit Google 2FA code!
      if (!json.google2faEnabled) {
        setHiddenErr('2FA Key is not set in Server ENV yet. Enter code once configured.');
      }
      setHiddenVaultStep('unlock');
    } catch (_) {
      setHiddenVaultStep('unlock');
    }
  };

  useEffect(() => {
    if (!isMaster) return;
    const onOpenGate = () => openHiddenVaultGate();
    window.addEventListener('tp-open-vault-2fa-gate', onOpenGate);
    return () => window.removeEventListener('tp-open-vault-2fa-gate', onOpenGate);
  }, [isMaster]);

  const handleConfirm2faSetup = async () => {
    if (!/^\d{6}$/.test(hiddenTotp.trim())) { setHiddenErr('Enter 6-digit Google Authenticator code'); return; }
    setHiddenBusy(true); setHiddenErr('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/vault-armor/confirm-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ totpCode: hiddenTotp.trim() })
      });
      const json = await res.json();
      if (!json.success) {
        if (json.decoyMode) {
          window.dispatchEvent(new CustomEvent('tp-vault-unlock-change', { detail: { decoyMode: true } }));
          setHiddenVaultOpen(false);
          return;
        }
        setHiddenErr(json.error || 'Verification failed');
      } else {
        window.__tpVaultUnlock = { token: json.unlockToken, expiresAt: Date.now() + (Number(json.remainingSec || 120) * 1000) };
        window.dispatchEvent(new CustomEvent('tp-vault-unlock-change', { detail: { unlocked: true, expiresAt: window.__tpVaultUnlock.expiresAt } }));
        setHiddenVaultStep('unlocked');
        setTimeout(() => setHiddenVaultOpen(false), 1100);
      }
    } catch (e) {
      setHiddenErr(e.message || 'Network error');
    } finally {
      setHiddenBusy(false);
    }
  };

  const handleHiddenVaultUnlock = async () => {
    if (!/^\d{6}$/.test(hiddenTotp.trim())) { setHiddenErr('Enter live 6-digit Google Authenticator code'); return; }
    setHiddenBusy(true); setHiddenErr('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/vault-armor/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ totpCode: hiddenTotp.trim() })
      });
      const json = await res.json();
      if (!json.success) {
        if (json.decoyMode) {
          window.dispatchEvent(new CustomEvent('tp-vault-unlock-change', { detail: { decoyMode: true } }));
          setHiddenVaultOpen(false);
          return;
        }
        if (json.needsSetup) {
          openHiddenVaultGate();
          return;
        }
        setHiddenErr(json.error || 'Invalid Google 2FA code');
      } else {
        window.__tpVaultUnlock = { token: json.unlockToken, expiresAt: Date.now() + (Number(json.remainingSec || 120) * 1000) };
        window.dispatchEvent(new CustomEvent('tp-vault-unlock-change', { detail: { unlocked: true, expiresAt: window.__tpVaultUnlock.expiresAt } }));
        setHiddenVaultStep('unlocked');
        setTimeout(() => setHiddenVaultOpen(false), 1000);
      }
    } catch (e) {
      setHiddenErr(e.message || 'Network error');
    } finally {
      setHiddenBusy(false);
    }
  };

  const allOperationsNav = [
    { 
      path: '/', 
      name: 'Dashboard', 
      sub: 'Control Center & Overview', 
      icon: <LayoutDashboard size={18} strokeWidth={2.2} /> 
    },
    { 
      path: '/bot-wallet', 
      name: 'Treasury Vault', 
      sub: 'Hot Wallets & Reserves', 
      icon: <Wallet size={18} strokeWidth={2.2} />,
      masterOnly: true
    },
    { 
      path: '/treasury-deposit', 
      name: 'Multi-Chain Deposit', 
      sub: 'QR Code & Exchange Inflow', 
      icon: <QrCode size={18} strokeWidth={2.2} />,
      badge: '6 NETS',
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40',
      masterOnly: true
    },
    { 
      path: '/usdt-vault', 
      name: 'USDT Auto-Sweep', 
      sub: 'BEP-20 Vault & Gas Station', 
      icon: <ShieldAlert size={18} strokeWidth={2.2} />,
      badge: 'BEP20',
      badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300 border border-teal-300 dark:border-teal-500/40',
      masterOnly: true
    },
    {
      path: '/api-management',
      name: 'Merchant APIs',
      sub: 'Unlimited Keys & Bot Portal',
      icon: <Zap size={18} strokeWidth={2.2} />,
      badge: 'API',
      badgeColor: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300 border border-violet-300 dark:border-violet-500/40',
      masterOnly: true
    },
    {
      path: '/vault-security',
      name: 'Secret Vault & RBAC',
      sub: 'Queue, Kill-Switch & Ops Panel',
      icon: <Shield size={18} strokeWidth={2.2} />,
      badge: '2-PANEL',
      badgeColor: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-300 border border-fuchsia-300 dark:border-fuchsia-500/40',
      masterOnly: true
    },
    {
      path: '/system-api',
      name: 'System & API',
      sub: 'NC Guardians, AI Barrier & Lab',
      icon: <Activity size={18} strokeWidth={2.2} />,
      badge: '2FA AI',
      badgeColor: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40',
      masterOnly: true,
      requires2fa: true
    },
    {
      path: '/community',
      name: 'Community',
      sub: 'Tom + 6-AI Decode Workshop',
      icon: <Users size={18} strokeWidth={2.2} />,
      badge: '6 AI',
      badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40',
      masterOnly: true,
      requires2fa: true
    },
    { 
      path: '/transactions', 
      name: 'Transaction Records', 
      sub: 'Full History & Revenue Hub', 
      icon: <Coins size={18} strokeWidth={2.2} />,
      badge: 'REV',
      badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
    },
    { 
      path: '/profit', 
      name: 'Daily Profit Ledger', 
      sub: 'Net Profit & Savings Audit', 
      icon: <TrendingUp size={18} strokeWidth={2.2} />,
      badge: 'P&L',
      badgeColor: 'bg-emerald-500 text-white font-black shadow-sm',
      masterOnly: true
    },
    { 
      path: '/buys', 
      name: 'Crypto Purchases', 
      sub: 'Buy Orders Verification', 
      icon: <ShoppingCart size={18} strokeWidth={2.2} />,
      badge: pendingBuysCount > 0 ? `${pendingBuysCount} PENDING` : null,
      badgeColor: 'bg-rose-500 text-white font-black animate-pulse',
      masterOnly: true
    },
    { 
      path: '/sells', 
      name: 'Crypto Sales', 
      sub: 'Telegram Sales History', 
      icon: <Repeat size={18} strokeWidth={2.2} /> 
    },
    { 
      path: '/withdraw', 
      name: 'Fiat Cashouts', 
      sub: 'bKash & Nagad Payouts', 
      icon: <CreditCard size={18} strokeWidth={2.2} />,
      badge: pendingWithdrawCount > 0 ? `${pendingWithdrawCount} NEW` : null,
      badgeColor: 'bg-rose-500 text-white font-black animate-pulse',
      masterOnly: true
    },
    { 
      path: '/users', 
      name: 'User Database', 
      sub: 'Accounts & Referrals', 
      icon: <Users size={18} strokeWidth={2.2} /> 
    },
  ];
  const operationsNav = allOperationsNav.filter(i => (!i.masterOnly || isMaster) && (!i.requires2fa || vaultRevealed));

  const allSystemNav = [
    { 
      path: '/tasks', 
      name: 'Tasks & AdsGram', 
      sub: 'Channel, Group, Bot, App & Ads', 
      icon: <Gift size={18} strokeWidth={2.2} />,
      badge: 'LIVE',
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800',
      masterOnly: true
    },
    { 
      path: '/broadcast', 
      name: 'Broadcast Engine', 
      sub: '20 Bot DM Templates', 
      icon: <Send size={18} strokeWidth={2.2} />,
      badge: '20',
      badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300 dark:border-purple-800',
      masterOnly: true
    },
    { 
      path: '/bot-settings', 
      name: 'Bot Configuration', 
      sub: 'Rates, Numbers & Auto', 
      icon: <Settings size={18} strokeWidth={2.2} />,
      masterOnly: true
    },
    { 
      path: '/fraud', 
      name: 'Security & Firewall', 
      sub: 'IP Whitelist & Audit Logs', 
      icon: <ShieldAlert size={18} strokeWidth={2.2} />,
      masterOnly: true
    },
    { 
      path: '/mock-tool', 
      name: 'Mock SMS Simulator', 
      sub: 'TrxID Testing & Webhooks', 
      icon: <Zap size={18} strokeWidth={2.2} />,
      masterOnly: true
    },
  ];
  const systemNav = isMaster ? allSystemNav : allSystemNav.filter(i => !i.masterOnly);

  return (
    <>
    {mobileOpen && (
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden"
      />
    )}
    <aside className={`w-64 h-screen fixed left-0 top-0 flex flex-col justify-between z-50 lg:z-40 transition-transform duration-200 border-r select-none font-sans ${
      mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
    } ${
      isDark 
        ? 'bg-[#090717]/95 border-purple-900/30 text-slate-200 shadow-2xl shadow-purple-950/40 backdrop-blur-xl' 
        : 'bg-white/95 border-slate-200 text-slate-800 shadow-[4px_0_24px_rgba(0,0,0,0.02)] backdrop-blur-xl'
    }`}>
      
      {/* 1. Brand Header */}
      <div className={`p-4 border-b flex items-center justify-between shrink-0 ${
        isDark ? 'border-purple-900/20' : 'border-slate-100'
      }`}>
        <Link to="/" className="flex items-center gap-3 group min-w-0 select-none">
          <div className="relative shrink-0">
            <img 
              src={brandLogo} 
              alt="Trust Pay Logo" 
              className="w-10 h-10 rounded-xl object-contain shadow-sm border border-slate-200 dark:border-purple-500/30 transition-transform group-hover:scale-105" 
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-[#090717] shadow-sm"></span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-sm tracking-tight text-slate-900 dark:text-white truncate">Trust Pay</span>
              <span className="text-[8.5px] font-black px-1.5 py-0.2 rounded-full bg-indigo-100 dark:bg-purple-950 text-indigo-700 dark:text-purple-300 uppercase tracking-wider shrink-0">
                {isMaster ? 'VAULT' : 'OPS PANEL'}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Node Active</span>
            </div>
          </div>
        </Link>
      </div>

      {/* 2. TonConnect Wallet Integration Card */}
      <div className={`mx-3 my-2.5 p-2 rounded-xl border flex items-center justify-between shrink-0 ${
        isDark ? 'bg-purple-950/20 border-purple-900/30' : 'bg-slate-50 border-slate-200/90'
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Wallet size={14} />
          </div>
          <div className="min-w-0">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Admin Wallet</span>
            <span className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300 truncate block">
              {userTonAddress ? `${userTonAddress.slice(0, 4)}...${userTonAddress.slice(-4)}` : 'Not Connected'}
            </span>
          </div>
        </div>
        <div className="ton-connect-custom-wrapper shrink-0 scale-[0.82] origin-right">
          <TonConnectButton />
        </div>
      </div>

      {/* 3. Navigation Links (Scrollable with categorized groups) */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-4 custom-scrollbar">
        
        {/* GROUP 1: OPERATIONS */}
        <div>
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 px-2 mb-1.5 block">
            OPERATIONS
          </span>
          <div className="space-y-1">
            {operationsNav.map(item => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? isDark
                        ? 'bg-gradient-to-r from-purple-600/30 to-indigo-600/30 text-white border border-purple-500/40 shadow-xs'
                        : 'bg-indigo-50 border border-indigo-200/90 text-indigo-700 shadow-2xs'
                      : isDark
                        ? 'text-slate-400 hover:text-white hover:bg-purple-950/30'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                      isActive
                        ? isDark ? 'bg-purple-600 text-white shadow-sm' : 'bg-indigo-600 text-white shadow-sm'
                        : isDark ? 'bg-purple-950/40 text-purple-300' : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-600'
                    }`}>
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <span className={`text-xs font-black block leading-tight truncate ${
                        isActive 
                          ? isDark ? 'text-white' : 'text-indigo-950' 
                          : isDark ? 'text-slate-300' : 'text-slate-800'
                      }`}>
                        {item.name}
                      </span>
                      <span className="text-[9.5px] text-slate-400 dark:text-slate-500 block leading-none mt-0.5 truncate">
                        {item.sub}
                      </span>
                    </div>
                  </div>

                  {item.badge && (
                    <span className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black shrink-0 ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* GROUP 2: SYSTEM MANAGEMENT */}
        <div>
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 px-2 mb-1.5 block">
            SYSTEM & AUDIT
          </span>
          <div className="space-y-1">
            {systemNav.map(item => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? isDark
                        ? 'bg-gradient-to-r from-purple-600/30 to-indigo-600/30 text-white border border-purple-500/40 shadow-xs'
                        : 'bg-indigo-50 border border-indigo-200/90 text-indigo-700 shadow-2xs'
                      : isDark
                        ? 'text-slate-400 hover:text-white hover:bg-purple-950/30'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                      isActive
                        ? isDark ? 'bg-purple-600 text-white shadow-sm' : 'bg-indigo-600 text-white shadow-sm'
                        : isDark ? 'bg-purple-950/40 text-purple-300' : 'bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-600'
                    }`}>
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <span className={`text-xs font-black block leading-tight truncate ${
                        isActive 
                          ? isDark ? 'text-white' : 'text-indigo-950' 
                          : isDark ? 'text-slate-300' : 'text-slate-800'
                      }`}>
                        {item.name}
                      </span>
                      <span className="text-[9.5px] text-slate-400 dark:text-slate-500 block leading-none mt-0.5 truncate">
                        {item.sub}
                      </span>
                    </div>
                  </div>

                  {item.badge && (
                    <span className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black shrink-0 ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

      </nav>

      {/* 4. Bottom Action Footer */}
      <div className={`p-3 border-t shrink-0 space-y-2 ${isDark ? 'border-purple-900/20' : 'border-slate-100'}`}>
        {/* Full-width Create Trx Button */}
        <button
          onClick={onOpenCreateTrx}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-md shadow-indigo-600/20 font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
        >
          <PlusCircle size={15} />
          <span>New Transaction</span>
        </button>

        {/* Profile & Controls Bar */}
        <div className={`p-1.5 rounded-xl border flex items-center justify-between ${
          isDark ? 'bg-purple-950/30 border-purple-900/30' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex items-center gap-1.5 min-w-0 pl-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 block truncate">Maruf (Owner)</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark ? 'text-yellow-400 hover:bg-purple-900/40' : 'text-slate-600 hover:bg-slate-200'
              }`}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {/* Open Bot */}
            <a
              href="https://t.me/TrustPay_app"
              target="_blank"
              rel="noreferrer"
              className={`p-1.5 rounded-lg transition-colors ${
                isDark ? 'text-purple-300 hover:bg-purple-900/40' : 'text-slate-600 hover:bg-slate-200'
              }`}
              title="Open Telegram Bot"
            >
              <ExternalLink size={15} />
            </a>

            {/* Lock Panel */}
            <button
              onClick={onLogout}
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Lock Admin Vault"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>

    </aside>

    {/* HIDDEN 5-TAP MASTER VAULT ARMOR MODAL (SECRET PIN + FREE GOOGLE 2FA -> 2-MIN SILENT UNLOCK) */}
    {hiddenVaultOpen && isMaster && (
      <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <div className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl relative ${isDark ? 'bg-[#090d1f] border-purple-500/40 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
          <button
            type="button"
            onClick={() => setHiddenVaultOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/40 text-slate-400 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-lg">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-base font-black">Vault Authorization</h3>
              <p className="text-[11px] text-slate-400">Pure Live Google 2FA · Full Admin Session</p>
            </div>
          </div>

          {hiddenVaultStep === 'loading' && (
            <div className="py-8 text-center text-xs font-bold text-slate-400">Checking Vault Armor...</div>
          )}

          {hiddenVaultStep === 'unlock' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400 text-center">Enter live <b>Google Authenticator</b> 6-digit code to unlock Real Vault &amp; System &amp; API.</p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={hiddenTotp}
                onChange={e => setHiddenTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={e => { if (e.key === 'Enter' && hiddenTotp.length === 6) handleHiddenVaultUnlock(); }}
                placeholder="123456"
                className={`w-full px-4 py-3.5 rounded-xl font-mono text-center text-xl tracking-[0.4em] border outline-none ${isDark ? 'bg-black/50 border-purple-500/30 text-white' : 'bg-slate-50 border-slate-300'}`}
                autoFocus
              />
              {hiddenErr && <p className="text-xs font-bold text-rose-400 text-center">{hiddenErr}</p>}
              <button
                type="button"
                disabled={hiddenBusy || hiddenTotp.length !== 6}
                onClick={handleHiddenVaultUnlock}
                className="w-full py-3 rounded-xl font-black text-xs bg-gradient-to-r from-purple-600 to-indigo-600 text-white cursor-pointer disabled:opacity-50"
              >
                {hiddenBusy ? 'Verifying 2FA...' : 'Verify Google 2FA & Unlock Vault'}
              </button>
            </div>
          )}

          {hiddenVaultStep === 'unlocked' && (
            <div className="py-6 text-center space-y-2">
              <div className="text-3xl">🔓</div>
              <div className="text-sm font-black text-emerald-400">Real Treasury Revealed (Full Session)</div>
              <div className="text-[11px] text-slate-400">Stays active until you Lock Vault or log out.</div>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
}

// Layout Wrapper (Desktop w-64 Sidebar + True Mobile-Native Top Bar & Bottom Nav!)
function Layout({ children, onOpenCreateTrx, onLogout, adminRole = 'master' }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const location = useLocation();
  const { pendingBuys, pendingWithdrawals } = usePendingCounts();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingBuysCount = pendingBuys;
  const pendingWithdrawCount = pendingWithdrawals;

  const mobileTabs = [
    { path: '/', label: 'Home', icon: <LayoutDashboard size={19} /> },
    { path: '/bot-wallet', label: 'Vault', icon: <Wallet size={19} /> },
    { path: '/treasury-deposit', label: 'Deposit', icon: <ArrowDownToLine size={19} /> },
    { path: '/usdt-vault', label: 'USDT', icon: <Coins size={19} /> },
  ];

  return (
    <div className={`min-h-screen flex flex-col lg:flex-row ${isDark ? 'bg-[#090d24] text-slate-100' : 'bg-[#f8fafc] text-slate-900'}`}>
      {/* Mobile-Native Top App Bar (visible only on Mobile App < 1024px) */}
      <header className={`lg:hidden fixed top-0 inset-x-0 h-14 px-4 flex items-center justify-between z-30 border-b backdrop-blur-xl ${
        isDark ? 'bg-[#090717]/95 border-purple-900/30' : 'bg-white/95 border-slate-200/80'
      }`}>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              isDark ? 'bg-purple-950/40 border-purple-800/40 text-slate-100' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <img src={brandLogo} alt="TrustPay" className="w-8 h-8 object-contain" />
          <span className="font-black text-base tracking-tight">Trust<span className="text-purple-600">Pay</span></span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
              isDark ? 'bg-purple-950/40 border-purple-800/40 text-amber-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <Sidebar 
        onOpenCreateTrx={onOpenCreateTrx} 
        pendingBuysCount={pendingBuysCount}
        pendingWithdrawCount={pendingWithdrawCount}
        onLogout={onLogout}
        adminRole={adminRole}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 ml-0 lg:ml-64 px-3.5 pt-[70px] pb-24 lg:p-8 transition-colors duration-200 overflow-x-hidden min-w-0 w-full">
        <div className="max-w-[1850px] w-full mx-auto">
          {children}
        </div>
      </main>

      {/* Mobile-Native Bottom Navigation Bar (visible only on Mobile App < 1024px) */}
      <nav className={`lg:hidden fixed bottom-0 inset-x-0 h-16 px-2 grid grid-cols-5 items-center z-30 border-t backdrop-blur-xl ${
        isDark ? 'bg-[#090717]/95 border-purple-900/30' : 'bg-white/95 border-slate-200/90'
      }`}>
        {mobileTabs.map(tab => {
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
                active ? 'text-purple-600 dark:text-purple-400 font-black' : 'text-slate-500 dark:text-slate-400 font-semibold'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] leading-none">{tab.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-slate-500 dark:text-slate-400 font-semibold"
        >
          <Menu size={19} />
          <span className="text-[10px] leading-none">More</span>
        </button>
      </nav>
    </div>
  );
}
// =========================================================================
// REUSABLE SLIM LIVE ORDER FEED COMPONENT (CHIKON & ULTRA-COMPACT ROWS)
// =========================================================================
function LiveOrderFeed({ title, asset, icon, items, isDark, onApprove, onReject, onLastCardClick }) {
  const [copiedId, setCopiedId] = useState(null);

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isGram = asset === 'GRAM';

  return (
    <div className={`rounded-3xl border p-4 sm:p-5 flex flex-col h-full transition-all ${
      isDark 
        ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' 
        : 'bg-white border-slate-200 shadow-md'
    }`}>
      {/* Column Header */}
      <div className={`flex items-center justify-between pb-3 border-b mb-3 ${isDark ? 'border-slate-800/20' : 'border-slate-200'}`}>

        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
            isGram ? 'bg-purple-500/20 text-purple-400' : 'bg-emerald-500/20 text-emerald-400'
          }`}>
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className={`font-black text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {title}
              </h3>
              <span className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[9px] font-black ${
                isGram ? (isDark ? 'bg-purple-500/15 text-purple-300' : 'bg-purple-100 text-purple-800') : (isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-100 text-emerald-800')
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full animate-ping ${isGram ? 'bg-purple-400' : 'bg-emerald-400'}`}></span>
                Live
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Live crypto purchase dispatch records
            </p>
          </div>
        </div>

        <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black ${
          isDark ? 'bg-purple-950/50 text-purple-300 border border-purple-800/40' : 'bg-slate-100 text-slate-700'
        }`}>
          {items.length} Orders
        </span>
      </div>

      {/* Slim & Compact Orders List ("chikon kore") */}
      <div className="flex-1 space-y-2 overflow-y-auto max-h-[500px] pr-1 custom-scrollbar">
        {items.map((order, idx) => {
          const isPending = order.status === 'pending' || order.status === 'verified';
          const isCompleted = order.status === 'completed' || order.status === 'paid';
          const isRejected = order.status === 'rejected';
          const method = (order.method || 'bKash').toLowerCase();
          const orderKey = order.id || order.trxId || Math.random();
          const isLastCard = idx === items.length - 1;

          return (
            <div 
              key={orderKey}
              onClick={isLastCard && typeof onLastCardClick === 'function' ? onLastCardClick : undefined}
              className={`p-2.5 px-3.5 rounded-2xl border transition-all ${
                isDark 
                  ? 'bg-slate-900/60 border-slate-800/80 hover:border-purple-600/40' 
                  : 'bg-slate-50 border-slate-200/90 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-slate-400">
                    User: <strong className={`font-extrabold ${isDark ? "text-purple-400" : "text-purple-700"}`}>{order.userId}</strong>
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                    method === 'nagad' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30' : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                  }`}>
                    {method}
                  </span>
                </div>

                {/* Status Badge */}
                {isCompleted && (
                  <span className="px-2 py-0.2 rounded-md text-[9.5px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 size={10} /> Completed
                  </span>
                )}
                {isPending && (
                  <span className="px-2 py-0.2 rounded-md text-[9.5px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                    <Clock size={10} /> Pending
                  </span>
                )}
                {isRejected && (
                  <span className="px-2 py-0.2 rounded-md text-[9.5px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                    <XCircle size={10} /> Rejected
                  </span>
                )}
              </div>

                {/* Amount Info (Compact & Clean: Minus for User Buy outflow, Plus for User Sell inflow) */}
              <div className="flex items-baseline justify-between mb-1.5">
                <span className={`text-base font-black ${
                  order.txKind === 'sell' || order.sellCode
                    ? 'text-emerald-400'
                    : (isGram ? (isDark ? "text-rose-400" : "text-rose-600") : (isDark ? "text-amber-400" : "text-amber-600"))
                }`}>
                  {(order.txKind === 'sell' || order.sellCode) ? '+' : '−'}{order.amount || order.cryptoAmount} {asset}
                </span>
                <span className={`text-xs font-mono font-black ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                  ৳{order.totalBdt || order.amountBdt || order.estimatedTk || 0} <span className={`text-[10px] font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>BDT</span>
                </span>
              </div>

              {/* TrxID & Timestamp snippet */}
              <div className={`flex items-center justify-between text-[10px] font-mono pt-1.5 border-t ${isDark ? 'border-slate-800/30 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                <div className="flex items-center gap-1">
                  <span>Trx:</span>
                  <span className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{order.trxId || order.id || 'N/A'}</span>
                  <button 
                    onClick={() => handleCopy(order.trxId || order.id, orderKey)} 
                    className={`p-0.5 transition-colors cursor-pointer ${isDark ? 'hover:text-white' : 'hover:text-slate-900'}`}
                    title="Copy TrxID"
                  >
                    {copiedId === orderKey ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                  </button>
                </div>
                <div className="text-slate-500 text-[9.5px]">
                  {formatTimestamp(order.timestamp)}
                </div>
              </div>

              {/* Quick Actions if Pending */}
              {isPending && onApprove && (
                <div className={`flex items-center gap-2 mt-2 pt-2 border-t ${isDark ? 'border-slate-800/40' : 'border-slate-200'}`}>

                  <button
                    onClick={() => onApprove(order.id || order.trxId)}
                    className="flex-1 py-1 px-2 rounded-lg text-[10px] font-black bg-emerald-500 hover:bg-emerald-400 text-white shadow-sm flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                  >
                    <Check size={11} /> Dispatch
                  </button>
                  {onReject && (
                    <button
                      onClick={() => onReject(order.id || order.trxId)}
                      className="py-1 px-2.5 rounded-lg text-[10px] font-black bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                    >
                      <X size={11} /> Reject
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="py-8 text-center text-slate-500">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2 ${isDark ? 'bg-slate-800/30 text-slate-500' : 'bg-slate-100 text-slate-400'}`}>

              {icon}
            </div>
            <p className="text-[11px] font-bold">No {asset} orders yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// =========================================================================
// 1. DASHBOARD COMPONENT (WITH 2 HERO CARDS & 2 LIVE HISTORY COLUMNS)
// =========================================================================
function Dashboard() {
  const navigate = useNavigate();
  const [tickerIndex, setTickerIndex] = useState(0);
  const { data, refresh, refreshing } = useBotData();
  const { orders, refresh: refreshOrders } = useOrdersData();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Live Buy Rates & Profit Margins for Admin Dashboard (Dynamic from User Buy Rates)
  const liveGramBdt = parseFloat(data.buyRates?.GRAM || data.realGramBdt || (data.marketRates?.buyRates?.GRAM) || 160.00);
  const liveUsdtBdt = parseFloat(data.buyRates?.USDT || data.realUsdtBdt || (data.marketRates?.buyRates?.USDT) || 130.00);
  const liveGramSellBdt = parseFloat(data.sellRates?.GRAM || (data.marketRates?.sellRates?.GRAM) || 110.00);
  const liveUsdtSellBdt = parseFloat(data.sellRates?.USDT || (data.marketRates?.sellRates?.USDT) || 115.00);
  const gramProfitMargin = Math.max(0, parseFloat(data.profitMargins?.GRAM || (liveGramBdt - liveGramSellBdt) || 50.00));
  const usdtProfitMargin = Math.max(0, parseFloat(data.profitMargins?.USDT || (liveUsdtBdt - liveUsdtSellBdt) || 15.00));

  // Combined real-time activities for the top-right live ticker
  const recentActivities = useMemo(() => {
    const list = [];
    (orders.buys || []).filter(b => b.type !== 'add_money' && (b.asset || '').toUpperCase() !== 'BDT').slice(0, 15).forEach(b => {
      list.push({
        id: b.id || b.trxId,
        type: 'buy',
        title: `User Buy ${b.asset || 'GRAM'}`,
        color: 'text-rose-400',
        badgeBg: isDark ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-100 border-rose-200 text-rose-700',
        amount: `−${b.amount || b.cryptoAmount} ${b.asset || 'GRAM'}`,
        bdt: `+৳${b.totalBdt || b.amountBdt || 0}`,
        user: b.userId,
        status: b.status || 'completed',
        ts: b.timestamp
      });
    });
    (orders.sells || []).slice(0, 10).forEach(s => {
      list.push({
        id: s.id || Math.random(),
        type: 'sell',
        title: `User Sell ${s.asset || 'GRAM'}`,
        color: 'text-emerald-400',
        badgeBg: isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-100 border-emerald-200 text-emerald-700',
        amount: `+${s.cryptoAmount || s.amount} ${s.asset || 'GRAM'}`,
        bdt: `−৳${s.bdtAmount || s.totalBdt || s.estimatedTk || 0}`,
        user: s.userId,
        status: s.status || 'completed',
        ts: s.timestamp
      });
    });
    (orders.deposits || []).slice(0, 10).forEach(d => {
      list.push({
        id: d.id || d.trxId,
        type: 'deposit',
        title: 'Add Money',
        color: 'text-emerald-400',
        badgeBg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
        amount: `৳${d.amount || d.totalBdt}`,
        bdt: `৳${d.amount || d.totalBdt}`,
        user: d.userId,
        status: 'completed',
        ts: d.timestamp
      });
    });
    (orders.withdrawals || []).slice(0, 10).forEach(w => {
      list.push({
        id: w.id || w.withdrawId,
        type: 'withdrawal',
        title: 'Fiat Cashout',
        color: 'text-rose-400',
        badgeBg: 'bg-rose-500/15 border-rose-500/30 text-rose-300',
        amount: `৳${w.amount}`,
        bdt: `৳${w.amount}`,
        user: w.userId,
        status: w.status === 'approved' ? 'completed' : (w.status || 'pending'),
        ts: w.timestamp
      });
    });
    return list;
  }, [orders]);

  // Auto-cycle ticker every 3.5 seconds
  useEffect(() => {
    if (recentActivities.length <= 1) return;
    const interval = setInterval(() => {
      setTickerIndex(prev => (prev + 1) % recentActivities.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [recentActivities]);

  const gramBuys = useMemo(() => {
    const getMs = (ts) => ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0));
    const buys = (orders.buys || []).filter(b => {
      const a = (b.asset || '').toUpperCase();
      return b.type !== 'add_money' && (a === 'GRAM' || a === 'TON');
    }).map(b => ({ ...b, txKind: 'buy' }));
    const sells = (orders.sells || []).filter(s => {
      const a = (s.asset || 'GRAM').toUpperCase();
      return a === 'GRAM' || a === 'TON';
    }).map(s => ({ ...s, txKind: 'sell', trxId: s.sellCode || s.id }));
    return [...buys, ...sells].sort((a, b) => getMs(b.timestamp) - getMs(a.timestamp));
  }, [orders.buys, orders.sells]);

  const usdtBuys = useMemo(() => {
    const getMs = (ts) => ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0));
    const buys = (orders.buys || []).filter(b => (b.asset || '').toUpperCase() === 'USDT').map(b => ({ ...b, txKind: 'buy' }));
    const sells = (orders.sells || []).filter(s => (s.asset || '').toUpperCase() === 'USDT').map(s => ({ ...s, txKind: 'sell', trxId: s.sellCode || s.id }));
    return [...buys, ...sells].sort((a, b) => getMs(b.timestamp) - getMs(a.timestamp));
  }, [orders.buys, orders.sells]);

  const secretCardComboRef = useRef(false);
  const handleUsdtLastCardTap = () => {
    secretCardComboRef.current = true;
  };
  const handleGramLastCardTap = () => {
    if (secretCardComboRef.current) {
      secretCardComboRef.current = false;
      window.dispatchEvent(new CustomEvent('tp-open-vault-2fa-gate'));
    }
  };

  const pendingBuys = orders.buys.filter(b => b.status === 'pending' || b.status === 'verified').length;
  const pendingWithdrawals = orders.withdrawals.filter(w => w.status === 'pending' || !w.status).length;

  const totalUsersCount = data.users?.length || 0;
  const verifiedUsersCount = (data.users || []).filter(u => u.isVerified || (parseFloat(u.balance || 0) > 0)).length;
  const verifiedPercent = totalUsersCount > 0 ? Math.round((verifiedUsersCount / totalUsersCount) * 100) : 0;
  const totalBuys = orders.buys.length;
  const completedBuys = orders.buys.filter(b => b.status === 'completed').length;
  const completionRate = totalBuys > 0 ? Math.round((completedBuys / totalBuys) * 100) : 94;

  const handleApproveBuy = async (id) => {
    if (!window.confirm("Approve this crypto order? Net crypto after gas fee will be sent automatically on-chain with memo 'TrustPay'.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/approve-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const d = await res.json();
      if (d.success) {
        setToast({ show: true, type: 'success', message: 'Order approved and crypto dispatched on-chain!' });
        refreshOrders();
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'Approval failed' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const handleRejectBuy = async (id) => {
    const reason = prompt("Enter rejection reason (optional):", "Payment verification failed");
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/reject-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason })
      });
      const d = await res.json();
      if (d.success) {
        setToast({ show: true, type: 'success', message: 'Order rejected and BDT refunded to user.' });
        refreshOrders();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'Rejection failed' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const copyAddress = (addr) => {
    navigator.clipboard.writeText(addr);
    setToast({ show: true, type: 'success', message: 'Bot treasury address copied to clipboard!' });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {/* Top Hero Banner & Live Activity Marquee Ticker */}
      <div className={`p-6 sm:p-7 rounded-[2.2rem] border relative overflow-hidden ${
        isDark 
          ? 'bg-gradient-to-br from-[#181238] via-[#120e2b] to-[#0c0a1a] border-purple-800/30 shadow-2xl shadow-purple-950/40' 
          : 'bg-gradient-to-br from-indigo-50 via-purple-50 to-white border-indigo-100 shadow-xl'
      }`}>
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          
          {/* Left Greeting & Gas Controls (7 cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <Sparkles size={14} /> Trust Pay Control Center
            </div>
            <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Welcome back, Admin! 👋
            </h2>
            <p className={`text-xs max-w-lg font-medium leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Real-time oversight for bot treasury balances, live crypto purchase feeds, and instant fiat cashout fulfillment.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 shadow-sm ${
                isDark ? 'bg-cyan-950/40 border-cyan-800/40 text-cyan-300' : 'bg-white border-cyan-200 text-cyan-800'
              }`}>
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
                <span>Gas Reserve: <b>{data.tonNativeBalance || data.tonBalance || '0.00'} GRAM</b></span>
              </div>

              <button
                onClick={() => { refresh(); refreshOrders(); }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-purple-950/30 border-purple-800/40 text-purple-300 hover:bg-purple-900/40' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
                }`}
              >
                <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>
          </div>

          {/* Right Top Live Activity Ticker (5 cols - Clicking opens /transactions) */}
          <div className="lg:col-span-5">
            {recentActivities.length > 0 ? (
              (() => {
                const currentItem = recentActivities[tickerIndex % recentActivities.length] || recentActivities[0];
                return (
                  <div
                    onClick={() => navigate('/transactions')}
                    className={`p-4 rounded-2xl border transition-all duration-300 cursor-pointer group hover:scale-[1.02] relative overflow-hidden ${
                      isDark 
                        ? 'bg-slate-950/80 border-purple-500/30 hover:border-purple-400 shadow-xl shadow-purple-950/40' 
                        : 'bg-white border-indigo-200 hover:border-indigo-400 shadow-md'
                    }`}
                    title="Click to view all buy, sell, add money & withdrawal records"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                          LIVE ACTIVITY FEED
                        </span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded-md font-bold font-mono ${isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-100 text-purple-700"}`}>
                          {((tickerIndex % recentActivities.length) + 1)}/{recentActivities.length}
                        </span>
                      </div>
                      <span className="text-[10px] font-black text-indigo-400 group-hover:text-indigo-300 flex items-center gap-1">
                        <span>All Records</span>
                        <ArrowUpRight size={12} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    </div>

                    {/* Animated Transaction Card */}
                    <div className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${isDark ? "bg-black/40 border-slate-800/80" : "bg-slate-50 border-slate-200"}`}>

                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${currentItem.badgeBg}`}>
                          {currentItem.type === 'buy' && <ShoppingCart size={14} />}
                          {currentItem.type === 'sell' && <Repeat size={14} />}
                          {currentItem.type === 'deposit' && <PlusCircle size={14} />}
                          {currentItem.type === 'withdrawal' && <CreditCard size={14} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs font-black truncate ${isDark ? "text-white" : "text-slate-900"}`}>{currentItem.title}</span>
                            <span className={`text-[9px] font-mono truncate ${isDark ? "text-purple-300" : "text-indigo-600 font-bold"}`}>ID: {currentItem.user}</span>
                          </div>
                          <div className={`text-xs font-mono font-black ${currentItem.color}`}>
                            {currentItem.amount} <span className={isDark ? "text-slate-400 font-normal" : "text-slate-500 font-medium"}>({currentItem.bdt})</span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase border ${isDark ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>

                          {currentItem.status}
                        </span>
                        <div className={`text-[9px] mt-0.5 font-mono ${isDark ? "text-slate-500" : "text-slate-600 font-semibold"}`}>

                          {formatTimestamp(currentItem.ts)}
                        </div>
                      </div>
                    </div>

                    {/* Footer Prompt */}
                    <div className={`flex items-center justify-between text-[10px] font-bold mt-2 pt-1 border-t ${isDark ? "text-slate-400 border-slate-800/60" : "text-slate-500 border-slate-100"}`}>

                      <span>Click to view Full Revenue & History Hub</span>
                      <span className="text-purple-400 group-hover:underline flex items-center gap-0.5">Open Page <ArrowRight size={11} /></span>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div 
                onClick={() => navigate('/transactions')}
                className={`p-4 rounded-2xl border border-dashed text-center text-xs cursor-pointer transition-colors ${isDark ? 'border-slate-700 text-slate-400 hover:border-purple-400' : 'border-slate-300 text-slate-600 hover:border-indigo-400'}`}
              >
                Click to open Financial History & Revenue Hub ↗
              </div>
            )}
          </div>

        </div>
      </div>

      {/* 6 Quick KPI Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* Metric 1 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>USERS</span>
            <span className="w-2 h-2 rounded-full bg-pink-500"></span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-pink-400 to-purple-400">
            {totalUsersCount}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1 flex items-center justify-between`}>
            <span>Verified: <strong className="text-emerald-400">{verifiedUsersCount}</strong></span>
            <span>{verifiedPercent}%</span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>GRAM POOL</span>
            <span className="w-2 h-2 rounded-full bg-purple-500"></span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400">
            {parseFloat(data.tonNativeBalance || data.gramBalance || 0).toFixed(2)}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1`}>
            ≈ ৳{(parseFloat(data.tonNativeBalance || data.gramBalance || 0) * liveGramBdt).toLocaleString('en-US', { maximumFractionDigits: 0 })} BDT
          </div>
        </div>

        {/* Metric 3 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>USDT POOL</span>
            <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">
            ${parseFloat(data.tonUsdtBalance || 0).toFixed(2)}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1`}>
            ≈ ৳{(parseFloat(data.tonUsdtBalance || 0) * liveUsdtBdt).toLocaleString('en-US', { maximumFractionDigits: 0 })} BDT
          </div>
        </div>

        {/* Metric 4 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>PENDING BUYS</span>
            <span className={`w-2 h-2 rounded-full ${pendingBuys > 0 ? 'bg-amber-400 animate-ping' : 'bg-slate-600'}`}></span>
          </div>
          <div className={`text-2xl font-black font-mono tracking-tight ${pendingBuys > 0 ? "text-amber-500" : isDark ? "text-slate-400" : "text-slate-800"}`}>
            {pendingBuys}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1`}>
            {pendingBuys > 0 ? 'Action Needed' : 'All Clear'}
          </div>
        </div>

        {/* Metric 5 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>CASHOUTS</span>
            <span className={`w-2 h-2 rounded-full ${pendingWithdrawals > 0 ? 'bg-rose-500 animate-ping' : 'bg-slate-600'}`}></span>
          </div>
          <div className={`text-2xl font-black font-mono tracking-tight ${pendingWithdrawals > 0 ? "text-rose-500" : isDark ? "text-slate-400" : "text-slate-800"}`}>
            {pendingWithdrawals}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1`}>
            {pendingWithdrawals > 0 ? 'Pending Payout' : 'No Backlog'}
          </div>
        </div>

        {/* Metric 6 */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className={`flex items-center justify-between text-xs font-bold ${isDark ? "text-slate-400" : "text-slate-700"} mb-1`}>
            <span>GAS RESERVE</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-300">
            {parseFloat(data.tonNativeBalance || data.tonBalance || 0).toFixed(2)}
          </div>
          <div className={`text-[10px] ${isDark ? "text-slate-400" : "text-slate-600 font-medium"} mt-1`}>
            TON On-Chain Gas
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 6 ADVANCED INFOGRAPHIC CHARTS (DIRECTLY FROM USER REFERENCE IMAGES) */}
      {/* ================================================================ */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Visual Analytics & Infographics
              </h3>
              <p className="text-xs text-slate-400">
                Live color-graded operational charts, liquidity waveforms & reserve distribution
              </p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 text-purple-300">
            PREMIUM HUD
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          <InfographicConcentricRings 
            verifiedPercent={verifiedPercent} 
            completionRate={completionRate} 
            activeScore={totalUsersCount || 142} 
            isDark={isDark} 
          />
          <InfographicBarChart isDark={isDark} />
          <InfographicWaveChart isDark={isDark} />
          <InfographicRadarGauge isDark={isDark} />
          <InfographicPillSliders isDark={isDark} />
          <InfographicLineChart isDark={isDark} />
        </div>
      </div>

      {/* ================================================================ */}
      {/* THE 2 PRIMARY HERO CARDS AS REQUESTED: CARD 1 (GRAM), CARD 2 (USDT) */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* HERO CARD 1: GRAM TREASURY BALANCE */}
        <div className={`p-8 rounded-[2.5rem] border relative overflow-hidden transition-all duration-300 hover:scale-[1.01] ${
          isDark 
            ? 'bg-gradient-to-br from-[#1c123d] via-[#150d30] to-[#0c081e] border-purple-500/30 shadow-[0_20px_50px_rgba(147,51,234,0.18)]' 
            : 'bg-gradient-to-br from-purple-50 via-indigo-50 to-white border-purple-200 shadow-xl'
        }`}>
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-purple-600/15 blur-[80px] rounded-full pointer-events-none"></div>

          <div className="relative z-10">
            {/* Card Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center shadow-lg shadow-purple-600/20 border border-purple-500/30">
                  <Gem size={24} />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-purple-400">
                    GRAM Treasury Reserve
                  </span>
                  <div className="text-[11px] font-bold text-slate-400">
                    On-Chain TON Jetton Pool
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border ${isDark ? "bg-purple-500/15 text-purple-300 border-purple-500/30" : "bg-purple-100 text-purple-800 border-purple-200"}`} title="Fixed Buy Rate">
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
                  Rate: ৳{liveGramBdt.toFixed(2)} / GRAM
                </span>
                <span className={`px-2 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border ${isDark ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-emerald-100 text-emerald-800 border-emerald-200"}`}>
                  +৳{gramProfitMargin.toFixed(0)} প্রফিট
                </span>
              </div>
            </div>

            {/* Big Prominent GRAM Amount */}
            <div className="flex items-baseline gap-3 my-4">
              <span className={`text-5xl md:text-6xl font-black tracking-tight font-mono ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {parseFloat(data.tonNativeBalance || data.gramBalance || 0).toFixed(3)}
              </span>
              <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400">
                GRAM
              </span>
            </div>

            {/* Valuation & Quick Info */}
            <div className={`flex flex-wrap items-center gap-3 pt-3 border-t ${isDark ? 'border-purple-900/30' : 'border-slate-200'}`}>

              <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isDark ? 'bg-purple-950/40 border-purple-800/40 text-purple-200' : 'bg-white border-purple-200 text-purple-900'
              }`}>
                ≈ ৳{(parseFloat(data.tonNativeBalance || data.gramBalance || 0) * liveGramBdt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT Valuation
              </div>

              <button
                onClick={() => copyAddress(data.tonAddress)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Copy size={12} /> Copy Treasury Address
              </button>
            </div>
          </div>
        </div>

        {/* HERO CARD 2: USDT TREASURY BALANCE */}
        <div className={`p-8 rounded-[2.5rem] border relative overflow-hidden transition-all duration-300 hover:scale-[1.01] ${
          isDark 
            ? 'bg-gradient-to-br from-[#0e2422] via-[#091a18] to-[#040e0d] border-emerald-500/30 shadow-[0_20px_50px_rgba(16,185,129,0.18)]' 
            : 'bg-gradient-to-br from-emerald-50 via-teal-50 to-white border-emerald-200 shadow-xl'
        }`}>
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-emerald-600/15 blur-[80px] rounded-full pointer-events-none"></div>

          <div className="relative z-10">
            {/* Card Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-600/20 border border-emerald-500/30">
                  <CircleDollarSign size={24} />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    USDT Treasury Reserve
                  </span>
                  <div className="text-[11px] font-bold text-slate-400">
                    Tether USD (Jetton Contract)
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-3 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border ${isDark ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-emerald-100 text-emerald-800 border-emerald-200"}`} title="Fixed Buy Rate">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  Rate: ৳{liveUsdtBdt.toFixed(2)} / USDT
                </span>
                <span className={`px-2 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border ${isDark ? "bg-purple-500/20 text-purple-300 border-purple-500/30" : "bg-purple-100 text-purple-800 border-purple-200"}`}>
                  +৳{usdtProfitMargin.toFixed(0)} প্রফিট
                </span>
              </div>
            </div>

            {/* Big Prominent USDT Amount */}
            <div className="flex items-baseline gap-3 my-4">
              <span className={`text-5xl md:text-6xl font-black tracking-tight font-mono ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {data.tonUsdtBalance || '0.00'}
              </span>
              <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-400">
                USDT
              </span>
            </div>

            {/* Valuation & Quick Info */}
            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-emerald-900/30">
              <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isDark ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-200' : 'bg-white border-emerald-200 text-emerald-900'
              }`}>
                ≈ ৳{(parseFloat(data.tonUsdtBalance || 0) * liveUsdtBdt).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT Valuation
              </div>

              <button
                onClick={() => copyAddress(data.tonAddress)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Copy size={12} /> Copy Treasury Address
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* ================================================================ */}
      {/* DIRECTLY UNDER THE 2 CARDS: 2 COLUMNS OF LIVE TRANSACTIONS */}
      {/* COLUMN 1: GRAM LIVE HISTORY | COLUMN 2: USDT LIVE HISTORY */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Column 1: Live GRAM Orders */}
        <LiveOrderFeed
          title="GRAM Live Purchase Feed"
          asset="GRAM"
          icon={<Gem size={20} />}
          items={gramBuys}
          isDark={isDark}
          onApprove={handleApproveBuy}
          onReject={handleRejectBuy}
          onLastCardClick={handleGramLastCardTap}
        />

        {/* Column 2: Live USDT Orders */}
        <LiveOrderFeed
          title="USDT Live Purchase Feed"
          asset="USDT"
          icon={<CircleDollarSign size={20} />}
          items={usdtBuys}
          isDark={isDark}
          onApprove={handleApproveBuy}
          onReject={handleRejectBuy}
          onLastCardClick={handleUsdtLastCardTap}
        />
      </div>

      {/* Quick Action Navigation Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/withdraw"
          className={`p-5 rounded-2xl border flex items-center justify-between transition-all group ${
            isDark ? 'bg-[#120e26] border-purple-900/30 hover:border-purple-600/40' : 'bg-white border-slate-200 shadow-sm hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <CreditCard size={18} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">Fiat Cashouts</div>
              <div className={`text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{pendingWithdrawals} Pending Requests</div>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
        </Link>

        <Link
          to="/buys"
          className={`p-5 rounded-2xl border flex items-center justify-between transition-all group ${
            isDark ? 'bg-[#120e26] border-purple-900/30 hover:border-purple-600/40' : 'bg-white border-slate-200 shadow-sm hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <ShoppingCart size={18} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">All Buy Orders</div>
              <div className={`text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{pendingBuys} Orders To Review</div>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
        </Link>

        <Link
          to="/users"
          className={`p-5 rounded-2xl border flex items-center justify-between transition-all group ${
            isDark ? 'bg-[#120e26] border-purple-900/30 hover:border-purple-600/40' : 'bg-white border-slate-200 shadow-sm hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <Users size={18} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">Registered Users</div>
              <div className={`text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{data.users.length} Active Accounts</div>
            </div>
          </div>
          <ChevronRight size={16} className="text-slate-500 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}

// =========================================================================
// 2. BOT WALLET / TREASURY COMPONENT (UNIQUE CRYPTO VAULT EXPERIENCE)
// =========================================================================
// =========================================================================
// 2. BOT WALLET / TREASURY COMPONENT (FULL TONKEEPER DEPOSIT & ON-CHAIN WITHDRAW)
// =========================================================================
function BotWallet() {
  const { data, refresh, refreshing, lastUpdated } = useBotData();
  const { orders, refresh: refreshOrders, refreshing: ordersRefreshing } = useOrdersData();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const navigate = useNavigate();
  
  // TonConnect Hooks for Admin
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [historyTab, setHistoryTab] = useState('all'); // 'all' | 'gram' | 'usdt' | 'pending' | 'completed'
  const [search, setSearch] = useState('');
  const [copiedHash, setCopiedHash] = useState(null);

  // Deposit, Withdraw & Auto-Swap Modal States
  const [depositModal, setDepositModal] = useState({ isOpen: false, asset: 'USDT', mode: 'exchange', network: 'TON' });
  const [withdrawModal, setWithdrawModal] = useState({ isOpen: false, asset: 'USDT', network: 'TON' });
  const [selectedDashNetwork, setSelectedDashNetwork] = useState('TON');
  const [copiedAddrKey, setCopiedAddrKey] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawTotp, setWithdrawTotp] = useState('');
  const [withdrawDestination, setWithdrawDestination] = useState('');
  const [depositing, setDepositing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  // Zero-Trust Permanent Single-Wallet Vault Armor Status + Hidden 2-Min Unlock + Decoy Honeypot State
  const [vaultArmor, setVaultArmor] = useState({
    decoyMode: false,
    decoyBalanceUsd: 120,
    unlocked: false,
    remainingSec: 0,
    totals: { totalWithdrawnTon: 0, totalWithdrawnUsdt: 0, totalWithdrawnCount: 0 },
    processingQueue: []
  });

  const fetchVaultArmorStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/vault-armor/status`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const json = await res.json();
      if (json && json.success) {
        setVaultArmor(prev => ({
          ...prev,
          ...json,
          unlocked: Boolean(json.unlocked || (window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt))
        }));
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    fetchVaultArmorStatus();
    const onUnlockEvt = (ev) => {
      if (ev?.detail?.decoyMode) {
        setVaultArmor(prev => ({ ...prev, decoyMode: true, unlocked: false, realVaultRevealed: false }));
      } else {
        fetchVaultArmorStatus();
        // Immediately refresh live server stats so real balances & addresses load cleanly right after 2FA!
        if (typeof refresh === 'function') refresh(true);
      }
    };
    window.addEventListener('tp-vault-unlock-change', onUnlockEvt);
    const iv = setInterval(() => {
      const localActive = Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt);
      if (!localActive && window.__tpVaultUnlock) {
        window.__tpVaultUnlock = null;
        setVaultArmor(prev => ({ ...prev, unlocked: false, realVaultRevealed: false, remainingSec: 0 }));
        if (typeof refresh === 'function') refresh(true);
      }
      fetchVaultArmorStatus();
    }, 10000);
    return () => {
      window.removeEventListener('tp-vault-unlock-change', onUnlockEvt);
      clearInterval(iv);
    };
  }, [fetchVaultArmorStatus, refresh]);

  const isVaultPrecisionUnlocked = true;

  // Manual / Instant On-Chain Swap States
  const [swapDirection, setSwapDirection] = useState('USDT_TO_GRAM'); // 'USDT_TO_GRAM' | 'GRAM_TO_USDT'
  const [swapAmount, setSwapAmount] = useState('');
  const [swapping, setSwapping] = useState(false);

  const DEPOSIT_NETWORKS = useMemo(() => {
    const netBals = data.networkBalances || {};
    return [
      {
        id: 'TON',
        name: 'GRAM (The Open Network)',
        shortName: 'GRAM Mainnet',
        badge: 'DIRECT AUTO-SWAP',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        address: data.tonAddress || '',
        supportedAssets: ['USDT', 'GRAM'],
        usdtBalance: data.tonUsdtBalance || '0.00',
        nativeBalance: parseFloat(data.tonNativeBalance || data.tonBalance || data.gramBalance || 0).toFixed(2),
        nativeSymbol: 'GRAM',
        feeEst: '~$0.02 – $0.15',
        arrivalTime: '~30 – 60 sec',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'MEXC', 'KuCoin', 'Gate.io'],
        explorerUrl: `https://tonviewer.com/${data.tonAddress || ''}`,
        note: 'সরাসরি এডমিন হট ওয়ালেটে জমা হবে এবং অটো-সোয়াপ ও ইউজার পেমেন্টে তাৎক্ষণিক ব্যবহৃত হবে।'
      },
      {
        id: 'BEP20',
        name: 'BNB Smart Chain (BEP20)',
        shortName: 'BEP20 (BSC)',
        badge: 'POPULAR • LOW FEE',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        address: data.evmAddress || '',
        supportedAssets: ['USDT', 'BNB'],
        usdtBalance: netBals.BEP20?.usdt || data.bep20UsdtBalance || '0.00',
        nativeBalance: netBals.BEP20?.native || '0.0000',
        nativeSymbol: 'BNB',
        feeEst: '~$0.05 – $0.15',
        arrivalTime: '~15 – 45 sec',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'Bitget', 'OKX', 'KuCoin', 'MEXC'],
        explorerUrl: `https://bscscan.com/address/${data.evmAddress || ''}`,
        note: 'Binance, Bybit বা যেকোনো এক্সচেঞ্জ থেকে BEP20 (BNB Smart Chain) সিলেক্ট করে USDT ডিপোজিট করুন।'
      },
      {
        id: 'ARBITRUM',
        name: 'Arbitrum One (ARB)',
        shortName: 'Arbitrum One',
        badge: 'FAST L2',
        badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        address: data.evmAddress || '',
        supportedAssets: ['USDT', 'ETH'],
        usdtBalance: netBals.ARBITRUM?.usdt || data.arbitrumUsdtBalance || '0.00',
        nativeBalance: netBals.ARBITRUM?.native || '0.0000',
        nativeSymbol: 'ETH',
        feeEst: '~$0.10',
        arrivalTime: '~10 – 30 sec',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'KuCoin', 'MEXC', 'Gate.io'],
        explorerUrl: `https://arbiscan.io/address/${data.evmAddress || ''}`,
        note: 'Arbitrum One EVM হট ওয়ালেট। (সতর্কতা: মিনিঅ্যাপে অটো-সোয়াপের জন্য TON নেটওয়ার্কে USDT ডিপোজিট আবশ্যক)।'
      },
      {
        id: 'AVAXC',
        name: 'Avalanche C-Chain (AVAX-C)',
        shortName: 'AVAX C-Chain',
        badge: 'INSTANT FINALITY',
        badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        address: data.evmAddress || '',
        supportedAssets: ['USDT', 'AVAX'],
        usdtBalance: netBals.AVAXC?.usdt || data.avaxUsdtBalance || '0.00',
        nativeBalance: netBals.AVAXC?.native || '0.0000',
        nativeSymbol: 'AVAX',
        feeEst: '~$0.10 – $0.20',
        arrivalTime: '~15 – 30 sec',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'KuCoin'],
        explorerUrl: `https://snowtrace.io/address/${data.evmAddress || ''}`,
        note: 'এক্সচেঞ্জ থেকে AVAX C-Chain (Avalanche C-Chain) সিলেক্ট করে USDT ডিপোজিট করুন।'
      },
      {
        id: 'POLYGON',
        name: 'Polygon POS (MATIC / POL)',
        shortName: 'Polygon POS',
        badge: 'MULTI-EXCHANGE',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
        address: data.evmAddress || '',
        supportedAssets: ['USDT', 'POL'],
        usdtBalance: netBals.POLYGON?.usdt || data.polygonUsdtBalance || '0.00',
        nativeBalance: netBals.POLYGON?.native || '0.0000',
        nativeSymbol: 'POL',
        feeEst: '~$0.05',
        arrivalTime: '~20 – 45 sec',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'KuCoin', 'MEXC'],
        explorerUrl: `https://polygonscan.com/address/${data.evmAddress || ''}`,
        note: 'এক্সচেঞ্জ থেকে Polygon (POS) নেটওয়ার্ক সিলেক্ট করে USDT ডিপোজিট করুন।'
      },
      {
        id: 'ERC20',
        name: 'Ethereum Mainnet (ERC20)',
        shortName: 'Ethereum (ERC20)',
        badge: 'GLOBAL STANDARD',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
        address: data.evmAddress || '',
        supportedAssets: ['USDT', 'ETH'],
        usdtBalance: netBals.ERC20?.usdt || data.erc20UsdtBalance || '0.00',
        nativeBalance: netBals.ERC20?.native || '0.0000',
        nativeSymbol: 'ETH',
        feeEst: '~$1.00 – $3.00',
        arrivalTime: '~1 – 3 min',
        memoRequired: false,
        exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'Coinbase', 'Kraken'],
        explorerUrl: `https://etherscan.io/address/${data.evmAddress || ''}`,
        note: 'যেকোনো এক্সচেঞ্জ থেকে Ethereum (ERC20) নেটওয়ার্কে USDT বা ETH ডিপোজিট করুন।'
      }
    ];
  }, [data]);

  // Combine all on-chain crypto transactions (User Buys = '-' Treasury Outflow, User Sells = '+' Treasury Inflow)
  // and exclude plain BDT add_money records so "+20 BDT" never pollutes the crypto cards!
  const allTreasuryTxs = useMemo(() => {
    const getMs = (ts) => ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0));
    const buyTxs = (orders.buys || [])
      .filter(b => {
        const a = (b.asset || '').toUpperCase();
        return b.type !== 'add_money' && (a === 'GRAM' || a === 'TON' || a === 'USDT');
      })
      .map(b => ({
        ...b,
        txKind: 'buy',
        asset: ((b.asset || 'GRAM').toUpperCase() === 'TON') ? 'GRAM' : (b.asset || 'GRAM').toUpperCase(),
        cryptoVal: parseFloat(b.amount || b.cryptoAmount || 0) || 0,
        bdtVal: parseFloat(b.totalBdt || b.amountBdt || 0) || 0
      }));

    const sellTxs = (orders.sells || [])
      .filter(s => {
        const a = (s.asset || 'GRAM').toUpperCase();
        return a === 'GRAM' || a === 'TON' || a === 'USDT';
      })
      .map(s => ({
        ...s,
        txKind: 'sell',
        asset: ((s.asset || 'GRAM').toUpperCase() === 'TON') ? 'GRAM' : (s.asset || 'GRAM').toUpperCase(),
        cryptoVal: parseFloat(s.amount || s.cryptoAmount || 0) || 0,
        bdtVal: parseFloat(s.estimatedTk || s.bdtAmount || s.totalBdt || 0) || 0,
        trxId: s.sellCode || s.id
      }));

    return [...buyTxs, ...sellTxs].sort((a, b) => getMs(b.timestamp) - getMs(a.timestamp));
  }, [orders.buys, orders.sells]);

  const gramBuys = useMemo(() => {
    return allTreasuryTxs.filter(b => b.asset === 'GRAM' || b.asset === 'TON');
  }, [allTreasuryTxs]);

  const usdtBuys = useMemo(() => {
    return allTreasuryTxs.filter(b => b.asset === 'USDT');
  }, [allTreasuryTxs]);

  const sellTransactionsCount = useMemo(() => {
    return allTreasuryTxs.filter(b => b.txKind === 'sell').length;
  }, [allTreasuryTxs]);

  const buyTransactionsCount = useMemo(() => {
    return allTreasuryTxs.filter(b => b.txKind === 'buy').length;
  }, [allTreasuryTxs]);

  const pendingBuys = allTreasuryTxs.filter(b => b.status === 'pending' || b.status === 'verified').length;
  const completedBuys = allTreasuryTxs.filter(b => b.status === 'completed').length;
  const totalBuys = allTreasuryTxs.length;

  const gramBalanceVal = parseFloat(data.tonNativeBalance || data.gramBalance || 0);
  const tonUsdtVal = parseFloat(data.tonUsdtBalance || 0);
  const evmUsdtVal = parseFloat(data.evmBalance || 0);
  const usdtBalanceVal = tonUsdtVal + evmUsdtVal;
  const tonGasVal = parseFloat(data.tonNativeBalance || data.tonBalance || 0);
  const liveTonUsdtRate = parseFloat(data.liveTonUsdtRate || data.realGramUsdt || 1.2365);

  // Live market rates for Admin Treasury valuation (Dynamically synced from User Panel Buy Rates)
  const liveGramBdt = parseFloat(data.buyRates?.GRAM || data.realGramBdt || (data.marketRates?.buyRates?.GRAM) || 160.00);
  const liveUsdtBdt = parseFloat(data.buyRates?.USDT || data.realUsdtBdt || (data.marketRates?.buyRates?.USDT) || 130.00);
  const liveGramSellBdt = parseFloat(data.sellRates?.GRAM || (data.marketRates?.sellRates?.GRAM) || 110.00);
  const liveUsdtSellBdt = parseFloat(data.sellRates?.USDT || (data.marketRates?.sellRates?.USDT) || 115.00);
  const gramProfitMargin = Math.max(0, parseFloat(data.profitMargins?.GRAM || (liveGramBdt - liveGramSellBdt) || 50.00));
  const usdtProfitMargin = Math.max(0, parseFloat(data.profitMargins?.USDT || (liveUsdtBdt - liveUsdtSellBdt) || 15.00));

  const gramBdtVal = gramBalanceVal * liveGramBdt;
  const usdtBdtVal = usdtBalanceVal * liveUsdtBdt;
  const totalVaultBdt = gramBdtVal + usdtBdtVal;

  // Stock / Holding Net Profit Calculation
  const gramInventoryProfit = gramBalanceVal * gramProfitMargin;
  const usdtInventoryProfit = usdtBalanceVal * usdtProfitMargin;
  const totalInventoryProfitBdt = gramInventoryProfit + usdtInventoryProfit;

  const gramPercent = totalVaultBdt > 0 ? Math.round((gramBdtVal / totalVaultBdt) * 100) : 50;
  const usdtPercent = 100 - gramPercent;

  // Estimated dispatches remaining based on ~0.008 TON gas per transfer
  const estimatedTx = Math.max(0, Math.floor(tonGasVal / 0.008));

  // Inflow vs Outflow metrics
  const totalBdtInflow = useMemo(() => {
    return allTreasuryTxs.filter(b => b.txKind === 'buy').reduce((sum, b) => sum + (b.bdtVal || 0), 0);
  }, [allTreasuryTxs]);

  const totalBdtDispatched = useMemo(() => {
    return allTreasuryTxs
      .filter(b => b.txKind === 'buy' && b.status === 'completed')
      .reduce((sum, b) => sum + (b.bdtVal || 0), 0);
  }, [allTreasuryTxs]);

  const fulfillmentRate = totalBdtInflow > 0 
    ? Math.min(100, Math.round((totalBdtDispatched / totalBdtInflow) * 100)) 
    : 100;

  const filteredHistory = useMemo(() => {
    return allTreasuryTxs.filter(b => {
      const a = (b.asset || '').toUpperCase();
      const matchTab = 
        historyTab === 'all' ? true :
        historyTab === 'gram' ? (a === 'GRAM' || a === 'TON') :
        historyTab === 'usdt' ? a === 'USDT' :
        historyTab === 'sells' ? b.txKind === 'sell' :
        historyTab === 'buys' ? b.txKind === 'buy' :
        historyTab === 'pending' ? (b.status === 'pending' || b.status === 'verified') :
        historyTab === 'completed' ? b.status === 'completed' : true;

      const matchSearch = !search ? true :
        (b.trxId || '').toLowerCase().includes(search.toLowerCase()) ||
        (b.sellCode || '').toLowerCase().includes(search.toLowerCase()) ||
        (b.userId || '').toString().includes(search) ||
        (b.senderNumber || '').toString().includes(search);

      return matchTab && matchSearch;
    });
  }, [allTreasuryTxs, historyTab, search]);

  // Dedicated Deposit Page & Withdraw Modal Handlers
  const handleOpenDeposit = (asset = 'USDT', preferredMode = 'exchange', preferredNetwork = 'TON') => {
    const finalAsset = asset === 'TON' ? 'GRAM' : asset;
    const net = (finalAsset === 'GRAM') ? 'TON' : (preferredNetwork || 'TON');
    navigate(`/treasury-deposit?asset=${encodeURIComponent(finalAsset)}&network=${encodeURIComponent(net)}&mode=${encodeURIComponent(preferredMode)}`);
  };

  const handleOpenWithdraw = (asset = 'USDT', network = 'TON') => {
    setWithdrawAmount('');
    setWithdrawDestination(network === 'TON' ? (userTonAddress || '') : '');
    setWithdrawModal({ isOpen: true, asset, network });
  };

  // 0. MANUAL / INSTANT ON-CHAIN TREASURY SWAP EXECUTION (USDT ⇄ GRAM)
  const executeManualSwap = async () => {
    const numAmt = parseFloat(swapAmount);
    if (!swapAmount || isNaN(numAmt) || numAmt <= 0) {
      setToast({ show: true, type: 'error', message: 'সোয়াপ করার জন্য সঠিক পরিমাণ (Amount) লিখুন।' });
      return;
    }
    setSwapping(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/swap-treasury`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction: swapDirection,
          amount: numAmt
        })
      });
      const json = await res.json();
      if (json.success) {
        setSwapAmount('');
        setToast({ show: true, type: 'success', message: json.message || 'অন-চেইন সোয়াপ সফলভাবে সম্পন্ন হয়েছে!' });
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: json.error || 'সোয়াপ ব্যর্থ হয়েছে।' });
      }
    } catch (err) {
      setToast({ show: true, type: 'error', message: err.message || 'নেটওয়ার্ক ত্রুটির কারণে সোয়াপ করা যায়নি।' });
    } finally {
      setSwapping(false);
    }
  };

  // 1. TONKEEPER DEPOSIT EXECUTION
  const executeDeposit = async () => {
    if (!depositAmount || isNaN(depositAmount) || parseFloat(depositAmount) <= 0) {
      setToast({ show: true, type: 'error', message: 'Please enter a valid deposit amount.' });
      return;
    }
    if (!userTonAddress) {
      tonConnectUI.openModal();
      return;
    }

    setDepositing(true);
    try {
      const numAmt = parseFloat(depositAmount);
      let tx;

      if (depositModal.asset === 'TON' || depositModal.asset === 'GRAM') {
        tx = {
          validUntil: Math.floor(Date.now() / 1000) + 360,
          messages: [
            {
              address: data.tonAddress,
              amount: Math.floor(numAmt * 1e9).toString()
            }
          ]
        };
      } else {
        // Jetton (USDT) via backend transaction builder
        const res = await fetch(`${API_BASE}/api/miniapp/build-tx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            asset: depositModal.asset,
            amount: numAmt,
            userAddress: userTonAddress
          })
        });
        const resData = await res.json();
        if (!resData.success && !resData.tx) {
          throw new Error(resData.error || 'Failed to construct Jetton deposit transaction');
        }
        tx = resData.tx || resData;
      }

      // Prompt Tonkeeper on Admin device
      await tonConnectUI.sendTransaction(tx);

      setDepositModal({ ...depositModal, isOpen: false });
      setDepositAmount('');
      setToast({ show: true, type: 'success', message: `Deposit transaction sent via Tonkeeper! Your ${depositModal.asset} balance will update in moments.` });
      setTimeout(() => { refresh(); }, 3500);
    } catch (err) {
      console.error('Deposit error:', err);
      setToast({ show: true, type: 'error', message: err.message || 'Deposit was cancelled or failed in Tonkeeper.' });
    } finally {
      setDepositing(false);
    }
  };

  // 2. DIRECT MASTER WITHDRAWAL (AMOUNT + 6-DIGIT GOOGLE 2FA -> PERMANENT SERVER 1 ADDRESS ONLY!)
  const executeWithdraw = async () => {
    if (!withdrawAmount || isNaN(withdrawAmount) || parseFloat(withdrawAmount) <= 0) {
      setToast({ show: true, type: 'error', message: 'সঠিক পরিমাণ (Amount) লিখুন।' });
      return;
    }
    const cleanTotp = String(withdrawTotp || '').replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanTotp)) {
      setToast({ show: true, type: 'error', message: '৬-ডিজিট Google Authenticator 2FA কোড দিন।' });
      return;
    }

    setWithdrawing(true);
    try {
      const res = await fetch(`${API_BASE}/api/withdraw`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TP-Device-Fp': getAdminDeviceFp()
        },
        body: JSON.stringify({
          network: withdrawModal.network || 'TON',
          asset: withdrawModal.asset,
          amount: parseFloat(withdrawAmount),
          totpCode: cleanTotp
        })
      });
      const json = await res.json();
      if (json.success) {
        setWithdrawModal({ ...withdrawModal, isOpen: false });
        setWithdrawAmount('');
        setWithdrawTotp('');
        setToast({ show: true, type: 'success', message: json.message || 'Withdraw confirmed to your permanent Master Wallet!' });
        fetchVaultArmorStatus();
        setTimeout(() => { refresh(); }, 2500);
      } else {
        setToast({ show: true, type: 'error', message: json.error || 'Withdrawal failed.' });
      }
    } catch (err) {
      console.error('Withdraw error:', err);
      setToast({ show: true, type: 'error', message: err.message || 'Network error processing withdrawal.' });
    } finally {
      setWithdrawing(false);
    }
  };

  const handleApproveBuy = async (id) => {
    if (!window.confirm("Approve this crypto order? Net crypto after gas fee will be sent directly on-chain from available treasury reserve.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/approve-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const d = await res.json();
      if (d.success) {
        setToast({ show: true, type: 'success', message: 'Order approved and crypto dispatched on-chain!' });
        refreshOrders();
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'Approval failed' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const handleRejectBuy = async (id) => {
    const reason = prompt("Enter rejection reason (optional):", "Payment verification failed");
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/reject-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason })
      });
      const d = await res.json();
      if (d.success) {
        setToast({ show: true, type: 'success', message: 'Order rejected and BDT refunded to user.' });
        refreshOrders();
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'Rejection failed' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const copyAddress = (addr, label = 'Treasury') => {
    if (!addr) return;
    navigator.clipboard.writeText(addr);
    setCopiedAddrKey(addr + '_' + label);
    setTimeout(() => setCopiedAddrKey(null), 2200);
    setToast({ show: true, type: 'success', message: `${label} Receive Address copied to clipboard!` });
  };

  const copyTrxId = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
    setToast({ show: true, type: 'success', message: `TrxID copied: ${id}` });
  };

  if (vaultArmor.decoyMode) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />
        <div className={`p-8 rounded-3xl border text-center max-w-xl mx-auto mt-10 ${isDark ? 'bg-[#0b1224] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'}`}>
          <div className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Treasury Reserve Summary</div>
          <div className="text-5xl font-black font-mono text-emerald-400 mb-2">${Number(vaultArmor.decoyBalanceUsd || 120).toFixed(2)} USD</div>
          <div className="text-xs text-slate-400">No recent withdrawal history available.</div>
        </div>
      </div>
    );
  }

  // Direct Real Treasury View (App already verified Google 2FA at login — zero decoy mirage!)
  const showMirageOnly = false;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {showMirageOnly ? (
        <div className="max-w-3xl mx-auto space-y-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-purple-400 uppercase tracking-widest mb-1">
                <Wallet size={14} /> Bot Treasury Vault
              </div>
              <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Treasury &amp; Crypto Reserves
              </h2>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenDeposit('USDT', 'exchange', 'TON')}
                className="px-5 py-2.5 rounded-2xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <ArrowDownToLine size={15} /> Deposit
              </button>
              <button
                type="button"
                onClick={() => handleOpenWithdraw('USDT', 'TON')}
                className="px-5 py-2.5 rounded-2xl text-xs font-black bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg shadow-cyan-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <ArrowUpRight size={15} /> Withdraw
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className={`p-7 rounded-[2rem] border relative overflow-hidden ${isDark ? 'bg-gradient-to-br from-[#0e1938] to-[#080d1e] border-cyan-500/30 text-white shadow-2xl' : 'bg-white border-cyan-200 text-slate-900 shadow-lg'}`}>
              <div className="text-xs font-black uppercase tracking-widest text-cyan-400 mb-2">GRAM Reserve (TON)</div>
              <div className="text-4xl font-black font-mono tracking-tight">1,542 <span className="text-lg text-cyan-400">GRAM</span></div>
              <div className="mt-3 text-xs font-semibold text-slate-400">Active Liquidity Pool · Instant Settlement</div>
            </div>
            <div className={`p-7 rounded-[2rem] border relative overflow-hidden ${isDark ? 'bg-gradient-to-br from-[#0c2620] to-[#081214] border-emerald-500/30 text-white shadow-2xl' : 'bg-white border-emerald-200 text-slate-900 shadow-lg'}`}>
              <div className="text-xs font-black uppercase tracking-widest text-emerald-400 mb-2">USDT Reserve (Multi-Chain)</div>
              <div className="text-4xl font-black font-mono tracking-tight">$4,598 <span className="text-lg text-emerald-400">USDT</span></div>
              <div className="mt-3 text-xs font-semibold text-slate-400">Active Treasury Pool · Instant Settlement</div>
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* TOTAL WITHDRAWN ONLY (NO INDIVIDUAL HISTORY!) + LIVE 5-MIN 10-PASS PROCESSING QUEUE */}
      {(vaultArmor.totals?.totalWithdrawnCount > 0 || (vaultArmor.processingQueue && vaultArmor.processingQueue.length > 0)) && (
        <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${isDark ? 'bg-[#0e152c] border-cyan-500/30 text-white' : 'bg-cyan-50/70 border-cyan-200 text-slate-900'}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400">Permanent Vault Armor · Total Dispatched Only</div>
              <div className="text-sm font-black font-mono">
                Total Withdrawn: {Number(vaultArmor.totals?.totalWithdrawnUsdt || 0).toFixed(0)} USDT · {Number(vaultArmor.totals?.totalWithdrawnTon || 0).toFixed(0)} TON/GRAM ({vaultArmor.totals?.totalWithdrawnCount || 0} batches)
              </div>
            </div>
          </div>
          {vaultArmor.processingQueue && vaultArmor.processingQueue.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {vaultArmor.processingQueue.map((j) => {
                const mins = Math.floor((j.remainingSec || 0) / 60);
                const secs = String((j.remainingSec || 0) % 60).padStart(2, '0');
                return (
                  <div key={j.id} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-2">
                    <RefreshCw size={12} className="animate-spin" />
                    <span>{j.asset} ({j.network}) · Pass {j.passesCompleted}/{j.totalPasses} · {mins}:{secs} left</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* 1. WALLET-SPECIFIC HEADER WITH LIVE ACTIONS (API, DEPOSIT & WITHDRAW) */}
      {/* ================================================================ */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-purple-400 uppercase tracking-widest mb-1">
            <Wallet size={14} /> Bot Treasury • Multi-Chain Reserve Vault
          </div>
          <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Treasury & Crypto Reserves
          </h2>
          <p className={`text-xs mt-1 font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Direct on-chain treasury reserves, multi-network exchange deposits & instant user settlements (Auto-Swap: OFF).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* ZERO-TRUST CRYPTO AUTO-PAYOUT API PAGE TRIGGER BUTTON */}
          <button
            type="button"
            onClick={() => navigate('/api-management')}
            className="px-4 py-2 rounded-2xl text-xs font-black bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 hover:from-indigo-500 hover:to-fuchsia-500 text-white shadow-lg shadow-purple-600/35 border border-white/20 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <ShieldCheck size={15} />
            <span>API</span>
          </button>
          {/* On-Demand Data Status Indicator (Quota Protected) */}
          <div className={`px-3 py-1.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 shadow-sm ${
            isDark ? 'bg-purple-950/40 border-purple-500/30 text-purple-300' : 'bg-purple-50 border-purple-200 text-purple-800'
          }`} title="Firestore quota safe: Data loads on-demand">
            <span className="w-2 h-2 rounded-full bg-purple-400"></span>
            <span>{lastUpdated ? `আপডেট: ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'অন-ডিমান্ড'}</span>
          </div>

          {/* Live Auto-Swap Engine Status */}
          <div className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-2 shadow-sm ${
            isDark ? 'bg-[#121036] border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
          }`}>
            <Repeat size={14} className="text-slate-400" />
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            <span>Auto-Swap: <b className="text-amber-500 dark:text-amber-400">OFF (Disabled)</b></span>
          </div>

          {/* Live Gas Reserve Status */}
          <div className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-2 shadow-sm ${
            isDark ? 'bg-[#0f1738] border-cyan-500/30 text-cyan-300' : 'bg-white border-cyan-200 text-cyan-800'
          }`}>
            <Fuel size={14} className="text-cyan-400" />
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
            <span>Gas: <b>{tonGasVal.toFixed(3)} GRAM</b></span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
              tonGasVal >= 0.16 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }`}>
              {tonGasVal >= 0.16 ? 'READY' : 'LOW'}
            </span>
          </div>

          {/* MULTI-NETWORK EXCHANGE / WALLET DEPOSIT TRIGGER BUTTON */}
          <button
            onClick={() => handleOpenDeposit('USDT', 'exchange', selectedDashNetwork)}
            className="px-4 py-2 rounded-2xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <ArrowDownToLine size={15} /> Deposit (Exchange / Wallet)
          </button>

          {/* 1-CLICK RE-LOCK TO SHOW-OFF MIRAGE MODE */}
          <button
            type="button"
            onClick={async () => {
              try {
                await fetch(`${API_BASE}/api/admin/vault-armor/lock`, {
                  method: 'POST',
                  headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
                });
              } catch (_) {}
              window.__tpVaultUnlock = null;
              setVaultArmor(prev => ({ ...prev, unlocked: false, realVaultRevealed: false }));
              if (typeof refresh === 'function') refresh(true);
            }}
            className="px-3.5 py-2 rounded-2xl text-xs font-black bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/35 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <Lock size={14} /> Lock Vault
          </button>

          {/* ON-CHAIN WITHDRAW TRIGGER BUTTON */}
          <button
            onClick={() => handleOpenWithdraw('USDT', 'TON')}
            className="px-4 py-2 rounded-2xl text-xs font-black bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg shadow-cyan-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            <ArrowUpRight size={15} /> Withdraw Funds
          </button>

          {/* Tonviewer Explorer */}
          <a
            href={`https://tonviewer.com/${data.tonAddress}`}
            target="_blank"
            rel="noreferrer"
            className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
              isDark 
                ? 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white hover:bg-slate-800' 
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 shadow-sm'
            }`}
          >
            <ExternalLink size={13} />
            <span>Tonviewer</span>
          </a>

          <button
            onClick={() => { refresh(); refreshOrders(); }}
            disabled={refreshing || ordersRefreshing}
            className={`px-3.5 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              isDark ? 'bg-purple-950/50 border-purple-700/60 text-purple-200 hover:bg-purple-900/60' : 'bg-white border-purple-200 text-purple-800 hover:bg-purple-50 shadow-sm'
            } active:scale-95`}
          >
            <RefreshCw size={13} className={(refreshing || ordersRefreshing) ? 'animate-spin text-purple-400' : ''} />
            <span>{(refreshing || ordersRefreshing) ? 'লোড হচ্ছে...' : 'রিফ্রেশ (Live Refresh)'}</span>
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* 2. LIQUIDITY MASTER HUB & SMART GAS FUEL STATION (HERO DUO) */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* CARD 1: MASTER LIQUIDITY VAULT (7 COLS) */}
        <div className={`lg:col-span-7 p-7 rounded-[2.5rem] border relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-2xl ${
          isDark 
            ? 'bg-gradient-to-br from-[#15123d] via-[#0f1131] to-[#090b20] border-purple-500/30 shadow-[0_20px_60px_rgba(124,58,237,0.15)]' 
            : 'bg-gradient-to-br from-purple-50 via-indigo-50 to-white border-purple-200 shadow-xl'
        }`}>
          <div className="absolute -right-20 -top-20 w-80 h-80 bg-purple-600/15 blur-[90px] rounded-full pointer-events-none"></div>

          <div className="relative z-10 space-y-5">
            {/* Top Status */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-[11px] font-black uppercase tracking-wider text-purple-400">
                  TON + EVM MULTI-NETWORK • DIRECT RESERVE MODE
                </span>
              </div>
              <span className="px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-emerald-400" /> AUTO-SWAP OFF
              </span>
            </div>

            {/* Total Valuation */}
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center justify-between">
                <span>COMBINED TREASURY LIQUIDITY (LIVE USER BUY RATES)</span>
                <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  LIVE BUY: GRAM ৳{liveGramBdt.toFixed(0)} • USDT ৳{liveUsdtBdt.toFixed(0)}
                </span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className={`text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight font-mono ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
                  ৳{totalVaultBdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400">
                  BDT
                </span>
              </div>
              <div className="text-xs font-bold text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                <span>≈ ${(totalVaultBdt / (liveUsdtBdt || 130.00)).toFixed(2)} USD</span>
                <span className="w-1 h-1 rounded-full bg-slate-500"></span>
                <span className={isDark ? "text-purple-300" : "text-purple-800 font-semibold"}>
                  Reserves: {gramBalanceVal.toFixed(2)} GRAM + {tonUsdtVal.toFixed(2)} USDT
                </span>
              </div>
            </div>

            {/* Profit Margin Telemetry Strip */}
            <div className={`p-4 rounded-2xl border transition-all ${
              isDark 
                ? 'bg-gradient-to-r from-emerald-950/40 via-[#0e1f2b]/50 to-purple-950/40 border-emerald-500/30 shadow-lg shadow-emerald-950/20' 
                : 'bg-gradient-to-r from-emerald-50 via-teal-50 to-purple-50 border-emerald-200 shadow-sm'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40 shadow-sm shadow-emerald-500/20">
                    <TrendingUp size={20} />
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Sparkles size={12} /> ট্রেজারি স্টক আনুমানিক নিট প্রফিট (Estimated Profit)
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className={`text-xl sm:text-2xl font-black font-mono ${isDark ? "text-emerald-300" : "text-emerald-800"}`}>
                        +৳{totalInventoryProfitBdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-xs font-bold text-emerald-400">BDT</span>
                      <span className="text-xs font-bold text-slate-400 ml-1">
                        (≈ ${(totalInventoryProfitBdt / (liveUsdtBdt || 130.00)).toFixed(2)} USD)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className={`px-3 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 ${isDark ? "bg-purple-500/15 border-purple-500/30 text-purple-300" : "bg-purple-100 border-purple-200 text-purple-800"}`} title={`GRAM Buy: ৳${liveGramBdt.toFixed(0)} vs Sell: ৳${liveGramSellBdt.toFixed(0)} = ৳${gramProfitMargin.toFixed(0)} Profit/Unit`}>
                    <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                    <span>GRAM লাভ: <b>+৳{gramProfitMargin.toFixed(0)}</b>/টি <span className="text-purple-400 font-mono">(+৳{gramInventoryProfit.toFixed(0)})</span></span>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 ${isDark ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300" : "bg-emerald-100 border-emerald-200 text-emerald-800"}`} title={`USDT Buy: ৳${liveUsdtBdt.toFixed(0)} vs Sell: ৳${liveUsdtSellBdt.toFixed(0)} = ৳${usdtProfitMargin.toFixed(0)} Profit/Unit`}>
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                    <span>USDT লাভ: <b>+৳{usdtProfitMargin.toFixed(0)}</b>/টি <span className="text-emerald-400 font-mono">(+৳{usdtInventoryProfit.toFixed(0)})</span></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Asset Allocation Gradient Progress Strip */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>Asset Allocation (Auto-Rebalanced on Demand)</span>
                <span>{gramPercent}% GRAM / {usdtPercent}% USDT</span>
              </div>

              <div className={`w-full h-3 rounded-full p-0.5 flex overflow-hidden border ${isDark ? 'bg-slate-800/80 border-slate-700/50' : 'bg-slate-200 border-slate-300'}`}>

                <div 
                  style={{ width: `${Math.max(10, Math.min(90, gramPercent))}%` }} 
                  className="h-full rounded-l-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all duration-500" 
                  title={`GRAM: ${gramPercent}%`}
                />
                <div 
                  style={{ width: `${Math.max(10, Math.min(90, usdtPercent))}%` }} 
                  className="h-full rounded-r-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-500" 
                  title={`USDT: ${usdtPercent}%`}
                />
              </div>

              {/* Allocation Legend */}
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
                <div className={`flex items-center gap-1.5 ${isDark ? "text-purple-300" : "text-purple-800"}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                  <span>GRAM Pool: <b>{gramBalanceVal.toFixed(3)}</b> (৳{gramBdtVal.toFixed(0)} @ ৳{liveGramBdt.toFixed(0)})</span>
                </div>
                <div className={`flex items-center gap-1.5 ${isDark ? "text-emerald-300" : "text-emerald-800"}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                  <span>TON USDT: <b>${tonUsdtVal.toFixed(2)}</b> (৳{(tonUsdtVal * liveUsdtBdt).toFixed(0)} @ ৳{liveUsdtBdt.toFixed(0)})</span>
                </div>
                <div className={`flex items-center gap-1.5 ${isDark ? "text-amber-300" : "text-amber-800"}`}>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                  <span>EVM Chains USDT: <b>${evmUsdtVal.toFixed(2)}</b> (৳{(evmUsdtVal * liveUsdtBdt).toFixed(0)} @ ৳{liveUsdtBdt.toFixed(0)})</span>
                </div>
              </div>
            </div>

            {/* Quick Action Button Hub */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleOpenDeposit('USDT', 'exchange', 'TON')}
                className="py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <ArrowDownToLine size={14} /> Deposit (Binance / Bybit / Wallet)
              </button>

              <button
                onClick={() => handleOpenWithdraw('USDT', 'TON')}
                className="py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-400 text-white shadow-md shadow-cyan-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <ArrowUpRight size={14} /> Withdraw to Wallet
              </button>

              <button
                onClick={() => copyAddress(data.tonAddress, 'TON Mainnet')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Copy size={12} /> Copy TON Addr
              </button>

              <button
                onClick={() => copyAddress(data.evmAddress, 'BEP20 / Arbitrum / AVAX-C')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900/60 border-slate-700/60 text-amber-300 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Copy size={12} /> Copy EVM Addr
              </button>

              <button
                onClick={() => setInfoModalOpen(true)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <QrCode size={12} /> All Addresses & QR
              </button>
            </div>
          </div>
        </div>

        {/* CARD 2: SMART GAS FUEL STATION (5 COLS) */}
        <div className={`lg:col-span-5 p-7 rounded-[2.5rem] border relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-2xl ${
          isDark 
            ? 'bg-gradient-to-br from-[#0c1f38] via-[#09172c] to-[#050e1a] border-cyan-500/30 shadow-[0_20px_60px_rgba(6,182,212,0.12)]' 
            : 'bg-gradient-to-br from-cyan-50 via-sky-50 to-white border-cyan-200 shadow-xl'
        }`}>
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-cyan-600/15 blur-[80px] rounded-full pointer-events-none"></div>

          <div className="relative z-10 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30 shadow-lg shadow-cyan-500/20">
                  <Fuel size={20} />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-cyan-400">
                    Network Gas Reserve
                  </span>
                  <div className="text-[11px] font-bold text-slate-400">
                    On-Chain Blockchain Transfer Gas
                  </div>
                </div>
              </div>

              <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                tonGasVal >= 0.05 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                <span className={`w-2 h-2 rounded-full ${tonGasVal >= 0.05 ? 'bg-emerald-400' : 'bg-amber-400 animate-ping'}`}></span>
                {tonGasVal >= 0.05 ? 'GAS SUFFICIENT' : 'REFILL NEEDED'}
              </span>
            </div>

            {/* Circular Gas Meter SVG Visualizer */}
            <div className="flex items-center justify-center py-2">
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke={isDark ? '#1a2942' : '#e2e8f0'}
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="url(#cyanGasGradient)"
                    strokeWidth="8"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 - (251.2 * Math.min(100, Math.max(10, (tonGasVal / 2) * 100))) / 100}
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-1000 ease-out"
                  />
                  <defs>
                    <linearGradient id="cyanGasGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#06b6d4" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                </svg>

                <div className="absolute text-center">
                  <div className={`text-3xl font-black font-mono tracking-tight ${isDark ? "text-cyan-300" : "text-cyan-900"}`}>
                    {tonGasVal.toFixed(2)}
                  </div>
                  <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    GRAM / TON
                  </div>
                </div>
              </div>
            </div>

            {/* Remaining Dispatches & Capacity */}
            <div className="space-y-2">
              <div className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between ${
                isDark ? 'bg-slate-900/60 border-cyan-900/40 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}>
                <span className={`flex items-center gap-1.5 ${isDark ? "text-cyan-300" : "text-cyan-800"}`}>
                  <Zap size={14} /> Estimated Capacity
                </span>
                <span className="font-mono font-black text-cyan-400">
                  ~{estimatedTx} On-Chain Dispatches
                </span>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {tonGasVal >= 0.16 
                  ? ` মাত্র 0.16+ GRAM/TON থাকলেই সিস্টেম নিজে থেকে USDT সোয়াপ করে GRAM বানিয়ে ইউজারকে পাঠাতে পারবে (বর্তমান গ্যাস: ${tonGasVal.toFixed(3)} TON)।` 
                  : '⚠️ অটো-সোয়াপ সচল রাখতে ওয়ালেটে অন্তত 0.20 TON/GRAM গ্যাস রাখুন।'}
              </p>
            </div>

            {/* Quick Refill Button */}
            <button
              onClick={() => handleOpenDeposit('GRAM', 'exchange', 'TON')}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md"
            >
              <Fuel size={14} /> Refill GRAM Pool (Exchange or Tonkeeper)
            </button>
          </div>
        </div>

      </div>

      {/* ================================================================ */}
      {/* 3. THE 2 PRIMARY CRYPTO ASSET VAULTS (GRAM & USDT) */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* VAULT 1: GRAM JETTON / NATIVE */}
        <div className={`p-8 rounded-[2.5rem] border relative overflow-hidden transition-all duration-300 hover:scale-[1.01] ${
          isDark 
            ? 'bg-gradient-to-br from-[#1c123d] via-[#150d30] to-[#0c081e] border-purple-500/30 shadow-[0_20px_50px_rgba(147,51,234,0.18)]' 
            : 'bg-gradient-to-br from-purple-50 via-indigo-50 to-white border-purple-200 shadow-xl'
        }`}>
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-purple-600/15 blur-[80px] rounded-full pointer-events-none"></div>

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center shadow-lg shadow-purple-600/20 border border-purple-500/30">
                  <Gem size={24} />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-purple-400">
                    GRAM Treasury Reserve
                  </span>
                  <div className="text-[11px] font-bold text-slate-400">
                    On-Chain TON Pool (Direct Reserve Only)
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-3 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1.5" title="Fixed Buy Rate">
                  <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
                  Rate: ৳{liveGramBdt.toFixed(2)} / GRAM
                </span>
                <span className="px-2 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  +৳{gramProfitMargin.toFixed(0)} প্রফিট
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-3 my-2">
              <span className={`text-5xl md:text-6xl font-black tracking-tight font-mono ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {gramBalanceVal.toFixed(3)}
              </span>
              <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-indigo-400">
                GRAM
              </span>
            </div>

            {/* Direct Reserve Status Pill */}
            <div className={`px-3.5 py-2 rounded-2xl border flex items-center justify-between text-xs ${
              isDark ? 'bg-purple-950/50 border-purple-500/30' : 'bg-purple-50 border-purple-200'
            }`}>
              <span className={`font-bold flex items-center gap-1.5 ${isDark ? 'text-purple-200' : 'text-purple-800'}`}>
                <ShieldCheck size={13} className="text-amber-400" />
                Reserve Protection:
              </span>
              <span className={`font-mono font-bold ${isDark ? 'text-amber-300' : 'text-amber-600'}`}>
                Wait for refuel if &lt; user order
              </span>
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs ${
              isDark ? 'border-purple-900/30' : 'border-slate-200'
            }`}>
              <div className="flex flex-col">
                <span className={`font-bold ${isDark ? 'text-purple-300' : 'text-purple-700'}`}>
                  ≈ ৳{gramBdtVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT Valuation (বাই রেট ৳{liveGramBdt.toFixed(0)})
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-bold">
                  স্টক নিট লাভ: +৳{gramInventoryProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleOpenDeposit('GRAM', 'exchange', 'TON')}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                >
                  <ArrowDownToLine size={12} /> Deposit
                </button>
                <button
                  onClick={() => handleOpenWithdraw('GRAM', 'TON')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all cursor-pointer border ${
                    isDark ? 'bg-purple-950/60 border-purple-600/40 text-purple-300 hover:text-white' : 'bg-purple-100 border-purple-300 text-purple-700 hover:bg-purple-200'
                  }`}
                >
                  <ArrowUpRight size={12} /> Withdraw
                </button>
                <button
                  onClick={() => setHistoryTab('gram')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    isDark ? 'bg-slate-900/50 text-slate-300 hover:text-white border-slate-700/50' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                  }`}
                >
                  Orders
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* VAULT 2: USDT MULTI-NETWORK */}
        <div className={`p-8 rounded-[2.5rem] border relative overflow-hidden transition-all duration-300 hover:scale-[1.01] ${
          isDark 
            ? 'bg-gradient-to-br from-[#0e2422] via-[#091a18] to-[#040e0d] border-emerald-500/30 shadow-[0_20px_50px_rgba(16,185,129,0.18)]' 
            : 'bg-gradient-to-br from-emerald-50 via-teal-50 to-white border-emerald-200 shadow-xl'
        }`}>
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-emerald-600/15 blur-[80px] rounded-full pointer-events-none"></div>

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-600/20 border border-emerald-500/30">
                  <CircleDollarSign size={24} />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    USDT Treasury Reserve
                  </span>
                  <div className="text-[11px] font-bold text-slate-400">
                    TON + BEP20 + Arbitrum + AVAX-C
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-3 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5" title="Fixed Buy Rate">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  Rate: ৳{liveUsdtBdt.toFixed(2)} / USDT
                </span>
                <span className="px-2 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  +৳{usdtProfitMargin.toFixed(0)} প্রফিট
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-3 my-2">
              <span className={`text-5xl md:text-6xl font-black tracking-tight font-mono ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {usdtBalanceVal.toFixed(2)}
              </span>
              <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-400">
                USDT
              </span>
            </div>

            {/* Network Breakdown Pill */}
            <div className={`px-3.5 py-2 rounded-2xl border flex items-center justify-between text-xs ${
              isDark ? 'bg-emerald-950/50 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
            }`}>
              <span className={`font-bold ${isDark ? 'text-emerald-200' : 'text-emerald-800'}`}>
                TON Mainnet: <b className={`font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>${tonUsdtVal.toFixed(2)}</b>
              </span>
              <span className={`font-bold ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                EVM Networks: <b className={`font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>${evmUsdtVal.toFixed(2)}</b>
              </span>
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs ${
              isDark ? 'border-emerald-900/30' : 'border-slate-200'
            }`}>
              <div className="flex flex-col">
                <span className={`font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  ≈ ৳{usdtBdtVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT Valuation (বাই রেট ৳{liveUsdtBdt.toFixed(0)})
                </span>
                <span className="text-[11px] font-mono text-emerald-400 font-bold">
                  স্টক নিট লাভ: +৳{usdtInventoryProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleOpenDeposit('USDT', 'exchange', selectedDashNetwork)}
                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                >
                  <ArrowDownToLine size={12} /> Deposit
                </button>
                <button
                  onClick={() => handleOpenWithdraw('USDT', 'TON')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all cursor-pointer border ${
                    isDark ? 'bg-emerald-950/60 border-emerald-600/40 text-emerald-300 hover:text-white' : 'bg-emerald-100 border-emerald-300 text-emerald-700 hover:bg-emerald-200'
                  }`}
                >
                  <ArrowUpRight size={12} /> Withdraw
                </button>
                <button
                  onClick={() => setHistoryTab('usdt')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    isDark ? 'bg-slate-900/50 text-slate-300 hover:text-white border-slate-700/50' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                  }`}
                >
                  Orders
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ================================================================ */}
      {/* 3.5 SMART ON-CHAIN AUTO-SWAP (USDT ⇄ GRAM) & MULTI-NETWORK EXCHANGE DEPOSIT HUB */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

        {/* LEFT PANEL (6 COLS): AUTOMATIC & INSTANT ON-CHAIN SWAP ENGINE (USDT ⇄ GRAM) */}
        <div className={`lg:col-span-6 p-7 rounded-[2.5rem] border relative overflow-hidden flex flex-col justify-between ${
          isDark
            ? 'bg-gradient-to-br from-[#17113a] via-[#100d2b] to-[#08071a] border-purple-500/30 shadow-[0_20px_50px_rgba(139,92,246,0.15)]'
            : 'bg-white border-purple-200 shadow-xl'
        }`}>
          <div className="space-y-5 relative z-10">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-500 to-emerald-500 text-white flex items-center justify-center shadow-lg shadow-purple-500/25">
                  <Repeat size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-lg font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Auto-Swap Engine (Status: OFF / Disabled)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400">
                    Direct Treasury Liquidity & Manual Refuel Mode Active
                  </p>
                </div>
              </div>

              <span className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${isDark ? "bg-amber-500/20 text-amber-300 border-amber-500/40" : "bg-amber-100 text-amber-800 border-amber-200"}`}>
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                AUTO-SWAP OFF (MANUAL REFUEL)
              </span>
            </div>

            {/* Explanation Box */}
            <div className={`p-4 rounded-2xl border text-xs leading-relaxed space-y-2 ${
              isDark ? 'bg-slate-900/70 border-purple-500/30 text-slate-300' : 'bg-purple-50 border-purple-200 text-slate-700'
            }`}>
              <div className={`font-black flex items-center gap-1.5 ${isDark ? "text-purple-300" : "text-purple-900"}`}>
                <Sparkles size={14} className="text-amber-400" />
                ট্রেজারি রিজার্ভ পলিসি ও ইউজার রিফুয়েল নোটিফিকেশন:
              </div>
              <p className={`text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                এডমিন প্যানেলে স্বয়ংক্রিয় সোয়াপ স্থায়ীভাবে <b>OFF</b> রাখা হয়েছে। ইউজাররা <b>GRAM</b> বা <b>USDT</b> কেনার সময় সিস্টেম সরাসরি এডমিন ওয়ালেটের ব্যালেন্স যাচাই করবে। ওয়ালেটে পর্যাপ্ত ব্যালেন্স থাকলে সাথে সাথে অর্ডার ডেলিভারি হবে। ঘাটতি থাকলে কোনো অটো-সোয়াপ হবে না এবং ইউজারকে <b>"Wait for refuel"</b> বার্তা দিয়ে ব্যালেন্স সম্পূর্ণ অক্ষত রাখা হবে।
              </p>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className={`p-2 rounded-xl text-center border ${isDark ? 'bg-black/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Current GRAM</div>
                  <div className={`text-sm font-black font-mono ${isDark ? 'text-purple-300' : 'text-purple-700'}`}>{gramBalanceVal.toFixed(2)}</div>
                </div>
                <div className={`p-2 rounded-xl text-center border ${isDark ? 'bg-black/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>TON USDT</div>
                  <div className={`text-sm font-black font-mono ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>${tonUsdtVal.toFixed(2)}</div>
                </div>
                <div className={`p-2 rounded-xl text-center border ${isDark ? 'bg-black/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Max Auto GRAM</div>
                  <div className={`text-sm font-black font-mono ${isDark ? 'text-cyan-300' : 'text-indigo-600'}`}>
                    ~{Math.max(0, gramBalanceVal + (tonUsdtVal / liveTonUsdtRate) * 0.96 - 0.08).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Instant Manual Swap Control */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-black uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Instant Manual Treasury Swap
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Live Rate: 1 GRAM ≈ ${liveTonUsdtRate.toFixed(3)} USDT
                </span>
              </div>

              {/* Swap Direction Toggle */}
              <div className={`grid grid-cols-2 gap-2 p-1.5 rounded-2xl border ${isDark ? 'bg-black/40 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => { setSwapDirection('USDT_TO_GRAM'); setSwapAmount(''); }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    swapDirection === 'USDT_TO_GRAM'
                      ? 'bg-gradient-to-r from-emerald-600 to-purple-600 text-white shadow-lg'
                      : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>USDT ➔ GRAM</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setSwapDirection('GRAM_TO_USDT'); setSwapAmount(''); }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    swapDirection === 'GRAM_TO_USDT'
                      ? 'bg-gradient-to-r from-purple-600 to-emerald-600 text-white shadow-lg'
                      : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>GRAM ➔ USDT</span>
                </button>
              </div>

              {/* Swap Amount Input & Estimated Output */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={swapAmount}
                    onChange={e => {
                      const v = e.target.value;
                      if (v === '' || /^[0-9]*\.?[0-9]*$/.test(v)) setSwapAmount(v);
                    }}
                    placeholder={swapDirection === 'USDT_TO_GRAM' ? 'Enter USDT amount (e.g. 3.5)' : 'Enter GRAM amount (e.g. 2.0)'}
                    className={`w-full p-3.5 pr-20 rounded-2xl text-sm font-black outline-none font-mono border ${
                    isDark ? 'bg-black/50 border-purple-800/60 text-white focus:border-purple-400' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 shadow-sm'
                  }`}
                  />
                  <span className={`absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black ${isDark ? "text-purple-300" : "text-purple-800"}`}>
                    {swapDirection === 'USDT_TO_GRAM' ? 'USDT' : 'GRAM'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={swapping || !swapAmount || parseFloat(swapAmount) <= 0}
                  onClick={executeManualSwap}
                  className="px-5 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-600 hover:from-purple-500 hover:to-emerald-500 text-white shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {swapping ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Swapping On-Chain...</span>
                    </>
                  ) : (
                    <>
                      <Repeat size={14} />
                      <span>Swap Now</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick Swap Pills & Output Preview */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(swapDirection === 'USDT_TO_GRAM' ? ['1', '2', '5', '10'] : ['0.5', '1', '2', '5']).map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSwapAmount(val)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        isDark ? 'bg-slate-800/80 hover:bg-purple-500/20 text-slate-300 hover:text-purple-300 border-slate-700/60' : 'bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 border-slate-200 shadow-sm'
                      }`}
                    >
                      {val} {swapDirection === 'USDT_TO_GRAM' ? 'USDT' : 'GRAM'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      if (swapDirection === 'USDT_TO_GRAM') {
                        setSwapAmount(Math.max(0, tonUsdtVal).toFixed(2));
                      } else {
                        setSwapAmount(Math.max(0, gramBalanceVal - 0.30).toFixed(2));
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${isDark ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" : "bg-emerald-100 text-emerald-800 border-emerald-300"}`}
                  >
                    MAX SAFE
                  </button>
                </div>

                {swapAmount && parseFloat(swapAmount) > 0 && (
                  <div className={`text-xs font-mono font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                    Est. Receive: ≈{' '}
                    {swapDirection === 'USDT_TO_GRAM'
                      ? `${((parseFloat(swapAmount) / liveTonUsdtRate) * 0.985).toFixed(3)} GRAM`
                      : `${(parseFloat(swapAmount) * liveTonUsdtRate * 0.985).toFixed(2)} USDT`}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL (6 COLS): MULTI-NETWORK EXCHANGE DEPOSIT HUB (BINANCE, BYBIT, OKX, BITGET...) */}
        <div className={`lg:col-span-6 p-7 rounded-[2.5rem] border relative overflow-hidden flex flex-col justify-between ${
          isDark
            ? 'bg-gradient-to-br from-[#0c2229] via-[#091822] to-[#050d14] border-emerald-500/30 shadow-[0_20px_50px_rgba(16,185,129,0.15)]'
            : 'bg-white border-emerald-200 shadow-xl'
        }`}>
          {(() => {
            const activeNet = DEPOSIT_NETWORKS.find(n => n.id === selectedDashNetwork) || DEPOSIT_NETWORKS[0];
            const isCopied = copiedAddrKey === `${activeNet.address}_${activeNet.shortName}`;
            return (
              <div className="space-y-4 relative z-10">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
                      <QrCode size={22} />
                    </div>
                    <div>
                      <h3 className={`text-lg font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Multi-Network Exchange Deposit Hub
                      </h3>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600 font-medium'}`}>
                        Deposit from Binance, Bybit, Bitget, OKX, MEXC, KuCoin or any Wallet
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenDeposit('USDT', 'exchange', activeNet.id)}
                    className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-lg shadow-emerald-500/25 flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <QrCode size={14} /> Open Full Deposit Page
                  </button>
                </div>

                {/* Network Selector Pills with Official Network Logos */}
                <div>
                  <div className={`text-[11px] font-black uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                    1. Select Deposit Network (নেটওয়ার্ক সিলেক্ট করুন):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DEPOSIT_NETWORKS.map(net => {
                      const active = net.id === activeNet.id;
                      return (
                        <button
                          key={net.id}
                          type="button"
                          onClick={() => setSelectedDashNetwork(net.id)}
                          className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? isDark
                                ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md shadow-emerald-500/15'
                                : 'bg-emerald-100/90 border-2 border-emerald-600 shadow-md ring-2 ring-emerald-500/20'
                              : isDark
                                ? 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <NetworkLogo networkId={net.id} size={28} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className={`text-xs font-black truncate ${
                                active
                                  ? (isDark ? 'text-white' : 'text-slate-950')
                                  : (isDark ? 'text-slate-300' : 'text-slate-800')
                              }`}>{net.shortName}</span>
                              {active && <CheckCircle2 size={13} className={isDark ? "text-emerald-400 shrink-0" : "text-emerald-700 shrink-0"} />}
                            </div>
                            <div className={`text-[10px] font-mono mt-0.5 font-bold ${
                              active
                                ? (isDark ? 'text-emerald-400' : 'text-emerald-800')
                                : (isDark ? 'text-slate-400' : 'text-slate-600')
                            }`}>
                              ${net.usdtBalance} USDT
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Network Details & Copy Receive Address Box */}
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  isDark ? 'bg-slate-950/80 border-emerald-500/30' : 'bg-emerald-50/90 border-2 border-emerald-300 shadow-sm'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <NetworkLogo networkId={activeNet.id} size={24} />
                      <span className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-950'}`}>{activeNet.name}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-black border ${
                        isDark ? activeNet.badgeColor : 'bg-emerald-200 text-emerald-950 border-emerald-400'
                      }`}>
                        {activeNet.badge}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                      isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-200 text-emerald-950 border-emerald-400'
                    }`}>
                      No Memo / Tag Needed
                    </span>
                  </div>

                  {/* Receive Address + 1-Click Copy */}
                  <div className="space-y-1.5">
                    <div className={`flex items-center justify-between text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                      <span>2. Receive Address ({activeNet.supportedAssets.join(' / ')}):</span>
                      <span className={`${isDark ? 'text-emerald-400' : 'text-emerald-800'} font-mono font-bold`}>Arrival: {activeNet.arrivalTime}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className={`flex-1 p-3 rounded-xl font-mono text-xs break-all select-all border ${
                        isDark ? 'bg-black/60 border-slate-800 text-emerald-300' : 'bg-white border-slate-300 text-slate-900 font-bold shadow-inner'
                      }`}>
                        {activeNet.address}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyAddress(activeNet.address, activeNet.shortName)}
                        className={`px-4 py-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                          isCopied
                            ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                            : 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-md'
                        }`}
                      >
                        {isCopied ? <Check size={14} /> : <Copy size={14} />}
                        <span>{isCopied ? 'Copied!' : 'Copy Address'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Supported Exchanges with Logos & Live Chain Explorer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`${isDark ? 'text-slate-400' : 'text-slate-700 font-bold'} mr-1`}>Exchanges:</span>
                      {activeNet.exchanges.map(ex => (
                        <span key={ex} className={`px-2 py-0.5 rounded-lg font-bold text-[10px] border flex items-center gap-1 ${
                          isDark ? 'bg-slate-800/90 text-slate-200 border-slate-700/70' : 'bg-white text-slate-800 border-slate-300 shadow-sm'
                        }`}>
                          <ExchangeLogo name={ex} size={13} />
                          <span>{ex}</span>
                        </span>
                      ))}
                    </div>
                    <a
                      href={activeNet.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`font-bold flex items-center gap-1 hover:underline ${
                        isDark ? 'text-cyan-400' : 'text-cyan-800'
                      }`}
                    >
                      <span>Explorer</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>

                  <p className={`text-[11px] leading-relaxed border-t pt-2 ${
                    isDark ? 'text-slate-300 border-slate-800/80' : 'text-slate-700 font-medium border-emerald-200'
                  }`}>
                    💡 {activeNet.note}
                  </p>
                </div>
              </div>
            );
          })()}
        </div>

      </div>

      {/* ================================================================ */}
      {/* 4. WALLET FINANCIAL TELEMETRY & RESERVE FLOW (3 UNIQUE PANELS) */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Panel 1: Liquidity Flow Velocity */}
        <div className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <Activity size={16} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">LIQUIDITY VELOCITY</div>
              <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Fiat Inflow vs Crypto Outflow</div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-400">Total Inflow (Paid BDT):</span>
              <span className="text-emerald-400 font-mono">৳{totalBdtInflow.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-400">Total Outflow (Dispatched):</span>
              <span className="text-purple-400 font-mono">৳{totalBdtDispatched.toLocaleString()}</span>
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>Fulfillment Ratio</span>
                <span className="text-cyan-400">{fulfillmentRate}%</span>
              </div>
              <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>

                <div 
                  style={{ width: `${fulfillmentRate}%` }} 
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Smart Contract Engine Status */}
        <div className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <Zap size={16} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">ON-CHAIN ENGINE</div>
              <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Direct Reserve & Jetton Router</div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Treasury Mode:</span>
              <span className="text-amber-400 font-mono">Direct Wallet Reserves (No Auto-Swap)</span>
            </div>
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Refuel Protection:</span>
              <span className="text-purple-300 font-mono font-black">Wait For Refuel Alerts</span>
            </div>
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Fail-Safe Refund:</span>
              <span className="text-cyan-400 font-bold">Zero BDT Loss Guarantee</span>
            </div>
          </div>
        </div>

        {/* Panel 3: 24h Settlement Ledger Summary */}
        <div className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-[#101438]/90 border-[#262f6b]/70 shadow-lg' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Clock size={16} />
            </div>
            <div>
              <div className="text-xs font-black uppercase text-slate-400">SETTLEMENT QUEUE</div>
              <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Live Order Throughput</div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Total Purchase Orders:</span>
              <span className={`font-mono font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{totalBuys}</span>
            </div>
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Dispatched On-Chain:</span>
              <span className="text-emerald-400 font-mono font-black">{completedBuys} Completed</span>
            </div>
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-400">Action Required:</span>
              <span className={`font-mono font-black ${pendingBuys > 0 ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`}>
                {pendingBuys} Orders Pending
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ================================================================ */}
      {/* 5. ON-CHAIN TRANSACTION CARDS (RESPONSIVE 6-CARD GRID) */}
      {/* ================================================================ */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Treasury On-Chain Transaction Cards
            </h3>
            <p className="text-xs text-slate-400">
              Real-time feed of crypto purchases and on-chain contract settlements in 6-card grid
            </p>
          </div>

          {/* Filter Tabs & Search */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `All (${allTreasuryTxs.length})` },
              { id: 'gram', label: `GRAM (${gramBuys.length})` },
              { id: 'usdt', label: `USDT (${usdtBuys.length})` },
              { id: 'sells', label: `+ User Sell (${sellTransactionsCount})` },
              { id: 'buys', label: `− User Buy (${buyTransactionsCount})` },
              { id: 'pending', label: `Pending (${pendingBuys})` },
              { id: 'completed', label: `Completed (${completedBuys})` }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setHistoryTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  historyTab === tab.id
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : isDark 
                      ? 'bg-slate-900/60 text-slate-400 hover:text-white border border-purple-900/20' 
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search Trx or User..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className={`pl-8 pr-3 py-1.5 rounded-xl text-xs font-medium border outline-none w-44 md:w-56 ${
                  isDark ? 'bg-slate-900/60 border-purple-900/30 text-white placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>
        </div>

        {/* 6-Card Responsive Grid */}
        {filteredHistory.length === 0 ? (
          <div className={`p-12 text-center rounded-3xl border ${
            isDark ? 'bg-[#0f0c22] border-purple-900/30 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
          }`}>
            <Wallet size={36} className="mx-auto mb-3 opacity-40 text-purple-400" />
            <p className="text-sm font-bold">No transactions found for this filter</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
            {filteredHistory.map((b) => {
              const isSellTx = b.txKind === 'sell';
              const isPending = b.status === 'pending' || b.status === 'verified';
              const isCompleted = b.status === 'completed';
              const isRejected = b.status === 'rejected';
              const badgeText = isSellTx ? 'USER SELL (+)' : 'USER BUY (−)';

              return (
                <div 
                  key={b.id || b.trxId || Math.random()}
                  className={`p-4 rounded-3xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-1.5 hover:shadow-xl ${
                    isDark 
                      ? (isSellTx
                          ? 'bg-gradient-to-br from-[#0d2420]/95 to-[#09191b]/95 border-emerald-500/40 hover:border-emerald-400 shadow-lg'
                          : 'bg-[#101438]/90 border-[#262f6b]/70 hover:border-rose-400/50 shadow-lg')
                      : (isSellTx
                          ? 'bg-emerald-50/50 border-emerald-200 shadow-sm'
                          : 'bg-white border-slate-200 shadow-sm')
                  }`}
                >
                  {/* Top: Transaction Type (USER SELL + vs USER BUY -) & Status */}
                  <div className="flex items-center justify-between gap-1">
                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                      isSellTx
                        ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                    }`}>
                      {badgeText}
                    </span>

                    {isCompleted && (
                      <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 size={10} /> Completed
                      </span>
                    )}
                    {isPending && (
                      <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                        <Clock size={10} /> Pending
                      </span>
                    )}
                    {isRejected && (
                      <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                        <XCircle size={10} /> Rejected
                      </span>
                    )}
                  </div>

                  {/* Center: Amount (Minus '-' when User Buys from Treasury, Plus '+' when User Sells to Treasury!) */}
                  <div className="text-center py-1">
                    <div className="text-[10px] font-mono text-slate-400">User: <strong className={isDark ? "text-purple-300" : "text-purple-700"}>{b.userId}</strong></div>
                    <div className={`text-xl font-black font-mono tracking-tight my-1 ${
                      isSellTx
                        ? 'text-emerald-500'
                        : 'text-rose-500'
                    }`}>
                      {isSellTx ? '+' : '−'}{b.cryptoVal || b.amount} {b.asset}
                    </div>
                    <div className={`text-xs font-black ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                      {isSellTx ? 'Credited:' : 'Paid:'}{' '}
                      <span className={isSellTx ? 'text-amber-500' : 'text-emerald-500'}>
                        ৳{b.bdtVal || b.totalBdt || b.amountBdt || b.estimatedTk || 0}
                      </span>
                    </div>
                  </div>

                  {/* Bottom: TrxID & Actions */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/30 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <button 
                        onClick={() => copyTrxId(b.trxId || b.id)}
                        className="truncate max-w-[110px] hover:text-purple-300 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Click to copy TrxID"
                      >
                        <Copy size={9} />
                        {copiedHash === (b.trxId || b.id) ? 'Copied!' : (b.trxId || b.id)}
                      </button>
                      <span>{formatTimestamp(b.timestamp)}</span>
                    </div>

                    {isPending && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={() => handleApproveBuy(b.id || b.trxId)}
                          className="flex-1 py-1 px-2 rounded-xl text-[10px] font-black bg-emerald-500 hover:bg-emerald-400 text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                        >
                          <Check size={11} /> Approve
                        </button>
                        <button
                          onClick={() => handleRejectBuy(b.id || b.trxId)}
                          className="py-1 px-2.5 rounded-xl text-[10px] font-black bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}

      {/* ================================================================ */}
      {/* 7. INTERACTIVE MULTI-NETWORK ON-CHAIN WITHDRAWAL MODAL */}
      {/* ================================================================ */}
      {withdrawModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className={`w-full max-w-lg p-7 rounded-[2.5rem] border relative shadow-2xl overflow-hidden my-8 ${
            isDark ? 'bg-[#0b1426] border-cyan-500/40 text-white shadow-[0_0_80px_rgba(6,182,212,0.25)]' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
          }`}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent"></div>

            <button
              onClick={() => setWithdrawModal({ ...withdrawModal, isOpen: false })}
              className={`absolute top-5 right-5 p-2 rounded-xl cursor-pointer transition-all ${
              isDark ? 'bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800'
            }`}
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/30">
                <ArrowUpRight size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black">Withdraw from Treasury</h3>
                <p className="text-xs text-slate-400">Transfer crypto on-chain across TON, BEP20, Arbitrum, AVAX-C, Polygon or ERC20</p>
              </div>
            </div>

            {/* Network Selector with Official Network Logos */}
            <div className="mb-4">
              <label className={`text-[11px] font-black uppercase tracking-wider block mb-1.5 ${isDark ? "text-cyan-300/80" : "text-slate-700"}`}>
                Select Withdrawal Network
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DEPOSIT_NETWORKS.map(net => {
                  const active = (withdrawModal.network || 'TON') === net.id;
                  return (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => {
                        setWithdrawModal({
                          ...withdrawModal,
                          network: net.id,
                          asset: net.id === 'TON' ? withdrawModal.asset : 'USDT'
                        });
                        setWithdrawAmount('');
                        setWithdrawDestination(net.id === 'TON' ? (userTonAddress || '') : '');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                        active
                          ? isDark
                            ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-md'
                            : 'bg-cyan-100/90 border-2 border-cyan-600 shadow-md ring-2 ring-cyan-500/20'
                          : isDark ? 'bg-black/40 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <NetworkLogo networkId={net.id} size={24} />
                      <div className="min-w-0 flex-1">
                        <div className={`text-[11px] font-black truncate ${
                          active
                            ? (isDark ? 'text-white' : 'text-slate-950')
                            : (isDark ? 'text-slate-300' : 'text-slate-800')
                        }`}>{net.shortName}</div>
                        <div className={`text-[9px] font-mono font-bold ${
                          active
                            ? (isDark ? 'text-cyan-300' : 'text-cyan-900')
                            : (isDark ? 'text-cyan-400' : 'text-cyan-700')
                        }`}>${net.usdtBalance} USDT</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asset Selector Tabs with Live Balances */}
            {(withdrawModal.network || 'TON') === 'TON' ? (
              <div className={`flex gap-2 mb-5 p-1.5 rounded-2xl border ${isDark ? 'bg-black/40 border-cyan-900/40' : 'bg-slate-100 border-slate-200'}`}>
                {[
                  { id: 'USDT', label: `USDT ($${data.tonUsdtBalance || '0.00'})` },
                  { id: 'GRAM', label: `GRAM (${parseFloat(data.gramBalance || 0).toFixed(2)})` },
                  { id: 'TON', label: `TON (${parseFloat(data.tonNativeBalance || data.tonBalance || 0).toFixed(2)})` }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => { setWithdrawModal({ ...withdrawModal, asset: tab.id }); setWithdrawAmount(''); }}
                    className={`flex-1 py-2 px-1 rounded-xl font-black text-[11px] truncate transition-all cursor-pointer ${
                      withdrawModal.asset === tab.id
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-lg shadow-cyan-500/30'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : (
              (() => {
                const curNet = DEPOSIT_NETWORKS.find(n => n.id === withdrawModal.network) || DEPOSIT_NETWORKS[1];
                return (
                  <div className={`flex gap-2 mb-5 p-1.5 rounded-2xl border ${isDark ? 'bg-black/40 border-cyan-900/40' : 'bg-slate-100 border-slate-200'}`}>
                    {[
                      { id: 'USDT', label: `USDT ($${curNet.usdtBalance})` },
                      { id: curNet.nativeSymbol, label: `${curNet.nativeSymbol} (${curNet.nativeBalance})` }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => { setWithdrawModal({ ...withdrawModal, asset: tab.id }); setWithdrawAmount(''); }}
                        className={`flex-1 py-2 px-2 rounded-xl font-black text-xs truncate transition-all cursor-pointer ${
                          withdrawModal.asset === tab.id
                            ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-lg shadow-cyan-500/30'
                            : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                );
              })()
            )}

            {/* Amount Input with MAX button */}
            <div className="mb-5 space-y-2">
              <div className="flex items-center justify-between">
                <label className={`text-[11px] font-black uppercase tracking-wider ${isDark ? "text-cyan-300/80" : "text-slate-700"}`}>
                  Amount to Withdraw
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const netId = withdrawModal.network || 'TON';
                    let rawMax = 0;
                    if (netId === 'TON') {
                      if (withdrawModal.asset === 'USDT') {
                        rawMax = parseFloat(data.tonUsdtBalance || 0);
                      } else {
                        const curTon = parseFloat(data.tonNativeBalance || data.tonBalance || 0);
                        rawMax = Math.max(0, curTon - 0.05);
                      }
                    } else {
                      const curNet = DEPOSIT_NETWORKS.find(n => n.id === netId);
                      rawMax = parseFloat(withdrawModal.asset === 'USDT' ? (curNet?.usdtBalance || 0) : (curNet?.nativeBalance || 0));
                    }
                    // Decimal Masking Trap: NEVER reveal decimals until Hidden 5-Tap 2FA Unlock is active!
                    setWithdrawAmount(isVaultPrecisionUnlocked ? Math.max(0, rawMax * 0.90).toFixed(2) : String(Math.floor(rawMax)));
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${isDark ? "bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 border-cyan-500/40" : "bg-cyan-100 text-cyan-800 hover:bg-cyan-200 border-cyan-300"}`}
                >
                  MAX BALANCE
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  inputMode={isVaultPrecisionUnlocked ? 'decimal' : 'numeric'}
                  value={withdrawAmount}
                  onChange={e => {
                    const v = e.target.value;
                    if (isVaultPrecisionUnlocked) {
                      if (v === '' || /^[0-9]*\.?[0-9]{0,4}$/.test(v)) setWithdrawAmount(v);
                    } else {
                      // Locked mode: strict integer masking (strips decimals completely!)
                      if (v === '' || /^[0-9]+$/.test(v)) setWithdrawAmount(v);
                    }
                  }}
                  className={`w-full p-4 pl-6 pr-20 rounded-2xl text-2xl font-black outline-none transition-all font-mono border ${
                    isDark ? 'bg-black/50 border-cyan-900/60 text-white focus:border-cyan-400' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500'
                  }`}
                  placeholder={isVaultPrecisionUnlocked ? '0.00' : '0'}
                  autoFocus
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-xs font-black text-cyan-400 uppercase">
                  {withdrawModal.asset}
                </span>
              </div>
            </div>

            {/* 6-DIGIT GOOGLE AUTHENTICATOR 2FA INPUT FOR DIRECT WITHDRAW */}
            <div className="mb-5 space-y-2">
              <label className={`text-[11px] font-black uppercase tracking-wider block ${isDark ? "text-purple-300" : "text-purple-700"}`}>
                Google Authenticator 2FA Code (6 Digits)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={withdrawTotp}
                onChange={e => setWithdrawTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className={`w-full p-3.5 rounded-2xl text-center text-2xl font-black tracking-[0.35em] font-mono outline-none border transition-all ${
                  isDark ? 'bg-black/50 border-purple-500/50 text-white focus:border-purple-400' : 'bg-purple-50/40 border-purple-200 text-slate-900 focus:border-purple-600'
                }`}
              />
            </div>

            {/* PERMANENT MASTER ADDRESS LOCK NOTICE */}
            <div className={`mb-6 p-3.5 rounded-2xl border ${isDark ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
              <div className="flex items-center gap-2 text-xs font-black mb-1">
                <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
                <span>Direct to Permanent Server 1 Master Address</span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                শুধু Amount ও ৬-ডিজিট Google 2FA দিলেই Server 1-এ সেট করা পার্মানেন্ট মাস্টার অ্যাড্রেসে চলে যাবে।
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setWithdrawModal({ ...withdrawModal, isOpen: false }); setWithdrawTotp(''); }}
                className={`flex-1 py-3.5 rounded-2xl font-bold transition-all cursor-pointer border ${
                  isDark ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={withdrawing || !withdrawAmount || parseFloat(withdrawAmount) <= 0 || withdrawTotp.length !== 6}
                onClick={executeWithdraw}
                className="flex-1 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {withdrawing ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <ArrowUpRight size={15} />
                    <span>Withdraw with 2FA</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 8. MULTI-NETWORK ADDRESS & QR INFO MODAL */}
      {/* ================================================================ */}
      {infoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto">
          <div className={`w-full max-w-lg p-7 rounded-[2rem] border relative shadow-2xl my-8 ${
            isDark ? 'bg-[#0f1236] border-purple-500/40 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <button
              onClick={() => setInfoModalOpen(false)}
              className={`absolute top-5 right-5 p-2 rounded-xl cursor-pointer transition-all ${
              isDark ? 'bg-slate-800/50 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800'
            }`}
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-600/30">
                <Wallet size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black">All Treasury Receive Addresses</h3>
                <p className="text-xs text-slate-400">Official addresses for TON, BEP20, Arbitrum One, AVAX C-Chain, Polygon & ERC20</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* TON Address */}
              <div className={`p-4 rounded-2xl space-y-2 border ${isDark ? 'bg-slate-900/80 border-purple-900/40' : 'bg-purple-50/60 border-purple-200'}`}>
                <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-purple-300" : "text-purple-900"}`}>
                  <span>1. TON Mainnet (USDT • GRAM • TON)</span>
                  <span className="text-emerald-400">No Memo Required</span>
                </div>
                <div className={`p-2.5 rounded-xl font-mono text-xs break-all select-all border ${isDark ? 'bg-black/40 border-slate-800 text-purple-300' : 'bg-white border-slate-300 text-slate-900 shadow-inner'}`}>
                  {data.tonAddress}
                </div>
                <button
                  onClick={() => copyAddress(data.tonAddress, 'TON Mainnet')}
                  className="w-full py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                >
                  <Copy size={13} /> Copy TON Address
                </button>
              </div>

              {/* Multi-Chain EVM Address */}
              <div className={`p-4 rounded-2xl space-y-2 border ${isDark ? 'bg-slate-900/80 border-emerald-900/40' : 'bg-emerald-50/60 border-emerald-200'}`}>
                <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isDark ? "text-emerald-300" : "text-emerald-900"}`}>
                  <span>2. BEP20 • Arbitrum One • AVAX C-Chain • Polygon • ERC20</span>
                  <span className={isDark ? "text-amber-300" : "text-amber-800 font-bold"}>Multi-Chain EVM</span>
                </div>
                <div className={`p-2.5 rounded-xl font-mono text-xs break-all select-all border ${isDark ? 'bg-black/40 border-slate-800 text-emerald-300' : 'bg-white border-slate-300 text-slate-900 shadow-inner'}`}>
                  {data.evmAddress}
                </div>
                <button
                  onClick={() => copyAddress(data.evmAddress, 'EVM Multi-Network')}
                  className="w-full py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md"
                >
                  <Copy size={13} /> Copy EVM Address (BEP20 / Arbitrum / AVAX-C)
                </button>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <a
                  href={`https://tonviewer.com/${data.tonAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                >
                  <ExternalLink size={13} /> Tonviewer
                </a>
                <a
                  href={`https://bscscan.com/address/${data.evmAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                >
                  <ExternalLink size={13} /> BscScan
                </a>
                <button
                  onClick={() => setInfoModalOpen(false)}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// =========================================================================
// 3. BUY ORDERS COMPONENT
// =========================================================================
function BuyOrders() {
  const { orders, refresh, refreshing } = useOrdersData('buys');
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Progressive scroll loading (infinite scroll chunking)
  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  useEffect(() => {
    setVisibleCount(CHUNK_SIZE);
  }, [filter, search]);

  const filteredBuys = useMemo(() => {
    return orders.buys.filter(b => {
      const matchFilter = 
        filter === 'all' ? true :
        filter === 'pending' ? (b.status === 'pending' || b.status === 'verified') :
        b.status === filter;
      const matchSearch = 
        !search ? true :
        (b.trxId || '').toLowerCase().includes(search.toLowerCase()) ||
        (b.userId || '').toString().includes(search);
      return matchFilter && matchSearch;
    });
  }, [orders.buys, filter, search]);

  // Window scroll listener for progressive chunk loading
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredBuys.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [filteredBuys.length]);

  const handleApprove = async (id) => {
    if (!window.confirm("Approve this crypto order? Net crypto after gas fee will be sent automatically on-chain with memo 'TrustPay'.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/approve-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        setToast({ show: true, type: 'success', message: 'Order approved and crypto sent on-chain!' });
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: data.error || 'Approval failed.' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const handleReject = async (id) => {
    const reason = prompt("Enter rejection reason (optional):", "Payment verification failed");
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/reject-buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason })
      });
      const data = await res.json();
      if (data.success) {
        setToast({ show: true, type: 'success', message: 'Order rejected and BDT refunded to user.' });
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: data.error || 'Rejection failed.' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Crypto Buy Orders
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Review customer purchase requests and dispatch on-chain crypto with 1-click.
          </p>
        </div>

        <button
          onClick={refresh}
          className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            isDark ? 'bg-purple-950/30 border-purple-800/40 text-purple-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
          }`}
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `All (${orders.buys.length})` },
            { key: 'pending', label: `Pending (${orders.buys.filter(b => b.status === 'pending' || b.status === 'verified').length})` },
            { key: 'completed', label: `Completed (${orders.buys.filter(b => b.status === 'completed').length})` },
            { key: 'rejected', label: `Rejected (${orders.buys.filter(b => b.status === 'rejected').length})` },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                filter === tab.key
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : isDark 
                    ? 'bg-slate-900/60 text-slate-400 hover:text-white border border-purple-900/20' 
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search TrxID or User ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`pl-9 pr-4 py-2 rounded-xl text-xs font-medium border outline-none w-full md:w-64 ${
              isDark ? 'bg-slate-900/60 border-purple-900/30 text-white placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* 6-Card Responsive Grid for Buy Orders */}
      {filteredBuys.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5 mb-6">
          {filteredBuys.slice(0, visibleCount).map((b) => {
            const isPending = b.status === 'pending' || b.status === 'verified';
            const isCompleted = b.status === 'completed';
            const isRejected = b.status === 'rejected';
            const method = (b.method || 'bKash').toLowerCase();

            return (
              <div 
                key={b.id || b.trxId || Math.random()}
                className={`p-4 rounded-3xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-1 hover:shadow-xl ${
                  isDark 
                    ? 'bg-[#101438]/90 border-[#262f6b]/70 hover:border-cyan-400/50 shadow-lg' 
                    : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                {/* Top: Method badge & Status */}
                <div className="flex items-center justify-between gap-1">
                  <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                    method === 'nagad' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30' : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                  }`}>
                    {method}
                  </span>

                  {isCompleted && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 size={10} /> Completed
                    </span>
                  )}
                  {isPending && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 animate-pulse">
                      <Clock size={10} /> Pending
                    </span>
                  )}
                  {isRejected && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                      <XCircle size={10} /> Rejected
                    </span>
                  )}
                </div>

                {/* Center: Amount & Asset */}
                <div className="text-center py-1">
                  <div className="text-[10px] font-mono text-slate-400">User: <strong className="text-purple-300">{b.userId}</strong></div>
                  <div className={`text-xl font-black font-mono tracking-tight my-1 ${b.asset === 'USDT' ? 'text-emerald-400' : 'text-purple-400'}`}>
                    +{b.amount} {b.asset}
                  </div>
                  <div className={`text-xs font-black ${isDark ? "text-slate-300" : "text-slate-800"}`}>
                    Paid: <span className="text-emerald-400">৳{b.totalBdt || b.amountBdt || 0}</span>
                  </div>
                </div>

                {/* Bottom: TrxID & Actions */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/30 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="truncate max-w-[120px]">{b.trxId || b.id}</span>
                    <span>{formatTimestamp(b.timestamp)}</span>
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => handleApprove(b.id || b.trxId)}
                        className="flex-1 py-1 px-2 rounded-xl text-[10px] font-black bg-emerald-500 hover:bg-emerald-400 text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                      >
                        <Check size={11} /> Approve
                      </button>
                      <button
                        onClick={() => handleReject(b.id || b.trxId)}
                        className="py-1 px-2.5 rounded-xl text-[10px] font-black bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div className={`rounded-3xl border overflow-hidden ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={`border-b ${isDark ? 'bg-purple-950/30 border-purple-900/40 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
              <tr>
                <th className="p-4 font-black uppercase">TrxID / Order</th>
                <th className="p-4 font-black uppercase">User ID</th>
                <th className="p-4 font-black uppercase">Asset</th>
                <th className="p-4 font-black uppercase">Crypto Amount</th>
                <th className="p-4 font-black uppercase">Paid (BDT)</th>
                <th className="p-4 font-black uppercase">Method</th>
                <th className="p-4 font-black uppercase">Destination</th>
                <th className="p-4 font-black uppercase">Status</th>
                <th className="p-4 font-black uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/20" : "divide-slate-200"}`}>
              {filteredBuys.slice(0, visibleCount).map((b) => {
                const isPending = b.status === 'pending' || b.status === 'verified';
                const isCompleted = b.status === 'completed';
                const isRejected = b.status === 'rejected';
                const method = (b.method || 'bKash').toLowerCase();
                const gasFee = b.asset === 'USDT' ? 0.008 : 0.0015;
                const netAmount = Math.max(0.0001, parseFloat(((b.amount || 0) - gasFee).toFixed(6)));

                return (
                  <tr key={b.id || b.trxId || Math.random()} className={`transition-colors ${isDark ? 'hover:bg-purple-950/20' : 'hover:bg-slate-50'}`}>
                    <td className="p-4 font-mono font-bold text-purple-400">{b.trxId || b.id}</td>
                    <td className="p-4 font-bold">{b.userId}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                        b.asset === 'USDT' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-purple-500/15 text-purple-400'
                      }`}>
                        {b.asset}
                      </span>
                    </td>
                    <td className="p-4 font-bold">
                      <div className={isDark ? 'text-white' : 'text-slate-900'}>{b.amount} {b.asset}</div>
                      <div className="text-[10px] text-slate-400">Net: {netAmount} {b.asset} (Fee: {gasFee})</div>
                    </td>
                    <td className="p-4 font-black text-emerald-400">৳{b.totalBdt || b.amountBdt || 0}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        method === 'nagad' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30' : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                      }`}>
                        {method}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-slate-400 text-[11px] max-w-[130px] truncate" title={b.receiveAddress}>
                      {b.receiveAddress || 'N/A'}
                    </td>
                    <td className="p-4">
                      {isCompleted && (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-max">
                          <CheckCircle2 size={12} /> Completed
                        </span>
                      )}
                      {isPending && (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-max animate-pulse">
                          <Clock size={12} /> Pending
                        </span>
                      )}
                      {isRejected && (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-max">
                          <XCircle size={12} /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {isPending ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(b.id || b.trxId)}
                            className="px-3 py-1.5 rounded-xl font-black text-[11px] bg-emerald-500 hover:bg-emerald-400 text-white shadow-md shadow-emerald-500/20 transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            <Check size={12} /> Dispatch
                          </button>
                          <button
                            onClick={() => handleReject(b.id || b.trxId)}
                            className="px-3 py-1.5 rounded-xl font-black text-[11px] bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            <X size={12} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-500 text-[11px] font-mono">Processed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredBuys.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500 font-bold">
                    No buy orders found matching this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {filteredBuys.length > CHUNK_SIZE && (
        <div className="py-6 flex flex-col items-center justify-center gap-2">
          {visibleCount < filteredBuys.length ? (
            <button
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, filteredBuys.length))}
              className={`px-5 py-2.5 rounded-2xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 ${isDark ? "bg-purple-600/20 border-purple-500/40 text-purple-300 hover:bg-purple-600/30" : "bg-purple-100 border-purple-300 text-purple-800 hover:bg-purple-200"}`}
            >
              <RefreshCw size={14} className="animate-spin text-purple-400" />
              নিচে স্ক্রল করুন অথবা আরও অর্ডার দেখতে চাপুন (${visibleCount} / ${filteredBuys.length})
            </button>
          ) : (
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              সকল ${filteredBuys.length}টি বাই অর্ডার লোড হয়েছে
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 4. SELL ORDERS COMPONENT
// =========================================================================
function SellOrders() {
  const { orders, refresh, refreshing } = useOrdersData('sells');
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Progressive scroll loading (infinite scroll chunking)
  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, orders.sells.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [orders.sells.length]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Crypto Sell Orders
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Customer crypto sales history for bKash/Nagad wallet credit.
          </p>
        </div>
        <button
          onClick={refresh}
          className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            isDark ? 'bg-purple-950/30 border-purple-800/40 text-purple-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
          }`}
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* 6-Card Responsive Grid for Crypto Sales */}
      {orders.sells.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5 mb-6">
          {orders.sells.slice(0, visibleCount).map(s => {
            const sTs = s?.timestamp;
            const formattedTime = (sTs && sTs._seconds)
              ? new Date(sTs._seconds * 1000).toLocaleString()
              : (sTs ? new Date(sTs).toLocaleString() : 'Just now');

            return (
              <div 
                key={s.id || Math.random()}
                className={`p-4 rounded-3xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-1 hover:shadow-xl ${
                  isDark 
                    ? 'bg-[#101438]/90 border-[#262f6b]/70 hover:border-cyan-400/50 shadow-lg' 
                    : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-purple-500/15 text-purple-400 border border-purple-500/30">
                    {s.asset || 'GRAM'}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 size={10} /> Received
                  </span>
                </div>

                <div className="text-center py-1">
                  <div className="text-[10px] font-mono text-slate-400">User: <strong className={isDark ? "text-purple-300" : "text-purple-700"}>{s.userId || 'N/A'}</strong></div>
                  <div className="text-xl font-black font-mono tracking-tight my-1 text-cyan-400">
                    {s.cryptoAmount || s.amount || 0} {s.asset || 'GRAM'}
                  </div>
                  <div className={`text-xs font-black ${isDark ? "text-slate-300" : "text-slate-800"}`}>
                    Payout: <span className="text-emerald-400">৳{s.bdtAmount || s.totalBdt || 0}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/30 text-[10px] text-slate-400 font-mono text-center truncate">
                  {s.payoutNumber || s.wallet || s.id || 'N/A'}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className={`rounded-3xl border overflow-hidden ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={`border-b ${isDark ? 'bg-purple-950/30 border-purple-900/40 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
              <tr>
                <th className="p-4 font-black uppercase">Order ID</th>
                <th className="p-4 font-black uppercase">User ID</th>
                <th className="p-4 font-black uppercase">Sold Crypto</th>
                <th className="p-4 font-black uppercase">Payout (BDT)</th>
                <th className="p-4 font-black uppercase">Sender Wallet</th>
                <th className="p-4 font-black uppercase text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/20">
              {orders.sells.slice(0, visibleCount).map(s => {
                const sTs = s?.timestamp;
                const formattedTime = (sTs && sTs._seconds)
                  ? new Date(sTs._seconds * 1000).toLocaleString()
                  : (sTs ? new Date(sTs).toLocaleString() : 'Just now');

                return (
                  <tr key={s.id || Math.random()} className={`transition-colors ${isDark ? 'hover:bg-purple-950/20' : 'hover:bg-slate-50'}`}>
                    <td className="p-4 font-mono font-bold text-cyan-400">{s.id || 'N/A'}</td>
                    <td className="p-4 font-bold">{s.userId || 'N/A'}</td>
                    <td className={`p-4 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {s.amount || 0} {s.asset || 'TON'}
                    </td>
                    <td className="p-4 font-bold text-emerald-400">৳{s.estimatedTk || 0} BDT</td>
                    <td className="p-4 font-mono text-slate-400 text-[11px] max-w-[140px] truncate" title={s.wallet}>
                      {s.wallet || 'N/A'}
                    </td>
                    <td className="p-4 text-right text-slate-500 font-mono text-[11px]">{formattedTime}</td>
                  </tr>
                );
              })}
              {orders.sells.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-bold">
                    No sell orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {orders.sells.length > CHUNK_SIZE && (
        <div className="py-6 flex flex-col items-center justify-center gap-2">
          {visibleCount < orders.sells.length ? (
            <button
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, orders.sells.length))}
              className={`px-5 py-2.5 rounded-2xl border font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 ${isDark ? "bg-cyan-600/20 border-cyan-500/40 text-cyan-300 hover:bg-cyan-600/30" : "bg-cyan-100 border-cyan-300 text-cyan-800 hover:bg-cyan-200"}`}
            >
              <RefreshCw size={14} className="animate-spin text-cyan-400" />
              নিচে স্ক্রল করুন অথবা আরও সেল দেখতে চাপুন (${visibleCount} / ${orders.sells.length})
            </button>
          ) : (
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              সকল ${orders.sells.length}টি সেল অর্ডার লোড হয়েছে
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 5. FIAT CASHOUTS (WITHDRAWALS) - STRICT PENDING BUTTONS & 0-PREFIX PHONES
// =========================================================================
function FiatWithdrawals() {
  const { orders, refresh, refreshing } = useOrdersData('withdrawals');
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [tab, setTab] = useState('pending'); // 'pending' | 'all'
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Progressive scroll loading (infinite scroll chunking)
  const CHUNK_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  useEffect(() => {
    setVisibleCount(CHUNK_SIZE);
  }, [tab, search]);

  const pendingWithdrawals = useMemo(() => {
    return orders.withdrawals.filter(w => w.status === 'pending' || !w.status);
  }, [orders.withdrawals]);

  const displayedList = useMemo(() => {
    const list = tab === 'pending' ? pendingWithdrawals : orders.withdrawals;
    if (!search) return list;
    return list.filter(w => {
      const uStr = (w.userId || '').toString();
      const numStr = (w.number || w.fiatWithdrawPending?.number || '').toString();
      return uStr.includes(search) || numStr.includes(search);
    });
  }, [tab, pendingWithdrawals, orders.withdrawals, search]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, displayedList.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [displayedList.length]);

  const handleApprove = async (withdrawId, userId) => {
    if (!window.confirm(`Approve cashout payout for User ${userId}? Receipt will be automatically posted to payout channel.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/approve-withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, withdrawId })
      });
      const data = await res.json();
      if (data.success) {
        setToast({ show: true, type: 'success', message: 'Cashout approved and payment receipt posted to payout channel!' });
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: data.error || 'Approval failed.' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  const handleReject = async (withdrawId, userId, refundAmt) => {
    const reason = prompt("Enter rejection reason (optional):", "Invalid phone number or cashout issue");
    if (reason === null) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/reject-withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, withdrawId, refundAmt, reason })
      });
      const data = await res.json();
      if (data.success) {
        setToast({ show: true, type: 'success', message: 'Cashout rejected and BDT refunded to user account.' });
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: data.error || 'Rejection failed.' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            bKash & Nagad Cashout Requests
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Customer BDT withdrawal requests. Once paid, approve to automatically dispatch payout receipts.
          </p>
        </div>

        <button
          onClick={refresh}
          className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            isDark ? 'bg-purple-950/30 border-purple-800/40 text-purple-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
          }`}
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              tab === 'pending'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                : isDark 
                  ? 'bg-slate-900/60 text-slate-400 hover:text-white border border-purple-900/20' 
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Clock size={13} />
            <span>Pending Requests ({pendingWithdrawals.length})</span>
          </button>

          <button
            onClick={() => setTab('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              tab === 'all'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : isDark 
                  ? 'bg-slate-900/60 text-slate-400 hover:text-white border border-purple-900/20' 
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Repeat size={13} />
            <span>All History ({orders.withdrawals.length})</span>
          </button>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search phone or User ID..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`pl-9 pr-4 py-2 rounded-xl text-xs font-medium border outline-none w-full md:w-64 ${
              isDark ? 'bg-slate-900/60 border-purple-900/30 text-white placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* 6-Card Responsive Grid for Fiat Cashouts */}
      {displayedList.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5 mb-6">
          {displayedList.slice(0, visibleCount).map(w => {
            const info = w?.fiatWithdrawPending || w || {};
            const amount = info.amount || w.amount || 0;
            const rawNumber = info.number || w.number || 'N/A';
            const formattedNumber = formatBdPhone(rawNumber);
            const method = (info.method || w.method || 'bKash').toLowerCase();
            const isPending = w.status === 'pending' || !w.status;
            const isCompleted = w.status === 'completed' || w.status === 'approved' || w.status === 'paid';
            const isRejected = w.status === 'rejected' || w.status === 'refunded';

            return (
              <div 
                key={w.id || Math.random()}
                className={`p-4 rounded-3xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-1 hover:shadow-xl ${
                  isDark 
                    ? 'bg-[#101438]/90 border-[#262f6b]/70 hover:border-cyan-400/50 shadow-lg' 
                    : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                    method === 'nagad' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30' : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                  }`}>
                    {method}
                  </span>

                  {isCompleted && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 size={10} /> Paid
                    </span>
                  )}
                  {isPending && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 animate-pulse">
                      <Clock size={10} /> Pending
                    </span>
                  )}
                  {isRejected && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black bg-slate-500/15 text-slate-400 border border-slate-500/30 flex items-center gap-1">
                      <XCircle size={10} /> Rejected
                    </span>
                  )}
                </div>

                <div className="text-center py-1">
                  <div className="text-[10px] font-mono text-slate-400">User: <strong className={isDark ? "text-purple-300" : "text-purple-700"}>{w.userId}</strong></div>
                  <div className="text-xl font-black font-mono tracking-tight my-1 text-emerald-400">
                    ৳ {amount} BDT
                  </div>
                  <div className={`text-xs font-mono font-bold flex items-center justify-center gap-1 ${isDark ? "text-cyan-300" : "text-cyan-800"}`}>
                    <span>{formattedNumber}</span>
                    <button 
                      onClick={() => navigator.clipboard.writeText(formattedNumber)} 
                      className="p-0.5 hover:text-white transition-colors cursor-pointer"
                      title="Copy Number"
                    >
                      <Copy size={10} />
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/30 space-y-2">
                  <div className="text-[10px] text-slate-500 font-mono text-center">
                    {formatTimestamp(w.timestamp || w.createdAt)}
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => handleApprove(w.id, w.userId)}
                        className="flex-1 py-1 px-2 rounded-xl text-[10px] font-black bg-emerald-500 hover:bg-emerald-400 text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                      >
                        <Check size={11} /> Approve
                      </button>
                      <button
                        onClick={() => handleReject(w.id, w.userId, amount)}
                        className="py-1 px-2.5 rounded-xl text-[10px] font-black bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div className={`rounded-3xl border overflow-hidden ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={`border-b ${isDark ? 'bg-purple-950/30 border-purple-900/40 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
              <tr>
                <th className="p-4 font-black uppercase">User ID</th>
                <th className="p-4 font-black uppercase">Method</th>
                <th className="p-4 font-black uppercase">Mobile Number</th>
                <th className="p-4 font-black uppercase">Amount (BDT)</th>
                <th className="p-4 font-black uppercase">Status</th>
                <th className="p-4 font-black uppercase">Time</th>
                <th className="p-4 font-black uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/20">
              {displayedList.slice(0, visibleCount).map(w => {
                const info = w?.fiatWithdrawPending || w || {};
                const amount = info.amount || w.amount || 0;
                const rawNumber = info.number || w.number || 'N/A';
                const formattedNumber = formatBdPhone(rawNumber);
                const method = (info.method || w.method || 'bKash').toLowerCase();
                const isPending = w.status === 'pending' || !w.status;
                const isCompleted = w.status === 'completed' || w.status === 'approved' || w.status === 'paid';
                const isRejected = w.status === 'rejected' || w.status === 'refunded';

                return (
                  <tr key={w.withdrawId || w.id || w.userId || Math.random()} className={`transition-colors ${isDark ? 'hover:bg-purple-950/20' : 'hover:bg-slate-50'}`}>
                    <td className="p-4 font-bold text-purple-400">{w.userId}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                        method === 'nagad' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30' : 'bg-pink-500/15 text-pink-400 border border-pink-500/30'
                      }`}>
                        {method}
                      </span>
                    </td>
                    <td className={`p-4 font-mono font-bold select-all text-sm tracking-wide ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {formattedNumber}
                    </td>
                    <td className="p-4 font-black text-emerald-400 text-sm">৳{amount} BDT</td>
                    <td className="p-4">
                      {isPending && (
                        <span className="px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-max animate-pulse">
                          <Clock size={11} /> Pending
                        </span>
                      )}
                      {isCompleted && (
                        <span className="px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-max">
                          <CheckCircle2 size={11} /> Paid
                        </span>
                      )}
                      {isRejected && (
                        <span className="px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-max">
                          <XCircle size={11} /> Refunded
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-slate-500 font-mono text-[11px]">
                      {formatTimestamp(w.timestamp)}
                    </td>
                    <td className="p-4 text-right">
                      {/* CRITICAL: ONLY SHOW ACTIVE ACTION BUTTONS FOR PENDING REQUESTS */}
                      {isPending ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(w.withdrawId || w.id, w.userId)}
                            className="px-3.5 py-1.5 rounded-xl font-black text-[11px] bg-emerald-500 hover:bg-emerald-400 text-white shadow-md shadow-emerald-500/20 transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            <Check size={13} /> Approve & Pay
                          </button>
                          <button
                            onClick={() => handleReject(w.withdrawId || w.id, w.userId, amount)}
                            className="px-3.5 py-1.5 rounded-xl font-black text-[11px] bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            <X size={13} /> Refund
                          </button>
                        </div>
                      ) : (
                        <div className="text-slate-500 font-mono text-[11px]">
                          {isCompleted ? '✓ Completed' : '✕ Refunded'}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {displayedList.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500 font-bold">
                    No cashout requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Progressive Scroll Footer */}
      {displayedList.length > CHUNK_SIZE && (
        <div className="py-6 flex flex-col items-center justify-center gap-2">
          {visibleCount < displayedList.length ? (
            <button
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, displayedList.length))}
              className="px-5 py-2.5 rounded-2xl bg-rose-600/20 border border-rose-500/40 text-rose-300 font-bold text-xs flex items-center gap-2 hover:bg-rose-600/30 transition-all cursor-pointer shadow-lg active:scale-95"
            >
              <RefreshCw size={14} className="animate-spin text-rose-400" />
              নিচে স্ক্রল করুন অথবা আরও উইথড্র দেখতে চাপুন (${visibleCount} / ${displayedList.length})
            </button>
          ) : (
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              সকল ${displayedList.length}টি ক্যাশআউট লোড হয়েছে
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 6. USER MANAGEMENT COMPONENT (PREMIUM REDESIGNED)
// =========================================================================
function UsersManagement() {
  const { users, refresh, refreshing } = useUsersData();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'verified' | 'unverified'
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' (high balance first) | 'asc' (low balance first)

  // Progressive scroll loading (infinite scroll chunking)
  const CHUNK_SIZE = 18;
  const [visibleCount, setVisibleCount] = useState(CHUNK_SIZE);

  useEffect(() => {
    setVisibleCount(CHUNK_SIZE);
  }, [search, filter, sortOrder]);

  // Selected User Modal State
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [userPhoto, setUserPhoto] = useState(null);

  // Balance Add / Deduct State
  const [balanceAmount, setBalanceAmount] = useState('');
  const [balanceReason, setBalanceReason] = useState('');
  const [balanceSubmitting, setBalanceSubmitting] = useState(false);

  // Status (Ban / Restrict) State
  const [restrictDays, setRestrictDays] = useState(7);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Compute sorted & filtered users
  const { processedUsers, statsCounts } = useMemo(() => {
    try {
      const rawList = (Array.isArray(users) ? users : []).map(u => {
        if (!u) return null;
        const uId = (u.chatId || u.id || '').toString();
        const bal = parseFloat(u.balance || 0);
        return {
          ...u,
          chatId: uId,
          mbsId: u.mbsId || `MBS${uId.slice(-5)}`,
          balanceNum: isNaN(bal) ? 0 : bal,
          isVerified: Boolean(u.isVerified || (u.totalBuy && u.totalBuy > 0) || (u.totalSell && u.totalSell > 0) || u.status === 'verified')
        };
      }).filter(Boolean);

      const total = rawList.length;
      const verifiedCount = rawList.filter(u => u.isVerified).length;
      const unverifiedCount = total - verifiedCount;

      let filtered = rawList.filter(u => {
        if (filter === 'verified') return u.isVerified;
        if (filter === 'unverified') return !u.isVerified;
        return true;
      });

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        filtered = filtered.filter(u => 
          (u.chatId || '').toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.firstName || '').toLowerCase().includes(q) ||
          (u.mbsId || '').toLowerCase().includes(q)
        );
      }

      filtered.sort((a, b) => {
        if (sortOrder === 'desc') {
          return b.balanceNum - a.balanceNum;
        } else {
          return a.balanceNum - b.balanceNum;
        }
      });

      return {
        processedUsers: filtered,
        statsCounts: { total, verifiedCount, unverifiedCount }
      };
    } catch (e) {
      console.error("Users memo computation error:", e);
      return { processedUsers: [], statsCounts: { total: 0, verifiedCount: 0, unverifiedCount: 0 } };
    }
  }, [users, search, filter, sortOrder]);

  // Window scroll listener for progressive chunk loading
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollTop + windowHeight >= docHeight - 350) {
        setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, processedUsers.length));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [processedUsers.length]);

  // Open User Modal & Load Real Photo
  const handleOpenUser = async (user) => {
    setSelectedUser(user);
    setModalLoading(true);
    setUserPhoto(user.photoUrl || null);
    setBalanceAmount('');
    setBalanceReason('');

    try {
      const res = await fetch(`${API_BASE}/api/admin/user-photo/${user.chatId}`);
      const d = await res.json();
      if (d && d.photoUrl) {
        setUserPhoto(d.photoUrl);
      }
    } catch (_) {}
    setModalLoading(false);
  };

  // Balance Add / Deduct Handler
  const handleBalanceUpdate = async (action) => {
    if (!selectedUser || !balanceAmount || parseFloat(balanceAmount) <= 0) {
      alert("সঠিক টাকার পরিমাণ দিন (Enter a valid amount)");
      return;
    }
    setBalanceSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/user/balance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUser.chatId,
          action,
          amount: parseFloat(balanceAmount),
          reason: balanceReason
        })
      });
      const d = await res.json();
      if (d.success) {
        setToast({ 
          show: true, 
          type: 'success', 
          message: action === 'add' 
            ? `৳${balanceAmount} BDT সফলভাবে যোগ করা হয়েছে! নতুন ব্যালেন্স: ৳${d.newBalance} BDT`
            : `৳${balanceAmount} BDT সফলভাবে কর্তন করা হয়েছে! নতুন ব্যালেন্স: ৳${d.newBalance} BDT`
        });
        setSelectedUser(prev => ({ ...prev, balance: d.newBalance, balanceNum: d.newBalance }));
        setBalanceAmount('');
        setBalanceReason('');
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'ব্যালেন্স আপডেট ব্যর্থ হয়েছে' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    } finally {
      setBalanceSubmitting(false);
    }
  };

  // Status Change (Ban, Unban, Restrict)
  const handleStatusChange = async (status, days = null) => {
    if (!selectedUser) return;
    setStatusSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/user/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedUser.chatId,
          status,
          restrictionDays: days,
          reason: balanceReason || (status === 'banned' ? 'অ্যাকাউন্ট ভায়োলেশন' : 'সাময়িক স্থগিতাদেশ')
        })
      });
      const d = await res.json();
      if (d.success) {
        const statusText = status === 'active' ? 'অ্যাক্টিভ' : status === 'banned' ? 'ব্যান' : `${days} দিনের জন্য রেস্ট্রিক্ট`;
        setToast({ show: true, type: 'success', message: `ইউজার সফলভাবে ${statusText} করা হয়েছে!` });
        setSelectedUser(prev => ({ ...prev, status }));
        refresh();
      } else {
        setToast({ show: true, type: 'error', message: d.error || 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে' });
      }
    } catch (e) {
      setToast({ show: true, type: 'error', message: 'Error: ' + e.message });
    } finally {
      setStatusSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <Users size={20} />
            </div>
            <div>
              <h2 className={`text-2xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                ইউজার ম্যানেজমেন্ট (User Panel)
              </h2>
              <p className="text-xs text-slate-400">
                সকল নিবন্ধিত ইউজারের ব্যালেন্স, ভেরিফিকেশন ও অ্যাকাউন্ট নিয়ন্ত্রণ প্যানেল
              </p>
            </div>
          </div>
        </div>

        {/* Global Stats / Quick Counter */}
        <div className="flex items-center gap-2">
          <div className={`px-4 py-2 rounded-2xl border flex items-center gap-2 ${
            isDark ? 'bg-slate-900/60 border-purple-900/30 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <span className="text-[11px] font-bold text-slate-400">মোট ইউজার:</span>
            <span className="text-sm font-black font-mono text-purple-400">{statsCounts.total}</span>
          </div>
          <button
            onClick={() => refresh()}
            disabled={refreshing}
            className={`p-2.5 rounded-2xl border transition-all cursor-pointer ${
              isDark ? 'bg-purple-950/40 border-purple-800/40 text-purple-300 hover:bg-purple-900/40' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title="রিফ্রেশ করুন"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search & Sort Bar */}
      <div className={`p-4 rounded-3xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        {/* Verification Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              filter === 'all'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>সকল ইউজার</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">{statsCounts.total}</span>
          </button>

          <button
            onClick={() => setFilter('verified')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              filter === 'verified'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-emerald-400' : 'bg-slate-100 text-slate-600 hover:text-emerald-600'
            }`}
          >
            <BadgeCheck size={14} className={filter === 'verified' ? 'text-white' : 'text-emerald-400'} />
            <span>ভেরিফাইড (Verified)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">{statsCounts.verifiedCount}</span>
          </button>

          <button
            onClick={() => setFilter('unverified')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              filter === 'unverified'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-amber-400' : 'bg-slate-100 text-slate-600 hover:text-amber-600'
            }`}
          >
            <Clock size={14} className={filter === 'unverified' ? 'text-white' : 'text-amber-400'} />
            <span>আন-ভেরিফাইড (Unverified)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">{statsCounts.unverifiedCount}</span>
          </button>
        </div>

        {/* Search & Sort Toggle */}
        <div className="flex items-center gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 md:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ইউজারনেম বা Bot ID খুঁজুন..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs font-medium border outline-none ${
                isDark ? 'bg-slate-950 border-purple-900/40 text-white placeholder:text-slate-500 focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
              }`}
            />
          </div>

          {/* Sort Order Toggle Button */}
          <button
            onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
              sortOrder === 'desc'
                ? isDark ? 'bg-purple-950/60 border-purple-500/40 text-purple-300 hover:bg-purple-900/50' : 'bg-purple-50 border-purple-300 text-purple-700'
                : isDark ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300 hover:bg-cyan-900/50' : 'bg-cyan-50 border-cyan-300 text-cyan-700'
            }`}
            title="ব্যালেন্সের ক্রমানুসারে সাজান"
          >
            <ArrowUpDown size={14} />
            <span className="hidden sm:inline">
              {sortOrder === 'desc' ? 'সর্বোচ্চ ব্যালেন্স আগে' : 'সর্বনিম্ন ব্যালেন্স আগে'}
            </span>
          </button>
        </div>
      </div>

      {/* Users Cards Grid */}
      {processedUsers.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
        }`}>
          <Users size={36} className="mx-auto mb-3 opacity-40 text-purple-400" />
          <p className="text-sm font-bold">কোনো ইউজার পাওয়া যায়নি</p>
          <p className="text-xs text-slate-500 mt-1">অনুসন্ধান বা ফিল্টার পরিবর্তন করে চেষ্টা করুন।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
          {processedUsers.slice(0, visibleCount).map((u, idx) => {
            const rank = idx + 1;
            const isRank1 = sortOrder === 'desc' && rank === 1;
            const isRank2 = sortOrder === 'desc' && rank === 2;
            const isRank3 = sortOrder === 'desc' && rank === 3;

            return (
              <div
                key={u.chatId}
                onClick={() => handleOpenUser(u)}
                className={`group p-4 rounded-3xl border transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between gap-3 hover:-translate-y-1.5 hover:shadow-2xl ${
                  isRank1
                    ? isDark 
                      ? 'bg-gradient-to-br from-[#1c143d] via-[#141030] to-[#0d0a22] border-amber-500/50 shadow-[0_10px_25px_rgba(245,158,11,0.2)]' 
                      : 'bg-gradient-to-br from-amber-50/90 to-white border-amber-300 shadow-amber-200/50'
                    : isRank2
                      ? isDark
                        ? 'bg-gradient-to-br from-[#131b3d] via-[#0e132e] to-[#090b20] border-cyan-400/40 shadow-[0_10px_25px_rgba(6,182,212,0.15)]'
                        : 'bg-white border-slate-200 shadow-md'
                    : isDark 
                      ? 'bg-[#101438]/90 border-[#262f6b]/70 hover:border-purple-500/60 shadow-xl' 
                      : 'bg-white border-slate-200 hover:border-indigo-300 shadow-md'
                }`}
              >
                {/* Ambient Top Glow for top ranks */}
                {isRank1 && <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/15 rounded-full blur-xl pointer-events-none" />}
                {isRank2 && <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/15 rounded-full blur-xl pointer-events-none" />}

                {/* Card Top: Rank Badge & Status */}
                <div className="flex items-center justify-between gap-1 relative z-10">
                  <div className={`px-2 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1 shadow-sm ${
                    isRank1 ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-300' :
                    isRank2 ? 'bg-gradient-to-r from-slate-200 to-slate-400 text-slate-950 border-slate-200' :
                    isRank3 ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white border-amber-500' :
                    'bg-slate-900/90 text-purple-300 border-purple-800/40'
                  }`}>
                    {isRank1 ? <Crown size={11} className="text-slate-950" /> : null}
                    <span>#{rank}</span>
                  </div>

                  {u.status === 'banned' ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[9px] font-black bg-rose-500/20 text-rose-400 border border-rose-500/40">
                      <Ban size={9} />
                      <span>ব্যান</span>
                    </span>
                  ) : u.status === 'restricted' ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[9px] font-black bg-orange-500/20 text-orange-400 border border-orange-500/40">
                      <Lock size={9} />
                      <span>রেস্ট্রিক্টেড</span>
                    </span>
                  ) : u.isVerified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl text-[9.5px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <BadgeCheck size={11} />
                      <span>ভেরিফাইড</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl text-[9.5px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      <span>আন-ভেরিফাইড</span>
                    </span>
                  )}
                </div>

                {/* Center Section: Avatar & User Identity */}
                <div className="flex flex-col items-center text-center space-y-1.5 relative z-10 pt-1">
                  <div className="relative">
                    <img 
                      src={u.photoUrl || `${API_BASE}/api/admin/user-avatar/${u.chatId}`} 
                      alt={u.firstName || u.username || 'User'} 
                      className="w-14 h-14 rounded-2xl object-cover ring-2 ring-purple-500/30 shadow-md group-hover:scale-105 group-hover:ring-cyan-400 transition-all"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const fallback = e.currentTarget.parentElement?.querySelector('.avatar-fallback');
                        if (fallback) fallback.style.display = 'flex';
                      }}
                    />
                    <div 
                      className={`avatar-fallback w-14 h-14 rounded-2xl items-center justify-center font-black text-xl shadow-md ring-2 ${
                        isRank1 ? 'bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950 ring-amber-400/50' :
                        isRank2 ? 'bg-gradient-to-br from-slate-300 to-slate-500 text-slate-950 ring-slate-300/40' :
                        isRank3 ? 'bg-gradient-to-br from-amber-600 to-amber-800 text-white ring-amber-600/40' :
                        'bg-gradient-to-br from-indigo-600 to-purple-700 text-white ring-purple-500/30'
                      }`}
                      style={{ display: 'none' }}
                    >
                      {isRank1 ? <Crown size={24} className="text-slate-950" /> : (u.firstName || u.username || u.chatId || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  </div>

                  {/* Telegram Name */}
                  <div className="w-full px-1">
                    <div className={`font-black text-sm truncate group-hover:text-cyan-400 transition-colors ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`} title={u.firstName}>
                      {u.firstName || 'Telegram User'}
                    </div>

                    {/* Telegram Username */}
                    <div className="text-[11px] truncate">
                      {u.username ? (
                        <span className={`font-semibold ${isDark ? "text-cyan-300" : "text-cyan-800"}`}>@{u.username}</span>
                      ) : (
                        <span className="text-slate-500 italic text-[10px]">(No username)</span>
                      )}
                    </div>

                    {/* Bot ID */}
                    <div className="mt-1 flex items-center justify-center gap-1 font-mono text-[10px]">
                      <span className={`px-1.5 py-0.2 rounded font-bold border ${
                        isDark ? 'bg-purple-950/60 border-purple-800/40 text-purple-300' : 'bg-purple-50 border-purple-200 text-purple-700'
                      }`}>
                        {u.mbsId}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Bottom: Balance & Manage Button */}
                <div className={`pt-2 border-t space-y-1.5 relative z-10 ${isDark ? 'border-slate-700/30' : 'border-slate-200'}`}>
                  <div className={`p-2 rounded-xl text-center border ${
                    isDark ? 'bg-slate-900/60 border-purple-900/20' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className={`text-[9px] uppercase font-bold tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>WALLET BALANCE</div>
                    <div className={`text-sm font-black font-mono tracking-tight ${
                      isDark ? 'bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-teal-300' : 'text-emerald-600'
                    }`}>
                      ৳ {u.balanceNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>

                  <button className={`w-full py-1.5 rounded-xl text-[10.5px] font-bold transition-all flex items-center justify-center gap-1 border ${
                    isDark 
                      ? 'bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border-purple-500/30 group-hover:border-cyan-400/50 group-hover:text-cyan-300' 
                      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 group-hover:border-indigo-400'
                  }`}>
                    <span>ম্যানেজ করুন</span>
                    <ArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Progressive Scroll Footer for Users */}
      {processedUsers.length > CHUNK_SIZE && (
        <div className="py-6 flex flex-col items-center justify-center gap-2">
          {visibleCount < processedUsers.length ? (
            <button
              onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, processedUsers.length))}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600/20 to-indigo-600/20 border border-purple-500/40 text-purple-300 font-bold text-xs flex items-center gap-2 hover:from-purple-600/30 hover:to-indigo-600/30 transition-all cursor-pointer shadow-lg active:scale-95"
            >
              <RefreshCw size={14} className="animate-spin text-purple-400" />
              নিচে স্ক্রল করুন অথবা আরও ইউজার দেখতে চাপুন (${visibleCount} / ${processedUsers.length})
            </button>
          ) : (
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              সকল ${processedUsers.length} জন ইউজার লোড সম্পন্ন হয়েছে
            </div>
          )}
        </div>
      )}

      {/* Interactive Modal Popup for Selected User */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div 
            onClick={(e) => e.stopPropagation()} 
            className={`w-full max-w-xl rounded-3xl border p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 ${
              isDark ? 'bg-[#0f0c22] border-purple-900/50 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Close Button */}
            <button
              onClick={() => setSelectedUser(null)}
              className={`absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isDark ? 'bg-slate-800/40 hover:bg-slate-700/60 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800'
              }`}
            >
              <X size={18} />
            </button>

            {/* Modal Header: User Info */}
            <div className="flex items-start gap-4">
              <div className="relative shrink-0">
                <img 
                  src={userPhoto || `${API_BASE}/api/admin/user-avatar/${selectedUser.chatId}`} 
                  alt={selectedUser.firstName || selectedUser.username} 
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-purple-500/40 shadow-lg"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fb = e.currentTarget.parentElement?.querySelector('.modal-fallback');
                    if (fb) fb.style.display = 'flex';
                  }}
                />
                <div 
                  className="modal-fallback w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white items-center justify-center font-black text-2xl shadow-lg ring-2 ring-purple-500/40"
                  style={{ display: 'none' }}
                >
                  {(selectedUser.firstName || selectedUser.username || selectedUser.chatId || 'U').slice(0, 1).toUpperCase()}
                </div>
                {modalLoading && (
                  <div className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center pointer-events-none">
                    <RefreshCw size={18} className="animate-spin text-purple-400" />
                  </div>
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className={`font-black text-lg ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {selectedUser.firstName || 'Telegram User'}
                  </h3>
                  {selectedUser.isVerified ? (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                      <BadgeCheck size={12} />
                      <span>ভেরিফাইড একাউন্ট</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                      <Clock size={12} />
                      <span>আন-ভেরিফাইড</span>
                    </span>
                  )}
                </div>

                <div className={`flex items-center gap-1.5 text-xs font-semibold ${isDark ? "text-cyan-300" : "text-cyan-800"}`}>
                  <span className="text-slate-400">Username:</span>
                  <span>{selectedUser.username ? `@${selectedUser.username}` : '(No username)'}</span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                  <span>Bot ID: <strong className={isDark ? "text-purple-300" : "text-purple-700"}>{selectedUser.mbsId}</strong></span>
                  <span>•</span>
                  <span>Telegram ID: <strong className={isDark ? "text-slate-300" : "text-slate-800"}>{selectedUser.chatId}</strong></span>
                </div>

                <div className="text-[11px] text-slate-500">
                  নিবন্ধনের তারিখ: {formatTimestamp(selectedUser.createdAt || selectedUser.joinedAt)}
                </div>
              </div>
            </div>

            {/* Current Real-time Balance Display Box */}
            <div className={`p-5 rounded-2xl border flex items-center justify-between ${
              isDark ? 'bg-gradient-to-r from-emerald-950/40 to-teal-950/30 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
            }`}>
              <div>
                <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? "text-emerald-400" : "text-emerald-800"}`}>বর্তমান লাইভ ব্যালেন্স</span>
                <div className={`text-2xl sm:text-3xl font-black font-mono mt-0.5 ${isDark ? "text-emerald-400" : "text-emerald-800"}`}>
                  ৳ {parseFloat(selectedUser.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-sm font-sans">BDT</span>
                </div>
              </div>
              <div className="text-right">
                <span className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase ${
                  selectedUser.status === 'banned' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                  selectedUser.status === 'restricted' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                  'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                  {selectedUser.status || 'Active'}
                </span>
              </div>
            </div>

            {/* Action 1: Balance Add / Deduct Tool */}
            <div className={`p-5 rounded-2xl border space-y-4 ${
              isDark ? 'bg-slate-950/60 border-purple-900/40' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-purple-400 font-black text-xs uppercase tracking-wider">
                <CircleDollarSign size={16} />
                <span>ব্যালেন্স সমন্বয় (Add / Minus Money)</span>
              </div>

              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="number"
                    value={balanceAmount}
                    onChange={e => setBalanceAmount(e.target.value)}
                    placeholder="টাকার পরিমাণ লিখুন (যেমন: 100)"
                    className={`flex-1 p-3 rounded-xl text-xs font-bold border outline-none font-mono ${
                      isDark ? 'bg-[#0f0c22] border-purple-900/50 text-white focus:border-purple-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
                    }`}
                  />
                  <input
                    type="text"
                    value={balanceReason}
                    onChange={e => setBalanceReason(e.target.value)}
                    placeholder="কারণ / নোট (ঐচ্ছিক)"
                    className={`flex-1 p-3 rounded-xl text-xs font-medium border outline-none ${
                      isDark ? 'bg-[#0f0c22] border-purple-900/50 text-white focus:border-purple-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
                    }`}
                  />
                </div>

                {/* Quick Amount Chips */}
                <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                  <span className="text-[11px] text-slate-500">কুইক অ্যামাউন্ট:</span>
                  {[50, 100, 250, 500, 1000].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBalanceAmount(amt.toString())}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] transition-all cursor-pointer ${
                        balanceAmount === amt.toString()
                          ? 'bg-purple-600 text-white border-purple-500'
                          : isDark ? 'bg-slate-900 border-purple-900/40 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      +৳{amt}
                    </button>
                  ))}
                </div>

                {/* Two Action Buttons: Add & Deduct */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={balanceSubmitting}
                    onClick={() => handleBalanceUpdate('add')}
                    className="py-3 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                  >
                    {balanceSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <PlusCircle size={14} />}
                    <span>টাকা যোগ করুন (+ Add)</span>
                  </button>

                  <button
                    type="button"
                    disabled={balanceSubmitting}
                    onClick={() => handleBalanceUpdate('deduct')}
                    className="py-3 rounded-xl text-xs font-black bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                  >
                    {balanceSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <MinusCircle size={14} />}
                    <span>টাকা মাইনাস করুন (- Minus)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Action 2: Ban / Unban & Temporary Restrictions */}
            <div className={`p-5 rounded-2xl border space-y-4 ${
              isDark ? 'bg-slate-950/60 border-purple-900/40' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-rose-400 font-black text-xs uppercase tracking-wider">
                <Shield size={16} />
                <span>নিরাপত্তা ও অ্যাকাউন্ট অ্যাকশন (Security & Status)</span>
              </div>

              <div className="space-y-3">
                {/* Temporary Restriction Section */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1.5">
                    সাময়িক সময়ের জন্য রেস্ট্রিক্ট করুন (Temporary Suspension):
                  </label>
                  <div className="flex items-center gap-2 flex-wrap mb-2.5">
                    {[1, 3, 7, 15, 30].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRestrictDays(d)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          restrictDays === d
                            ? 'bg-orange-600 text-white border-orange-500 shadow-md shadow-orange-600/20'
                            : isDark ? 'bg-[#0f0c22] border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {d} দিন
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('restricted', restrictDays)}
                      className="flex-1 py-2.5 rounded-xl text-xs font-black bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 border border-orange-500/40 flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      <Lock size={14} />
                      <span>{restrictDays} দিনের জন্য রেস্ট্রিক্ট করুন</span>
                    </button>

                    {selectedUser.status === 'restricted' && (
                      <button
                        type="button"
                        disabled={statusSubmitting}
                        onClick={() => handleStatusChange('active')}
                        className="py-2.5 px-4 rounded-xl text-xs font-black bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                      >
                        <Unlock size={14} />
                        <span>রেস্ট্রিকশন তুলুন</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Permanent Ban / Unban Button */}
                <div className={`pt-2 border-t ${isDark ? 'border-slate-800/40' : 'border-slate-200'}`}>
                  {selectedUser.status === 'banned' ? (
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('active')}
                      className="w-full py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      <CheckCircle2 size={14} />
                      <span>অ্যাকাউন্ট আনব্যান করুন (Unban User)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('banned')}
                      className="w-full py-2.5 rounded-xl text-xs font-black bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      <Ban size={14} />
                      <span>স্থায়ীভাবে ব্যান করুন (Ban User)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className={`px-6 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all border ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                বন্ধ করুন (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 7. BOT SETTINGS COMPONENT (CLEAN & PREMIUM REDESIGNED)
// =========================================================================
function BotSettings() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { data = {} } = useBotData();

  const [settings, setSettings] = useState({
    adminBkash: '01xxxxxxxx',
    adminNagad: '01xxxxxxxx',
    gramAmount: '0.07',
    usdtAmount: '0.05',
    dailyWithdrawLimit: 50,
    userLogGroupId: '',
    payoutGroupId: '@TrustPay_payout',
    withdrawEnabled: true,
    bkashWithdrawEnabled: false,
    nagadWithdrawEnabled: true,
    withdrawDisabledNotice: '',
    bkashDisabledNotice: '',
    nagadDisabledNotice: ''
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [copiedField, setCopiedField] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/api/settings`)
      .then(r => r.json())
      .then(d => setSettings(prev => ({ ...prev, ...d })))
      .catch(() => {});

    fetch(`${API_BASE}/api/admin/limits`)
      .then(r => r.json())
      .then(d => {
        if (d && d.limit) setSettings(prev => ({ ...prev, dailyWithdrawLimit: d.limit }));
      })
      .catch(() => {});
  }, []);

  const [adsgramCfg, setAdsgramCfg] = useState({
    adsgramBlockId: '',
    adsgramRewardBdt: '0.25',
    adsgramDailyLimit: '5'
  });
  const [savingAdsgram, setSavingAdsgram] = useState(false);

  const [dailyBonusCfg, setDailyBonusCfg] = useState({
    enabled: true,
    rewards: ['0.10', '0.20', '0.30', '0.40', '0.50', '0.60', '5.00']
  });
  const [savingDailyBonus, setSavingDailyBonus] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/admin/tasks`)
      .then(r => r.json())
      .then(d => {
        if (d?.success && d.adsgram) {
          setAdsgramCfg({
            adsgramBlockId: String(d.adsgram.adsgramBlockId || ''),
            adsgramRewardBdt: String(d.adsgram.adsgramRewardBdt ?? '0.25'),
            adsgramDailyLimit: String(d.adsgram.adsgramDailyLimit ?? '5')
          });
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/admin/daily-bonus/config`)
      .then(r => r.json())
      .then(d => {
        if (d?.success && d.config && Array.isArray(d.config.rewards) && d.config.rewards.length === 7) {
          setDailyBonusCfg({
            enabled: d.config.enabled !== false,
            rewards: d.config.rewards.map(v => String(Number(v).toFixed(2)))
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveDailyBonus = async () => {
    setSavingDailyBonus(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/daily-bonus/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: dailyBonusCfg.enabled,
          rewards: dailyBonusCfg.rewards.map(v => parseFloat(v) || 0)
        })
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ show: true, type: 'success', message: '✅ Daily Bonus 7-Day Streak rewards live আপডেট হয়েছে!' });
      } else {
        setToast({ show: true, type: 'error', message: json?.error || 'Failed to update Daily Bonus config' });
      }
    } catch (err) {
      setToast({ show: true, type: 'error', message: 'Error: ' + err.message });
    } finally {
      setSavingDailyBonus(false);
    }
  };

  const handleSaveAdsgram = async () => {
    setSavingAdsgram(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/adsgram-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adsgramBlockId: String(adsgramCfg.adsgramBlockId || '').trim(),
          adsgramRewardBdt: parseFloat(adsgramCfg.adsgramRewardBdt),
          adsgramDailyLimit: parseInt(adsgramCfg.adsgramDailyLimit, 10)
        })
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ show: true, type: 'success', message: `✅ AdsGram Block ID (${json.adsgram?.adsgramBlockId || 'OFF'}) সাথে সাথে লাইভ আপডেট হয়েছে!` });
      } else {
        setToast({ show: true, type: 'error', message: json?.error || 'Failed to update AdsGram Block ID' });
      }
    } catch (err) {
      setToast({ show: true, type: 'error', message: 'Error: ' + err.message });
    } finally {
      setSavingAdsgram(false);
    }
  };

  const handleCopy = (val, field) => {
    navigator.clipboard.writeText(val);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      const data = await res.json();

      if (settings.dailyWithdrawLimit) {
        await fetch(`${API_BASE}/api/admin/limits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ limit: settings.dailyWithdrawLimit })
        });
      }

      if (data.success) {
        setToast({ show: true, type: 'success', message: '✅ সেটিংস সফলভাবে সেভ ও লাইভ বটে প্রয়োগ করা হয়েছে!' });
      } else {
        setToast({ show: true, type: 'error', message: data.error || 'Failed to save settings.' });
      }
    } catch (err) {
      setToast({ show: true, type: 'error', message: 'Error: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={() => setToast({ ...toast, show: false })} />

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
          <Settings size={20} />
        </div>
        <div>
          <h2 className={`text-2xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            বট সেটিংস ও রেট কনফিগারেশন (Bot Settings)
          </h2>
          <p className="text-xs text-slate-400">
            অ্যাডমিন পেমেন্ট নম্বর, দৈনিক ক্যাশআউট লিমিট ও টেলিগ্রাম চ্যানেল/গ্রুপ পরিচালনা করুন
          </p>
        </div>
      </div>

      {/* Card 1: Fixed Exchange Rates Overview */}
      <div className={`p-6 rounded-3xl border ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-purple-400" />
            <h3 className="text-xs font-black uppercase text-purple-400 tracking-wider">
              বর্তমান ফিক্সড এক্সচেঞ্জ রেট (Fixed Exchange Rates)
            </h3>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">
            অটো-কনভার্সন চালু
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* GRAM Card */}
          <div className="p-5 rounded-2xl bg-purple-500/10 border border-purple-500/20 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase">GRAM Buy Rate</span>
              <Gem size={18} className="text-purple-400" />
            </div>
            <div className="text-2xl font-black text-purple-400 mt-2 font-mono">1 GRAM = {parseFloat(data?.buyRates?.GRAM || data?.realGramBdt || 160.00).toFixed(2)} ৳ BDT</div>
            <p className="text-[11px] text-slate-400 mt-1">লাইভ বাই রেট (সেল রেট: ৳{parseFloat(data?.sellRates?.GRAM || 120.00).toFixed(2)} | প্রফিট: ৳{parseFloat(data?.profitMargins?.GRAM || 40.00).toFixed(2)}/টি)</p>
          </div>

          {/* USDT Card */}
          <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase">USDT Buy Rate</span>
              <DollarSign size={18} className="text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">1 USDT = {parseFloat(data?.buyRates?.USDT || data?.realUsdtBdt || 130.00).toFixed(2)} ৳ BDT</div>
            <p className="text-[11px] text-slate-400 mt-1">ফিক্সড বাই রেট (সেল রেট: ৳118.00 | প্রফিট: ৳12.00/টি)</p>
          </div>
        </div>
      </div>

      {/* Main Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Card 2: Admin Receiving Accounts */}
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className="flex items-center gap-2 text-cyan-400 font-black text-xs uppercase tracking-wider">
            <CreditCard size={16} />
            <span>অ্যাডমিন পেমেন্ট রিসিভিং অ্যাকাউন্ট (bKash & Nagad)</span>
          </div>
          <p className="text-xs text-slate-400">
            ইউজাররা ক্রিপ্টো কিনতে বা ব্যালেন্স ডিপোজিট করতে এই নম্বরগুলোতে টাকা সেন্ডমানি বা ক্যাশ-ইন করবে।
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* bKash Number */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase text-slate-400">
                অ্যাডমিন বিকাশ পার্সোনাল নম্বর (bKash Personal)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={settings.adminBkash}
                  onChange={e => setSettings({ ...settings, adminBkash: e.target.value })}
                  placeholder="017xxxxxxxx"
                  className={`w-full p-3.5 pr-10 rounded-xl font-mono font-bold text-sm border outline-none ${
                    isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => handleCopy(settings.adminBkash, 'bkash')}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                  title="কপি করুন"
                >
                  {copiedField === 'bkash' ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            {/* Nagad Number */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase text-slate-400">
                অ্যাডমিন নগদ পার্সোনাল নম্বর (Nagad Personal)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={settings.adminNagad}
                  onChange={e => setSettings({ ...settings, adminNagad: e.target.value })}
                  placeholder="018xxxxxxxx"
                  className={`w-full p-3.5 pr-10 rounded-xl font-mono font-bold text-sm border outline-none ${
                    isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => handleCopy(settings.adminNagad, 'nagad')}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                  title="কপি করুন"
                >
                  {copiedField === 'nagad' ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Card: AdsGram Block ID Instant Live Control */}
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-indigo-500/30 shadow-xl' : 'bg-white border-indigo-200 shadow-md'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo-500 font-black text-xs uppercase tracking-wider">
              <Zap size={16} />
              <span>AdsGram Reward Block ID (Instant Live Update — No Restart!)</span>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
              adsgramCfg.adsgramBlockId
                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                : 'bg-slate-500/15 text-slate-400 border-slate-500/30'
            }`}>
              {adsgramCfg.adsgramBlockId ? `LIVE: ${adsgramCfg.adsgramBlockId}` : 'DISABLED'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase text-slate-400">AdsGram Block ID</label>
              <input
                type="text"
                value={adsgramCfg.adsgramBlockId}
                onChange={e => setAdsgramCfg({ ...adsgramCfg, adsgramBlockId: e.target.value })}
                placeholder="e.g. 64679"
                className={`w-full p-3 rounded-xl font-mono font-bold text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-indigo-900/50 text-white focus:border-indigo-500' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase text-slate-400">Reward Per Ad (৳ BDT)</label>
              <input
                type="number"
                step="0.05"
                value={adsgramCfg.adsgramRewardBdt}
                onChange={e => setAdsgramCfg({ ...adsgramCfg, adsgramRewardBdt: e.target.value })}
                className={`w-full p-3 rounded-xl font-mono font-bold text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-indigo-900/50 text-white focus:border-indigo-500' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase text-slate-400">Daily Ad Limit / User</label>
              <input
                type="number"
                min="1"
                max="20"
                value={adsgramCfg.adsgramDailyLimit}
                onChange={e => setAdsgramCfg({ ...adsgramCfg, adsgramDailyLimit: e.target.value })}
                className={`w-full p-3 rounded-xl font-mono font-bold text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-indigo-900/50 text-white focus:border-indigo-500' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={savingAdsgram}
              onClick={handleSaveAdsgram}
              className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 shadow-lg cursor-pointer active:scale-95 transition"
            >
              {savingAdsgram ? 'Saving...' : 'Save AdsGram Block ID Live'}
            </button>
          </div>
        </div>

        {/* Card: Daily Bonus & 7-Day Streak Rewards Control */}
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-fuchsia-500/30 shadow-xl' : 'bg-white border-fuchsia-200 shadow-md'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-fuchsia-400 font-black text-xs uppercase tracking-wider">
                <Sparkles size={16} />
                <span>Daily Bonus & 7-Day Weekly Streak Rewards</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                প্রতি দিনের (Day 1–Day 7) বোনাস অ্যামাউন্ট (BDT) এখান থেকে লাইভ পরিবর্তন করুন। কোনো দিন মিস করলে স্ট্রিক Day 1-এ রিসেট হয় এবং একই সপ্তাহে ডাবল বোনাস দেয় না।
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDailyBonusCfg(prev => ({ ...prev, enabled: !prev.enabled }))}
              className={`px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer transition ${
                dailyBonusCfg.enabled
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}
            >
              {dailyBonusCfg.enabled ? 'Daily Bonus ON' : 'Daily Bonus OFF'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {dailyBonusCfg.rewards.map((val, idx) => (
              <div key={idx} className="space-y-1">
                <label className={`block text-[10.5px] font-black uppercase ${idx === 6 ? 'text-fuchsia-400' : 'text-slate-400'}`}>
                  {idx === 6 ? 'Day 7 (Jackpot)' : `Day ${idx + 1} (৳)`}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="500"
                  value={val}
                  onChange={e => {
                    const next = [...dailyBonusCfg.rewards];
                    next[idx] = e.target.value;
                    setDailyBonusCfg({ ...dailyBonusCfg, rewards: next });
                  }}
                  className={`w-full p-2.5 rounded-xl font-mono font-bold text-sm border outline-none ${
                    idx === 6
                      ? (isDark ? 'bg-fuchsia-950/40 border-fuchsia-500/50 text-fuchsia-200 focus:border-fuchsia-400' : 'bg-fuchsia-50 border-fuchsia-300 text-fuchsia-900')
                      : (isDark ? 'bg-slate-950 border-purple-900/50 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-300 text-slate-900')
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] font-bold text-slate-400">
              Weekly Max Payout / User:{' '}
              <b className="text-emerald-400 font-mono">
                ৳{dailyBonusCfg.rewards.reduce((acc, v) => acc + (parseFloat(v) || 0), 0).toFixed(2)} BDT
              </b>
            </span>
            <button
              type="button"
              disabled={savingDailyBonus}
              onClick={handleSaveDailyBonus}
              className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 shadow-lg cursor-pointer active:scale-95 transition"
            >
              {savingDailyBonus ? 'Saving...' : 'Save Daily Bonus Live'}
            </button>
          </div>
        </div>

        {/* Card: Withdrawal Master Controls & Gateway Switches */}
        <div className={`p-6 rounded-3xl border space-y-5 ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-400 font-black text-xs uppercase tracking-wider">
              <AlertTriangle size={16} />
              <span>উইথড্রয়াল সিস্টেম কন্ট্রোল ও গেটওয়ে সুইচ (Withdrawal Master Controls)</span>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
              settings.withdrawEnabled !== false 
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' 
                : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
            }`}>
              {settings.withdrawEnabled !== false ? 'উইথড্রয়াল সিস্টেম চালু ✅' : 'উইথড্রয়াল সিস্টেম সাময়িক বন্ধ ⏸️'}
            </span>
          </div>

          <p className="text-xs text-slate-400">
            প্রয়োজনে সকল উইথড্র সাময়িকভাবে অফ করতে পারবেন অথবা বিকাশ বা নগদের লিমিট শেষ হলে নির্দিষ্ট মেথডটি অফ করে দিতে পারবেন।
          </p>

          {/* Master Withdrawal Switch */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  মাস্টার সুইচ: সকল উইথড্র (All Withdrawals)
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                  settings.withdrawEnabled !== false
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {settings.withdrawEnabled !== false ? 'চালু' : 'সাময়িক বন্ধ'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                এটি বন্ধ করলে কোনো ইউজার অ্যাপে কোনো উইথড্র রিকোয়েস্ট পাঠাতে পারবে না।
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSettings(prev => ({ ...prev, withdrawEnabled: prev.withdrawEnabled === false ? true : false }))}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shadow-sm active:scale-95 ${
                settings.withdrawEnabled !== false
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {settings.withdrawEnabled !== false ? (
                <>
                  <Check size={14} strokeWidth={3} />
                  <span>উইথড্র চালু আছে (ক্লিক করে বন্ধ করুন)</span>
                </>
              ) : (
                <>
                  <X size={14} strokeWidth={3} />
                  <span>উইথড্র বন্ধ আছে (ক্লিক করে চালু করুন)</span>
                </>
              )}
            </button>
          </div>

          {/* Individual Gateway Switches: bKash & Nagad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* bKash Gateway Switch */}
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-white p-0.5 border border-slate-200 flex items-center justify-center shrink-0">
                    <img src="https://raw.githubusercontent.com/maruffhasan17-gif/Maruf-teach-Bot/main/miniapp/src/assets/bkash.png" alt="bKash" className="w-full h-full object-contain" onError={(e) => { e.currentTarget.style.display='none'; }} />
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">বিকাশ উইথড্র (bKash)</span>
                </div>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                  settings.bkashWithdrawEnabled
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {settings.bkashWithdrawEnabled ? 'চালু' : 'লিমিট শেষ / বন্ধ'}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                বিকাশে ব্যালেন্স না থাকলে বা লিমিট শেষ হলে বন্ধ রাখুন। ইউজারকে নগদে উইথড্র নেওয়ার গাইড দিবে।
              </p>

              <button
                type="button"
                onClick={() => setSettings(prev => ({ ...prev, bkashWithdrawEnabled: !prev.bkashWithdrawEnabled }))}
                className={`w-full py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 ${
                  settings.bkashWithdrawEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                    : 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-rose-600/20'
                }`}
              >
                {settings.bkashWithdrawEnabled ? (
                  <>
                    <Check size={14} />
                    <span>বিকাশ চালু আছে (ক্লিক করে বন্ধ করুন)</span>
                  </>
                ) : (
                  <>
                    <X size={14} />
                    <span>বিকাশ বন্ধ আছে (ক্লিক করে চালু করুন)</span>
                  </>
                )}
              </button>
            </div>

            {/* Nagad Gateway Switch */}
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-white p-0.5 border border-slate-200 flex items-center justify-center shrink-0">
                    <img src="https://raw.githubusercontent.com/maruffhasan17-gif/Maruf-teach-Bot/main/miniapp/src/assets/nagad.png" alt="Nagad" className="w-full h-full object-contain" onError={(e) => { e.currentTarget.style.display='none'; }} />
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">নগদ উইথড্র (Nagad)</span>
                </div>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                  settings.nagadWithdrawEnabled !== false
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {settings.nagadWithdrawEnabled !== false ? 'চালু' : 'লিমিট শেষ / বন্ধ'}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                নগদে ব্যালেন্স না থাকলে বা লিমিট শেষ হলে বন্ধ রাখুন। ইউজারকে বিকাশে উইথড্র নেওয়ার গাইড দিবে।
              </p>

              <button
                type="button"
                onClick={() => setSettings(prev => ({ ...prev, nagadWithdrawEnabled: prev.nagadWithdrawEnabled === false ? true : false }))}
                className={`w-full py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 ${
                  settings.nagadWithdrawEnabled !== false
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                    : 'bg-rose-600/90 hover:bg-rose-500 text-white shadow-rose-600/20'
                }`}
              >
                {settings.nagadWithdrawEnabled !== false ? (
                  <>
                    <Check size={14} />
                    <span>নগদ চালু আছে (ক্লিক করে বন্ধ করুন)</span>
                  </>
                ) : (
                  <>
                    <X size={14} />
                    <span>নগদ বন্ধ আছে (ক্লিক করে চালু করুন)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Card 3: Cashout Limits & Restrictions */}
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-wider">
            <Sliders size={16} />
            <span>দৈনিক উইথড্র লিমিট (Daily Cashout Limit)</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase text-slate-400">
              একজন ইউজার দৈনিক সর্বোচ্চ কত টাকা উইথড্র করতে পারবেন (BDT Limit)
            </label>
            <input
              type="number"
              value={settings.dailyWithdrawLimit}
              onChange={e => setSettings({ ...settings, dailyWithdrawLimit: parseInt(e.target.value) || 0 })}
              className={`w-full p-3.5 rounded-xl font-mono font-bold text-sm border outline-none ${
                isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
              required
            />
            <p className="text-[11px] text-slate-500">
              ইউজার দৈনিক এই সীমার বেশি টাকা উইথড্র করার রিকোয়েস্ট পাঠাতে পারবে না।
            </p>
          </div>
        </div>

        {/* Card 4: Telegram Channels & Groups */}
        <div className={`p-6 rounded-3xl border space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
            <Send size={16} />
            <span>টেলিগ্রাম চ্যানেল ও নোটিফিকেশন গ্রুপ (Telegram Community)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* User Log Group */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase text-slate-400">
                নতুন ইউজার জয়েন নোটিফিকেশন গ্রুপ আইডি
              </label>
              <input
                type="text"
                value={settings.userLogGroupId || ''}
                onChange={e => setSettings({ ...settings, userLogGroupId: e.target.value })}
                placeholder="যেমন: -100xxxxxxxxxx"
                className={`w-full p-3.5 rounded-xl font-mono font-bold text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <p className="text-[10px] text-slate-500">
                💡 গ্রুপে গিয়ে <code>/setusers</code> কমান্ড পাঠিয়েও সেট করতে পারবেন।
              </p>
            </div>

            {/* Payout Channel */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase text-slate-400">
                পেমেন্ট প্রুফ / পে-আউট চ্যানেল
              </label>
              <input
                type="text"
                value={settings.payoutGroupId || '@TrustPay_payout'}
                onChange={e => setSettings({ ...settings, payoutGroupId: e.target.value })}
                placeholder="@TrustPay_payout"
                className={`w-full p-3.5 rounded-xl font-mono font-bold text-sm border outline-none ${
                  isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <p className="text-[10px] text-slate-500">
                উইথড্র বা পেমেন্ট সম্পন্ন হলে এই চ্যানেলে অটোমেটিক প্রুফ পোস্ট যাবে।
              </p>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <button
          type="submit"
          disabled={saving}
          className="w-full py-4 rounded-2xl font-black text-sm uppercase tracking-wider bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white shadow-xl shadow-purple-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98 disabled:opacity-50"
        >
          {saving ? <RefreshCw size={18} className="animate-spin" /> : <Check size={18} />}
          <span>সেটিংস সেভ ও প্রয়োগ করুন (Save & Apply Settings)</span>
        </button>
      </form>
    </div>
  );
}


// =========================================================================
// 8. FRAUD LOGS & SECURITY COMPONENT
// =========================================================================
function FraudLogs() {
  const { data, refresh, refreshing } = useBotData();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Security Logs & Fraud Detection
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Audit logs for suspicious transactions, duplicate TrxIDs, and failed payment submissions.
          </p>
        </div>
        <button
          onClick={refresh}
          className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
            isDark ? 'bg-purple-950/30 border-purple-800/40 text-purple-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
          }`}
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <div className={`rounded-3xl border overflow-hidden ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className={`border-b ${isDark ? 'bg-purple-950/30 border-purple-900/40 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
              <tr>
                <th className="p-4 font-black uppercase">Event Type</th>
                <th className="p-4 font-black uppercase">Target User</th>
                <th className="p-4 font-black uppercase">TrxID / Details</th>
                <th className="p-4 font-black uppercase">Timestamp</th>
                <th className="p-4 font-black uppercase text-right">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/20">
              {(data.failedScreenshots || []).map((f, i) => (
                <tr key={i} className={`transition-colors ${isDark ? 'hover:bg-purple-950/20' : 'hover:bg-slate-50'}`}>
                  <td className="p-4 font-bold text-rose-400">Failed / Duplicate TrxID</td>
                  <td className="p-4 font-mono font-bold text-purple-400">{f.userId || 'N/A'}</td>
                  <td className={`p-4 font-mono ${isDark ? "text-slate-300" : "text-slate-800 font-semibold"}`}>{f.trxId || f.reason || 'Verification Failed'}</td>
                  <td className="p-4 text-slate-500 font-mono text-[11px]">{formatTimestamp(f.timestamp)}</td>
                  <td className="p-4 text-right">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-rose-500/15 text-rose-400 border border-rose-500/30">
                      High Alert
                    </span>
                  </td>
                </tr>
              ))}
              {(!data.failedScreenshots || data.failedScreenshots.length === 0) && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500 font-bold">
                    No fraud incidents or failed transactions detected. System secure!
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
// 9. MOCK TRX TESTING TOOL
// =========================================================================
function MockTrxTool() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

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
      alert("Enter TrxID and Amount");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/create-mock-trx`, {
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
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-8 animate-in fade-in duration-300">
      <div>
        <h2 className={`text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
          Mock SMS & TrxID Simulator
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Simulate incoming bKash or Nagad payment SMS directly into bot database for end-to-end testing.
        </p>
      </div>

      <form onSubmit={handleSimulate} className={`p-8 rounded-3xl border space-y-6 ${
        isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">
              TrxID (Alphanumeric)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={trxId}
                onChange={e => setTrxId(e.target.value.toUpperCase())}
                placeholder="e.g. 9B7X2K4L10"
                className={`w-full p-3.5 rounded-xl font-mono font-bold text-sm border outline-none uppercase ${
                  isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
                required
              />
              <button
                type="button"
                onClick={generateRandomTrx}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border ${isDark ? "bg-purple-500/20 text-purple-300 border-purple-500/30 hover:bg-purple-500/30" : "bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-200"}`}
              >
                Random
              </button>
            </div>
          </div>

          <div className="w-40">
            <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">
              Amount (BDT)
            </label>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className={`w-full p-3.5 rounded-xl font-mono font-bold text-sm border outline-none ${
                isDark ? 'bg-slate-950 border-purple-900/40 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">
            Payment Provider
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMethod('bKash')}
              className={`py-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                method === 'bKash' 
                  ? 'bg-pink-500/20 border-pink-500 text-pink-300' 
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              bKash (10 Chars)
            </button>
            <button
              type="button"
              onClick={() => setMethod('nagad')}
              className={`py-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                method === 'nagad' 
                  ? 'bg-orange-500/20 border-orange-500 text-orange-300' 
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              Nagad (8 Chars)
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
        >
          {loading ? <RefreshCw size={15} className="animate-spin" /> : <Zap size={15} />}
          <span>Simulate & Store TrxID</span>
        </button>

        {result && (
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs font-mono space-y-1">
            <div className="font-bold text-emerald-400">✓ Simulated Successfully!</div>
            <div>TrxID: {result.trxId}</div>
            <div>Amount: ৳{result.amount} BDT</div>
            <div>Auto Verified: {result.autoVerified ? 'YES' : 'Stored in database waiting for user input'}</div>
          </div>
        )}
      </form>
    </div>
  );
}

// =========================================================================
// 10. CREATE TRX MODAL (GLOBAL MODAL)
// =========================================================================
function CreateTrxModal({ isOpen, onClose }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [trxId, setTrxId] = useState('');
  const [amount, setAmount] = useState('100');
  const [method, setMethod] = useState('bKash');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleGenerateRandom = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const len = method === 'bKash' ? 10 : 8;
    let res = '';
    for (let i = 0; i < len; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTrxId(res);
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (!trxId || !amount) {
      alert('Enter TrxID and BDT Amount');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/create-mock-trx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trxId: trxId.trim().toUpperCase(),
          amount: parseFloat(amount),
          method: method
        })
      });
      const data = await res.json();
      if (data.success) {
        setResult(data);
      } else {
        alert(data.error || 'Failed to save to database');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className={`p-6 rounded-3xl border max-w-lg w-full shadow-2xl relative ${
        isDark ? 'bg-slate-900 border-purple-500/30 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        <div className={`flex items-center justify-between pb-4 border-b ${isDark ? 'border-slate-700/40' : 'border-slate-200'}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <PlusCircle size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black">Create Test TrxID</h3>
              <p className="text-xs text-slate-400">Simulate incoming payment to verify orders instantly</p>
            </div>
          </div>
          <button onClick={onClose} className={`p-1 cursor-pointer transition-colors ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSend} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">
              TrxID ({method === 'bKash' ? '10' : '8'} Characters)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={trxId}
                onChange={e => setTrxId(e.target.value.toUpperCase())}
                placeholder={method === 'bKash' ? "e.g. 9B7X2K4L10" : "e.g. 9B7X2K4L"}
                className={`w-full p-3 rounded-xl font-mono font-bold text-base uppercase tracking-widest border outline-none ${
                  isDark ? 'bg-slate-950 border-slate-700 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500'
                }`}
                required
              />
              <button
                type="button"
                onClick={handleGenerateRandom}
                className={`px-3 py-2 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer border ${isDark ? "bg-purple-500/20 text-purple-300 border-purple-500/30 hover:bg-purple-500/30" : "bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-200"}`}
              >
                🎲 Random
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">
              Amount (BDT)
            </label>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="e.g. 500"
              className={`w-full p-3 rounded-xl font-mono font-bold text-base border outline-none ${
                isDark ? 'bg-slate-950 border-slate-700 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500'
              }`}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">
              Payment Provider
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setMethod('bKash'); }}
                className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  method === 'bKash' 
                    ? (isDark ? 'bg-pink-500/20 border-pink-500 text-pink-300' : 'bg-pink-100 border-pink-500 text-pink-800') 
                    : isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                bKash
              </button>
              <button
                type="button"
                onClick={() => { setMethod('nagad'); }}
                className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  method === 'nagad' 
                    ? (isDark ? 'bg-orange-500/20 border-orange-500 text-orange-300' : 'bg-orange-100 border-orange-500 text-orange-800') 
                    : isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                Nagad
              </button>
            </div>
          </div>

          {result && (
            <div className={`p-3 rounded-xl border text-xs font-mono space-y-1 ${isDark ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200" : "bg-emerald-50 border-emerald-300 text-emerald-900"}`}>
              <div className="font-bold flex items-center gap-1 text-emerald-400">
                <CheckCircle2 size={13} /> {result.message}
              </div>
              <div>TrxID: <b>{result.trxId}</b> (৳{result.amount} BDT)</div>
              {result.autoVerified ? (
                <div className={`font-bold ${isDark ? "text-cyan-300" : "text-cyan-800"}`}>⚡ Order auto-verified and ready to dispatch!</div>
              ) : (
                <div className="text-slate-400">Ready in database. Enter this TrxID in bot or mini app to test!</div>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 py-3 rounded-xl text-xs font-bold border cursor-pointer ${
                isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 rounded-xl text-xs font-black bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? <RefreshCw size={14} className="animate-spin" /> : <PlusCircle size={14} />}
              <span>Save TrxID</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MOBILE DEVICE BLOCK SCREEN (DESKTOP ONLY ENFORCEMENT)
// =========================================================================
function MobileBlockedScreen() {
  return (
    <div className="min-h-screen bg-[#070510] text-slate-100 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-md w-full bg-[#110d24]/95 border border-rose-500/35 rounded-3xl p-8 text-center shadow-2xl shadow-rose-950/30 backdrop-blur-xl relative z-10">
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/10">
          <ShieldAlert size={32} />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-black uppercase tracking-widest mb-3">
          <Lock size={11} /> Security Policy Enforced
        </div>

        <h1 className="text-xl font-black text-white tracking-tight mb-2">
          Desktop Access Only
        </h1>
        <p className="text-xs text-slate-400 leading-relaxed mb-6">
          For strict security reasons, the <span className="text-purple-300 font-bold">Trust Pay Admin Control Center</span> is permanently disabled on mobile phones, tablets, and wallet WebViews. Please sign in from an authorized desktop computer.
        </p>

        <div className="space-y-2.5">
          <a
            href="/app"
            className="w-full py-3 px-4 rounded-xl font-black text-xs bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all"
          >
            <Zap size={14} />
            <span>Open Trust Pay Web App</span>
          </a>
          <a
            href="https://t.me/TrustPay_app"
            className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-purple-950/40 border border-purple-800/40 text-purple-300 hover:bg-purple-900/40 flex items-center justify-center gap-2 transition-all"
          >
            <ExternalLink size={13} />
            <span>Return to Telegram Bot</span>
          </a>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// BROADCAST CENTER — 20 CUSTOM EDITABLE TEMPLATES & ANIMATED EMOJI BOT DM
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

function BroadcastCenter() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { data: botStats } = useBotData();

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

  const activeImagePreviewSrc = imageMode === 'upload'
    ? broadcastImageBase64
    : (broadcastImageUrl.trim() && /^https?:\/\//i.test(broadcastImageUrl.trim()) ? broadcastImageUrl.trim() : '');

  const [sending, setSending] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [toast, setToast] = useState({ show: false, type: 'success', message: '' });

  const showToast = (type, message) => {
    setToast({ show: true, type, message });
    setTimeout(() => setToast({ show: false, type: 'success', message: '' }), 4500);
  };

  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/admin/broadcast/templates?_t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.templates) && json.templates.length > 0) {
            setTemplates(json.templates);
            const first = json.templates.find(t => t.id === selectedId) || json.templates[0];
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
  }, []);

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
      setEditorMessage(prev => prev + ' ' + emojiChar);
    }
  };

  const handleWrapTag = (openTag, closeTag) => {
    const textarea = document.getElementById('broadcast-msg-editor');
    if (!textarea) {
      setEditorMessage(prev => `${prev}\n${openTag}Text${closeTag}`);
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
      const updatedList = templates.map(t =>
        t.id === selectedId
          ? { ...t, title: editorTitle, badge: editorBadge, message: editorMessage }
          : t
      );
      setTemplates(updatedList);

      const res = await fetch(`${API_BASE}/api/admin/broadcast/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templates: updatedList })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save template');
      showToast('success', `Template #${ updatedList.find(t => t.id === selectedId)?.number || '' } saved to database!`);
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
      const res = await fetch(`${API_BASE}/api/admin/broadcast/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetAll: true })
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.templates)) {
        setTemplates(json.templates);
        const curr = json.templates.find(t => t.id === selectedId) || json.templates[0];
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

    const confirmText = target === 'single'
      ? `আপনি কি ইউজার আইডি (${targetUserId.trim()})-তে এই অ্যানিমেটেড মেসেজটি পাঠাতে চান?`
      : `আপনি কি বটের সকল ইউজারের কাছে এই অ্যানিমেটেড ব্রডকাস্ট মেসেজটি পাঠাতে চান?`;
    if (!window.confirm(confirmText)) return;

    setSending(true);
    setBroadcastResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/broadcast/send`, {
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
        setLogs(prev => [json.log, ...prev.slice(0, 14)]);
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

  const categories = ['All', 'Rate & Promo', 'Instant Cashout', 'Crypto Buy/Sell', 'Deposit & Bonus', 'System & Security', 'Support & Community'];

  const filteredTemplates = useMemo(() => {
    return templates.filter(t => {
      const matchCat = selectedCategory === 'All' || t.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch = !q || t.title.toLowerCase().includes(q) || t.message.toLowerCase().includes(q) || t.badge.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [templates, selectedCategory, searchQuery]);

  const totalUsersCount = Array.isArray(botStats?.users) ? botStats.users.filter(u => u.id !== '12345' && u.id !== '123456789').length : 0;
  const withBalanceUsersCount = Array.isArray(botStats?.users) ? botStats.users.filter(u => (parseFloat(u.balance) || 0) > 0).length : 0;

  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  return (
    <div className="space-y-4">
      <Toast show={toast.show} type={toast.type} message={toast.message} onClose={() => setToast({ ...toast, show: false })} />

      {/* 1. Compact Header + Quick Template Selector Bar */}
      <div className={`rounded-3xl p-4 sm:p-5 border space-y-3.5 ${
        isDark
          ? 'bg-gradient-to-r from-[#130d2e] via-[#171136] to-[#0f0c24] border-purple-500/30 shadow-xl'
          : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-purple-600/30 shrink-0">
              <Send size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className={`text-lg sm:text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Telegram Bot Broadcast Studio
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-purple-600 to-indigo-600 text-white uppercase tracking-wider flex items-center gap-1">
                  <Sparkles size={11} /> Animated &lt;tg-emoji&gt;
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                বাম পাশে মেসেজ ও ছবি সাজান এবং ডান পাশে লাইভ টেলিগ্রাম প্রিভিউ দেখে ১ ক্লিকেই ব্রডকাস্ট করুন (স্ক্রল করার ঝামেলা নেই!)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
              isDark ? 'bg-purple-950/40 border-purple-500/30' : 'bg-indigo-50 border-indigo-200'
            }`}>
              <Users size={15} className="text-purple-400" />
              <span className={`text-xs font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{totalUsersCount} Users</span>
            </div>

            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
              isDark ? 'bg-emerald-950/40 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
            }`}>
              <Sparkles size={15} className="text-emerald-400" />
              <span className="text-xs font-black text-emerald-500">{animatedEmojiCount} Emojis</span>
            </div>

            <button
              type="button"
              onClick={() => setTemplateDrawerOpen(prev => !prev)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center gap-1.5 ${
                templateDrawerOpen
                  ? 'bg-purple-600 text-white border-purple-500 shadow-md'
                  : isDark
                    ? 'bg-[#1a1438] border-purple-700/50 text-purple-200 hover:bg-purple-900/50'
                    : 'bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100'
              }`}
            >
              <Sparkles size={13} />
              <span>{templateDrawerOpen ? '▲ টেমপ্লেট লিস্ট লুকান' : '📚 সব ২০টি টেমপ্লেট দেখুন'}</span>
            </button>
          </div>
        </div>

        {/* Horizontal Quick-Select Pills for all 20 Templates (1-Click Switch without vertical page bloat!) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Quick Templates:
          </span>
          {templates.map((tpl) => {
            const isSelected = tpl.id === selectedId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition-all cursor-pointer shrink-0 border flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-500 shadow-md shadow-purple-600/20'
                    : isDark
                      ? 'bg-[#161230] border-purple-900/40 text-slate-300 hover:text-white hover:border-purple-500/50'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                }`}
              >
                <span>#{tpl.number}</span>
                <span>{tpl.badge}</span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Full 20-Template Drawer (only opens when user clicks 'সব ২০টি টেমপ্লেট দেখুন') */}
        {templateDrawerOpen && (
          <div className={`p-4 rounded-2xl border space-y-3 animate-in fade-in duration-200 ${
            isDark ? 'bg-[#0b091a] border-purple-800/40' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-purple-600 text-white'
                        : isDark ? 'bg-[#161230] text-slate-400 hover:text-white' : 'bg-white text-slate-600 border border-slate-200'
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
                  className={`px-3 py-1 rounded-lg text-xs font-bold border outline-none ${
                    isDark ? 'bg-[#161230] border-purple-800/40 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleResetTemplates}
                  disabled={savingTemplate}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer flex items-center gap-1 ${
                    isDark ? 'bg-purple-950/50 border-purple-800/40 text-purple-300' : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  <RefreshCw size={11} /> Reset All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
              {filteredTemplates.map((tpl) => {
                const isSelected = tpl.id === selectedId;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => { handleSelectTemplate(tpl); setTemplateDrawerOpen(false); }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? isDark ? 'bg-purple-900/40 border-purple-500' : 'bg-indigo-50 border-indigo-500'
                        : isDark ? 'bg-[#14102a] border-purple-900/30 hover:border-purple-500/50' : 'bg-white border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-black text-purple-400 mb-1">
                      <span>#{tpl.number} • {tpl.badge}</span>
                      <span className="text-slate-400">{tpl.category}</span>
                    </div>
                    <div className={`text-xs font-black line-clamp-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{tpl.title}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Balanced Side-by-Side Workspace: LEFT (7 Cols) = Composer & Controls | RIGHT (5 Cols) = Live Telegram Preview + Send + Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* LEFT COLUMN (7 Cols): Compact All-In-One Message & Image Composer */}
        <div className={`lg:col-span-7 rounded-3xl border p-5 flex flex-col justify-between space-y-4 ${
          isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className="space-y-3.5">
            {/* Title + Save Template Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-purple-600 text-white shrink-0">
                  #{templates.find(t => t.id === selectedId)?.number || 1}
                </span>
                <input
                  type="text"
                  value={editorTitle}
                  onChange={(e) => setEditorTitle(e.target.value)}
                  placeholder="Template Title..."
                  className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-black border focus:outline-none ${
                    isDark
                      ? 'bg-[#161230] border-purple-800/40 text-white focus:border-purple-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={handleSaveCurrentTemplate}
                disabled={savingTemplate}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Check size={13} />
                <span>{savingTemplate ? 'Saving...' : 'Save Template'}</span>
              </button>
            </div>

            {/* Compact Single-Card Emoji Bar + HTML Formatting Toolbar */}
            <div className={`p-2.5 rounded-2xl border space-y-2 ${
              isDark ? 'bg-[#15102c] border-purple-800/30' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-[10.5px] font-black flex items-center gap-1 ${isDark ? "text-purple-300" : "text-purple-800"}`}>
                  <Sparkles size={12} className="text-amber-400" />
                  <span>ক্লিক করলেই অ্যানিমেটেড ইমোজি যুক্ত হবে:</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<b>', '</b>')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black border cursor-pointer ${
                      isDark ? 'bg-purple-950/60 border-purple-700/40 text-purple-200 hover:bg-purple-900' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    <b>B</b> Bold
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<blockquote>', '</blockquote>')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                      isDark ? 'bg-purple-950/60 border-purple-700/40 text-purple-200 hover:bg-purple-900' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    ❝ Box
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<code>', '</code>')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border cursor-pointer ${
                      isDark ? 'bg-purple-950/60 border-purple-700/40 text-purple-200 hover:bg-purple-900' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    &lt;/&gt; Code
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWrapTag('<i>', '</i>')}
                    className={`px-2 py-0.5 rounded-md text-[10px] italic font-bold border cursor-pointer ${
                      isDark ? 'bg-purple-950/60 border-purple-700/40 text-purple-200 hover:bg-purple-900' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    I Italic
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {ANIMATED_EMOJI_PALETTE.map((item) => (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => handleInsertEmoji(item.char)}
                    title={`Insert Animated ${item.label} (${item.char})`}
                    className={`w-7 h-7 rounded-lg text-sm border transition-all hover:scale-110 active:scale-95 cursor-pointer flex items-center justify-center ${
                      isDark
                        ? 'bg-[#1d173b] border-purple-700/30 hover:border-purple-400'
                        : 'bg-white border-slate-200 hover:border-indigo-400 shadow-2xs'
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
              className={`w-full p-3.5 rounded-2xl text-xs font-semibold leading-relaxed border focus:outline-none font-mono ${
                isDark
                  ? 'bg-[#14102a] border-purple-800/40 text-slate-100 focus:border-purple-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
              }`}
            />

            {/* Dual Image Attachment Section: Image URL Link OR Direct Image File Upload */}
            <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isDark ? 'bg-[#14102a] border-purple-900/30' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-purple-500 flex items-center gap-1.5">
                  <Sparkles size={13} /> ব্রডকাস্ট ছবি / ব্যানার (Image Link অথবা Upload)
                </div>

                <div className={`flex items-center gap-1 p-0.5 rounded-xl border ${
                  isDark ? 'bg-[#0b091a] border-purple-800/40' : 'bg-white border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setImageMode('url')}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all cursor-pointer ${
                      imageMode === 'url'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    🔗 ১. Image Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode('upload')}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all cursor-pointer ${
                      imageMode === 'upload'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    📤 ২. Image Upload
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
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border focus:outline-none ${
                      isDark
                        ? 'bg-[#0b091a] border-purple-700/50 text-white placeholder-slate-500 focus:border-purple-500'
                        : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                    }`}
                  />
                  {broadcastImageUrl && (
                    <button
                      type="button"
                      onClick={() => setBroadcastImageUrl('')}
                      className="px-2.5 py-2 rounded-xl text-xs font-black bg-rose-500/20 text-rose-500 border border-rose-500/30 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <label className={`flex-1 px-3 py-2 rounded-xl border-2 border-dashed text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    isDark
                      ? 'bg-[#0b091a] border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
                      : 'bg-white border-emerald-400 text-emerald-700 hover:bg-emerald-50'
                  }`}>
                    <ArrowDownToLine size={14} />
                    <span className="truncate">{uploadedFileName ? `সিলেক্টেড: ${uploadedFileName}` : 'কম্পিউটার বা গ্যালারি থেকে ছবি আপলোড করুন'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileUpload}
                      className="hidden"
                    />
                  </label>
                  {broadcastImageBase64 && (
                    <button
                      type="button"
                      onClick={() => { setBroadcastImageBase64(''); setUploadedFileName(''); }}
                      className="px-3 py-2 rounded-xl text-xs font-black bg-rose-500/20 text-rose-500 border border-rose-500/30 cursor-pointer shrink-0"
                    >
                      ✕ সরান
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Target Audience & Buttons Configuration (Compact 2-Column Grid) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Target Audience */}
              <div className={`p-3.5 rounded-2xl border space-y-2 ${
                isDark ? 'bg-[#14102a] border-purple-900/30' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="text-[11px] font-black uppercase tracking-wider text-purple-500 flex items-center gap-1.5">
                  <Users size={13} /> কাদের পাঠাবেন (Target Audience)
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'all'}
                      onChange={() => setTarget('all')}
                      className="accent-purple-600"
                    />
                    <span>সকল ইউজার ({totalUsersCount} Users)</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'with_balance'}
                      onChange={() => setTarget('with_balance')}
                      className="accent-purple-600"
                    />
                    <span>ব্যালেন্স থাকা ইউজার ({withBalanceUsersCount} Users)</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="bc_target"
                      checked={target === 'single'}
                      onChange={() => setTarget('single')}
                      className="accent-purple-600"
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
                    className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                      isDark ? 'bg-[#0b091a] border-purple-700/50 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                )}
              </div>

              {/* Inline Buttons & Channel Options */}
              <div className={`p-3.5 rounded-2xl border space-y-2 ${
                isDark ? 'bg-[#14102a] border-purple-900/30' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="text-[11px] font-black uppercase tracking-wider text-purple-500 flex items-center gap-1.5">
                  <Zap size={13} /> মেসেজের নিচের বাটন (Inline Buttons)
                </div>

                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeWebAppButton}
                    onChange={(e) => setIncludeWebAppButton(e.target.checked)}
                    className="accent-purple-600 w-3.5 h-3.5 rounded"
                  />
                  <span>&ldquo;🚀 Trust Pay ওপেন করুন&rdquo; বাটন</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePayoutButton}
                    onChange={(e) => setIncludePayoutButton(e.target.checked)}
                    className="accent-purple-600 w-3.5 h-3.5 rounded"
                  />
                  <span>&ldquo;📢 পেআউট চ্যানেল&rdquo; বাটন</span>
                </label>

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <input
                    type="text"
                    value={customButtonText}
                    onChange={(e) => setCustomButtonText(e.target.value)}
                    placeholder="কাস্টম বাটন নাম"
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                      isDark ? 'bg-[#0b091a] border-purple-800/40 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  <input
                    type="url"
                    value={customButtonUrl}
                    onChange={(e) => setCustomButtonUrl(e.target.value)}
                    placeholder="https://t.me/..."
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                      isDark ? 'bg-[#0b091a] border-purple-800/40 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 Cols): Sticky Live Telegram Preview + Send Action + Compact Delivery History */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
          
          {/* Live Telegram Bot Phone-Style Preview + Instant Broadcast Button */}
          <div className={`rounded-3xl border p-5 space-y-4 ${
            isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
          }`}>
            <div className="p-4 rounded-2xl bg-[#0e1621] border border-sky-500/30 text-white space-y-3 shadow-inner">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-black text-sky-400">
                    📱 Live Telegram Bot Preview
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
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
              <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                isDark ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200' : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                  <div>
                    <div className={`text-xs font-black ${isDark ? 'text-white' : 'text-emerald-950'}`}>{broadcastResult.message}</div>
                    <div className="text-[10.5px] text-emerald-500 font-bold mt-0.5">
                      Targeted: <b>{broadcastResult.totalTargeted}</b> • Delivered: <b>{broadcastResult.sentCount}</b> • Unreachable: <b>{broadcastResult.failedCount}</b>
                      {broadcastResult.payoutChannelSent ? ' • Channel ✅' : ''}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Main Send Broadcast Button */}
            <button
              type="button"
              onClick={handleSendBroadcast}
              disabled={sending}
              className="w-full py-3.5 px-5 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider bg-gradient-to-r from-purple-600 via-indigo-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 text-white shadow-xl shadow-purple-600/30 flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer disabled:opacity-50"
            >
              {sending ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Broadcasting Animated Message...</span>
                </>
              ) : (
                <>
                  <Send size={16} />
                  <span>
                    {target === 'single'
                      ? `Send Test Message to User (${targetUserId || '...'})`
                      : target === 'with_balance'
                        ? `Broadcast to ${withBalanceUsersCount} Users With Balance`
                        : `Broadcast Animated Message to All ${totalUsersCount} Users`}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Compact Recent Broadcast Delivery Logs (Right below Preview so both columns align nicely!) */}
          <div className={`rounded-3xl border p-5 flex-1 ${
            isDark ? 'bg-[#0f0c22] border-purple-900/30 shadow-xl' : 'bg-white border-slate-200 shadow-md'
          }`}>
            <h3 className={`font-black text-xs uppercase tracking-wider mb-2.5 flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Clock size={14} className="text-purple-400" />
              <span>Recent Broadcast Delivery Logs</span>
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">No broadcasts sent in this session yet.</p>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1 custom-scrollbar">
                {logs.map((item) => (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      isDark ? 'bg-[#14102a] border-purple-900/30' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`font-black truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>{item.templateTitle}</div>
                      <div className="text-[10.5px] text-slate-400">
                        Target: <span className="text-purple-500 font-bold uppercase">{item.target}</span> • Delivered: <b className="text-emerald-500">{item.sentCount}</b>/{item.totalTargeted}
                        {item.payoutChannelSent ? ' • Channel ✅' : ''}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap shrink-0">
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

// =========================================================================
// EXECUTIVE ADMIN LOGIN SCREEN (LUXURY LIGHT MODE + FULL-PAGE FLOATING CRYPTO GALAXY)
// =========================================================================
function AdminLoginScreen({ onLoginSuccess }) {
  // Authentication Stages: 'credentials' -> '2fa'
  const [step, setStep] = useState('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tempToken, setTempToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState('');

  // STEP 1: Email & Password Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResendMsg('');
    if (!email.trim() || !password) {
      setError('Please enter both Admin Email and Password.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid credentials. Access denied.');
      } else if (data.require2FA) {
        setTempToken(data.tempToken);
        setStep('2fa');
        setOtpCode('');
        setError('');
      } else if (data.token) {
        localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
        localStorage.setItem(ADMIN_EMAIL_KEY, data.email || email.trim());
        localStorage.setItem(ADMIN_ROLE_KEY, data.role || 'master');
        onLoginSuccess(data.token, data.role || 'master');
      }
    } catch (err) {
      setError('Failed to connect to security server. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Telegram 2FA OTP Submission
  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setError('');
    setResendMsg('');
    const cleanOtp = otpCode.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/verify-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tempToken,
          otpCode: cleanOtp
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token) {
        setError(data.error || 'Invalid or expired code! Please retry.');
      } else {
        localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
        localStorage.setItem(ADMIN_EMAIL_KEY, data.email || email.trim());
        localStorage.setItem(ADMIN_ROLE_KEY, data.role || 'master');
        onLoginSuccess(data.token, data.role || 'master');
      }
    } catch (err) {
      setError('Verification failed. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  // Resend 2FA Telegram Code
  const handleResendOtp = async () => {
    if (!tempToken || resendLoading) return;
    setError('');
    setResendMsg('');
    setResendLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/resend-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tempToken })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Could not resend verification code.');
      } else {
        setResendMsg('New 6-digit verification code dispatched to Telegram.');
      }
    } catch (err) {
      setError('Failed to resend code.');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans select-none">
      <style>{`
        @keyframes tpOrbitFloat1 {
          0%, 100% { transform: translateY(0px) translateX(0px) rotate(0deg); }
          25% { transform: translateY(-16px) translateX(8px) rotate(4deg); }
          50% { transform: translateY(-28px) translateX(-4px) rotate(8deg); }
          75% { transform: translateY(-12px) translateX(-10px) rotate(3deg); }
        }
        @keyframes tpOrbitFloat2 {
          0%, 100% { transform: translateY(0px) translateX(0px) rotate(0deg); }
          25% { transform: translateY(-12px) translateX(-10px) rotate(-5deg); }
          50% { transform: translateY(-26px) translateX(6px) rotate(-10deg); }
          75% { transform: translateY(-18px) translateX(12px) rotate(-4deg); }
        }
        @keyframes tpOrbitFloat3 {
          0%, 100% { transform: translateY(0px) translateX(0px) rotate(0deg); }
          33% { transform: translateY(-22px) translateX(12px) rotate(6deg); }
          66% { transform: translateY(-10px) translateX(-8px) rotate(-6deg); }
        }
        @keyframes tpOrbitFloat4 {
          0%, 100% { transform: translateY(0px) translateX(0px) rotate(0deg); }
          33% { transform: translateY(-18px) translateX(-14px) rotate(-8deg); }
          66% { transform: translateY(-30px) translateX(8px) rotate(6deg); }
        }
        @keyframes tpDriftSlow {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(12deg); }
        }
        @keyframes tpDriftFast {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-16px) rotate(-14deg); }
        }
        @keyframes tpGlowPulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 0.65; transform: scale(1.08); }
        }
      `}</style>

      {/* Subtle Luxury Dot Mesh Background Texture */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-50"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1.25px, transparent 1.25px)',
          backgroundSize: '24px 24px'
        }}
      />

      {/* Soft Ambient Pastel Glows across Canvas */}
      <div 
        style={{ animation: 'tpGlowPulse 10s ease-in-out infinite' }}
        className="absolute -top-32 -left-32 w-[550px] h-[550px] bg-gradient-to-br from-indigo-200/40 via-sky-200/35 to-transparent rounded-full blur-3xl pointer-events-none" 
      />
      <div 
        style={{ animation: 'tpGlowPulse 12s ease-in-out infinite 3s' }}
        className="absolute -bottom-32 -right-32 w-[550px] h-[550px] bg-gradient-to-tl from-purple-200/40 via-pink-200/30 to-transparent rounded-full blur-3xl pointer-events-none" 
      />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-indigo-50/50 rounded-full blur-3xl pointer-events-none" />

      {/* ============================================================== */}
      {/* FULL-PAGE FLOATING CRYPTO LOGOS / 3D COINS GALAXY              */}
      {/* (No rectangular cards - pure glossy animated crypto emblems)    */}
      {/* ============================================================== */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">

        {/* 1. BITCOIN (BTC) COIN - Top Left Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat1 9s ease-in-out infinite' }}
          className="absolute top-10 sm:top-14 left-4 sm:left-12 lg:left-24 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="Bitcoin (BTC)"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#e67e00] via-[#f7931a] to-[#ffaa33] p-0.5 shadow-[0_12px_28px_rgba(247,147,26,0.32)] border-2 border-amber-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#ffaa33] to-[#e67e00] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 32 32" className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-md" fill="currentColor">
                <path d="M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783-1.728-.431-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.705 2.828 1.728.431.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.537c-.535 2.146-4.148.986-5.318.695l.949-3.805c1.17.292 4.929.872 4.369 3.11zm.535-5.567c-.488 1.954-3.495.962-4.47.719l.86-3.45c.975.243 4.118.697 3.61 2.731z"/>
              </svg>
            </div>
            {/* Glowing brand aura */}
            <div className="absolute inset-0 rounded-full bg-amber-400/35 blur-xl -z-10 group-hover:bg-amber-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 2. TON (The Open Network) COIN - Top Right Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat2 10s ease-in-out infinite 0.5s' }}
          className="absolute top-12 sm:top-16 right-4 sm:right-12 lg:right-28 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="TON (The Open Network)"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#0077c2] via-[#0088cc] to-[#00aaff] p-0.5 shadow-[0_12px_28px_rgba(0,152,234,0.32)] border-2 border-sky-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#00aaff] to-[#0077c2] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-md" fill="none">
                <path d="M12 4.5L18.5 8.8L12 20.2L5.5 8.8L12 4.5Z" fill="white" fillOpacity="0.25"/>
                <path d="M12 4.5L18.5 8.8L12 11L5.5 8.8L12 4.5Z" fill="white" fillOpacity="0.6"/>
                <path d="M5.5 8.8L12 11V20.2L5.5 8.8Z" fill="white" fillOpacity="0.9"/>
                <path d="M18.5 8.8L12 11V20.2L18.5 8.8Z" fill="white"/>
              </svg>
            </div>
            <div className="absolute inset-0 rounded-full bg-sky-400/35 blur-xl -z-10 group-hover:bg-sky-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 3. TETHER (USDT) COIN - Middle Right Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat3 8.5s ease-in-out infinite 1.2s' }}
          className="absolute top-[45%] right-3 sm:right-8 lg:right-20 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="Tether (USDT)"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#1d8363] via-[#26a17b] to-[#2bd9a4] p-0.5 shadow-[0_12px_28px_rgba(38,161,123,0.32)] border-2 border-emerald-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#26a17b] to-[#1d8363] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-md" fill="none">
                <path d="M13.2 12.35c-.07.01-.73.07-1.2.07s-1.13-.06-1.2-.07c-2.42-.12-4.22-.57-4.22-1.12s1.8-1 4.22-1.12v1.73c.36.03.77.04 1.2.04s.84-.01 1.2-.04V10.1c2.42.12 4.22.57 4.22 1.12s-1.8 1-4.22 1.13zm0-2.42V8.58h3.38V6.5H7.42v2.08H10.8v1.35C7.94 10.07 5.8 10.68 5.8 11.4s2.14 1.33 5 1.47v4.63h2.4v-4.63c2.86-.14 5-.75 5-1.47s-2.14-1.33-5-1.47z" fill="white"/>
              </svg>
            </div>
            <div className="absolute inset-0 rounded-full bg-emerald-400/35 blur-xl -z-10 group-hover:bg-emerald-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 4. ETHEREUM (ETH) COIN - Middle Left Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat4 11s ease-in-out infinite 1.8s' }}
          className="absolute top-[48%] left-3 sm:left-8 lg:left-20 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="Ethereum (ETH)"
        >
          <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-full bg-gradient-to-tr from-[#4338ca] via-[#6366f1] to-[#818cf8] p-0.5 shadow-[0_12px_28px_rgba(99,102,241,0.3)] border-2 border-indigo-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#6366f1] to-[#4338ca] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 24 24" className="w-7 h-7 sm:w-8 sm:h-8 text-white drop-shadow-md" fill="none">
                <path d="M12 3.5L6.5 12.8L12 15.3L17.5 12.8L12 3.5Z" fill="white" fillOpacity="0.85"/>
                <path d="M12 3.5V15.3L17.5 12.8L12 3.5Z" fill="white"/>
                <path d="M12 16.5L6.5 14L12 21.5L17.5 14L12 16.5Z" fill="white" fillOpacity="0.85"/>
                <path d="M12 16.5V21.5L17.5 14L12 16.5Z" fill="white"/>
              </svg>
            </div>
            <div className="absolute inset-0 rounded-full bg-indigo-400/35 blur-xl -z-10 group-hover:bg-indigo-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 5. GRAM TOKEN COIN - Bottom Left Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat1 8.5s ease-in-out infinite 2.2s' }}
          className="absolute bottom-10 sm:bottom-14 left-6 sm:left-14 lg:left-28 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="GRAM (PoW Token)"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#6d28d9] via-[#8b5cf6] to-[#a855f7] p-0.5 shadow-[0_12px_28px_rgba(139,92,246,0.32)] border-2 border-purple-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#8b5cf6] to-[#6d28d9] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-md" fill="none">
                <path d="M6 10L12 5L18 10L12 20L6 10Z" fill="white" fillOpacity="0.3"/>
                <path d="M12 5L18 10L12 13L6 10L12 5Z" fill="white" fillOpacity="0.8"/>
                <path d="M6 10L12 13V20L6 10Z" fill="white" fillOpacity="0.95"/>
                <path d="M18 10L12 13V20L18 10Z" fill="white"/>
              </svg>
            </div>
            <div className="absolute inset-0 rounded-full bg-purple-400/35 blur-xl -z-10 group-hover:bg-purple-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 6. SOLANA (SOL) COIN - Bottom Right Floating */}
        <div 
          style={{ animation: 'tpOrbitFloat2 9.5s ease-in-out infinite 1.5s' }}
          className="absolute bottom-12 sm:bottom-16 right-6 sm:right-14 lg:right-28 pointer-events-auto group cursor-pointer transition-transform duration-300 hover:scale-115"
          title="Solana (SOL)"
        >
          <div className="w-13 h-13 sm:w-15 sm:h-15 rounded-full bg-gradient-to-tr from-[#9945ff] via-[#14f195] to-[#00c2ff] p-0.5 shadow-[0_12px_28px_rgba(20,241,149,0.3)] border-2 border-teal-200/90 flex items-center justify-center relative">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#1e1b4b] to-[#0f172a] flex items-center justify-center shadow-inner">
              <svg viewBox="0 0 24 24" className="w-7 h-7 sm:w-8 sm:h-8" fill="none">
                <path d="M4.5 17.5H16.8L19.5 15H7.2L4.5 17.5Z" fill="#14f195"/>
                <path d="M7.2 13.5H19.5L16.8 11H4.5L7.2 13.5Z" fill="#00c2ff"/>
                <path d="M4.5 9.5H16.8L19.5 7H7.2L4.5 9.5Z" fill="#9945ff"/>
              </svg>
            </div>
            <div className="absolute inset-0 rounded-full bg-teal-400/35 blur-xl -z-10 group-hover:bg-teal-400/60 transition-all pointer-events-none" />
          </div>
        </div>

        {/* 7. BNB (Binance) - Distant Floating Micro-Coin */}
        <div 
          style={{ animation: 'tpDriftSlow 12s ease-in-out infinite 3s' }}
          className="hidden lg:block absolute top-[22%] left-[24%] pointer-events-auto group cursor-pointer transition-transform hover:scale-125"
          title="BNB Smart Chain"
        >
          <div className="w-10 h-10 rounded-full bg-[#f3ba2f] p-0.5 shadow-md border border-amber-200 flex items-center justify-center opacity-85">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-slate-900" fill="currentColor">
              <path d="M12 2L8.5 5.5L12 9L15.5 5.5L12 2ZM5.5 8.5L2 12L5.5 15.5L9 12L5.5 8.5ZM18.5 8.5L15 12L18.5 15.5L22 12L18.5 8.5ZM12 15L8.5 18.5L12 22L15.5 18.5L12 15ZM12 10.5L10.5 12L12 13.5L13.5 12L12 10.5Z"/>
            </svg>
          </div>
        </div>

        {/* 8. TRON (TRX) - Distant Floating Micro-Coin */}
        <div 
          style={{ animation: 'tpDriftFast 10s ease-in-out infinite 2s' }}
          className="hidden lg:block absolute bottom-[26%] right-[22%] pointer-events-auto group cursor-pointer transition-transform hover:scale-125"
          title="TRON (TRX)"
        >
          <div className="w-10 h-10 rounded-full bg-[#ef0027] p-0.5 shadow-md border border-rose-200 flex items-center justify-center opacity-85">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
              <path d="M2.5 4.5L21.5 8L15 20.5L2.5 4.5ZM18.5 8.5L5.5 6L14 17.5L18.5 8.5Z"/>
            </svg>
          </div>
        </div>

      </div>

      {/* ============================================================== */}
      {/* MAIN CLEAN LUXURY LIGHT LOGIN CARD (Unobstructed in Center)    */}
      {/* ============================================================== */}
      <div className="relative w-full max-w-md mx-auto z-20">
        <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/90 rounded-3xl p-7 sm:p-9 shadow-[0_25px_70px_-15px_rgba(99,102,241,0.16),0_10px_25px_-5px_rgba(0,0,0,0.04)]">
          
          {/* Brand Header & Official Logo */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="relative mb-3.5 group">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-b from-white to-slate-50 border border-slate-200/80 shadow-[0_10px_25px_rgba(0,0,0,0.06)] flex items-center justify-center p-2.5 transition-transform duration-300 group-hover:scale-105">
                <img
                  src={brandLogo}
                  alt="Trust Pay Logo"
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center shadow-md">
                <ShieldCheck size={13} className="text-white" />
              </span>
            </div>

            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Trust Pay</h1>
              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white tracking-widest uppercase shadow-sm">
                {step === 'credentials' ? 'ADMIN LOGIN' : '2FA SECURITY'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              {step === 'credentials'
                ? 'Protected Treasury & System Management'
                : 'Two-Factor Telegram Security Authorization'}
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200/70 text-[11px] font-bold text-indigo-700 shadow-2xs">
              <Lock size={12} className="text-indigo-600" />
              <span>
                {step === 'credentials'
                  ? 'Authorized Whitelisted Access Only'
                  : 'Telegram 2-Step OTP Protocol Active'}
              </span>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2.5 shadow-xs">
              <AlertTriangle size={16} className="text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Resend 2FA Message */}
          {resendMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 shadow-xs">
              <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
              <span>{resendMsg}</span>
            </div>
          )}

          {/* STEP 1: EMAIL & PASSWORD */}
          {step === 'credentials' && (
            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1.5">
                  Admin Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter Admin Email..."
                  className="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 transition-all shadow-2xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer transition-colors"
                  >
                    {showPass ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Password..."
                  className="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 transition-all shadow-2xs"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 mt-2 rounded-xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <Lock size={15} />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: TELEGRAM 2FA OTP */}
          {step === '2fa' && (
            <form onSubmit={handleVerify2FA} className="space-y-4 text-left">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1.5 text-center">
                  6-Digit Security Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  autoFocus
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full py-4 px-4 rounded-xl text-2xl sm:text-3xl font-black font-mono tracking-[0.4em] text-center text-slate-900 bg-slate-50 border border-slate-200 placeholder-slate-300 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 transition-all shadow-inner"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.trim().length < 6}
                className="w-full py-3.5 px-4 mt-2 rounded-xl font-black text-xs uppercase tracking-wider bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Verifying Code...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    <span>Verify Code & Enter</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => { setStep('credentials'); setError(''); setResendMsg(''); }}
                  className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendLoading}
                  className="text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer transition-colors flex items-center gap-1 disabled:opacity-50"
                >
                  {resendLoading ? <RefreshCw size={12} className="animate-spin" /> : null}
                  <span>Resend Code</span>
                </button>
              </div>
            </form>
          )}

          {/* Card Security Footer */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
            <span className="flex items-center gap-1.5 text-slate-600">
              <Shield size={13} className="text-emerald-500" /> Telegram 2FA Protected
            </span>
            <span className="text-slate-400">Trust Pay Security</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  // Capture Server 3 Verified 2FA-Only 2-Hour Session Token (search, hash, or native APK/Desktop bridge) -> ZERO Email/Password Screen!
  const urlS3Params = (() => {
    try {
      const searchStr = window.location.search || (window.location.hash.includes('?') ? window.location.hash.slice(window.location.hash.indexOf('?')) : '');
      const sp = new URLSearchParams(searchStr);
      const nativeTok = window.__TP_NATIVE_SESSION?.token || '';
      const tok = String(sp.get('s3token') || nativeTok || '').trim();
      const isNativeHost = window.location.protocol === 'file:' || window.location.hostname === 'appassets.androidplatform.net' || Boolean(window.TrustPayAndroid);
      const mob = sp.get('mobile') === '1' || Boolean(window.TrustPayAndroid) || isNativeHost;
      if (tok) {
        localStorage.setItem(ADMIN_TOKEN_KEY, tok);
        localStorage.setItem(ADMIN_ROLE_KEY, 'master');
        if (mob) localStorage.setItem('tp_s3_linked_mobile', '1');
        window.__tpVaultUnlock = { token: tok, expiresAt: Date.now() + 2 * 60 * 60 * 1000 };
      }
      return { tok, isLinkedMobile: mob || localStorage.getItem('tp_s3_linked_mobile') === '1' };
    } catch (_) {
      return { tok: '', isLinkedMobile: false };
    }
  })();

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('trustpay_admin_theme') || 'light';
  });
  const [isCreateTrxOpen, setIsCreateTrxOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => urlS3Params.isLinkedMobile ? false : isMobileDevice());
  const [adminToken, setAdminToken] = useState(() => urlS3Params.tok || localStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [adminRole, setAdminRole] = useState(() => localStorage.getItem(ADMIN_ROLE_KEY) || 'master');
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    localStorage.setItem('trustpay_admin_theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const checkMobile = () => {
      if (!urlS3Params.isLinkedMobile && isMobileDevice()) setIsMobile(true);
    };
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const handleUnauth = () => {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      setAdminToken('');
    };
    window.addEventListener('trustpay-admin-unauth', handleUnauth);
    return () => window.removeEventListener('trustpay-admin-unauth', handleUnauth);
  }, []);

  useEffect(() => {
    let active = true;
    const verifyExistingSession = async () => {
      if (!urlS3Params.isLinkedMobile && isMobileDevice()) {
        if (active) setAuthChecking(false);
        return;
      }
      const savedToken = urlS3Params.tok || localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!savedToken) {
        if (active) {
          setAdminToken('');
          setAuthChecking(false);
        }
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/api/admin/session`, {
          headers: { Authorization: `Bearer ${savedToken}` }
        });
        if (!res.ok) {
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          localStorage.removeItem(ADMIN_ROLE_KEY);
          if (active) setAdminToken('');
        } else {
          const sess = await res.json().catch(() => ({}));
          const nextRole = sess?.role === 'ops' ? 'ops' : 'master';
          localStorage.setItem(ADMIN_ROLE_KEY, nextRole);
          if (active) {
            setAdminRole(nextRole);
            setAdminToken(savedToken);
          }
        }
      } catch (e) {
        // Keep token on transient network glitch, backend still validates every request
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    verifyExistingSession();
    return () => { active = false; };
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogout = () => {
    try {
      fetch(`${API_BASE}/api/admin/vault-armor/lock`, {
        method: 'POST',
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      }).catch(() => {});
    } catch (_) {}
    window.__tpVaultUnlock = null;
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_EMAIL_KEY);
    localStorage.removeItem(ADMIN_ROLE_KEY);
    setAdminRole('master');
    setAdminToken('');
  };

  // 1. Strict Mobile Block (Desktop-Only Admin Panel)
  if (isMobile) {
    return <MobileBlockedScreen />;
  }

  // 2. Initial Auth Verification Spinner
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#070510] text-slate-200 flex flex-col items-center justify-center gap-3">
        <RefreshCw size={28} className="animate-spin text-purple-400" />
        <p className="text-xs font-bold text-slate-400 tracking-wider uppercase">Verifying Admin Security Session...</p>
      </div>
    );
  }

  // 3. Require Admin Login (Database-backed Gmail & Password)
  if (!adminToken) {
    return <AdminLoginScreen onLoginSuccess={(token, role) => {
      const nextRole = role === 'ops' ? 'ops' : 'master';
      setAdminRole(nextRole);
      setAdminToken(token);
    }} />;
  }

  const isMaster = adminRole !== 'ops';

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <TonConnectUIProvider manifestUrl={`${API_BASE}/tonconnect-manifest.json`}>
        <Router>
          <Layout
            onOpenCreateTrx={() => setIsCreateTrxOpen(true)}
            onLogout={handleLogout}
            adminRole={adminRole}
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/bot-wallet" element={isMaster ? <BotWallet /> : <Dashboard />} />
              <Route path="/usdt-vault" element={isMaster ? <UsdtBep20VaultPanel useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/api-management" element={isMaster ? <ApiPayoutManager useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/vault-security" element={isMaster ? <SecretVaultControlPanel useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/system-api" element={isMaster ? <SystemAndApiHub useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/community" element={isMaster ? <AiCommunityHub useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/treasury-deposit" element={isMaster ? <TreasuryDepositPage useBotDataHook={useBotData} useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/deposit" element={isMaster ? <TreasuryDepositPage useBotDataHook={useBotData} useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/buys" element={isMaster ? <BuyOrders /> : <Dashboard />} />
              <Route path="/sells" element={<SellOrders />} />
              <Route path="/withdraw" element={isMaster ? <FiatWithdrawals /> : <Dashboard />} />
              <Route path="/withdrawals" element={isMaster ? <FiatWithdrawals /> : <Dashboard />} />
              <Route path="/users" element={<UsersManagement />} />
              <Route path="/giveaway" element={<Dashboard />} />
              <Route path="/tasks" element={isMaster ? <TasksAdsManager useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/broadcast" element={isMaster ? <BroadcastCenter /> : <Dashboard />} />
              <Route path="/bot-settings" element={isMaster ? <BotSettings /> : <Dashboard />} />
              <Route path="/fraud" element={isMaster ? <FraudLogs /> : <Dashboard />} />
              <Route path="/mock-tool" element={isMaster ? <MockTrxTool /> : <Dashboard />} />
              <Route path="/transactions" element={<FinancialHistoryHub useOrdersDataHook={useOrdersData} useBotDataHook={useBotData} useThemeHook={useTheme} apiBase={API_BASE} />} />
              <Route path="/profit" element={isMaster ? <DailyProfitLedger useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/ledger" element={isMaster ? <DailyProfitLedger useThemeHook={useTheme} apiBase={API_BASE} /> : <Dashboard />} />
              <Route path="/history" element={<FinancialHistoryHub useOrdersDataHook={useOrdersData} useBotDataHook={useBotData} useThemeHook={useTheme} apiBase={API_BASE} />} />
              <Route path="/revenue" element={<FinancialHistoryHub useOrdersDataHook={useOrdersData} useBotDataHook={useBotData} useThemeHook={useTheme} apiBase={API_BASE} />} />
              <Route path="*" element={<Dashboard />} />
            </Routes>
          </Layout>
          {isMaster && <CreateTrxModal isOpen={isCreateTrxOpen} onClose={() => setIsCreateTrxOpen(false)} />}
        </Router>
      </TonConnectUIProvider>
    </ThemeContext.Provider>
  );
}

// =========================================================================
// 8. ADMIN GIVEAWAY MANAGEMENT & WINNER SELECTION
// =========================================================================
function GiveawayManager() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState('participants'); // 'participants' | 'winners'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedWinners, setSelectedWinners] = useState({});
  const [allowEarly, setAllowEarly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ type: '', text: '' });
  const [nowMs, setNowMs] = useState(Date.now());
  const [customDays, setCustomDays] = useState('30');

  const fetchGiveawayAdmin = async (isManual = false) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/giveaway?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
      const json = await res.json();
      if (json && json.success) {
        setData(json);
        if (json.serverNow) setNowMs(json.serverNow);
        if (Array.isArray(json.campaign?.winners) && json.campaign.winners.length > 0) {
          const prefill = {};
          json.campaign.winners.forEach(w => {
            prefill[w.rank] = String(w.userId);
          });
          setSelectedWinners(prefill);
        }
      }
    } catch (e) {
      setToast({ type: 'error', text: e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGiveawayAdmin();
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const campaign = data?.campaign || {};
  const participants = Array.isArray(data?.participants) ? data.participants : [];
  const totalHeldBdt = Number(data?.totalHeldBdt || 0);
  const remainingMs = Math.max(0, Number(campaign.endTime || 0) - nowMs);
  const isTimeEnded = nowMs >= Number(campaign.endTime || 0);

  const dDays = Math.floor(remainingMs / 86400000);
  const dHours = Math.floor((remainingMs % 86400000) / 3600000);
  const dMins = Math.floor((remainingMs % 3600000) / 60000);
  const dSecs = Math.floor((remainingMs % 60000) / 1000);

  const rankSlots = [
    { rank: 1, label: '1st Prize Winner', prize: '৳50,000' },
    { rank: 2, label: '2nd Prize Winner', prize: '৳15,000' },
    { rank: 3, label: '3rd Prize Winner', prize: '৳2,000' },
    { rank: 4, label: '4th Place', prize: '৳20' },
    { rank: 5, label: '5th Place', prize: '৳20' },
    { rank: 6, label: '6th Place', prize: '৳20' },
    { rank: 7, label: '7th Place', prize: '৳20' },
    { rank: 8, label: '8th Place', prize: '৳20' },
    { rank: 9, label: '9th Place', prize: '৳20' },
    { rank: 10, label: '10th Place', prize: '৳20' }
  ];

  const handleFinalize = async () => {
    setToast({ type: '', text: '' });
    const requiredCount = Math.min(10, participants.length);
    const winnersPayload = [];
    for (let r = 1; r <= requiredCount; r++) {
      const uid = selectedWinners[r];
      if (!uid) {
        setToast({ type: 'error', text: `Rank #${r} এর জন্য একজন Winner সিলেক্ট করুন।` });
        return;
      }
      winnersPayload.push({ rank: r, userId: uid });
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/giveaway/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ winners: winnersPayload, allowEarlyFinalize: allowEarly })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to finalize');
      setToast({ type: 'success', text: json.message || 'Winners finalized & holds released!' });
      await fetchGiveawayAdmin();
    } catch (e) {
      setToast({ type: 'error', text: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfigAction = async (actionPayload) => {
    setToast({ type: '', text: '' });
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/giveaway/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(actionPayload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Config update failed');
      setToast({ type: 'success', text: 'Giveaway campaign updated cleanly!' });
      setSelectedWinners({});
      await fetchGiveawayAdmin();
    } catch (e) {
      setToast({ type: 'error', text: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredParticipants = participants.filter(p => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.userId || '').includes(q) ||
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.username || '').toLowerCase().includes(q) ||
      String(p.mbsId || '').toLowerCase().includes(q)
    );
  });

  const usedIds = new Set(Object.values(selectedWinners).filter(Boolean));

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-black flex items-center gap-2.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <Trophy className="text-amber-500" size={26} />
            <span>Giveaway Manager & Participants</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ১ম ৳৫০,০০০ • ২য় ৳১৫,০০০ • ৩য় ৳২,০০০ • ৪র্থ–১০ম ৳২০ • ড্র সমাপ্তি পর্যন্ত ৳২০ হোল্ড পুল
          </p>
        </div>
        <button
          onClick={() => fetchGiveawayAdmin(true)}
          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md transition-all active:scale-95"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {toast.text && (
        <div className={`p-3.5 rounded-xl border text-xs font-bold ${
          toast.type === 'error'
            ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
        }`}>
          {toast.text}
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
          <p className="text-[11px] font-bold text-slate-400 uppercase">মোট অংশগ্রহণকারী</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-2xl font-black text-indigo-400">{participants.length}</p>
            <span className="text-xs font-bold text-slate-400">জন ইউজার</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">সব শর্ত পূরণ করে জয়েন করেছেন</p>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
          <p className="text-[11px] font-bold text-slate-400 uppercase">লকড ৳২০ হোল্ড পুল</p>
          <p className="text-2xl font-black text-amber-400 mt-1">৳{totalHeldBdt.toFixed(2)}</p>
          <p className="text-[11px] text-slate-400 mt-1">{campaign.holdsReleased ? 'সকল ব্যালেন্স আনলক করা হয়েছে' : 'ড্র শেষে স্বয়ংক্রিয় রিফান্ড হবে'}</p>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
          <p className="text-[11px] font-bold text-slate-400 uppercase">কাউন্টডাউন সময় বাকি</p>
          <p className="text-lg font-black font-mono text-slate-900 dark:text-white mt-1">
            {dDays}d {String(dHours).padStart(2, '0')}h {String(dMins).padStart(2, '0')}m {String(dSecs).padStart(2, '0')}s
          </p>
          <p className="text-[11px] text-slate-400 mt-1">{isTimeEnded ? 'টাইমার সম্পন্ন হয়েছে' : 'লাইভ ড্র কাউন্টডাউন'}</p>
        </div>

        <div className={`p-4 rounded-2xl border transition-all ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
          <p className="text-[11px] font-bold text-slate-400 uppercase">ক্যাম্পেইন স্ট্যাটাস</p>
          <p className={`text-lg font-black mt-1 ${campaign.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}`}>
            {campaign.status === 'completed' ? 'COMPLETED (বিজয়ী ঘোষিত)' : isTimeEnded ? 'READY TO PICK' : 'ACTIVE (লাইভ)'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">সিজন: {campaign.campaignId || 'season_1'}</p>
        </div>
      </div>

      {/* Prominent Tab Switcher */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 dark:border-purple-900/40 pb-3">
        <button
          onClick={() => setActiveTab('participants')}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'participants'
              ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-md shadow-amber-500/20'
              : isDark ? 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800' : 'bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200'
          }`}
        >
          <Users size={16} />
          <span>👥 জয়েনকৃত ইউজার লিস্ট ({participants.length} জন)</span>
        </button>

        <button
          onClick={() => setActiveTab('winners')}
          className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'winners'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30'
              : isDark ? 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800' : 'bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200'
          }`}
        >
          <Trophy size={16} />
          <span>🏆 বিজয়ী নির্বাচন ও সেটিংস</span>
        </button>
      </div>

      {/* TAB 1: JOINED PARTICIPANTS LIST (Default View) */}
      {activeTab === 'participants' && (
        <div className={`p-5 rounded-2xl border transition-all ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className={`text-base font-black flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                <span>জয়েনকৃত ইউজারদের তালিকা</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  {filteredParticipants.length} জন
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                যে সকল ইউজার ২০৳ ব্যালেন্স হোল্ড, ২টি রেফারেল এবং ১টি ট্রেড সম্পন্ন করে গিভঅ্যাওয়েতে জয়েন হয়েছেন।
              </p>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="text"
                placeholder="ID, নাম, ইউজারনেম, MBS..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className={`px-3.5 py-2 rounded-xl border text-xs w-64 outline-none ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500'
                }`}
              />
              <button
                onClick={() => setActiveTab('winners')}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              >
                <Trophy size={13} />
                <span>বিজয়ী নির্বাচন</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 pr-3 font-bold uppercase text-[10.5px]">ইউজার পরিচিতি</th>
                  <th className="py-3 px-3 font-bold uppercase text-[10.5px]">রেফারেল</th>
                  <th className="py-3 px-3 font-bold uppercase text-[10.5px]">ক্রিপ্টো ট্রেড</th>
                  <th className="py-3 px-3 font-bold uppercase text-[10.5px]">হোল্ড স্ট্যাটাস</th>
                  <th className="py-3 px-3 font-bold uppercase text-[10.5px]">অংশগ্রহণের তারিখ</th>
                  <th className="py-3 pl-3 font-bold uppercase text-[10.5px]">রেজাল্ট / স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredParticipants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <Users size={32} className="mx-auto mb-2 opacity-40 text-amber-500" />
                      <p className="font-bold">কোনো অংশগ্রহণকারী পাওয়া যায়নি</p>
                      <p className="text-[11px] mt-0.5">ইউজাররা শর্ত পূরণ করে জয়েন করলে এখানে স্বয়ংক্রিয়ভাবে তালিকা দেখা যাবে।</p>
                    </td>
                  </tr>
                ) : filteredParticipants.map((p, idx) => (
                  <tr key={p.id || p.userId} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 p-[1.5px] shrink-0 shadow-xs flex items-center justify-center">
                          <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-white font-black text-[11px] uppercase">
                            {(p.name || 'U')[0]}
                          </div>
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{p.name || 'সম্মানিত ইউজার'}</span>
                            {p.username && (
                              <a
                                href={`https://t.me/${p.username}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:underline"
                              >
                                @{p.username}
                              </a>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            ID: #{p.userId} • {p.mbsId || `MBS${String(p.userId).slice(-5)}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        👥 {p.referralCount || 0} টি সম্পন্ন
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                        ⚡ {p.totalCryptoTrades || 0} টি সম্পন্ন
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black border ${
                        p.holdStatus === 'released'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35'
                      }`}>
                        {p.holdStatus === 'released' ? '✓ RELEASED (আনলক)' : `🔒 HELD ৳${Number(p.holdAmountBdt || 20).toFixed(2)}`}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400 font-medium">
                      {formatTimestamp(p.joinedAt)}
                    </td>
                    <td className="py-3 pl-3">
                      {p.wonRank ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-xs">
                          <Crown size={12} />
                          <span>#{p.wonRank} বিজয়ী (৳{Number(p.prizeBdt || 0).toLocaleString()})</span>
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400 font-semibold text-xs">
                          {p.status === 'completed' ? 'অংশগ্রহণকারী (সমাপ্ত)' : 'অ্যাক্টিভ অংশগ্রহণকারী'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: WINNERS WORKBENCH & SETTINGS */}
      {activeTab === 'winners' && (
        <div className="space-y-6">
          {/* Timer Duration Controls */}
          <div className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
            <div>
              <h3 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                ইভেন্ট টাইমার সেটিংস
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                গিভঅ্যাওয়ে সময়সীমা বৃদ্ধি করুন অথবা তাৎক্ষণিকভাবে সমাপ্ত করুন।
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400">Duration (Days):</span>
              <input
                type="number"
                min="1"
                max="90"
                value={customDays}
                onChange={e => setCustomDays(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-white text-xs font-bold"
              />
              <button
                disabled={submitting || campaign.status === 'completed'}
                onClick={() => handleConfigAction({ durationDays: Number(customDays) || 30 })}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer shadow-xs"
              >
                Update Timer
              </button>
              <button
                disabled={submitting || campaign.status === 'completed'}
                onClick={() => handleConfigAction({ action: 'end_now' })}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer shadow-xs"
              >
                End Timer Now
              </button>
              {campaign.status === 'completed' && (
                <button
                  disabled={submitting}
                  onClick={() => handleConfigAction({ action: 'new_season', durationDays: Number(customDays) || 30 })}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer shadow-md"
                >
                  + Start New 1-Month Giveaway Season
                </button>
              )}
            </div>
          </div>

          {/* Manual Winner Selection Workbench */}
          <div className={`p-5 rounded-2xl border ${isDark ? 'bg-[#110D24] border-purple-900/30' : 'bg-white border-slate-200 shadow-xs'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Select Winners (Ranks 1–10)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Finalizing credits prizes to winners AND unlocks/refunds ৳20 hold to all joined users.
                </p>
              </div>
              {!isTimeEnded && campaign.status !== 'completed' && (
                <label className="flex items-center gap-2 text-xs font-bold text-amber-500 dark:text-amber-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowEarly}
                    onChange={e => setAllowEarly(e.target.checked)}
                  />
                  <span>Override 1-Month Timer (Close Early)</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rankSlots.slice(0, Math.max(1, Math.min(10, participants.length))).map(slot => (
                <div key={slot.rank} className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="shrink-0">
                    <p className="text-xs font-black text-amber-500 dark:text-amber-400">{slot.label}</p>
                    <p className="text-[11px] font-bold text-slate-400">Prize: {slot.prize}</p>
                  </div>
                  <select
                    disabled={campaign.status === 'completed' || participants.length === 0}
                    value={selectedWinners[slot.rank] || ''}
                    onChange={e => setSelectedWinners(prev => ({ ...prev, [slot.rank]: e.target.value }))}
                    className={`flex-1 max-w-[260px] px-3 py-2 rounded-lg border text-xs font-semibold ${
                      isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="">-- Select Participant --</option>
                    {participants.map(p => {
                      const uid = String(p.userId);
                      const takenElsewhere = usedIds.has(uid) && selectedWinners[slot.rank] !== uid;
                      return (
                        <option key={uid} value={uid} disabled={takenElsewhere}>
                          {p.name} ({uid}){p.username ? ` @${p.username}` : ''} — Refs:{p.referralCount} Trades:{p.totalCryptoTrades}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ))}
            </div>

            {campaign.status !== 'completed' && (
              <div className="mt-5 flex justify-end">
                <button
                  disabled={submitting || participants.length === 0 || (!isTimeEnded && !allowEarly)}
                  onClick={handleFinalize}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-xs font-black shadow-lg disabled:opacity-40 cursor-pointer transition-all active:scale-95"
                >
                  {submitting ? 'Processing Payouts & Releases...' : '🏆 Finalize Winners & Release ৳20 Holds'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
