import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  ArrowDownToLine,
  Users,
  Menu,
  X,
  Plus,
  Sun,
  Moon,
  LogOut,
  ExternalLink,
  Bell
} from 'lucide-react';
import lotusLineArt from '../assets/lotus-line-art.webp';

function renderSlot(Slot, extraProps = {}) {
  if (!Slot) return null;
  if (React.isValidElement(Slot)) return Slot;
  if (typeof Slot === 'function' || (typeof Slot === 'object' && Slot.$$typeof)) {
    const Component = Slot;
    return <Component {...extraProps} />;
  }
  return Slot;
}

export function TrustPayShell({
  children,
  brandLogo,
  isDark = false,
  toggleTheme,
  isMaster = true,
  userTonAddress = '',
  TonConnectButtonComp,
  operationsNav = [],
  systemNav = [],
  onOpenCreateTrx,
  onLogout,
  FloatingBuddyComp,
  apiBase,
  currentTitle = 'Dashboard',
  pendingBuysCount = 0,
  pendingWithdrawCount = 0,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuPath, setMobileMenuPath] = useState(null);
  const [auditUnread, setAuditUnread] = useState(false);
  const mobileMenuOpen = mobileMenuPath === location.pathname;
  const openMobileMenu = () => setMobileMenuPath(location.pathname);
  const closeMobileMenu = () => setMobileMenuPath(null);

  // Live 15-AI 48-Hour Code Audit Unread Red-Dot Poller for "System & API" Menu!
  useEffect(() => {
    if (!isMaster) return;
    let alive = true;
    const pollAuditSummary = async () => {
      try {
        const r = await fetch(`${apiBase || ''}/api/admin/ai-code-audit/summary`);
        const j = await r.json().catch(() => ({}));
        if (alive && j.success) {
          setAuditUnread(Boolean(j.unread));
        }
      } catch (_) {}
    };
    pollAuditSummary();
    const t = setInterval(pollAuditSummary, 60000);
    const onEvt = (e) => {
      if (typeof e?.detail?.unread === 'boolean') setAuditUnread(e.detail.unread);
    };
    window.addEventListener('tp-audit-read-updated', onEvt);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener('tp-audit-read-updated', onEvt);
    };
  }, [apiBase, isMaster]);

  const totalPending = Number(pendingBuysCount || 0) + Number(pendingWithdrawCount || 0);

  const handleNavigate = (path) => {
    closeMobileMenu();
    if (path && path !== location.pathname) {
      navigate(path);
    }
  };

  const handlePendingJump = () => {
    if (Number(pendingBuysCount || 0) > 0) {
      handleNavigate('/buys');
    } else if (Number(pendingWithdrawCount || 0) > 0) {
      handleNavigate('/withdraw');
    } else {
      handleNavigate('/transactions');
    }
  };

  const mobileTabs = [
    { path: '/', label: 'HOME', icon: LayoutDashboard },
    { path: '/bot-wallet', label: 'Vault', icon: Wallet },
    { path: '/treasury-deposit', label: 'Deposit', icon: ArrowDownToLine },
    { path: '/community', label: 'AI 3D', icon: Users },
  ];

  const isNavItemActive = (path) => location.pathname === path;

  const renderNavItem = (item) => {
    const active = isNavItemActive(item.path);
    const dynamicBadge =
      item.badge ||
      (item.path === '/buys' && pendingBuysCount > 0 ? `${pendingBuysCount}` : null) ||
      (item.path === '/withdraw' && pendingWithdrawCount > 0 ? `${pendingWithdrawCount}` : null);
    const isUrgent =
      (item.path === '/buys' && pendingBuysCount > 0) ||
      (item.path === '/withdraw' && pendingWithdrawCount > 0);
    const hasAuditRedDot = item.path === '/system-api' && auditUnread;

    return (
      <button
        key={item.path}
        type="button"
        onClick={() => handleNavigate(item.path)}
        className={`w-full text-left group flex items-center justify-between gap-2 px-2.5 py-2 rounded-[16px] transition-all duration-200 cursor-pointer select-none ${
          active
            ? isDark
              ? 'bg-gradient-to-r from-violet-600/26 via-purple-600/18 to-fuchsia-600/14 text-violet-100 border border-violet-400/35 shadow-[0_8px_22px_-8px_rgba(139,92,246,0.48),inset_0_1px_0_rgba(255,255,255,0.09)] font-extrabold'
              : 'bg-gradient-to-r from-[#F3ECFF] via-[#EFE7FF] to-[#F8F3FF] text-[#6D28D9] border border-violet-200/95 shadow-[0_8px_20px_-8px_rgba(124,58,237,0.30),inset_0_1px_0_rgba(255,255,255,0.95)] font-extrabold'
            : isDark
              ? 'text-[#9D96B8] hover:text-white hover:bg-white/[0.045] border border-transparent font-semibold'
              : 'text-[#5A5472] hover:text-[#15112B] hover:bg-violet-50/75 border border-transparent font-semibold'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-[10px] shrink-0 flex items-center justify-center transition-all duration-200 ${
              active
                ? isDark
                  ? 'bg-violet-500/25 text-violet-200 border border-violet-300/35 shadow-[0_4px_12px_-3px_rgba(139,92,246,0.5)] scale-[1.03]'
                  : 'bg-white text-[#7C3AED] border border-violet-200/90 shadow-[0_4px_12px_-3px_rgba(124,58,237,0.28)] scale-[1.03]'
                : isDark
                  ? 'bg-white/[0.04] text-[#9D96B8] group-hover:bg-violet-500/15 group-hover:text-violet-300'
                  : 'bg-[#F5F2FF]/80 text-[#6B6488] group-hover:bg-white group-hover:text-[#7C3AED] group-hover:shadow-xs'
            }`}
          >
            {item.icon}
          </span>
          <span className="text-[12.5px] leading-tight truncate">{item.name}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasAuditRedDot && (
            <span className="relative flex h-2.5 w-2.5 shrink-0" title="নতুন 15-AI 48h অডিট রিপোর্ট এসেছে!">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-85" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]" />
            </span>
          )}
          {dynamicBadge && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wide shrink-0 ${
                isUrgent || hasAuditRedDot
                  ? 'bg-rose-500 text-white shadow-[0_4px_10px_-2px_rgba(244,63,94,0.55)] animate-pulse'
                  : active
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : isDark
                      ? 'bg-violet-500/15 text-violet-200 border border-violet-400/20'
                      : 'bg-violet-100/90 text-[#6D28D9]'
              }`}
            >
              {hasAuditRedDot ? 'REPORT' : dynamicBadge}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div
      className={`min-h-screen relative flex flex-col lg:flex-row selection:bg-violet-500/25 ${
        isDark ? 'text-[#F5F3FF]' : 'text-[#15112B]'
      }`}
    >
      {/* Signature TrustPay Botanical Lotus Line-Art Watermark */}
      <img
        src={lotusLineArt}
        alt=""
        aria-hidden="true"
        className={`pointer-events-none select-none fixed -top-6 -right-8 w-[330px] sm:w-[430px] lg:w-[520px] max-w-none z-0 transition-opacity duration-500 ${
          isDark
            ? 'opacity-[0.05] invert-[0.12]'
            : 'opacity-[0.13] mix-blend-multiply'
        }`}
      />

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={closeMobileMenu}
          className="fixed inset-0 bg-[#080714]/55 backdrop-blur-sm z-40 lg:hidden transition-opacity"
        />
      )}

      {/* ====================================================================
          DESKTOP FLOATING PEARL-GLASS RAIL (w-[238px]) + MOBILE SLIDE DRAWER
          ==================================================================== */}
      <aside
        className={`fixed left-3 top-3 bottom-3 w-[238px] rounded-[28px] flex flex-col justify-between z-50 lg:z-40 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none overflow-hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-[115%] lg:translate-x-0'
        } ${
          isDark
            ? 'bg-[#120F24]/92 backdrop-blur-2xl border border-violet-400/16 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.06)] text-[#F5F3FF]'
            : 'bg-white/88 backdrop-blur-2xl border border-violet-200/70 shadow-[0_20px_50px_-18px_rgba(109,40,217,0.16),0_2px_10px_-3px_rgba(21,17,43,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] text-[#15112B]'
        }`}
      >
        {/* 1. Rail Brand Header */}
        <div
          className={`px-3.5 pt-3.5 pb-3 border-b flex items-center justify-between gap-2 shrink-0 ${
            isDark ? 'border-violet-400/12' : 'border-violet-100/90'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate('/')}
            className="flex items-center gap-2.5 group min-w-0 text-left cursor-pointer"
          >
            <div
              className={`w-10 h-10 rounded-[14px] p-1.5 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isDark
                  ? 'bg-[#1C1736] border border-violet-400/25 shadow-[0_8px_20px_-6px_rgba(139,92,246,0.35)]'
                  : 'bg-gradient-to-br from-white to-[#F4EEFF] border border-violet-100 shadow-[0_8px_20px_-6px_rgba(124,58,237,0.22)]'
              }`}
            >
              {brandLogo ? (
                <img src={brandLogo} alt="TrustPay" className="w-full h-full object-contain" />
              ) : (
                <span className="font-black text-sm text-[#7C3AED]">TP</span>
              )}
            </div>
            <div className="min-w-0">
              <span className="font-black text-[15px] tracking-tight block leading-none">
                Trust<span className="text-[#7C3AED] dark:text-violet-400">Pay</span>
              </span>
              <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#7C3AED] dark:text-violet-300/90 block mt-1 truncate">
                {isMaster ? 'Executive' : 'Ops Desk'}
              </span>
            </div>
          </button>

          {/* Connected Pill (Desktop) or Close Button (Mobile Drawer) */}
          <span
            className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
              isDark
                ? 'bg-emerald-500/12 border border-emerald-400/25 text-emerald-300'
                : 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>

          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close navigation"
            className={`lg:hidden w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              isDark
                ? 'bg-white/[0.06] text-violet-200 hover:bg-white/10'
                : 'bg-violet-50 text-[#6D28D9] hover:bg-violet-100'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* 2. Compact TON Wallet Strip */}
        {TonConnectButtonComp && (
          <div
            className={`mx-3 mt-2.5 mb-0.5 px-2.5 py-2 rounded-[18px] border flex items-center justify-between gap-2 shrink-0 ${
              isDark
                ? 'bg-white/[0.03] border-violet-400/14'
                : 'bg-[#FAF8FF] border-violet-100/90'
            }`}
          >
            <div className="min-w-0">
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#7C3AED]/80 dark:text-violet-300/75 block leading-none">
                TON Vault
              </span>
              <span className="text-[10.5px] font-mono font-bold text-[#15112B] dark:text-violet-100 truncate block mt-0.5">
                {userTonAddress
                  ? `${userTonAddress.slice(0, 4)}..${userTonAddress.slice(-3)}`
                  : 'Connect'}
              </span>
            </div>
            <div className="ton-connect-custom-wrapper shrink-0 scale-[0.75] origin-right">
              {renderSlot(TonConnectButtonComp)}
            </div>
          </div>
        )}

        {/* 3. Navigation Lists (ZERO <Link> tags — pure <button> navigation) */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4 custom-scrollbar">
          {operationsNav.length > 0 && (
            <div>
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#8A82A8] dark:text-violet-300/50 px-2.5 mb-1.5 block">
                Operations
              </span>
              <div className="space-y-1">
                {operationsNav.map(renderNavItem)}
              </div>
            </div>
          )}

          {systemNav.length > 0 && (
            <div>
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#8A82A8] dark:text-violet-300/50 px-2.5 mb-1.5 block">
                System
              </span>
              <div className="space-y-1">
                {systemNav.map(renderNavItem)}
              </div>
            </div>
          )}
        </nav>

        {/* 4. Rail Footer Controls */}
        <div
          className={`p-3 border-t shrink-0 space-y-2 ${
            isDark ? 'border-violet-400/12 bg-white/[0.015]' : 'border-violet-100/90 bg-[#FAF8FF]/70'
          }`}
        >
          {onOpenCreateTrx && (
            <button
              type="button"
              onClick={() => {
                closeMobileMenu();
                onOpenCreateTrx();
              }}
              className="tp-pill-btn w-full py-2.5 px-3 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C026D3] text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.58)] font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 border border-white/35 flex items-center justify-center">
                <Plus size={12} strokeWidth={2.8} />
              </span>
              <span>New Transaction</span>
            </button>
          )}

          <div
            className={`px-2 py-1.5 rounded-[16px] border flex items-center justify-between gap-1 ${
              isDark
                ? 'bg-[#181330]/90 border-violet-400/15'
                : 'bg-white border-violet-100/90 shadow-xs'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 pl-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.75)]" />
              <span className="text-[11px] font-extrabold truncate">
                {isMaster ? 'Maruf (Owner)' : 'Ops Admin'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {toggleTheme && (
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isDark
                      ? 'text-amber-300 hover:bg-violet-500/20'
                      : 'text-[#6D28D9] hover:bg-violet-50'
                  }`}
                >
                  {isDark ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              )}

              <button
                type="button"
                onClick={() => window.open('https://t.me/TrustPay_app', '_blank', 'noopener,noreferrer')}
                aria-label="Open TrustPay Telegram Bot"
                title="Open TrustPay Bot"
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isDark
                    ? 'text-violet-300 hover:bg-violet-500/20'
                    : 'text-[#64607D] hover:bg-violet-50 hover:text-[#6D28D9]'
                }`}
              >
                <ExternalLink size={13.5} />
              </button>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Lock Admin Vault"
                  title="Lock Admin Vault"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-500/12 transition-colors cursor-pointer"
                >
                  <LogOut size={13.5} />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          MOBILE TOP GLASS APP BAR (< 1024px)
          ==================================================================== */}
      <header
        className={`lg:hidden fixed top-0 inset-x-0 h-[62px] px-3.5 flex items-center justify-between gap-2 z-30 border-b backdrop-blur-2xl ${
          isDark
            ? 'bg-[#0C0A1C]/88 border-violet-400/14'
            : 'bg-[#F6F4FF]/88 border-violet-200/60'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openMobileMenu}
            aria-label="Open menu"
            className={`w-10 h-10 rounded-[14px] p-1.5 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
              isDark
                ? 'bg-[#16122C] border border-violet-400/20 shadow-sm'
                : 'bg-white border border-violet-100 shadow-[0_6px_16px_-6px_rgba(124,58,237,0.22)]'
            }`}
          >
            {brandLogo ? (
              <img src={brandLogo} alt="TrustPay" className="w-full h-full object-contain" />
            ) : (
              <Menu size={18} className="text-[#7C3AED]" />
            )}
          </button>

          <div className="min-w-0">
            <span className="font-black text-[14px] tracking-tight block leading-none truncate">
              Trust Pay
            </span>
            <span className="text-[10px] font-extrabold text-[#7C3AED] dark:text-violet-300 block mt-0.5 truncate">
              {currentTitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {totalPending > 0 && (
            <button
              type="button"
              onClick={handlePendingJump}
              aria-label={`${totalPending} pending requests`}
              className={`tp-pill-btn relative w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                isDark
                  ? 'bg-[#181330] border border-violet-400/20 text-violet-200'
                  : 'bg-white border border-violet-100 text-[#15112B] shadow-[0_6px_16px_-6px_rgba(124,58,237,0.22)]'
              }`}
            >
              <Bell size={15} />
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {totalPending}
              </span>
            </button>
          )}

          {toggleTheme && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className={`tp-pill-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                isDark
                  ? 'bg-[#181330] border border-violet-400/20 text-amber-300'
                  : 'bg-white border border-violet-100 text-[#6D28D9] shadow-[0_6px_16px_-6px_rgba(124,58,237,0.22)]'
              }`}
            >
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          )}

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-full text-[11px] font-extrabold ${
              isDark
                ? 'bg-emerald-500/12 border border-emerald-400/25 text-emerald-300'
                : 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] shadow-[0_6px_16px_-8px_rgba(16,185,129,0.35)]'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="hidden xs:inline sm:inline">Connected</span>
          </span>
        </div>
      </header>

      {/* ====================================================================
          MAIN CONTENT COLUMN + DESKTOP FLOATING HEADER BAR
          ==================================================================== */}
      <div className="flex-1 ml-0 lg:ml-[262px] flex flex-col min-w-0 w-full relative z-10">
        {/* Desktop Top Floating Pearl-Glass Header Bar */}
        <header
          className={`hidden lg:flex sticky top-3 z-20 mx-6 xl:mx-8 mt-3 h-[62px] px-4 rounded-[22px] items-center justify-between gap-4 transition-all ${
            isDark
              ? 'bg-[#120F24]/82 backdrop-blur-2xl border border-violet-400/15 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.06)]'
              : 'bg-white/82 backdrop-blur-2xl border border-violet-200/70 shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14),0_2px_8px_-2px_rgba(21,17,43,0.04),inset_0_1px_0_rgba(255,255,255,0.95)]'
          }`}
        >
          {/* Left Greeting / Breadcrumb Pill (inspired by Image 2 greeting pill) */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-extrabold tracking-tight ${
                isDark
                  ? 'bg-[#1B1636]/90 border-violet-400/25 text-violet-200 shadow-[0_6px_18px_-8px_rgba(139,92,246,0.4)]'
                  : 'bg-white border-violet-100 text-[#6D28D9] shadow-[0_8px_22px_-10px_rgba(124,58,237,0.22)]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)] shrink-0" />
              <span className={isDark ? 'text-violet-300/80' : 'text-[#7C3AED]'}>TrustPay</span>
              <span className="opacity-45">·</span>
              <span className={isDark ? 'text-white' : 'text-[#15112B]'}>{currentTitle}</span>
            </div>

            {totalPending > 0 && (
              <button
                type="button"
                onClick={handlePendingJump}
                className={`tp-pill-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black cursor-pointer ${
                  isDark
                    ? 'bg-rose-500/15 border border-rose-400/30 text-rose-300 hover:bg-rose-500/22'
                    : 'bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100/80'
                }`}
              >
                <Bell size={12.5} className="animate-bounce" />
                <span>{totalPending} Pending</span>
              </button>
            )}
          </div>

          {/* Right Executive Controls: New Transaction Pill + Circular Theme Button + Connected Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            {onOpenCreateTrx && (
              <button
                type="button"
                onClick={onOpenCreateTrx}
                className="tp-pill-btn h-10 pl-2.5 pr-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C026D3] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_26px_-8px_rgba(124,58,237,0.58)] cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-white/20 border border-white/35 flex items-center justify-center">
                  <Plus size={13.5} strokeWidth={2.75} />
                </span>
                <span>New Transaction</span>
              </button>
            )}

            {toggleTheme && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className={`tp-pill-btn w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer ${
                  isDark
                    ? 'bg-[#1A1533] border-violet-400/22 text-amber-300 shadow-[0_6px_18px_-6px_rgba(0,0,0,0.6)] hover:border-violet-400/40'
                    : 'bg-white border-violet-100 text-[#6D28D9] shadow-[0_8px_20px_-6px_rgba(124,58,237,0.22)] hover:border-violet-200'
                }`}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}

            <div
              title={userTonAddress ? `TON: ${userTonAddress}` : 'TrustPay Executive Cloud Connected'}
              className={`h-10 px-3.5 rounded-full border inline-flex items-center gap-2 text-xs font-extrabold select-none ${
                isDark
                  ? 'bg-emerald-500/12 border-emerald-400/28 text-emerald-300 shadow-[0_8px_20px_-10px_rgba(16,185,129,0.45)]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#059669] shadow-[0_8px_20px_-10px_rgba(16,185,129,0.35)]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
              <span>Connected</span>
            </div>
          </div>
        </header>

        {/* Main Animated Workspace */}
        <main className="flex-1 px-4 pt-[76px] pb-28 lg:px-6 xl:px-8 lg:pt-5 lg:pb-12 overflow-x-hidden min-w-0 w-full">
          <div key={location.pathname} className="tp-page-in tp-workspace max-w-[1440px] w-full mx-auto">
            {children}
          </div>
        </main>
      </div>

      {/* Floating Proactive AI Buddy */}
      {renderSlot(FloatingBuddyComp, { apiBase, isDark })}

      {/* ====================================================================
          MOBILE FLOATING GLASSMORPHIC BOTTOM PILL BAR (< 1024px)
          Inspired directly by TrustPay MiniApp Home Page floating capsule
          ==================================================================== */}
      <nav
        aria-label="Mobile Navigation"
        className={`lg:hidden fixed bottom-3 inset-x-3 max-w-[440px] mx-auto h-[66px] px-2 grid grid-cols-5 items-center gap-1 z-30 rounded-full backdrop-blur-2xl ${
          isDark
            ? 'bg-[#120F24]/92 border border-violet-400/20 shadow-[0_18px_44px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]'
            : 'bg-white/92 border border-violet-200/80 shadow-[0_16px_38px_-10px_rgba(109,40,217,0.22),0_2px_10px_-3px_rgba(21,17,43,0.06),inset_0_1px_0_rgba(255,255,255,0.98)]'
        }`}
      >
        {mobileTabs.map((tab) => {
          const active = location.pathname === tab.path;
          const IconComp = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => handleNavigate(tab.path)}
              className={`h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all duration-200 active:scale-95 ${
                active
                  ? isDark
                    ? 'bg-gradient-to-b from-violet-500/32 to-purple-700/24 border border-violet-400/45 text-violet-100 shadow-[0_6px_20px_-4px_rgba(139,92,246,0.52),inset_0_1px_0_rgba(255,255,255,0.14)] font-black'
                    : 'bg-gradient-to-b from-white via-[#F5EEFF] to-[#EDE2FF] border border-violet-200/95 text-[#7C3AED] shadow-[0_6px_18px_-4px_rgba(124,58,237,0.34),inset_0_1px_0_rgba(255,255,255,1)] font-black'
                  : isDark
                    ? 'text-[#9D96B8] hover:text-violet-200 font-semibold'
                    : 'text-[#64607D] hover:text-[#15112B] font-semibold'
              }`}
            >
              <IconComp size={18} strokeWidth={active ? 2.4 : 2} />
              <span className="text-[9.5px] leading-none tracking-tight">{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={openMobileMenu}
          className={`relative h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all duration-200 active:scale-95 ${
            mobileMenuOpen
              ? isDark
                ? 'bg-violet-500/28 border border-violet-400/40 text-violet-100 font-black'
                : 'bg-[#F3ECFF] border border-violet-200 text-[#7C3AED] font-black'
              : isDark
                ? 'text-[#9D96B8] hover:text-violet-200 font-semibold'
                : 'text-[#64607D] hover:text-[#15112B] font-semibold'
          }`}
        >
          <Menu size={18} strokeWidth={2.1} />
          <span className="text-[9.5px] leading-none tracking-tight">More</span>
          {totalPending > 0 && (
            <span className="absolute top-2 right-3 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#120F24] animate-pulse" />
          )}
        </button>
      </nav>
    </div>
  );
}

export default TrustPayShell;
