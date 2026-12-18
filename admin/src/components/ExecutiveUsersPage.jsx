import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  RefreshCw,
  Search,
  ArrowUpDown,
  BadgeCheck,
  Clock,
  Crown,
  Ban,
  Lock,
  Unlock,
  ArrowRight,
  CheckCircle2,
  X,
  CircleDollarSign,
  PlusCircle,
  MinusCircle,
  Shield,
  Loader2,
  Copy,
  Check,
  Send,
  Eye,
  EyeOff
} from 'lucide-react';

const noopBotHook = () => ({ data: {}, refreshing: false, refresh: () => {} });
const noopThemeHook = () => ({ theme: 'light' });

function formatTimestamp(ts) {
  if (!ts) return '—';
  let ms = 0;
  if (typeof ts === 'object' && ts._seconds) ms = ts._seconds * 1000;
  else if (typeof ts === 'object' && ts.seconds) ms = ts.seconds * 1000;
  else if (typeof ts === 'number') ms = ts > 1e12 ? ts : ts * 1000;
  else ms = new Date(ts).getTime();
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function splitCurrency(val, decimals = 2) {
  const safe = Number.isFinite(val) ? val : 0;
  const fixed = safe.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  const [whole, dec] = fixed.split('.');
  return { whole: whole || '0', dec: dec || '00' };
}

function LotusWatermark({ isDark }) {
  return (
    <svg
      viewBox="0 0 260 240"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -top-4 -right-4 w-56 sm:w-72 h-56 sm:h-72 transition-opacity duration-500 ${
        isDark ? 'opacity-[0.12]' : 'opacity-[0.22]'
      }`}
    >
      <g
        stroke="#A78BFA"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M150 185 C150 135, 165 88, 198 58 C206 96, 194 148, 150 185 Z" />
        <path d="M150 185 C132 136, 134 86, 158 46 C178 86, 178 138, 150 185 Z" />
        <path d="M150 185 C115 152, 95 112, 98 72 C132 95, 150 136, 150 185 Z" />
        <path d="M150 185 C172 152, 206 122, 240 108 C222 146, 190 174, 150 185 Z" />
        <path d="M150 185 C112 174, 78 156, 54 130 C92 132, 126 154, 150 185 Z" />
        <path d="M150 185 C182 184, 214 176, 238 158 C214 190, 182 200, 150 185 Z" />
        <path d="M150 185 C120 198, 88 202, 62 188 C94 178, 124 178, 150 185 Z" />
        <path d="M150 185 C144 205, 134 220, 122 232" strokeDasharray="3 4" />
        <path d="M214 68 C222 44, 224 26, 218 12 C206 24, 202 44, 214 68 Z" />
        <path d="M214 68 C202 92, 186 126, 150 185" strokeOpacity="0.55" />
      </g>
    </svg>
  );
}

export function UsersManagementView({
  useBotDataHook = noopBotHook,
  useOrdersDataHook,
  useThemeHook = noopThemeHook,
  apiBase = ''
}) {
  const { data: botData = {}, refresh: refreshBot } = useBotDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  // Live users state fetched from /api/admin/users (matching App.jsx useUsersData) with botData.users initial seed
  const [users, setUsers] = useState(() => (Array.isArray(botData.users) ? botData.users : []));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUsers = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      let res;
      try {
        res = await fetch(`${apiBase}/api/admin/users?_t=${Date.now()}${isManual ? '&refresh=true' : ''}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (_) {
        res = await fetch(`${apiBase}/api/stats?_t=${Date.now()}`);
      }
      const json = await res.json();
      if (json && Array.isArray(json.users)) {
        setUsers(json.users);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchUsers(false);
  }, [fetchUsers]);

  // Keep synced if botData.users arrives before /api/admin/users finishes
  useEffect(() => {
    if (users.length === 0 && Array.isArray(botData.users) && botData.users.length > 0) {
      setUsers(botData.users);
    }
  }, [botData.users, users.length]);

  const refresh = useCallback(() => {
    fetchUsers(true);
    if (typeof refreshBot === 'function') refreshBot();
  }, [fetchUsers, refreshBot]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'verified' | 'unverified' | 'restricted'
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'
  const [hideBalances, setHideBalances] = useState(false);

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
  const [balanceAction, setBalanceAction] = useState('');

  // Status (Ban / Restrict) State
  const [restrictDays, setRestrictDays] = useState(7);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusAction, setStatusAction] = useState('');

  const [copiedId, setCopiedId] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast(prev => (prev.message === message ? { ...prev, show: false } : prev)), 3600);
  };

  const copyText = (val, key) => {
    if (!val) return;
    navigator.clipboard?.writeText(String(val)).catch(() => {});
    setCopiedId(key);
    setTimeout(() => setCopiedId(''), 1500);
  };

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
          balanceNum: Number.isNaN(bal) ? 0 : bal,
          isVerified: Boolean(
            u.isVerified ||
            (u.totalBuy && u.totalBuy > 0) ||
            (u.totalSell && u.totalSell > 0) ||
            u.status === 'verified'
          )
        };
      }).filter(Boolean);

      const total = rawList.length;
      const verifiedCount = rawList.filter(u => u.isVerified).length;
      const unverifiedCount = total - verifiedCount;
      const flaggedCount = rawList.filter(u => u.status === 'banned' || u.status === 'restricted').length;
      const totalUserBalance = rawList.reduce((acc, u) => acc + u.balanceNum, 0);

      let filtered = rawList.filter(u => {
        if (filter === 'verified') return u.isVerified;
        if (filter === 'unverified') return !u.isVerified;
        if (filter === 'restricted') return u.status === 'banned' || u.status === 'restricted';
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

      filtered.sort((a, b) => (sortOrder === 'desc' ? b.balanceNum - a.balanceNum : a.balanceNum - b.balanceNum));

      return {
        processedUsers: filtered,
        statsCounts: { total, verifiedCount, unverifiedCount, flaggedCount, totalUserBalance }
      };
    } catch (e) {
      console.error('Users memo computation error:', e);
      return {
        processedUsers: [],
        statsCounts: { total: 0, verifiedCount: 0, unverifiedCount: 0, flaggedCount: 0, totalUserBalance: 0 }
      };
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
      const res = await fetch(`${apiBase}/api/admin/user-photo/${user.chatId}`);
      const d = await res.json();
      if (d && d.photoUrl) {
        setUserPhoto(d.photoUrl);
      }
    } catch (_) {}
    setModalLoading(false);
  };

  // Balance Add / Deduct Handler (100% preserved)
  const handleBalanceUpdate = async (action) => {
    if (!selectedUser || !balanceAmount || parseFloat(balanceAmount) <= 0) {
      alert('সঠিক টাকার পরিমাণ দিন (Enter a valid amount)');
      return;
    }
    setBalanceSubmitting(true);
    setBalanceAction(action);
    try {
      const res = await fetch(`${apiBase}/api/admin/user/balance`, {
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
        showToast(
          action === 'add'
            ? `৳${balanceAmount} BDT সফলভাবে যোগ করা হয়েছে! নতুন ব্যালেন্স: ৳${d.newBalance} BDT`
            : `৳${balanceAmount} BDT সফলভাবে কর্তন করা হয়েছে! নতুন ব্যালেন্স: ৳${d.newBalance} BDT`,
          'success'
        );
        setSelectedUser(prev => (prev ? { ...prev, balance: d.newBalance, balanceNum: Number(d.newBalance) || 0 } : prev));
        setBalanceAmount('');
        setBalanceReason('');
        refresh();
      } else {
        showToast(d.error || 'ব্যালেন্স আপডেট ব্যর্থ হয়েছে', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setBalanceSubmitting(false);
      setBalanceAction('');
    }
  };

  // Status Change (Ban, Unban, Restrict) — 100% preserved
  const handleStatusChange = async (status, days = null) => {
    if (!selectedUser) return;
    setStatusSubmitting(true);
    setStatusAction(status);
    try {
      const res = await fetch(`${apiBase}/api/admin/user/status`, {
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
        showToast(`ইউজার সফলভাবে ${statusText} করা হয়েছে!`, 'success');
        setSelectedUser(prev => (prev ? { ...prev, status } : prev));
        refresh();
      } else {
        showToast(d.error || 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে', 'error');
      }
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setStatusSubmitting(false);
      setStatusAction('');
    }
  };

  const { whole: totalBalWhole, dec: totalBalDec } = splitCurrency(statsCounts.totalUserBalance, 2);

  const podSurface = isDark
    ? 'bg-[#121629]/95 border border-white/[0.08] shadow-[0_18px_44px_-14px_rgba(0,0,0,0.65)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_14px_38px_-10px_rgba(109,40,217,0.11)]';

  const capsuleSurface = isDark
    ? 'bg-[#15192e]/90 border border-purple-400/20 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)]'
    : 'bg-white/95 border border-purple-100/90 shadow-[0_6px_20px_-6px_rgba(109,40,217,0.10)]';

  const insetSurface = isDark
    ? 'bg-[#0d1020]/90 border border-white/[0.08]'
    : 'bg-[#FAF8FF] border border-purple-100/90';

  const modalSurface = isDark
    ? 'bg-[#12162a]/95 border border-purple-400/20 text-white shadow-[0_28px_70px_-14px_rgba(0,0,0,0.85)]'
    : 'bg-white/95 border border-purple-100 text-[#1E1B4B] shadow-[0_28px_70px_-14px_rgba(109,40,217,0.22)]';

  return (
    <div className="space-y-6 pb-8">
      {/* Floating Pearl Toast */}
      {toast.show && (
        <div
          className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-full text-xs font-extrabold text-white shadow-xl backdrop-blur-md flex items-center gap-2 max-w-[92vw] ${
            toast.type === 'error'
              ? 'bg-gradient-to-r from-rose-600 to-pink-600'
              : 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF]'
          }`}
        >
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(prev => ({ ...prev, show: false }))}
            className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* 1. HERO TOP SECTION — BOTANICAL PEARL-GLASS */}
      <section
        className={`relative overflow-hidden rounded-[28px] p-5 sm:p-7 transition-colors ${
          isDark
            ? 'bg-gradient-to-br from-[#14172d] via-[#101325] to-[#17122b] border border-purple-400/15 shadow-[0_20px_48px_-16px_rgba(0,0,0,0.7)]'
            : 'bg-gradient-to-br from-[#FAF8FF] via-[#FFFFFF] to-[#F3EEFF] border border-purple-100/90 shadow-[0_16px_42px_-14px_rgba(109,40,217,0.12)]'
        }`}
      >
        <LotusWatermark isDark={isDark} />

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-16 -bottom-20 w-64 h-64 rounded-full blur-3xl ${
            isDark ? 'bg-purple-600/15' : 'bg-emerald-300/15'
          }`}
        />

        <div className="relative z-10 space-y-5">
          {/* Status Capsule + Circular Refresh */}
          <div className="flex items-center justify-between gap-3">
            <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full ${capsuleSurface}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.75)] shrink-0 animate-pulse" />
              <span className="text-xs sm:text-[13px] font-extrabold tracking-tight text-purple-700 dark:text-purple-200">
                ইউজার ম্যানেজমেন্ট · User Panel
              </span>
            </div>

            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              title="রিফ্রেশ করুন"
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-all active:scale-90 disabled:opacity-70 ${capsuleSurface} ${
                isDark
                  ? 'text-purple-200 hover:border-purple-400/40'
                  : 'text-purple-700 hover:border-purple-300 hover:bg-purple-50/50'
              }`}
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin text-purple-500' : ''} />
            </button>
          </div>

          {/* Hero Combined Balance & Live Directory Counters */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-[13px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                Total User Wallet Liability
              </span>
              <button
                type="button"
                onClick={() => setHideBalances(v => !v)}
                title={hideBalances ? 'Show Balances' : 'Hide Balances'}
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-all active:scale-90 ${capsuleSurface} text-purple-600 dark:text-purple-300`}
              >
                {hideBalances ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>

            <div className="flex items-baseline flex-wrap gap-x-1">
              <span className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400 mr-1">
                ৳
              </span>
              {hideBalances ? (
                <span className="text-4xl sm:text-5xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                  ••••••
                </span>
              ) : (
                <>
                  <span className="text-4xl sm:text-5xl font-black tracking-tight tabular-nums text-[#1E1B4B] dark:text-white">
                    {totalBalWhole}
                  </span>
                  <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-400/85 dark:text-slate-400/80">
                    .{totalBalDec}
                  </span>
                </>
              )}
              <span className="ml-2 text-xs font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-300">
                BDT
              </span>
            </div>

            {/* Live User Stat Capsules */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                <span className="w-7 h-7 rounded-[10px] bg-purple-500/12 text-purple-600 dark:text-purple-300 inline-flex items-center justify-center">
                  <Users size={14} />
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">মোট ইউজার</span>
                <span className="text-sm font-black tabular-nums text-[#1E1B4B] dark:text-white">
                  {statsCounts.total}
                </span>
              </div>

              <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                <span className="w-7 h-7 rounded-[10px] bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center">
                  <BadgeCheck size={14} />
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">ভেরিফাইড</span>
                <span className="text-sm font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                  {statsCounts.verifiedCount}
                </span>
              </div>

              <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                <span className="w-7 h-7 rounded-[10px] bg-amber-500/12 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center">
                  <Clock size={14} />
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">আন-ভেরিফাইড</span>
                <span className="text-sm font-black tabular-nums text-amber-600 dark:text-amber-400">
                  {statsCounts.unverifiedCount}
                </span>
              </div>

              {statsCounts.flaggedCount > 0 && (
                <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl ${capsuleSurface}`}>
                  <span className="w-7 h-7 rounded-[10px] bg-rose-500/12 text-rose-500 inline-flex items-center justify-center">
                    <Ban size={14} />
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">রেস্ট্রিক্টেড/ব্যান</span>
                  <span className="text-sm font-black tabular-nums text-rose-500">
                    {statsCounts.flaggedCount}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. FLOATING WHITE FILTER, SEARCH & SORT POD */}
      <section className={`rounded-[28px] p-4 sm:p-5 space-y-3.5 ${podSurface}`}>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Segmented Pill Filter Switcher */}
          <div
            className={`p-1 rounded-full flex items-center gap-1 overflow-x-auto ${
              isDark
                ? 'bg-[#0c0f1d] border border-white/[0.07]'
                : 'bg-purple-50/90 border border-purple-100/90'
            }`}
          >
            {[
              { id: 'all', label: 'সকল ইউজার', count: statsCounts.total, icon: null },
              { id: 'verified', label: 'ভেরিফাইড', count: statsCounts.verifiedCount, icon: BadgeCheck },
              { id: 'unverified', label: 'আন-ভেরিফাইড', count: statsCounts.unverifiedCount, icon: Clock },
              ...(statsCounts.flaggedCount > 0
                ? [{ id: 'restricted', label: 'ব্যান/রেস্ট্রিক্ট', count: statsCounts.flaggedCount, icon: Ban }]
                : [])
            ].map(tab => {
              const active = filter === tab.id;
              const IconComp = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
                    active
                      ? tab.id === 'verified'
                        ? 'bg-gradient-to-r from-[#059669] to-[#00B87C] text-white shadow-sm'
                        : tab.id === 'unverified'
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                          : tab.id === 'restricted'
                            ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
                            : isDark
                              ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm'
                              : 'bg-white text-[#4C1D95] shadow-[0_4px_14px_-4px_rgba(109,40,217,0.22)]'
                      : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-500 hover:text-purple-700'
                  }`}
                >
                  {IconComp && <IconComp size={13} />}
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      active
                        ? tab.id === 'all' && !isDark
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-white/20 text-white'
                        : isDark
                          ? 'bg-white/[0.06] text-slate-400'
                          : 'bg-white/80 text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Pill + Sort Order Pill */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 lg:w-64">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="ইউজারনেম, নাম বা Bot ID খুঁজুন..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className={`w-full pl-9 pr-8 py-2.5 rounded-full text-xs font-semibold outline-none transition-colors focus:border-purple-500 ${insetSurface}`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-purple-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))}
              title="ব্যালেন্সের ক্রমানুসারে সাজান"
              className={`h-10 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all active:scale-95 ${
                sortOrder === 'desc'
                  ? isDark
                    ? 'bg-purple-500/15 border border-purple-400/30 text-purple-200 hover:bg-purple-500/25'
                    : 'bg-purple-50 border border-purple-200 text-purple-700 hover:bg-purple-100'
                  : isDark
                    ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <ArrowUpDown size={13} />
              <span className="hidden sm:inline">
                {sortOrder === 'desc' ? 'সর্বোচ্চ ব্যালেন্স আগে' : 'সর্বনিম্ন ব্যালেন্স আগে'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. FLOATING WHITE USER DIRECTORY POD */}
      <section className={`rounded-[28px] p-5 sm:p-6 space-y-4 ${podSurface}`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)]" />
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#1E1B4B] dark:text-white">
              Registered Directory
            </h2>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
              isDark
                ? 'bg-white/[0.06] text-slate-300'
                : 'bg-purple-50 text-purple-700 border border-purple-100'
            }`}
          >
            {loading && processedUsers.length === 0
              ? 'Loading...'
              : `${Math.min(visibleCount, processedUsers.length)} / ${processedUsers.length} জন`}
          </span>
        </div>

        {loading && processedUsers.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 size={28} className="animate-spin text-purple-500" />
            <p className="text-xs font-bold">ইউজার তালিকা লোড হচ্ছে...</p>
          </div>
        ) : processedUsers.length === 0 ? (
          <div className={`py-14 px-6 text-center rounded-[22px] ${insetSurface}`}>
            <Users size={34} className="mx-auto mb-3 opacity-45 text-purple-500" />
            <p className="text-sm font-black text-[#1E1B4B] dark:text-white">কোনো ইউজার পাওয়া যায়নি</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              অনুসন্ধান বা ফিল্টার পরিবর্তন করে চেষ্টা করুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
            {processedUsers.slice(0, visibleCount).map((u, idx) => {
              const rank = idx + 1;
              const isRank1 = sortOrder === 'desc' && rank === 1;
              const isRank2 = sortOrder === 'desc' && rank === 2;
              const isRank3 = sortOrder === 'desc' && rank === 3;

              return (
                <div
                  key={u.chatId}
                  onClick={() => handleOpenUser(u)}
                  className={`group relative overflow-hidden rounded-[22px] p-4 border flex flex-col justify-between gap-3.5 cursor-pointer transition-all duration-200 hover:-translate-y-1 ${
                    isRank1
                      ? isDark
                        ? 'bg-gradient-to-br from-[#1f1938] via-[#15132b] to-[#111528] border-amber-400/40 shadow-[0_12px_28px_-10px_rgba(245,158,11,0.28)]'
                        : 'bg-gradient-to-br from-amber-50/90 via-white to-[#FAF8FF] border-amber-300/80 shadow-[0_10px_26px_-10px_rgba(245,158,11,0.22)]'
                      : isDark
                        ? 'bg-[#0e1224]/95 border-white/[0.08] hover:border-purple-400/40 hover:shadow-[0_12px_28px_-12px_rgba(147,51,234,0.35)]'
                        : 'bg-[#FCFBFD] border-purple-100/90 hover:border-purple-300 hover:bg-white hover:shadow-[0_12px_28px_-12px_rgba(109,40,217,0.18)]'
                  }`}
                >
                  {/* Top Rank + Status Badges */}
                  <div className="flex items-center justify-between gap-1.5 relative z-10">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                        isRank1
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-xs'
                          : isRank2
                            ? 'bg-gradient-to-r from-slate-200 to-slate-300 text-slate-900'
                            : isRank3
                              ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white'
                              : isDark
                                ? 'bg-white/[0.07] text-purple-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-100'
                      }`}
                    >
                      {isRank1 && <Crown size={11} />}
                      <span>#{rank}</span>
                    </span>

                    {u.status === 'banned' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/30">
                        <Ban size={10} />
                        <span>ব্যান</span>
                      </span>
                    ) : u.status === 'restricted' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-orange-500/15 text-orange-500 border border-orange-500/30">
                        <Lock size={10} />
                        <span>রেস্ট্রিক্টেড</span>
                      </span>
                    ) : u.isVerified ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                        <BadgeCheck size={11} />
                        <span>ভেরিফাইড</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                        <span>আন-ভেরিফাইড</span>
                      </span>
                    )}
                  </div>

                  {/* Avatar + Identity */}
                  <div className="flex flex-col items-center text-center space-y-2 relative z-10">
                    <div className="relative">
                      <img
                        src={u.photoUrl || `${apiBase}/api/admin/user-avatar/${u.chatId}`}
                        alt={u.firstName || u.username || 'User'}
                        className="w-14 h-14 rounded-[18px] object-cover ring-2 ring-purple-200 dark:ring-purple-500/35 shadow-sm group-hover:scale-105 transition-transform"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fallback = e.currentTarget.parentElement?.querySelector('.avatar-fallback');
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                      <div
                        className={`avatar-fallback w-14 h-14 rounded-[18px] items-center justify-center font-black text-xl shadow-sm ring-2 ${
                          isRank1
                            ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 ring-amber-300/60'
                            : isRank2
                              ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900 ring-slate-300/50'
                              : isRank3
                                ? 'bg-gradient-to-br from-amber-600 to-orange-700 text-white ring-amber-500/50'
                                : 'bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-white ring-purple-300/50'
                        }`}
                        style={{ display: 'none' }}
                      >
                        {isRank1 ? (
                          <Crown size={22} />
                        ) : (
                          (u.firstName || u.username || u.chatId || 'U').slice(0, 1).toUpperCase()
                        )}
                      </div>
                    </div>

                    <div className="w-full px-1 space-y-0.5">
                      <div
                        className="font-black text-sm truncate text-[#1E1B4B] dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-300 transition-colors"
                        title={u.firstName}
                      >
                        {u.firstName || 'Telegram User'}
                      </div>
                      <div className="text-[11px] truncate">
                        {u.username ? (
                          <span className="font-semibold text-purple-600 dark:text-purple-300">@{u.username}</span>
                        ) : (
                          <span className="text-slate-400 italic text-[10px]">(No username)</span>
                        )}
                      </div>
                      <div className="pt-1 flex items-center justify-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-extrabold ${
                            isDark
                              ? 'bg-purple-500/12 text-purple-200 border border-purple-400/20'
                              : 'bg-purple-50 text-purple-700 border border-purple-100'
                          }`}
                        >
                          {u.mbsId}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Balance + Manage Pill */}
                  <div className="space-y-2 relative z-10">
                    <div
                      className={`px-3 py-2 rounded-2xl text-center ${
                        isDark
                          ? 'bg-[#141930] border border-white/[0.06]'
                          : 'bg-white border border-purple-100/90'
                      }`}
                    >
                      <div className="text-[9.5px] uppercase font-bold tracking-wider text-slate-400">
                        Wallet Balance
                      </div>
                      <div className="text-sm font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {hideBalances
                          ? '৳ ••••'
                          : `৳ ${u.balanceNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`w-full py-2 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isDark
                          ? 'bg-purple-500/15 text-purple-200 border border-purple-400/25 group-hover:bg-gradient-to-r group-hover:from-[#7C3AED] group-hover:to-[#D946EF] group-hover:text-white group-hover:border-transparent'
                          : 'bg-purple-50 text-purple-700 border border-purple-100 group-hover:bg-gradient-to-r group-hover:from-[#7C3AED] group-hover:to-[#D946EF] group-hover:text-white group-hover:border-transparent'
                      }`}
                    >
                      <span>ম্যানেজ করুন</span>
                      <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Progressive Scroll Footer */}
        {processedUsers.length > CHUNK_SIZE && (
          <div className="pt-3 flex flex-col items-center justify-center gap-2">
            {visibleCount < processedUsers.length ? (
              <button
                type="button"
                onClick={() => setVisibleCount(prev => Math.min(prev + CHUNK_SIZE, processedUsers.length))}
                className="h-10 px-5 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-[0_8px_22px_-6px_rgba(147,51,234,0.5)] transition-all active:scale-95"
              >
                <RefreshCw size={13} />
                <span>আরও ইউজার দেখুন ({visibleCount} / {processedUsers.length})</span>
              </button>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-500" />
                <span>সকল {processedUsers.length} জন ইউজার লোড সম্পন্ন হয়েছে</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* FROSTED-GLASS USER DETAIL / BALANCE / BAN MODAL */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#120d26]/55 backdrop-blur-md"
          onClick={() => setSelectedUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`tp-modal-in w-full max-w-xl rounded-[28px] p-5 sm:p-7 space-y-5 relative max-h-[90vh] overflow-y-auto custom-scrollbar backdrop-blur-xl ${modalSurface}`}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className={`absolute top-5 right-5 w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                isDark ? 'bg-white/[0.07] hover:bg-white/[0.14] text-slate-300' : 'bg-purple-50 hover:bg-purple-100 text-purple-700'
              }`}
            >
              <X size={17} />
            </button>

            {/* Modal Header: User Identity & Quick Copy / DM */}
            <div className="flex items-start gap-4 pr-10">
              <div className="relative shrink-0">
                <img
                  src={userPhoto || `${apiBase}/api/admin/user-avatar/${selectedUser.chatId}`}
                  alt={selectedUser.firstName || selectedUser.username || 'User'}
                  className="w-16 h-16 rounded-[18px] object-cover ring-2 ring-purple-300 dark:ring-purple-500/40 shadow-md"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fb = e.currentTarget.parentElement?.querySelector('.modal-fallback');
                    if (fb) fb.style.display = 'flex';
                  }}
                />
                <div
                  className="modal-fallback w-16 h-16 rounded-[18px] bg-gradient-to-br from-[#7C3AED] to-[#D946EF] text-white items-center justify-center font-black text-2xl shadow-md ring-2 ring-purple-300/60"
                  style={{ display: 'none' }}
                >
                  {(selectedUser.firstName || selectedUser.username || selectedUser.chatId || 'U').slice(0, 1).toUpperCase()}
                </div>
                {modalLoading && (
                  <div className="absolute inset-0 bg-[#120d26]/55 rounded-[18px] flex items-center justify-center pointer-events-none">
                    <Loader2 size={18} className="animate-spin text-purple-300" />
                  </div>
                )}
              </div>

              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-lg tracking-tight text-[#1E1B4B] dark:text-white truncate">
                    {selectedUser.firstName || 'Telegram User'}
                  </h3>
                  {selectedUser.isVerified ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 inline-flex items-center gap-1">
                      <BadgeCheck size={12} />
                      <span>ভেরিফাইড একাউন্ট</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 inline-flex items-center gap-1">
                      <Clock size={12} />
                      <span>আন-ভেরিফাইড</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {selectedUser.username ? (
                    <a
                      href={`https://t.me/${selectedUser.username}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-purple-500/12 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 transition-colors"
                    >
                      <Send size={11} />
                      <span>@{selectedUser.username}</span>
                    </a>
                  ) : (
                    <span className="text-slate-400 italic text-[11px]">(No username)</span>
                  )}

                  <button
                    type="button"
                    onClick={() => copyText(selectedUser.mbsId, 'mbs')}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                      copiedId === 'mbs'
                        ? 'bg-emerald-500 text-white'
                        : isDark
                          ? 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                    }`}
                  >
                    <span>{selectedUser.mbsId}</span>
                    {copiedId === 'mbs' ? <Check size={10} /> : <Copy size={10} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(selectedUser.chatId, 'tg')}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                      copiedId === 'tg'
                        ? 'bg-emerald-500 text-white'
                        : isDark
                          ? 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>ID: {selectedUser.chatId}</span>
                    {copiedId === 'tg' ? <Check size={10} /> : <Copy size={10} />}
                  </button>
                </div>

                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  নিবন্ধনের তারিখ: {formatTimestamp(selectedUser.createdAt || selectedUser.joinedAt)}
                </div>
              </div>
            </div>

            {/* Live Balance Card */}
            <div
              className={`p-4 sm:p-5 rounded-[22px] border flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-gradient-to-r from-emerald-950/45 to-teal-950/30 border-emerald-400/25'
                  : 'bg-gradient-to-r from-emerald-50 via-[#F4FDF9] to-teal-50/70 border-emerald-200/80'
              }`}
            >
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  বর্তমান লাইভ ব্যালেন্স
                </span>
                <div className="text-2xl sm:text-3xl font-black tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                  ৳ {parseFloat(selectedUser.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  <span className="text-xs font-extrabold uppercase">BDT</span>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-[11px] font-black uppercase shrink-0 ${
                  selectedUser.status === 'banned'
                    ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                    : selectedUser.status === 'restricted'
                      ? 'bg-orange-500/15 text-orange-500 border border-orange-500/30'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {selectedUser.status || 'Active'}
              </span>
            </div>

            {/* Action 1: Balance Add / Deduct Tool */}
            <div className={`p-4 sm:p-5 rounded-[22px] space-y-4 ${insetSurface}`}>
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-300 font-black text-xs uppercase tracking-wider">
                <CircleDollarSign size={16} />
                <span>ব্যালেন্স সমন্বয় (Add / Minus Money)</span>
              </div>

              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="number"
                    step="any"
                    value={balanceAmount}
                    onChange={e => setBalanceAmount(e.target.value)}
                    placeholder="টাকার পরিমাণ লিখুন (যেমন: 100)"
                    className={`flex-1 px-4 py-3 rounded-2xl text-xs font-bold border outline-none font-mono focus:border-purple-500 ${
                      isDark ? 'bg-[#121629] border-white/10 text-white' : 'bg-white border-purple-200/80 text-[#1E1B4B]'
                    }`}
                  />
                  <input
                    type="text"
                    value={balanceReason}
                    onChange={e => setBalanceReason(e.target.value)}
                    placeholder="কারণ / নোট (ঐচ্ছিক)"
                    className={`flex-1 px-4 py-3 rounded-2xl text-xs font-medium border outline-none focus:border-purple-500 ${
                      isDark ? 'bg-[#121629] border-white/10 text-white' : 'bg-white border-purple-200/80 text-[#1E1B4B]'
                    }`}
                  />
                </div>

                {/* Quick Amount Chips */}
                <div className="flex items-center gap-1.5 flex-wrap text-xs font-bold">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">কুইক অ্যামাউন্ট:</span>
                  {[50, 100, 250, 500, 1000].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBalanceAmount(amt.toString())}
                      className={`px-3 py-1 rounded-full border text-[11px] font-extrabold transition-all cursor-pointer ${
                        balanceAmount === amt.toString()
                          ? 'bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white border-transparent shadow-xs'
                          : isDark
                            ? 'bg-[#121629] border-white/10 text-slate-300 hover:border-purple-400/40'
                            : 'bg-white border-purple-200/80 text-purple-700 hover:bg-purple-50'
                      }`}
                    >
                      +৳{amt}
                    </button>
                  ))}
                </div>

                {/* Add & Deduct Pill Gradient Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={balanceSubmitting}
                    onClick={() => handleBalanceUpdate('add')}
                    className="h-11 px-4 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] via-[#00B87C] to-[#00C896] hover:brightness-105 text-white shadow-[0_10px_22px_-6px_rgba(0,184,124,0.48)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                  >
                    {balanceSubmitting && balanceAction === 'add' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <PlusCircle size={15} />
                    )}
                    <span>টাকা যোগ করুন (+ Add)</span>
                  </button>

                  <button
                    type="button"
                    disabled={balanceSubmitting}
                    onClick={() => handleBalanceUpdate('deduct')}
                    className="h-11 px-4 rounded-full text-xs font-black bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-105 text-white shadow-[0_10px_22px_-6px_rgba(225,29,72,0.45)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                  >
                    {balanceSubmitting && balanceAction === 'deduct' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <MinusCircle size={15} />
                    )}
                    <span>টাকা মাইনাস করুন (- Minus)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Action 2: Ban / Unban & Temporary Restrictions */}
            <div className={`p-4 sm:p-5 rounded-[22px] space-y-4 ${insetSurface}`}>
              <div className="flex items-center gap-2 text-rose-500 font-black text-xs uppercase tracking-wider">
                <Shield size={16} />
                <span>নিরাপত্তা ও অ্যাকাউন্ট অ্যাকশন (Security &amp; Status)</span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                    সাময়িক সময়ের জন্য রেস্ট্রিক্ট করুন (Temporary Suspension):
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap mb-3">
                    {[1, 3, 7, 15, 30].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRestrictDays(d)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                          restrictDays === d
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-transparent shadow-xs'
                            : isDark
                              ? 'bg-[#121629] border-white/10 text-slate-300 hover:border-amber-400/40'
                              : 'bg-white border-purple-200/80 text-slate-700 hover:bg-amber-50'
                        }`}
                      >
                        {d} দিন
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('restricted', restrictDays)}
                      className="flex-1 h-10 px-4 rounded-full text-xs font-black bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/35 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      {statusSubmitting && statusAction === 'restricted' ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Lock size={14} />
                      )}
                      <span>{restrictDays} দিনের জন্য রেস্ট্রিক্ট করুন</span>
                    </button>

                    {selectedUser.status === 'restricted' && (
                      <button
                        type="button"
                        disabled={statusSubmitting}
                        onClick={() => handleStatusChange('active')}
                        className="h-10 px-4 rounded-full text-xs font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                      >
                        {statusSubmitting && statusAction === 'active' ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Unlock size={14} />
                        )}
                        <span>রেস্ট্রিকশন তুলুন</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className={`pt-3 border-t ${isDark ? 'border-white/[0.08]' : 'border-purple-100'}`}>
                  {selectedUser.status === 'banned' ? (
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('active')}
                      className="w-full h-11 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] to-[#00C896] hover:brightness-105 text-white shadow-md inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      {statusSubmitting && statusAction === 'active' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      <span>অ্যাকাউন্ট আনব্যান করুন (Unban User)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={statusSubmitting}
                      onClick={() => handleStatusChange('banned')}
                      className="w-full h-11 rounded-full text-xs font-black bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/35 inline-flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                    >
                      {statusSubmitting && statusAction === 'banned' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Ban size={15} />
                      )}
                      <span>স্থায়ীভাবে ব্যান করুন (Ban User)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className={`h-10 px-6 rounded-full text-xs font-extrabold cursor-pointer transition-all ${
                  isDark
                    ? 'bg-white/[0.07] hover:bg-white/[0.14] text-white'
                    : 'bg-purple-50 hover:bg-purple-100 text-purple-700'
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

export default UsersManagementView;
