import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';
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
  Lock,
  RefreshCw,
  AlertCircle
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
  const [claimingType, setClaimingType] = useState('');
  const [confirmPass, setConfirmPass] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMint, setSuccessMint] = useState(null);
  const pollTimerRef = useRef(null);

  const effectiveAddress = (walletInput || connectedTonAddress || '').trim();

  useEffect(() => {
    if (connectedTonAddress && !walletInput) {
      setWalletInput(connectedTonAddress);
    }
  }, [connectedTonAddress, walletInput]);

  const loadStatus = useCallback(async (silent = false) => {
    if (!user?.id) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetchNftPassesStatus(user.id);
      if (res?.success) {
        setStatusData(res);
      }
    } catch (err) {
      if (!silent) setErrorMsg(err.message || 'Could not load NFT passes.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  // Auto-poll every 9s if any owned pass is still 'in_queue' on Getgems
  useEffect(() => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    const hasPending = (statusData?.passes || []).some((p) => p.mintRecord?.status === 'in_queue');
    if (hasPending) {
      pollTimerRef.current = setInterval(() => {
        loadStatus(true);
      }, 9000);
    }
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [statusData, loadStatus]);

  const triggerHaptic = (type = 'light') => {
    try {
      if (type === 'success' || type === 'error') {
        window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(type);
      } else {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(type);
      }
    } catch (_) {}
  };

  const handleOpenClaim = (pass) => {
    setErrorMsg('');
    triggerHaptic('light');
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
    setClaimingType(confirmPass.id);
    triggerHaptic('medium');

    try {
      const res = await claimNftPass({
        userId: user.id,
        passType: confirmPass.id,
        walletAddress: effectiveAddress
      });
      if (res?.success) {
        triggerHaptic('success');
        playAppSound('success');
        setConfirmPass(null);
        setSuccessMint(res.mint);
        await loadStatus(true);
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

  const activeRefs = Number(statusData?.activeReferrals || 0);
  const currentBal = Number(statusData?.balance ?? balance ?? 0);
  const passes = statusData?.passes || [];
  const pioneerPass = passes.find((p) => p.id === 'pioneer');
  const royalPass = passes.find((p) => p.id === 'royal');

  return (
    <div className="space-y-4 pb-8">
      {/* HERO COLLECTION HEADER */}
      <div
        className={`relative overflow-hidden rounded-[26px] border p-4 ${
          darkMode
            ? 'bg-[#0C0919]/95 border-fuchsia-500/25 shadow-[0_18px_40px_-16px_rgba(168,85,247,0.35)]'
            : 'bg-white border-purple-200/80 shadow-[0_14px_32px_-14px_rgba(147,51,234,0.22)]'
        }`}
      >
        <div
          className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, #D946EF 0%, #7C3AED 55%, transparent 75%)' }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide bg-fuchsia-500/15 text-fuchsia-500 dark:text-fuchsia-300 border border-fuchsia-500/25 mb-2">
              <Sparkles size={11} />
              <span>{isBn ? 'অফিশিয়াল TON NFT কালেকশন' : 'OFFICIAL TON NFT PASSES'}</span>
            </div>
            <h2 className={`text-[18px] font-black tracking-tight leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              TrustPay Official Passes
            </h2>
            <p className={`text-[11.5px] font-medium mt-1 leading-relaxed ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>
              {isBn
                ? 'লিমিটেড ১০০টি অন-চেইন TON NFT। ১০টি রেফারে ফ্রি Pioneer Pass অথবা ৳২০ দিয়ে Royal Elite Pass আপনার Tonkeeper-এ নিন।'
                : 'Limited 100 on-chain TON NFTs. Unlock Pioneer Pass free via 10 referrals or claim the ultra-rare Royal Pass for ৳20 directly to Tonkeeper.'}
            </p>
          </div>
          {statusData?.collectionUrl && (
            <button
              type="button"
              onClick={() => openExternalUrl(statusData.collectionUrl)}
              className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold flex items-center gap-1 border transition active:scale-95 cursor-pointer ${
                darkMode
                  ? 'bg-white/[0.06] border-white/10 text-fuchsia-300 hover:bg-white/10'
                  : 'bg-purple-50 border-purple-200 text-purple-700'
              }`}
            >
              <span>Getgems</span>
              <ExternalLink size={11} />
            </button>
          )}
        </div>

        {/* TONKEEPER RECEIVING WALLET BAR */}
        <div
          className={`relative mt-3.5 p-2.5 rounded-2xl border ${
            darkMode ? 'bg-black/35 border-white/10' : 'bg-slate-50 border-slate-200/80'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className={`text-[10.5px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              <Wallet size={12} className="text-fuchsia-400" />
              {isBn ? 'আপনার Tonkeeper ওয়ালেট (যেখানে NFT যাবে)' : 'Your Tonkeeper Wallet (NFT Receiver)'}
            </span>
            {!connectedTonAddress && (
              <button
                type="button"
                onClick={handleConnectTonkeeper}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-black text-white cursor-pointer active:scale-95 transition"
                style={{ background: 'linear-gradient(135deg, #0098EA 0%, #7C3AED 100%)' }}
              >
                {isBn ? 'কানেক্ট করুন' : 'Connect'}
              </button>
            )}
          </div>
          <input
            type="text"
            value={walletInput}
            onChange={(e) => setWalletInput(e.target.value)}
            placeholder={isBn ? 'UQ... বা EQ... Tonkeeper অ্যাড্রেস দিন' : 'Connect Tonkeeper or paste UQ.../EQ... address'}
            className={`w-full text-[11.5px] font-mono px-3 py-2 rounded-xl border outline-none transition ${
              darkMode
                ? 'bg-[#120E24] border-white/10 text-white placeholder:text-slate-500 focus:border-fuchsia-500/60'
                : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-purple-500'
            }`}
          />
        </div>
      </div>

      {/* GLOBAL ERROR NOTICE */}
      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-[12px] font-semibold flex items-start gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <span>{errorMsg}</span>
            {errorMsg.includes('Add Money') || errorMsg.includes('অ্যাড মানি') ? (
              onGoToAddMoney && (
                <button
                  type="button"
                  onClick={onGoToAddMoney}
                  className="ml-2 underline font-black text-rose-300 cursor-pointer"
                >
                  {isBn ? 'অ্যাড মানি →' : 'Add Money →'}
                </button>
              )
            ) : null}
          </div>
        </div>
      )}

      {/* SKELETON LOADER (ZERO POP-IN) */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((k) => (
            <div
              key={k}
              className={`rounded-[26px] border p-4 animate-pulse ${
                darkMode ? 'bg-[#100C22]/90 border-white/[0.07]' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex gap-3.5">
                <div className={`w-28 h-28 rounded-2xl shrink-0 ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`} />
                <div className="flex-1 space-y-2.5 py-1">
                  <div className={`h-4 w-28 rounded-lg ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`} />
                  <div className={`h-5 w-40 rounded-lg ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`} />
                  <div className={`h-3 w-full rounded-lg ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`} />
                  <div className={`h-9 w-full rounded-xl ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* CARD 1: ROYAL VIP PASS (৳20 ELITE EDITION — FEATURED ON TOP!) */}
          {royalPass && (
            <div
              className={`relative overflow-hidden rounded-[28px] border p-4 ${
                darkMode
                  ? 'bg-gradient-to-b from-[#170C2E] via-[#0F0920] to-[#0B0718] border-fuchsia-500/40 shadow-[0_20px_45px_-16px_rgba(217,70,239,0.42)]'
                  : 'bg-gradient-to-b from-purple-50 via-white to-fuchsia-50/40 border-fuchsia-300/80 shadow-[0_16px_36px_-14px_rgba(168,85,247,0.28)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black text-white shadow-sm"
                  style={{ background: 'linear-gradient(135deg, #D946EF 0%, #7C3AED 100%)' }}
                >
                  <Crown size={11} />
                  <span>{isBn ? 'এলিট VIP এডিশন' : 'ELITE EDITION'}</span>
                </span>
                <span className={`text-[11px] font-black ${darkMode ? 'text-fuchsia-300' : 'text-purple-700'}`}>
                  {isBn ? `বাকি ${royalPass.remaining}/${royalPass.maxSupply}` : `${royalPass.remaining}/${royalPass.maxSupply} Left`}
                </span>
              </div>

              <div className="flex gap-3.5 items-center">
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-fuchsia-400/40 shadow-[0_10px_28px_-6px_rgba(217,70,239,0.55)] shrink-0 bg-[#080512]">
                  <img
                    src="/app/nft-royal-pass.jpg"
                    alt="TrustPay Royal Pass"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`text-[16px] font-black leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                    TrustPay Royal Pass
                  </h3>
                  <p className={`text-[11px] font-medium mt-1 leading-snug ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>
                    {isBn
                      ? 'আল্ট্রা-রেয়ার ৩ডি ডায়মন্ড ক্রাউন VIP NFT। আপনার Tonkeeper Collectibles-এ স্থায়ীভাবে সেভ হবে।'
                      : 'Ultra-rare 3D diamond crown VIP collectible minted straight to your Tonkeeper Collectibles.'}
                  </p>

                  {/* Supply Progress Bar */}
                  <div className="mt-2.5">
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-purple-200/70'}`}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(4, (royalPass.minted / royalPass.maxSupply) * 100))}%`,
                          background: 'linear-gradient(90deg, #A855F7 0%, #E879F9 100%)'
                        }}
                      />
                    </div>
                  </div>

                  {/* Price Row */}
                  <div className="flex items-center justify-between mt-2.5">
                    <span className={`text-[10.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {isBn ? 'মূল্য (ব্যালেন্স থেকে)' : 'Mint Price'}
                    </span>
                    <span className="text-[16px] font-black text-fuchsia-400">
                      ৳{royalPass.priceBdt} <span className="text-[10px] font-bold">BDT</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Action / Owned State */}
              <div className="mt-3.5">
                {royalPass.owned ? (
                  <OwnedPassFooter mint={royalPass.mintRecord} darkMode={darkMode} isBn={isBn} onRefresh={() => loadStatus(true)} />
                ) : (
                  <button
                    type="button"
                    disabled={royalPass.soldOut || claimingType === 'royal'}
                    onClick={() => handleOpenClaim(royalPass)}
                    className={`w-full py-3 rounded-2xl text-[13px] font-black text-white flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-[0_12px_26px_-8px_rgba(217,70,239,0.65)] disabled:opacity-50`}
                    style={{ background: 'linear-gradient(135deg, #9333EA 0%, #D946EF 100%)' }}
                  >
                    <Crown size={15} />
                    <span>
                      {royalPass.soldOut
                        ? (isBn ? 'সব স্টক শেষ (Sold Out)' : 'Sold Out')
                        : (isBn ? `৳${royalPass.priceBdt} দিয়ে Royal Pass নিন` : `Buy & Mint Royal Pass (৳${royalPass.priceBdt})`)}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* CARD 2: PIONEER PASS (FREE — 10 VERIFIED REFERRALS) */}
          {pioneerPass && (
            <div
              className={`relative overflow-hidden rounded-[28px] border p-4 ${
                darkMode
                  ? 'bg-gradient-to-b from-[#0E1526] via-[#0B0E1D] to-[#090B17] border-emerald-500/30 shadow-[0_16px_38px_-16px_rgba(16,185,129,0.28)]'
                  : 'bg-gradient-to-b from-emerald-50/70 via-white to-purple-50/40 border-emerald-200/90 shadow-[0_14px_30px_-14px_rgba(16,185,129,0.2)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border border-emerald-500/30">
                  <Users size={11} />
                  <span>{isBn ? 'ফ্রি · ১০ রেফার রিওয়ার্ড' : 'FREE · 10 REFERRALS'}</span>
                </span>
                <span className={`text-[11px] font-black ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {isBn ? `বাকি ${pioneerPass.remaining}/${pioneerPass.maxSupply}` : `${pioneerPass.remaining}/${pioneerPass.maxSupply} Left`}
                </span>
              </div>

              <div className="flex gap-3.5 items-center">
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-emerald-400/35 shadow-[0_10px_26px_-8px_rgba(16,185,129,0.4)] shrink-0 bg-[#080512]">
                  <img
                    src="/app/nft-pioneer-pass.jpg"
                    alt="TrustPay Pioneer Pass"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`text-[16px] font-black leading-tight ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                    TrustPay Pioneer Pass
                  </h3>
                  <p className={`text-[11px] font-medium mt-1 leading-snug ${darkMode ? 'text-slate-300/85' : 'text-slate-600'}`}>
                    {isBn
                      ? '১০ জন অ্যাক্টিভ বন্ধুকে রেফার করলেই একদম ফ্রি-তে এই অফিশিয়াল TON NFT আপনার ওয়ালেটে ক্লেইম করুন।'
                      : 'Invite 10 active friends to TrustPay and claim this official TON Collectible Pass 100% FREE.'}
                  </p>

                  {/* Referral Progress */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[10.5px] font-black mb-1">
                      <span className={darkMode ? 'text-slate-400' : 'text-slate-600'}>
                        {isBn ? 'আপনার রেফার প্রোগ্রেস' : 'Your Referral Progress'}
                      </span>
                      <span className={activeRefs >= 10 ? 'text-emerald-400' : 'text-purple-400'}>
                        {Math.min(10, activeRefs)} / 10
                      </span>
                    </div>
                    <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (activeRefs / 10) * 100)}%`,
                          background: activeRefs >= 10
                            ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                            : 'linear-gradient(90deg, #7C3AED 0%, #10B981 100%)'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3.5">
                {pioneerPass.owned ? (
                  <OwnedPassFooter mint={pioneerPass.mintRecord} darkMode={darkMode} isBn={isBn} onRefresh={() => loadStatus(true)} />
                ) : pioneerPass.eligible ? (
                  <button
                    type="button"
                    disabled={pioneerPass.soldOut || claimingType === 'pioneer'}
                    onClick={() => handleOpenClaim(pioneerPass)}
                    className="w-full py-3 rounded-2xl text-[13px] font-black text-white flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-[0_10px_24px_-8px_rgba(16,185,129,0.55)] disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)' }}
                  >
                    <Sparkles size={15} />
                    <span>
                      {pioneerPass.soldOut
                        ? (isBn ? 'সব স্টক শেষ (Sold Out)' : 'Sold Out')
                        : (isBn ? 'ফ্রি Pioneer Pass ক্লেইম করুন!' : 'Claim FREE Pioneer Pass!')}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGoToReferral && onGoToReferral()}
                    className={`w-full py-2.5 rounded-2xl text-[12.5px] font-black flex items-center justify-center gap-1.5 border transition active:scale-[0.98] cursor-pointer ${
                      darkMode
                        ? 'bg-white/[0.06] border-white/12 text-slate-200 hover:border-emerald-400/40'
                        : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <Lock size={13} className="text-emerald-400" />
                    <span>
                      {isBn
                        ? `আরো ${Math.max(1, 10 - activeRefs)}টি রেফার করুন → ইনভাইট`
                        : `Invite ${Math.max(1, 10 - activeRefs)} more friend${10 - activeRefs === 1 ? '' : 's'} to Unlock`}
                    </span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ZERO-TRUST INFO FOOTER */}
          <div className={`p-3 rounded-2xl border flex items-center gap-2.5 text-[11px] font-medium ${
            darkMode ? 'bg-white/[0.03] border-white/[0.07] text-slate-400' : 'bg-slate-50 border-slate-200/80 text-slate-600'
          }`}>
            <ShieldCheck size={16} className="text-purple-400 shrink-0" />
            <span>
              {isBn
                ? 'সবগুলো পাস আসল TON Blockchain-এ মিন্ট হয় এবং সরাসরি আপনার Tonkeeper → Collectibles ও Getgems-এ দেখা যাবে।'
                : 'Every pass is minted directly on the TON Blockchain and verified in your Tonkeeper Collectibles & Getgems.'}
            </span>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {confirmPass && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/75"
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
                src={confirmPass.id === 'royal' ? '/app/nft-royal-pass.jpg' : '/app/nft-pioneer-pass.jpg'}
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

      {/* SUCCESS CELEBRATION MODAL */}
      {successMint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={() => setSuccessMint(null)}
        >
          <div
            className={`w-full max-w-sm rounded-[30px] border p-5 text-center space-y-3.5 ${
              darkMode
                ? 'bg-gradient-to-b from-[#1A0D35] to-[#0C0818] border-fuchsia-500/45 text-white'
                : 'bg-white border-purple-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-36 h-36 mx-auto rounded-3xl overflow-hidden border-2 border-fuchsia-400/60 shadow-[0_0_35px_rgba(217,70,239,0.55)]">
              <img
                src={successMint.passType === 'royal' ? '/app/nft-royal-pass.jpg' : '/app/nft-pioneer-pass.jpg'}
                alt={successMint.passName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-[11px] font-black">
              <CheckCircle2 size={13} />
              <span>{isBn ? 'NFT মিন্ট সফল!' : 'NFT Mint Initiated!'}</span>
            </div>
            <h3 className="text-[18px] font-black leading-tight">{successMint.passName}</h3>
            <p className={`text-[12px] leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {successMint.mode === 'cnft'
                ? (isBn
                    ? 'আপনার NFT সফলভাবে cNFT ড্রপ ব্যাচে যুক্ত হয়েছে! অ্যাডমিন ব্যাচ পাবলিশ করলেই আপনার Tonkeeper Collectibles-এ দেখা যাবে।'
                    : 'Your pass is reserved in the cNFT drop batch and will appear in Tonkeeper once the batch publishes!')
                : (isBn
                    ? 'আপনার আসল TON NFT ব্লকচেইনে মিন্ট হচ্ছে! ১৫–৩০ সেকেন্ডের মধ্যে আপনার Tonkeeper → Collectibles-এ চলে আসবে।'
                    : 'Your real on-chain TON NFT is minting now! It will appear in your Tonkeeper Collectibles in ~15–30 seconds.')}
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
      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
        darkMode ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isReady ? (
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
        ) : (
          <Clock size={16} className="text-amber-400 shrink-0" />
        )}
        <div className="min-w-0">
          <p className={`text-[11.5px] font-black truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            {mint?.passName || (isBn ? 'সংগ্রহ সম্পন্ন' : 'Owned')}
          </p>
          <p className={`text-[10px] font-semibold ${isReady ? 'text-emerald-400' : 'text-amber-400'}`}>
            {isReady
              ? (isBn ? 'Tonkeeper-এ ডেলিভার্ড ✓' : 'On-Chain Ready in Tonkeeper ✓')
              : isCnft
                ? (isBn ? 'cNFT ব্যাচে সংরক্ষিত' : 'Reserved in cNFT Drop Batch')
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
            className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black text-white flex items-center gap-1 cursor-pointer active:scale-95"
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
