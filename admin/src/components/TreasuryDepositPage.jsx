import React, { useState, useRef, useEffect } from 'react';
import {
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  ArrowDownToLine,
  ChevronDown,
  Loader2,
  Fuel,
  Wallet,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';

// Preserved lightweight icon helpers for any sibling imports
export function NetworkLogo({ networkId = 'TON', size = 24 }) {
  const isTon = String(networkId).toUpperCase() === 'TON';
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.4)) }}
      className={`inline-flex items-center justify-center rounded-full font-black text-white shrink-0 shadow-xs ${
        isTon
          ? 'bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500'
          : 'bg-gradient-to-br from-amber-400 to-amber-500'
      }`}
    >
      {isTon ? 'TON' : 'BSC'}
    </span>
  );
}

export function AssetLogo({ symbol = 'USDT', size = 22 }) {
  const isGram = String(symbol).toUpperCase() === 'GRAM';
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.44)) }}
      className={`inline-flex items-center justify-center rounded-full font-black text-white shrink-0 shadow-xs ${
        isGram
          ? 'bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500'
          : 'bg-gradient-to-br from-emerald-500 to-teal-500'
      }`}
    >
      {isGram ? 'G' : '$'}
    </span>
  );
}

export function ExchangeLogo({ name = 'Binance' }) {
  return (
    <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wide bg-violet-50/90 text-violet-700 border border-violet-200/70 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/25">
      {name}
    </span>
  );
}

// Delicate botanical lotus line-art watermark echoing TrustPay Pearl-Glass aesthetic
function LotusWatermark({ className = '' }) {
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M110 170C110 170 72 142 66 96C62 66 86 38 110 22C134 38 158 66 154 96C148 142 110 170 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 50 154 28 114C16 92 24 66 44 54C66 74 86 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 170 154 192 114C204 92 196 66 176 54C154 74 134 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 36 164 14 134C32 122 58 124 84 142"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path
        d="M110 170C110 170 184 164 206 134C188 122 162 124 136 142"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path d="M110 24V170" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

export default function TreasuryDepositPage({ useBotDataHook, useThemeHook, apiBase }) {
  const { data, refreshing, refresh } = useBotDataHook();
  const themeCtx = useThemeHook();
  const isDark = themeCtx?.isDark ?? themeCtx?.theme === 'dark';
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  // ONLY TrustPay's 2 Real Active Networks: TON Network & BEP-20 (BSC)
  const [selectedNet, setSelectedNet] = useState('TON');
  const [netDropdownOpen, setNetDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tkAsset, setTkAsset] = useState('GRAM');
  const [tkAmt, setTkAmt] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNetDropdownOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setNetDropdownOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const showToast = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 3000);
  };

  const isTon = selectedNet === 'TON';
  const activeAddress = isTon ? (data.tonAddress || '') : (data.evmAddress || '');
  const explorerUrl = isTon
    ? `https://tonviewer.com/${activeAddress}`
    : `https://bscscan.com/address/${activeAddress}`;

  const gramBal = parseFloat(data.gramBalance || data.tonNativeBalance || data.tonBalance || 0) || 0;
  const tonUsdt = parseFloat(data.tonUsdtBalance || 0) || 0;
  const bepUsdt = parseFloat(data.bep20UsdtBalance || 0) || 0;
  const bnbBal = parseFloat(data.evmBalance || data.networkBalances?.BEP20?.native || 0) || 0;

  const NETWORKS = [
    {
      id: 'TON',
      title: 'TON Network',
      badge: 'TON Mainnet',
      sub: 'GRAM & USDT (Jetton)',
      summary: `${gramBal.toFixed(2)} GRAM · $${tonUsdt.toFixed(2)} USDT`
    },
    {
      id: 'BEP20',
      title: 'BNB Smart Chain (BEP-20)',
      badge: 'BSC Mainnet',
      sub: 'USDT & BNB Gas Reserve',
      summary: `$${bepUsdt.toFixed(2)} USDT · ${bnbBal.toFixed(4)} BNB`
    }
  ];

  const activeNetMeta = NETWORKS.find((n) => n.id === selectedNet) || NETWORKS[0];

  const handleCopy = () => {
    if (!activeAddress) return;
    navigator.clipboard?.writeText(activeAddress).catch(() => {});
    setCopied(true);
    showToast(`${isTon ? 'TON' : 'BEP-20'} deposit address copied!`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTonkeeperSend = async () => {
    const amt = parseFloat(tkAmt);
    if (!amt || amt <= 0) return showToast('Enter a valid amount');
    if (!userTonAddress) return showToast('Connect Tonkeeper wallet in sidebar first');
    setSending(true);
    try {
      let tx;
      if (tkAsset === 'GRAM') {
        tx = {
          validUntil: Math.floor(Date.now() / 1000) + 300,
          messages: [{ address: data.tonAddress, amount: Math.floor(amt * 1e9).toString() }]
        };
      } else {
        const r = await fetch(`${apiBase}/api/admin/build-deposit-tx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ asset: 'USDT', amount: amt, userAddress: userTonAddress })
        });
        const j = await r.json();
        tx = j.tx || j;
      }
      await tonConnectUI.sendTransaction(tx);
      setTkAmt('');
      showToast('Deposit sent via Tonkeeper!');
      setTimeout(() => refresh(), 3000);
    } catch (e) {
      showToast(e.message || 'Cancelled');
    } finally {
      setSending(false);
    }
  };

  // TrustPay Botanical Pearl-Glass styling primitives
  const pearlPod = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 rounded-[28px] shadow-[0_16px_40px_-14px_rgba(0,0,0,0.65)] text-slate-100'
    : 'bg-white border border-violet-200/70 rounded-[28px] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] text-[#1E1B4B]';

  const softInset = isDark
    ? 'bg-[#0B0A18]/90 border border-violet-500/20'
    : 'bg-[#F8F6FE]/90 border border-violet-200/65';

  const pillBtn = isDark
    ? 'bg-[#181630] hover:bg-[#1E1B3B] border border-violet-500/25 text-slate-100'
    : 'bg-white hover:bg-violet-50/70 border border-violet-200/80 text-[#1E1B4B] shadow-[0_6px_18px_-8px_rgba(109,40,217,0.18)]';

  const formatSplit = (val, decimals) => {
    const [whole, frac] = Number(val || 0).toFixed(decimals).split('.');
    return { whole: Number(whole).toLocaleString(), frac };
  };

  const gramParts = formatSplit(gramBal, 3);
  const tonUsdtParts = formatSplit(tonUsdt, 2);
  const bepUsdtParts = formatSplit(bepUsdt, 2);
  const bnbParts = formatSplit(bnbBal, 4);

  return (
    <div className="tp-tab-in space-y-6 pb-8">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 text-white text-xs font-extrabold shadow-[0_14px_30px_-8px_rgba(124,58,237,0.55)] flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* PEARL-GLASS HERO HEADER & BUY-STYLE NETWORK DROPDOWN */}
      <div className={`relative overflow-visible p-5 sm:p-6 ${pearlPod}`}>
        <LotusWatermark
          className={`absolute -right-6 -top-6 w-52 h-48 ${
            isDark ? 'text-violet-400/[0.06]' : 'text-violet-400/[0.14]'
          }`}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left Identity */}
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(124,58,237,0.45)]">
              <ArrowDownToLine size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  2 Active Mainnets
                </span>
                <span className="text-[11px] font-bold tracking-wide text-violet-600 dark:text-violet-300">
                  Treasury Deposit Studio
                </span>
              </div>
              <h1 className="text-2xl sm:text-[28px] font-black tracking-tight leading-tight text-[#1E1B4B] dark:text-white">
                Deposit Crypto
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                শুধুমাত্র TrustPay-র আসল ২টি নেটওয়ার্ক — TON Network ও BEP-20 (BSC)।
              </p>
            </div>
          </div>

          {/* Right Controls: Buy-Page-Style Network Dropdown + Refresh */}
          <div className="flex flex-wrap items-center gap-3">
            <div ref={dropdownRef} className="relative min-w-[260px] sm:min-w-[295px] flex-1 sm:flex-none">
              <button
                type="button"
                onClick={() => setNetDropdownOpen((o) => !o)}
                aria-expanded={netDropdownOpen}
                className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-[#17152D] hover:bg-[#1E1B3A] border-violet-500/30 text-white'
                    : 'bg-white hover:bg-violet-50/50 border-violet-200/90 text-[#1E1B4B] shadow-[0_8px_22px_-10px_rgba(109,40,217,0.18)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <NetworkLogo networkId={selectedNet} size={30} />
                  <div className="text-left min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-300 leading-none mb-0.5">
                      Deposit Network
                    </div>
                    <div className="text-xs sm:text-[13px] font-black truncate">
                      {activeNetMeta.title}
                    </div>
                  </div>
                </div>
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 ${
                    isDark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-600'
                  } ${netDropdownOpen ? 'rotate-180' : ''}`}
                >
                  <ChevronDown size={15} />
                </span>
              </button>

              {netDropdownOpen && (
                <div
                  className={`tp-tab-in absolute right-0 left-0 mt-2 p-2 rounded-[22px] border z-40 space-y-1.5 ${
                    isDark
                      ? 'bg-[#131127] border-violet-500/30 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.8)]'
                      : 'bg-white border-violet-200/80 shadow-[0_20px_46px_-14px_rgba(109,40,217,0.24)]'
                  }`}
                >
                  <div className="px-2.5 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Select Active Network (2)
                  </div>
                  {NETWORKS.map((net) => {
                    const active = selectedNet === net.id;
                    return (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => {
                          setSelectedNet(net.id);
                          setNetDropdownOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                          active
                            ? isDark
                              ? 'bg-violet-500/15 border-violet-400/45 text-white'
                              : 'bg-violet-50/90 border-violet-300/80 text-[#1E1B4B]'
                            : isDark
                              ? 'bg-transparent border-transparent hover:bg-white/[0.04] text-slate-200'
                              : 'bg-transparent border-transparent hover:bg-violet-50/40 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <NetworkLogo networkId={net.id} size={30} />
                          <div className="min-w-0">
                            <div className="text-xs font-black truncate">{net.title}</div>
                            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                              {net.sub}
                            </div>
                            <div className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {net.summary}
                            </div>
                          </div>
                        </div>
                        {active && (
                          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0">
                            <Check size={13} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => refresh()}
              disabled={refreshing}
              className={`h-11 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-65 ${pillBtn}`}
            >
              {refreshing ? (
                <Loader2 size={14} className="animate-spin text-violet-600 dark:text-violet-400" />
              ) : (
                <RefreshCw size={14} className="text-violet-600 dark:text-violet-400" />
              )}
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN 2-COLUMN PEARL-GLASS DEPOSIT STUDIO */}
      <div key={selectedNet} className="tp-tab-in grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT POD: QR & COPY ADDRESS */}
        <div className={`lg:col-span-5 p-6 flex flex-col items-center space-y-5 ${pearlPod}`}>
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <NetworkLogo networkId={selectedNet} size={28} />
              <div>
                <div className="text-xs font-black text-[#1E1B4B] dark:text-white leading-tight">
                  {activeNetMeta.title}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {activeNetMeta.badge}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {isTon ? 'No Memo Needed' : 'BEP-20 Only'}
            </span>
          </div>

          {/* Crisp QR Frame (explicitly kept light for reliable scanning in dark mode) */}
          <div
            data-keep-light="true"
            className="p-4 rounded-[24px] bg-white border border-violet-200/75 shadow-[0_12px_30px_-12px_rgba(109,40,217,0.22)]"
          >
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(activeAddress || 'TrustPay')}`}
              alt="Deposit QR"
              className="w-48 h-48 block rounded-xl"
            />
          </div>

          {/* Address Capsule */}
          <div className="w-full space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isTon ? 'TON Mainnet Address' : 'BEP-20 (BSC) Deposit Address'}
              </span>
              <span className="text-[10px] font-bold text-violet-600 dark:text-violet-300">
                Tap to select
              </span>
            </div>

            <div className={`p-3.5 rounded-2xl space-y-3 ${softInset}`}>
              <p className="text-xs font-mono font-semibold break-all select-all leading-relaxed text-[#1E1B4B] dark:text-slate-100">
                {activeAddress || 'Loading address...'}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1">
                <a
                  href={explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-3.5 py-2 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-all ${pillBtn}`}
                >
                  <span>{isTon ? 'Tonviewer' : 'BscScan'}</span>
                  <ExternalLink size={12} className="text-violet-600 dark:text-violet-400" />
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!activeAddress}
                  className={`px-5 py-2 rounded-full text-white text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                    copied
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_10px_22px_-8px_rgba(16,185,129,0.55)]'
                      : 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 hover:brightness-105 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)]'
                  }`}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied!' : 'Copy Address'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT STACK: LIVE BALANCES, SUPPORTED ASSETS & INSTANT TONKEEPER */}
        <div className="lg:col-span-7 space-y-6">
          {/* LIVE BALANCES PEARL POD */}
          <div className={`p-6 space-y-5 ${pearlPod}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-violet-50 border border-violet-200/70 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center">
                  <Wallet size={17} />
                </span>
                <div>
                  <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                    Live Treasury Balances
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Real-time on-chain balances for {activeNetMeta.title}
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full text-[10px] font-extrabold bg-violet-50 text-violet-700 border border-violet-200/70 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/25">
                {isTon ? 'TON Vault' : 'BSC Vault'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {isTon ? (
                <>
                  <div className={`p-4 rounded-[22px] flex flex-col justify-between gap-3 ${softInset}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Current GRAM Balance
                      </span>
                      <span className="w-9 h-9 rounded-2xl bg-violet-100/80 border border-violet-200/80 dark:bg-violet-500/15 dark:border-violet-500/25 flex items-center justify-center">
                        <AssetLogo symbol="GRAM" size={22} />
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-[28px] font-black tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
                        {gramParts.whole}
                        <span className="text-lg font-extrabold text-slate-400 dark:text-slate-500">
                          .{gramParts.frac}
                        </span>
                      </span>
                      <span className="text-xs font-black text-violet-600 dark:text-violet-300">GRAM</span>
                    </div>
                  </div>

                  <div className={`p-4 rounded-[22px] flex flex-col justify-between gap-3 ${softInset}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Current TON USDT
                      </span>
                      <span className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/25 flex items-center justify-center">
                        <AssetLogo symbol="USDT" size={22} />
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl sm:text-[28px] font-black tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                        ${tonUsdtParts.whole}
                        <span className="text-lg font-extrabold opacity-65">.{tonUsdtParts.frac}</span>
                      </span>
                      <span className="text-xs font-extrabold text-slate-400 ml-1">USDT</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className={`p-4 rounded-[22px] flex flex-col justify-between gap-3 ${softInset}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Current BEP-20 USDT
                      </span>
                      <span className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/25 flex items-center justify-center">
                        <AssetLogo symbol="USDT" size={22} />
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl sm:text-[28px] font-black tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                        ${bepUsdtParts.whole}
                        <span className="text-lg font-extrabold opacity-65">.{bepUsdtParts.frac}</span>
                      </span>
                      <span className="text-xs font-extrabold text-slate-400 ml-1">USDT</span>
                    </div>
                  </div>

                  <div className={`p-4 rounded-[22px] flex flex-col justify-between gap-3 ${softInset}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        BNB Gas Reserve
                      </span>
                      <span className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 dark:bg-amber-500/15 dark:border-amber-500/25 dark:text-amber-400 flex items-center justify-center">
                        <Fuel size={17} />
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-[28px] font-black tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
                        {bnbParts.whole}
                        <span className="text-lg font-extrabold text-slate-400 dark:text-slate-500">
                          .{bnbParts.frac}
                        </span>
                      </span>
                      <span className="text-xs font-black text-amber-500">BNB</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Supported Deposits Strip */}
            <div className={`p-4 rounded-[22px] space-y-2.5 ${softInset}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#1E1B4B] dark:text-white">
                  <span className="w-7 h-7 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400 flex items-center justify-center">
                    <ShieldCheck size={15} />
                  </span>
                  <span>Supported Deposits ({isTon ? 'TON Network' : 'BNB Smart Chain BEP-20'})</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ExchangeLogo name="Binance" />
                  <ExchangeLogo name="Bybit" />
                  <ExchangeLogo name={isTon ? 'Tonkeeper' : 'Trust Wallet'} />
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isTon ? (
                  <>
                    একই TON অ্যাড্রেসে <b>GRAM</b> এবং <b>USDT (TON)</b> দুটোই রিসিভ হবে — Binance, Bybit, OKX, বা Tonkeeper থেকে সরাসরি পাঠান (মেমো লাগবে না)।
                  </>
                ) : (
                  <>
                    একই BEP-20 অ্যাড্রেসে <b>USDT (BEP-20)</b> এবং গ্যাস ফির জন্য <b>BNB (BEP-20)</b> রিসিভ হবে — Binance / Bybit / Trust Wallet থেকে BEP-20 সিলেক্ট করে পাঠান।
                  </>
                )}
              </p>
            </div>
          </div>

          {/* INSTANT DEPOSIT VIA CONNECTED TONKEEPER POD */}
          {isTon && (
            <div className={`p-6 space-y-4 ${pearlPod}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(16,185,129,0.45)]">
                    <Sparkles size={16} />
                  </span>
                  <div>
                    <h3 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                      Instant Deposit via Connected Tonkeeper
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Sign & send directly to your TrustPay TON treasury in one tap
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                    userTonAddress
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/12 dark:text-amber-300 dark:border-amber-500/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      userTonAddress ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {userTonAddress
                    ? `${userTonAddress.slice(0, 5)}...${userTonAddress.slice(-4)}`
                    : 'Connect in Sidebar'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Asset Pill Switcher */}
                <div className={`p-1 rounded-full inline-flex items-center gap-1 ${softInset}`}>
                  {['GRAM', 'USDT'].map((a) => {
                    const active = tkAsset === a;
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setTkAsset(a)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 text-white shadow-[0_6px_16px_-6px_rgba(124,58,237,0.5)]'
                            : 'text-slate-500 hover:text-[#1E1B4B] dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <AssetLogo symbol={a} size={16} />
                        <span>{a}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Amount Input */}
                <div className="flex-1 min-w-[160px] relative">
                  <input
                    type="number"
                    step="any"
                    value={tkAmt}
                    onChange={(e) => setTkAmt(e.target.value)}
                    placeholder={`Amount (${tkAsset})`}
                    className={`w-full h-11 px-4 rounded-2xl text-sm font-black tabular-nums outline-none transition-all ${
                      isDark
                        ? 'bg-[#0B0A18] border border-violet-500/25 text-white focus:border-violet-400'
                        : 'bg-[#F8F6FE] border border-violet-200/80 text-[#1E1B4B] focus:border-violet-500 focus:bg-white'
                    }`}
                  />
                </div>

                {/* Emerald Gradient CTA with smooth spinner */}
                <button
                  type="button"
                  disabled={sending || !tkAmt}
                  onClick={handleTonkeeperSend}
                  className="h-11 px-5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)] transition-all cursor-pointer disabled:opacity-50"
                >
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                    {sending ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <ArrowDownToLine size={13} />
                    )}
                  </span>
                  <span>{sending ? 'Sending...' : 'Send Now'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
