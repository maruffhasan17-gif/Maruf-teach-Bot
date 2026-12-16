import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  Crown,
  Users,
  Wallet,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Clock,
  ArrowRight,
  ChevronDown,
  Lock,
  RefreshCw,
  AlertCircle,
  Maximize2,
  X,
  Edit3
} from 'lucide-react';
import { fetchNftPassesStatus, claimNftPass } from '../api';
import { isSoundEnabled } from '../utils/appPreferences';

const playAppSound = (type = 'tap') => {
  if (!isSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else if (type === 'open') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(840, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.start();
      osc.stop(ctx.currentTime + 0.065);
    }
  } catch (_) {}
};

const openExternalUrl = (url) => {
  if (!url) return;
  try {
    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch (_) {}
  window.open(url, '_blank', 'noopener,noreferrer');
};

const SHORT_ADDR = (addr) => {
  const s = String(addr || '').trim();
  if (s.length <= 16) return s;
  return `${s.slice(0, 7)}...${s.slice(-6)}`;
};

export default function NftPassesPage({
  user,
  balance = 0,
  lang = 'en',
  darkMode = true,
  onGoToReferral,
  onGoToAddMoney,
  reloadData
}) {
  const isBn = lang === 'bn';
  const connectedTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  const [loading, setLoading] = useState(true);
  const [statusData, setStatusData] = useState(null);
  const [walletInput, setWalletInput] = useState('');
  const [editingWallet, setEditingWallet] = useState(false);
  const [claimingType, setClaimingType] = useState('');
  const [confirmPass, setConfirmPass] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMint, setSuccessMint] = useState(null);
  const [mintStageIdx, setMintStageIdx] = useState(0);
  const [inspectPass, setInspectPass] = useState(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const pollTimerRef = useRef(null);
  const pioneerSectionRef = useRef(null);

  const fireNftConfetti = useCallback(() => {
    try {
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.56 },
        colors: ['#A855F7', '#D946EF', '#10B981', '#38BDF8', '#FFFFFF']
      });
      setTimeout(() => {
        confetti({
          particleCount: 40,
          spread: 95,
          origin: { y: 0.48 },
          colors: ['#E879F9', '#7C3AED', '#34D399']
        });
      }, 240);
    } catch (_) {}
  }, []);

  const effectiveAddress = (walletInput || connectedTonAddress || '').trim();

  useEffect(() => {
    if (connectedTonAddress && !walletInput) {
      setWalletInput(connectedTonAddress);
    }
  }, [connectedTonAddress, walletInput]);

  const loadStatus = useCallback(async (silent = false, forcePoll = false) => {
    if (!user?.id) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetchNftPassesStatus(user.id, forcePoll);
      if (res?.success) {
        setStatusData(res);
        // Real-time update inside Celebration Modal when mint flips from 'in_queue' -> 'ready' on-chain!
        setSuccessMint((prev) => {
          if (!prev) return prev;
          const matchedPass = (res.passes || []).find((p) => p.id === prev.passType);
          const freshMint = matchedPass?.mintRecord;
          if (freshMint && freshMint.status === 'ready' && prev.status !== 'ready') {
            fireNftConfetti();
            playAppSound('success');
            return { ...prev, ...freshMint, status: 'ready' };
          }
          return prev;
        });
      }
    } catch (err) {
      if (!silent) setErrorMsg(err.message || 'Could not load NFT passes.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user?.id, fireNftConfetti]);

  useEffect(() => {
    loadStatus(false, false);
  }, [loadStatus]);

  // Animate minting ritual steps while API call is in progress
  useEffect(() => {
    if (!claimingType) {
      setMintStageIdx(0);
      return;
    }
    setMintStageIdx(0);
    const t1 = setTimeout(() => setMintStageIdx(1), 750);
    const t2 = setTimeout(() => setMintStageIdx(2), 1850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [claimingType]);

  // Fast 4.5s real-time polling whenever any owned pass (or celebration modal) is still 'in_queue'
  useEffect(() => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    const hasPending =
      (statusData?.passes || []).some((p) => p.mintRecord?.status === 'in_queue') ||
      successMint?.status === 'in_queue';
    if (hasPending) {
      pollTimerRef.current = setInterval(() => {
        loadStatus(true, true);
      }, 4500);
    }
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [statusData, successMint?.status, loadStatus]);

  const triggerHaptic = (type = 'light') => {
    try {
      if (type === 'success' || type === 'error') {
        window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(type);
      } else {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(type);
      }
    } catch (_) {}
  };

  const openInspector = (pass) => {
    triggerHaptic('medium');
    playAppSound('open');
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
    setInspectPass(pass);
  };

  const handleInspectPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 24;
    const rx = (0.5 - py) * 24;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const handleOpenClaim = (pass) => {
    setErrorMsg('');
    triggerHaptic('medium');
    playAppSound('tap');

    if (pass.owned || pass.soldOut) return;

    if (pass.id === 'pioneer' && !pass.eligible) {
      if (onGoToReferral) onGoToReferral();
      return;
    }

    if (pass.id === 'royal' && Number(statusData?.balance ?? balance) < pass.priceBdt) {
      setErrorMsg(
        isBn
          ? `Royal Pass কিনতে কমপক্ষে ৳${pass.priceBdt} ব্যালেন্স লাগবে। আগে অ্যাড মানি করুন।`
          : `You need at least ৳${pass.priceBdt} BDT balance for Royal Pass. Please Add Money first.`
      );
      return;
    }

    setConfirmPass(pass);
  };

  const handleConfirmMint = async () => {
    if (!confirmPass || claimingType) return;
    if (!effectiveAddress) {
      setErrorMsg(
        isBn
          ? 'আগে আপনার Tonkeeper ওয়ালেট কানেক্ট করুন অথবা TON অ্যাড্রেস (UQ...) দিন।'
          : 'Please connect Tonkeeper or paste your TON wallet address (UQ...) first.'
      );
      return;
    }

    setErrorMsg('');
    const targetPass = confirmPass;
    setConfirmPass(null);
    setClaimingType(targetPass.id);
    triggerHaptic('medium');

    try {
      const res = await claimNftPass({
        userId: user.id,
        passType: targetPass.id,
        walletAddress: effectiveAddress
      });
      if (res?.success) {
        triggerHaptic('success');
        playAppSound('success');
        fireNftConfetti();
        setSuccessMint(res.mint);
        await loadStatus(true, true);
        if (reloadData) reloadData();
      }
    } catch (err) {
      triggerHaptic('error');
      setErrorMsg(err.message || (isBn ? 'মিন্ট করা যায়নি, আবার চেষ্টা করুন।' : 'Could not mint NFT. Please try again.'));
    } finally {
      setClaimingType('');
    }
  };

  const handleConnectTonkeeper = async () => {
    triggerHaptic('light');
    playAppSound('tap');
    try {
      await tonConnectUI.openModal();
    } catch (_) {}
  };

  const scrollToFreePass = () => {
    triggerHaptic('light');
    playAppSound('tap');
    pioneerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeRefs = Number(statusData?.activeReferrals || 0);
  const currentBal = Number(statusData?.balance ?? balance ?? 0);
  const passes = statusData?.passes || [];
  const royalPass = passes.find((p) => p.id === 'royal') || {
    id: 'royal',
    name: 'TrustPay Royal Pass',
    shortName: 'Royal Pass',
    priceBdt: 20,
    maxSupply: 50,
    minted: 0,
    remaining: 50,
    soldOut: false,
    owned: false
  };
  const pioneerPass = passes.find((p) => p.id === 'pioneer') || {
    id: 'pioneer',
    name: 'TrustPay Pioneer Pass',
    shortName: 'Pioneer Pass',
    priceBdt: 0,
    requiredReferrals: 10,
    maxSupply: 50,
    minted: 0,
    remaining: 50,
    soldOut: false,
    eligible: activeRefs >= 10,
    owned: false
  };

  const refsLeft = Math.max(0, 10 - activeRefs);

  return (
    <div className="space-y-6 pb-10">
      {/* Pro-Level Scoped Animations */}
      <style>{`
        @keyframes tpNftHeroEntry {
          0% { opacity: 0; transform: translateY(28px) scale(0.86) rotateX(14deg); filter: blur(6px); }
          60% { opacity: 1; transform: translateY(-4px) scale(1.02) rotateX(-2deg); filter: blur(0px); }
          100% { opacity: 1; transform: translateY(0) scale(1) rotateX(0deg); filter: blur(0px); }
        }
        @keyframes tpNftFloat {
          0%, 100% { transform: translateY(0px) rotate(-0.6deg); }
          50% { transform: translateY(-10px) rotate(0.8deg); }
        }
        @keyframes tpNftOrbit {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes tpNftSheen {
          0% { transform: translateX(-140%) skewX(-24deg); opacity: 0; }
          25% { opacity: 0.55; }
          50% { transform: translateX(180%) skewX(-24deg); opacity: 0; }
          100% { transform: translateX(180%) skewX(-24deg); opacity: 0; }
        }
        @keyframes tpLightboxPop {
          0% { opacity: 0; transform: scale(0.72) translateY(24px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        .tp-nft-hero-entry {
          animation: tpNftHeroEntry 0.78s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tp-nft-float {
          animation: tpNftFloat 4.2s ease-in-out infinite;
          will-change: transform;
        }
        .tp-nft-orbit {
          animation: tpNftOrbit 14s linear infinite;
          will-change: transform;
        }
        .tp-nft-sheen {
          animation: tpNftSheen 4.4s ease-in-out infinite;
        }
        .tp-lightbox-pop {
          animation: tpLightboxPop 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* GLOBAL ERROR NOTICE */}
      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/35 text-rose-400 text-[12px] font-semibold flex items-start gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <span>{errorMsg}</span>
            {(errorMsg.includes('Add Money') || errorMsg.includes('অ্যাড মানি')) && onGoToAddMoney && (
              <button
                type="button"
                onClick={onGoToAddMoney}
                className="ml-2 underline font-black text-rose-300 cursor-pointer"
              >
                {isBn ? 'অ্যাড মানি →' : 'Add Money →'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          STAGE 1 — PRO-LEVEL CINEMATIC ROYAL PASS (ELITE EDITION) SHOWCASE HERO
          ======================================================================== */}
      <section
        className={`tp-nft-hero-entry relative overflow-hidden rounded-[32px] border px-5 pt-5 pb-5 ${
          darkMode
            ? 'bg-gradient-to-b from-[#1A0B36] via-[#0F0821] to-[#080513] border-fuchsia-500/40 shadow-[0_26px_60px_-18px_rgba(217,70,239,0.5)]'
            : 'bg-gradient-to-b from-purple-100/90 via-white to-fuchsia-50/70 border-fuchsia-300/80 shadow-[0_22px_50px_-18px_rgba(168,85,247,0.3)]'
        }`}
      >
        {/* Volumetric Neon Purple-Magenta Spotlight Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[310px] h-[310px] rounded-full blur-3xl opacity-45"
          style={{ background: 'radial-gradient(circle, #D946EF 0%, #7C3AED 48%, transparent 72%)' }}
        />

        {/* Top Header Bar: Guaranteed Single-Line Compact Pills (Zero 2-Line Wrapping!) */}
        <div className="relative z-10 flex items-center justify-between gap-1.5 flex-nowrap">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9.5px] font-black tracking-wide text-white whitespace-nowrap shrink-0 shadow-[0_6px_18px_-4px_rgba(217,70,239,0.75)]"
            style={{ background: 'linear-gradient(135deg, #9333EA 0%, #D946EF 100%)' }}
          >
            <Crown size={10.5} className="shrink-0" />
            <span>{isBn ? 'VIP · লিমিটেড ৫০' : 'VIP · LIMITED 50'}</span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border whitespace-nowrap shrink-0 ${
              darkMode
                ? 'bg-white/[0.06] border-fuchsia-400/30 text-fuchsia-300'
                : 'bg-purple-50 border-purple-200 text-purple-700'
            }`}>
              {loading ? '...' : (isBn ? `বাকি ${royalPass.remaining}/${royalPass.maxSupply}` : `${royalPass.remaining}/${royalPass.maxSupply} Left`)}
            </span>
            {statusData?.collectionUrl && (
              <button
                type="button"
                onClick={() => openExternalUrl(statusData.collectionUrl)}
                className={`p-1.5 rounded-full border transition active:scale-90 cursor-pointer shrink-0 ${
                  darkMode ? 'bg-white/[0.06] border-white/15 text-fuchsia-300' : 'bg-white border-purple-200 text-purple-700'
                }`}
                title="View Collection on Getgems"
              >
                <ExternalLink size={12} />
              </button>
            )}
          </div>
        </div>

        {/* CENTERPIECE — HUGE FLOATING 3D ROYAL PASS ARTWORK (TAP TO ENLARGE!) */}
        <div className="relative z-10 flex flex-col items-center mt-5 mb-4">
          <button
            type="button"
            onClick={() => openInspector(royalPass)}
            className="relative group cursor-pointer focus:outline-none active:scale-95 transition-transform"
            aria-label="Inspect Royal Pass NFT"
          >
            {/* Rotating Conic Halo Ring */}
            <div
              aria-hidden="true"
              className="tp-nft-orbit absolute -inset-3 rounded-[34px] opacity-65 blur-[10px] pointer-events-none"
              style={{
                background: 'conic-gradient(from 0deg, #7C3AED, #E879F9, #38BDF8, #D946EF, #7C3AED)'
              }}
            />

            {/* Floating 3D Card Container */}
            <div
              className="tp-nft-float relative w-[228px] h-[228px] sm:w-[244px] sm:h-[244px] rounded-[28px] p-[2.5px] shadow-[0_24px_50px_-10px_rgba(217,70,239,0.7)]"
              style={{ background: 'linear-gradient(135deg, #E879F9 0%, #9333EA 50%, #38BDF8 100%)' }}
            >
              <div className="relative w-full h-full rounded-[25.5px] overflow-hidden bg-[#070410]">
                <img
                  src="/app/nft-royal-pass.jpg"
                  alt="TrustPay Royal Pass Elite Edition"
                  className="w-full h-full object-cover"
                />
                {/* Moving Holographic Glass Sheen */}
                <div
                  aria-hidden="true"
                  className="tp-nft-sheen pointer-events-none absolute inset-y-0 w-1/2"
                  style={{
                    background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.34) 50%, transparent 100%)'
                  }}
                />
                {/* Subtle Tap-to-Zoom Pill */}
                <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-full bg-black/65 border border-white/20 text-white text-[9.5px] font-bold flex items-center gap-1 backdrop-blur-sm">
                  <Maximize2 size={10} />
                  <span>{isBn ? 'বড় করে দেখুন' : 'Tap 3D'}</span>
                </span>
              </div>
            </div>
          </button>

          {/* Title & Tagline */}
          <h2 className={`text-[22px] font-black tracking-tight mt-5 text-center leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            TrustPay Royal Pass
          </h2>
          <p className={`text-[12px] font-medium text-center mt-1 max-w-[290px] leading-relaxed ${darkMode ? 'text-fuchsia-100/75' : 'text-slate-600'}`}>
            {isBn
              ? 'আল্ট্রা-রেয়ার ৩ডি ডায়মন্ড ক্রাউন VIP কালেক্টিবল — সরাসরি আপনার Tonkeeper Collectibles-এ স্থায়ীভাবে সেভ হবে।'
              : 'Ultra-rare 3D diamond crown VIP collectible minted straight to your Tonkeeper Collectibles.'}
          </p>
        </div>

        {/* Supply Meter + Price Strip */}
        <div className={`relative z-10 p-3 rounded-2xl border mb-3.5 ${
          darkMode ? 'bg-black/35 border-white/10' : 'bg-white/85 border-purple-200/80'
        }`}>
          <div className="flex items-center justify-between text-[11px] font-black mb-1.5">
            <span className={darkMode ? 'text-slate-300' : 'text-slate-600'}>
              {isBn ? 'মিন্ট প্রাইস (অ্যাপ ব্যালেন্স)' : 'Exclusive Mint Price'}
            </span>
            <span className="text-[17px] font-black bg-gradient-to-r from-fuchsia-400 via-purple-300 to-cyan-300 bg-clip-text text-transparent">
              ৳{royalPass.priceBdt} BDT
            </span>
          </div>
          <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-purple-200/70'}`}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, Math.max(6, (royalPass.minted / Math.max(1, royalPass.maxSupply)) * 100))}%`,
                background: 'linear-gradient(90deg, #7C3AED 0%, #E879F9 100%)'
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-bold mt-1.5">
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
              {isBn ? `মিন্ট হয়েছে: ${royalPass.minted}টি` : `Minted: ${royalPass.minted}`}
            </span>
            <span className="text-fuchsia-400">
              {isBn ? `মোট সাপ্লাই: ${royalPass.maxSupply}টি` : `Total Cap: ${royalPass.maxSupply}`}
            </span>
          </div>
        </div>

        {/* Royal Pass Primary CTA or Owned Status */}
        <div className="relative z-10">
          {loading ? (
            <div className="h-12 w-full rounded-2xl bg-white/10 animate-pulse" />
          ) : royalPass.owned ? (
            <OwnedPassFooter mint={royalPass.mintRecord} darkMode={darkMode} isBn={isBn} onRefresh={() => loadStatus(true)} />
          ) : (
            <button
              type="button"
              disabled={royalPass.soldOut || claimingType === 'royal'}
              onClick={() => handleOpenClaim(royalPass)}
              className="w-full py-3.5 rounded-2xl text-[14px] font-black text-white flex items-center justify-center gap-2 transition active:scale-[0.97] cursor-pointer shadow-[0_14px_32px_-6px_rgba(217,70,239,0.75)] disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #D946EF 100%)' }}
            >
              <Crown size={16} />
              <span>
                {royalPass.soldOut
                  ? (isBn ? 'স্টক শেষ (Sold Out)' : 'Sold Out')
                  : (isBn ? `৳${royalPass.priceBdt} দিয়ে Royal Pass নিন` : `Mint Royal Pass · ৳${royalPass.priceBdt}`)}
              </span>
            </button>
          )}
        </div>

        {/* Smooth Scroll Hint Down to Free Pioneer Pass */}
        <button
          type="button"
          onClick={scrollToFreePass}
          className={`relative z-10 w-full mt-4 pt-3 border-t flex items-center justify-center gap-1.5 text-[11px] font-bold cursor-pointer transition active:opacity-70 ${
            darkMode ? 'border-white/[0.08] text-emerald-300/90' : 'border-purple-200/70 text-emerald-700'
          }`}
        >
          <Sparkles size={12} />
          <span>{isBn ? 'নিচে স্ক্রল করে ফ্রি NFT দেখুন (১০ রেফার)' : 'Scroll down for FREE Pioneer NFT (10 Referrals)'}</span>
          <ChevronDown size={14} className="animate-bounce" />
        </button>
      </section>

      {/* ========================================================================
          STAGE 2 — SCROLL-REVEALED FREE PIONEER PASS (10 REFERRALS MILESTONE)
          ======================================================================== */}
      <section
        ref={pioneerSectionRef}
        className={`relative overflow-hidden rounded-[32px] border px-5 pt-5 pb-5 ${
          darkMode
            ? 'bg-gradient-to-b from-[#0C1929] via-[#0A0F1F] to-[#080915] border-emerald-500/35 shadow-[0_22px_50px_-18px_rgba(16,185,129,0.38)]'
            : 'bg-gradient-to-b from-emerald-50/90 via-white to-purple-50/60 border-emerald-300/80 shadow-[0_18px_40px_-16px_rgba(16,185,129,0.22)]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-[280px] h-[280px] rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, #10B981 0%, #7C3AED 55%, transparent 75%)' }}
        />

        {/* Top Bar — Single-Line Compact Pills */}
        <div className="relative z-10 flex items-center justify-between gap-1.5 flex-nowrap">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9.5px] font-black tracking-wide bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border border-emerald-400/35 whitespace-nowrap shrink-0">
            <Users size={10.5} className="shrink-0" />
            <span>{isBn ? 'ফ্রি · ১০ রেফার' : 'FREE · 10 REFERRALS'}</span>
          </span>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border whitespace-nowrap shrink-0 ${
            darkMode ? 'bg-white/[0.06] border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}>
            {loading ? '...' : (isBn ? `বাকি ${pioneerPass.remaining}/${pioneerPass.maxSupply}` : `${pioneerPass.remaining}/${pioneerPass.maxSupply} Left`)}
          </span>
        </div>

        {/* CENTERPIECE — HUGE FLOATING 3D PIONEER PASS ARTWORK (TAP TO ENLARGE!) */}
        <div className="relative z-10 flex flex-col items-center mt-5 mb-4">
          <button
            type="button"
            onClick={() => openInspector(pioneerPass)}
            className="relative group cursor-pointer focus:outline-none active:scale-95 transition-transform"
            aria-label="Inspect Pioneer Pass NFT"
          >
            <div
              aria-hidden="true"
              className="tp-nft-orbit absolute -inset-3 rounded-[34px] opacity-55 blur-[10px] pointer-events-none"
              style={{
                background: 'conic-gradient(from 90deg, #10B981, #7C3AED, #38BDF8, #10B981)'
              }}
            />
            <div
              className="tp-nft-float relative w-[216px] h-[216px] sm:w-[232px] sm:h-[232px] rounded-[28px] p-[2.5px] shadow-[0_22px_44px_-10px_rgba(16,185,129,0.55)]"
              style={{ background: 'linear-gradient(135deg, #34D399 0%, #7C3AED 60%, #A855F7 100%)' }}
            >
              <div className="relative w-full h-full rounded-[25.5px] overflow-hidden bg-[#070512]">
                <img
                  src="/app/nft-pioneer-pass.jpg?v=2"
                  alt="TrustPay Pioneer Pass"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="tp-nft-sheen pointer-events-none absolute inset-y-0 w-1/2"
                  style={{
                    background: 'linear-gradient(90deg, transparent 0%, rgba(52,211,153,0.28) 50%, transparent 100%)'
                  }}
                />
                <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-full bg-black/65 border border-white/20 text-white text-[9.5px] font-bold flex items-center gap-1 backdrop-blur-sm">
                  <Maximize2 size={10} />
                  <span>{isBn ? 'বড় করে দেখুন' : 'Tap 3D'}</span>
                </span>
              </div>
            </div>
          </button>

          <h2 className={`text-[21px] font-black tracking-tight mt-5 text-center leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            TrustPay Pioneer Pass
          </h2>
          <p className={`text-[12px] font-medium text-center mt-1 max-w-[290px] leading-relaxed ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>
            {isBn
              ? '১০ জন অ্যাক্টিভ বন্ধুকে রেফার করলেই একদম ৳০ খরচে এই লিমিটেড এডিশন TON NFT আপনার Tonkeeper-এ ক্লেইম করুন।'
              : 'Invite 10 active friends to TrustPay and unlock this Limited Edition TON NFT 100% FREE.'}
          </p>
        </div>

        {/* 10-REFERRAL VISUAL MILESTONE TRACKER */}
        <div className={`relative z-10 p-3.5 rounded-2xl border mb-3.5 ${
          darkMode ? 'bg-black/35 border-emerald-500/20' : 'bg-white/90 border-emerald-200/80'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <p className={`text-[11px] font-black ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {isBn ? 'রেফারেল টার্গেট (ফ্রি আনলক)' : 'Referral Unlock Milestone'}
              </p>
              <p className={`text-[10.5px] font-semibold mt-0.5 ${refsLeft === 0 ? 'text-emerald-400' : (darkMode ? 'text-slate-400' : 'text-slate-500')}`}>
                {refsLeft === 0
                  ? (isBn ? 'অভিনন্দন! ১০টি রেফার সম্পন্ন — এখনই ক্লেইম করুন!' : 'Target reached! You can claim FREE right now!')
                  : (isBn ? `আরো মাত্র ${refsLeft} জন অ্যাক্টিভ রেফার করলেই ফ্রি পাবেন!` : `Only ${refsLeft} more active referral${refsLeft === 1 ? '' : 's'} needed to unlock!`)}
              </p>
            </div>
            <div className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[13px] font-black shrink-0 tabular-nums">
              {Math.min(10, activeRefs)}/10
            </div>
          </div>

          {/* 10 Visual Milestone Step Dots */}
          <div className="grid grid-cols-10 gap-1.5 mb-2.5">
            {Array.from({ length: 10 }, (_, idx) => {
              const done = idx < activeRefs;
              return (
                <div
                  key={idx}
                  className={`h-7 rounded-lg flex items-center justify-center text-[10px] font-black border transition-all ${
                    done
                      ? 'bg-emerald-500 border-emerald-300 text-white shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                      : darkMode
                        ? 'bg-white/[0.04] border-white/10 text-slate-500'
                        : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </div>
              );
            })}
          </div>

          {/* Continuous Progress Bar */}
          <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, (activeRefs / 10) * 100)}%`,
                background: 'linear-gradient(90deg, #7C3AED 0%, #10B981 100%)'
              }}
            />
          </div>
        </div>

        {/* Pioneer Pass CTA or Owned Status */}
        <div className="relative z-10">
          {loading ? (
            <div className="h-12 w-full rounded-2xl bg-white/10 animate-pulse" />
          ) : pioneerPass.owned ? (
            <OwnedPassFooter mint={pioneerPass.mintRecord} darkMode={darkMode} isBn={isBn} onRefresh={() => loadStatus(true)} />
          ) : pioneerPass.eligible ? (
            <button
              type="button"
              disabled={pioneerPass.soldOut || claimingType === 'pioneer'}
              onClick={() => handleOpenClaim(pioneerPass)}
              className="w-full py-3.5 rounded-2xl text-[14px] font-black text-white flex items-center justify-center gap-2 transition active:scale-[0.97] cursor-pointer shadow-[0_12px_28px_-6px_rgba(16,185,129,0.65)] disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)' }}
            >
              <Sparkles size={16} />
              <span>
                {pioneerPass.soldOut
                  ? (isBn ? 'স্টক শেষ (Sold Out)' : 'Sold Out')
                  : (isBn ? 'ফ্রি Pioneer Pass ক্লেইম করুন!' : 'Claim FREE Pioneer Pass!')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onGoToReferral && onGoToReferral()}
              className="w-full py-3.5 rounded-2xl text-[13.5px] font-black text-white flex items-center justify-center gap-2 transition active:scale-[0.97] cursor-pointer shadow-[0_12px_26px_-8px_rgba(16,185,129,0.45)]"
              style={{ background: 'linear-gradient(135deg, #4F46E5 0%, #059669 100%)' }}
            >
              <Lock size={14} />
              <span>
                {isBn
                  ? `আরো ${refsLeft} জন ইনভাইট করে আনলক করুন`
                  : `Invite ${refsLeft} More Friend${refsLeft === 1 ? '' : 's'} to Unlock`}
              </span>
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </section>

      {/* ========================================================================
          STAGE 3 — COMPACT TONKEEPER RECEIVER WALLET BAR (CLEAN, NON-CLUTTERING)
          ======================================================================== */}
      <div className={`rounded-[24px] border p-3.5 ${
        darkMode ? 'bg-[#0E0B1D]/90 border-white/[0.08]' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, #0098EA 0%, #7C3AED 100%)' }}
            >
              <Wallet size={16} />
            </div>
            <div className="min-w-0">
              <p className={`text-[11px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {isBn ? 'Tonkeeper রিসিভার ওয়ালেট' : 'Tonkeeper Receiver Wallet'}
              </p>
              <p className={`text-[12px] font-mono font-black truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {effectiveAddress ? SHORT_ADDR(effectiveAddress) : (isBn ? 'কানেক্ট করা নেই' : 'Not Connected')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!connectedTonAddress && (
              <button
                type="button"
                onClick={handleConnectTonkeeper}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black text-white cursor-pointer active:scale-95"
                style={{ background: 'linear-gradient(135deg, #0098EA 0%, #7C3AED 100%)' }}
              >
                {isBn ? 'কানেক্ট' : 'Connect'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingWallet((v) => !v)}
              className={`p-2 rounded-xl border cursor-pointer active:scale-90 ${
                darkMode ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Edit Address"
            >
              <Edit3 size={13} />
            </button>
          </div>
        </div>

        {editingWallet && (
          <div className="mt-2.5">
            <input
              type="text"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder={isBn ? 'UQ... বা EQ... Tonkeeper অ্যাড্রেস বসান' : 'Paste UQ.../EQ... Tonkeeper wallet address'}
              className={`w-full text-[11.5px] font-mono px-3 py-2 rounded-xl border outline-none ${
                darkMode
                  ? 'bg-[#140F28] border-fuchsia-500/35 text-white placeholder:text-slate-500'
                  : 'bg-slate-50 border-purple-300 text-slate-900'
              }`}
            />
          </div>
        )}

        <div className={`mt-3 pt-2.5 border-t flex items-center gap-2 text-[10.5px] font-medium ${
          darkMode ? 'border-white/[0.06] text-slate-400' : 'border-slate-100 text-slate-500'
        }`}>
          <ShieldCheck size={14} className="text-fuchsia-400 shrink-0" />
          <span>
            {isBn
              ? 'সব পাস আসল TON Blockchain-এ ভেরিফায়েড এবং Tonkeeper → Collectibles ও Getgems-এ দেখা যাবে।'
              : 'All passes are verified on TON Blockchain and visible in Tonkeeper Collectibles & Getgems.'}
          </span>
        </div>
      </div>

      {/* ========================================================================
          FULL-SCREEN FLOATING 3D INTERACTIVE NFT LIGHTBOX (TAP ANY NFT!)
          ======================================================================== */}
      {inspectPass && (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-5 bg-[#05030C]/92 backdrop-blur-xl"
          onClick={() => setInspectPass(null)}
        >
          {/* Top Close Button */}
          <button
            type="button"
            onClick={() => setInspectPass(null)}
            aria-label="Close"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center active:scale-90 cursor-pointer"
          >
            <X size={20} />
          </button>

          <div
            className="tp-lightbox-pop flex flex-col items-center w-full max-w-[360px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Interactive 3D Floating Card */}
            <div
              onMouseMove={handleInspectPointerMove}
              onTouchMove={handleInspectPointerMove}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
              onTouchEnd={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
              className="relative w-[84vw] max-w-[330px] aspect-square cursor-grab active:cursor-grabbing"
              style={{ perspective: '1000px' }}
            >
              {/* Massive Volumetric Halo Behind Floating Card */}
              <div
                aria-hidden="true"
                className="tp-nft-orbit absolute -inset-5 rounded-[42px] opacity-65 blur-2xl pointer-events-none"
                style={{
                  background: inspectPass.id === 'royal'
                    ? 'conic-gradient(from 0deg, #7C3AED, #E879F9, #38BDF8, #D946EF, #7C3AED)'
                    : 'conic-gradient(from 0deg, #10B981, #7C3AED, #38BDF8, #10B981)'
                }}
              />

              <div
                className="relative w-full h-full rounded-[34px] p-[3px] shadow-[0_32px_70px_-10px_rgba(217,70,239,0.75)] transition-transform duration-150 ease-out"
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  background: inspectPass.id === 'royal'
                    ? 'linear-gradient(135deg, #F0ABFC 0%, #9333EA 50%, #38BDF8 100%)'
                    : 'linear-gradient(135deg, #34D399 0%, #7C3AED 55%, #C084FC 100%)'
                }}
              >
                <div className="relative w-full h-full rounded-[31px] overflow-hidden bg-[#070410]">
                  <img
                    src={inspectPass.id === 'royal' ? '/app/nft-royal-pass.jpg' : '/app/nft-pioneer-pass.jpg?v=2'}
                    alt={inspectPass.name}
                    className="w-full h-full object-cover select-none pointer-events-none"
                    draggable={false}
                  />
                  {/* Live Finger-Following Specular Glare */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28) 0%, transparent 58%)`
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Lightbox Caption & Quick Action */}
            <div className="mt-6 text-center space-y-2 w-full">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-black text-fuchsia-300">
                {inspectPass.id === 'royal' ? <Crown size={12} /> : <Sparkles size={12} />}
                <span>
                  {inspectPass.id === 'royal'
                    ? (isBn ? 'TrustPay এলিট VIP · লিমিটেড ৫০' : 'TRUSTPAY ELITE VIP · LIMITED 50')
                    : (isBn ? '১০ রেফার রিওয়ার্ড · লিমিটেড ৫০' : '10 REFERRAL REWARD · LIMITED 50')}
                </span>
              </div>
              <h3 className="text-[22px] font-black text-white tracking-tight">{inspectPass.name}</h3>
              <p className="text-[11px] font-medium text-slate-300/80">
                {isBn ? 'কার্ডের উপর আঙুল ঘুরিয়ে ৩ডি গ্লো দেখুন ✨' : 'Drag finger across card for live 3D holographic tilt ✨'}
              </p>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setInspectPass(null)}
                  className="flex-1 py-2.5 rounded-2xl text-[12.5px] font-bold bg-white/10 border border-white/15 text-white cursor-pointer"
                >
                  {isBn ? 'বন্ধ করুন' : 'Close'}
                </button>
                {!inspectPass.owned && !inspectPass.soldOut && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectPass;
                      setInspectPass(null);
                      handleOpenClaim(target);
                    }}
                    className="flex-[1.5] py-2.5 rounded-2xl text-[12.5px] font-black text-white cursor-pointer"
                    style={{
                      background: inspectPass.id === 'royal'
                        ? 'linear-gradient(135deg, #7C3AED 0%, #D946EF 100%)'
                        : 'linear-gradient(135deg, #059669 0%, #10B981 100%)'
                    }}
                  >
                    {inspectPass.id === 'royal'
                      ? (isBn ? `৳${inspectPass.priceBdt} দিয়ে নিন` : `Buy Now · ৳${inspectPass.priceBdt}`)
                      : inspectPass.eligible
                        ? (isBn ? 'ফ্রি ক্লেইম করুন' : 'Claim FREE')
                        : (isBn ? 'বন্ধুদের ইনভাইট করুন' : 'Invite Friends')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          CONFIRMATION MODAL
          ======================================================================== */}
      {confirmPass && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !claimingType && setConfirmPass(null)}
        >
          <div
            className={`w-full max-w-sm rounded-[28px] border p-5 space-y-4 ${
              darkMode
                ? 'bg-[#120C24] border-fuchsia-500/35 text-white shadow-2xl'
                : 'bg-white border-purple-200 text-slate-900 shadow-2xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <img
                src={confirmPass.id === 'royal' ? '/app/nft-royal-pass.jpg' : '/app/nft-pioneer-pass.jpg?v=2'}
                alt={confirmPass.name}
                className="w-16 h-16 rounded-2xl object-cover border border-fuchsia-500/40"
              />
              <div>
                <p className="text-[10.5px] font-black uppercase tracking-wider text-fuchsia-400">
                  {confirmPass.priceBdt > 0 ? (isBn ? 'কনফার্ম পারচেজ' : 'Confirm Mint') : (isBn ? 'ফ্রি ক্লেইম' : 'Free Claim')}
                </p>
                <h3 className="text-[16px] font-black leading-tight">{confirmPass.name}</h3>
                <p className="text-[12px] font-bold text-emerald-400 mt-0.5">
                  {confirmPass.priceBdt > 0
                    ? `${isBn ? 'কাটবে' : 'Cost'}: ৳${confirmPass.priceBdt} BDT (${isBn ? 'ব্যালেন্স' : 'Bal'}: ৳${currentBal.toFixed(2)})`
                    : (isBn ? 'সম্পূর্ণ ফ্রি (৳০)' : '100% FREE (৳0)')}
                </p>
              </div>
            </div>

            <div className={`p-3 rounded-2xl border text-[11px] ${darkMode ? 'bg-black/40 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <p className={`font-bold mb-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {isBn ? 'রিসিভার Tonkeeper ওয়ালেট:' : 'Receiver Tonkeeper Address:'}
              </p>
              <p className="font-mono text-[11px] break-all font-bold">
                {effectiveAddress || (isBn ? 'কোনো অ্যাড্রেস দেওয়া হয়নি!' : 'No TON address entered!')}
              </p>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={Boolean(claimingType)}
                onClick={() => setConfirmPass(null)}
                className={`flex-1 py-2.5 rounded-2xl text-[12.5px] font-bold border cursor-pointer ${
                  darkMode ? 'bg-white/5 border-white/10 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={Boolean(claimingType) || !effectiveAddress}
                onClick={handleConfirmMint}
                className="flex-[1.5] py-2.5 rounded-2xl text-[12.5px] font-black text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #9333EA 0%, #D946EF 100%)' }}
              >
                {claimingType ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>{isBn ? 'মিন্ট হচ্ছে...' : 'Minting...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>{isBn ? 'কনফার্ম ও মিন্ট' : 'Confirm & Mint'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          PRO-LEVEL LIVE MINTING RITUAL ANIMATION OVERLAY (WHILE API RUNS)
          ======================================================================== */}
      {claimingType && (
        <div className="fixed inset-0 z-[75] flex flex-col items-center justify-center p-6 bg-[#06030F]/92 backdrop-blur-xl">
          <div className="relative flex flex-col items-center text-center max-w-xs w-full space-y-5">
            {/* Spinning Neon Portal + Levitating Transparent 3D Card */}
            <div className="relative w-44 h-44 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="tp-nft-orbit absolute inset-0 rounded-full blur-xl opacity-75"
                style={{
                  background: claimingType === 'royal'
                    ? 'conic-gradient(from 0deg, #7C3AED, #E879F9, #38BDF8, #D946EF, #7C3AED)'
                    : 'conic-gradient(from 0deg, #10B981, #7C3AED, #38BDF8, #10B981)'
                }}
              />
              <div className="tp-nft-orbit absolute inset-2 rounded-full border-2 border-dashed border-fuchsia-400/60" />
              <img
                src={claimingType === 'royal' ? '/app/nft-royal-floating.png' : '/app/nft-pioneer-pass.jpg?v=2'}
                alt="Minting NFT"
                className={`tp-nft-float relative z-10 object-contain ${
                  claimingType === 'royal' ? 'w-32 h-36' : 'w-28 h-28 rounded-2xl border-2 border-emerald-400/60'
                }`}
                style={{ filter: 'drop-shadow(0 16px 32px rgba(217,70,239,0.75))' }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-300 text-[10.5px] font-black">
                <Loader2 size={12} className="animate-spin" />
                <span>{isBn ? 'TON ব্লকচেইনে মিন্ট হচ্ছে...' : 'MINTING ON TON BLOCKCHAIN'}</span>
              </div>
              <h3 className="text-[19px] font-black text-white">
                {claimingType === 'royal' ? 'TrustPay Royal Pass' : 'TrustPay Pioneer Pass'}
              </h3>
            </div>

            {/* Live 3-Step Minting Progress Tracker */}
            <div className="w-full space-y-2 text-left bg-white/[0.05] border border-white/10 rounded-2xl p-3.5">
              {[
                isBn ? 'লিমিটেড সিরিয়াল নম্বর রিজার্ভ করা হচ্ছে' : 'Securing your Limited Edition serial',
                isBn ? 'TON ব্লকচেইনে NFT তৈরি হচ্ছে' : 'Broadcasting NFT to TON Blockchain',
                isBn ? 'আপনার Tonkeeper ওয়ালেটে পাঠানো হচ্ছে' : 'Delivering directly to Tonkeeper wallet'
              ].map((label, idx) => {
                const done = mintStageIdx > idx;
                const active = mintStageIdx === idx;
                return (
                  <div key={idx} className="flex items-center gap-2.5 text-[11.5px] font-bold">
                    {done ? (
                      <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    ) : active ? (
                      <Loader2 size={15} className="text-fuchsia-400 animate-spin shrink-0" />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0" />
                    )}
                    <span className={done ? 'text-emerald-300' : active ? 'text-white' : 'text-slate-500'}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          SUCCESS CELEBRATION MODAL (WITH LIVE ON-CHAIN TONKEEPER DELIVERY TRACKER)
          ======================================================================== */}
      {successMint && (
        <div
          className="fixed inset-0 z-[72] flex items-center justify-center p-4 bg-black/82 backdrop-blur-md"
          onClick={() => setSuccessMint(null)}
        >
          <div
            className={`tp-lightbox-pop w-full max-w-sm rounded-[30px] border p-5 text-center space-y-3.5 ${
              darkMode
                ? 'bg-gradient-to-b from-[#1A0D35] to-[#0C0818] border-fuchsia-500/50 text-white shadow-[0_28px_70px_-12px_rgba(217,70,239,0.65)]'
                : 'bg-white border-purple-200 text-slate-900 shadow-2xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mx-auto w-44 h-44 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="tp-nft-orbit absolute inset-1 rounded-full blur-xl opacity-65"
                style={{ background: 'conic-gradient(from 0deg, #10B981, #D946EF, #7C3AED, #10B981)' }}
              />
              {successMint.passType === 'royal' ? (
                <img
                  src="/app/nft-royal-floating.png"
                  alt={successMint.passName}
                  className="tp-nft-float relative z-10 w-36 h-40 object-contain"
                  style={{ filter: 'drop-shadow(0 16px 28px rgba(217,70,239,0.7))' }}
                />
              ) : (
                <div className="tp-nft-float relative z-10 w-36 h-36 rounded-3xl overflow-hidden border-2 border-emerald-400/70 shadow-[0_0_35px_rgba(16,185,129,0.55)]">
                  <img
                    src="/app/nft-pioneer-pass.jpg?v=2"
                    alt={successMint.passName}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {successMint.status === 'ready' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-400 text-[11px] font-black">
                <CheckCircle2 size={13} />
                <span>{isBn ? 'Tonkeeper ওয়ালেটে পৌঁছে গেছে ✓' : 'Delivered to Tonkeeper ✓'}</span>
              </div>
            ) : successMint.mode === 'cnft' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-400 text-[11px] font-black">
                <Clock size={13} />
                <span>{isBn ? 'cNFT ব্যাচে সংরক্ষিত ✓' : 'Reserved in cNFT Batch ✓'}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/45 text-fuchsia-300 text-[11px] font-black">
                <Loader2 size={13} className="animate-spin" />
                <span>{isBn ? 'ওয়ালেটে ডেলিভারি হচ্ছে (~১৫ সে.)...' : 'Delivering On-Chain (~15s)...'}</span>
              </div>
            )}

            <h3 className="text-[19px] font-black leading-tight">{successMint.passName}</h3>
            <p className={`text-[12px] leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {successMint.status === 'ready'
                ? (isBn
                    ? 'অভিনন্দন! আপনার আসল TON NFT সফলভাবে আপনার Tonkeeper → Collectibles-এ ডেলিভারি সম্পন্ন হয়েছে!'
                    : 'Congrats! Your real TON NFT has been delivered straight into your Tonkeeper Collectibles!')
                : successMint.mode === 'cnft'
                  ? (isBn
                      ? 'আপনার NFT সফলভাবে cNFT ড্রপ ব্যাচে যুক্ত হয়েছে! ব্যাচ পাবলিশ হলেই আপনার Tonkeeper Collectibles-এ দেখা যাবে।'
                      : 'Your pass is reserved in the cNFT drop batch and will appear in Tonkeeper once the batch publishes!')
                  : (isBn
                      ? 'ব্লকচেইনে কনফার্মেশন চলছে — কয়েক সেকেন্ডের মধ্যেই আপনার Tonkeeper → Collectibles-এ অটোমেটিক চলে যাবে!'
                      : 'Confirming on TON Blockchain right now — it will automatically appear in your Tonkeeper Collectibles in seconds!')}
            </p>
            <div className="flex gap-2.5 pt-1">
              {successMint.getgemsUrl && (
                <button
                  type="button"
                  onClick={() => openExternalUrl(successMint.getgemsUrl)}
                  className="flex-1 py-2.5 rounded-2xl text-[12px] font-black text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #D946EF 100%)' }}
                >
                  <span>Getgems</span>
                  <ExternalLink size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSuccessMint(null)}
                className={`flex-1 py-2.5 rounded-2xl text-[12px] font-bold border cursor-pointer ${
                  darkMode ? 'bg-white/8 border-white/15 text-white' : 'bg-slate-100 border-slate-200 text-slate-900'
                }`}
              >
                {isBn ? 'ঠিক আছে' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OwnedPassFooter({ mint, darkMode, isBn, onRefresh }) {
  const isReady = mint?.status === 'ready';
  const isCnft = mint?.status === 'staged_cnft';
  return (
    <div
      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
        darkMode ? 'bg-emerald-500/12 border-emerald-500/35' : 'bg-emerald-50 border-emerald-200'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isReady ? (
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
        ) : (
          <Clock size={18} className="text-amber-400 shrink-0" />
        )}
        <div className="min-w-0">
          <p className={`text-[12px] font-black truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            {mint?.passName || (isBn ? 'সংগ্রহ সম্পন্ন' : 'Owned')}
          </p>
          <p className={`text-[10.5px] font-semibold ${isReady ? 'text-emerald-400' : 'text-amber-400'}`}>
            {isReady
              ? (isBn ? 'Tonkeeper-এ ডেলিভার্ড ✓' : 'Delivered to Tonkeeper ✓')
              : isCnft
                ? (isBn ? 'cNFT ব্যাচে সংরক্ষিত (পাবলিশ অপেক্ষায়)' : 'Reserved in cNFT Drop Batch')
                : (isBn ? 'ব্লকচেইনে মিন্ট হচ্ছে (~২০ সে.)' : 'Minting on-chain (~20s)...')}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {!isReady && !isCnft && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer active:scale-90"
            title="Refresh"
          >
            <RefreshCw size={13} />
          </button>
        )}
        {mint?.getgemsUrl && (
          <button
            type="button"
            onClick={() => openExternalUrl(mint.getgemsUrl)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black text-white flex items-center gap-1 cursor-pointer active:scale-95"
            style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #D946EF 100%)' }}
          >
            <span>{isBn ? 'দেখুন' : 'View'}</span>
            <ExternalLink size={10} />
          </button>
        )}
      </div>
    </div>
  );
}
