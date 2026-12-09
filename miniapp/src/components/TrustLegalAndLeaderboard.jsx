import React, { useEffect, useState } from 'react';
import {
  Trophy,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  FileText,
  Lock,
  Code2,
  Sparkles,
  Globe,
  Send,
  Award,
  Loader2,
  Users,
  Gift,
  Crown,
  Zap,
  Terminal,
  Cpu,
  Layers,
  BadgeCheck,
} from 'lucide-react';
import { fetchPublicLeaderboard, getUserAvatarUrl } from '../api';

function openExternalSafe(url) {
  if (!url) return;
  try {
    if (window.Telegram?.WebApp?.openTelegramLink && url.includes('t.me/')) {
      window.Telegram.WebApp.openTelegramLink(url);
      return;
    }
    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch (_) {}
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* ============================================================================
   1. FLAGSHIP MONTHLY TOP-20 REFERRAL LEADERBOARD (৳11,000 GIVEAWAY — 3D PODIUM)
   ============================================================================ */
export function ReferralLeaderboardPage({ onGoToReferral, darkMode = false, lang = 'en' }) {
  const isBn = lang === 'bn';
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    leaderboard: [],
    totalReferrers: 0,
    totalReferrals: 0,
    prizePoolBdt: 11000,
  });

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchPublicLeaderboard()
      .then((res) => {
        if (!mounted || !res) return;
        setData({
          leaderboard: Array.isArray(res.leaderboard) ? res.leaderboard : [],
          totalReferrers: Number(res.totalReferrers || 0),
          totalReferrals: Number(res.totalReferrals || 0),
          prizePoolBdt: Number(res.prizePoolBdt || 11000),
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  const top1 = data.leaderboard[0] || null;
  const top2 = data.leaderboard[1] || null;
  const top3 = data.leaderboard[2] || null;
  const restList = data.leaderboard.slice(3, 20);

  return (
    <div className="space-y-4 pb-10 max-w-md mx-auto">
      {/* 1. HERO PRIZE POOL STAGE (Card-less Ambient Glow + Crisp High-Contrast) */}
      <div
        className="relative overflow-hidden rounded-[30px] p-5 text-white shadow-[0_18px_40px_-14px_rgba(109,40,217,0.65)] border border-violet-300/25"
        style={{ background: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 48%, #A21CAF 100%)' }}
      >
        <div
          className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F59E0B 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-12 -left-10 w-44 h-44 rounded-full opacity-35 blur-3xl"
          style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
        />

        <div className="relative z-10 text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10.5px] font-black uppercase tracking-wider">
            <Crown size={12} className="text-amber-300" />
            <span>{isBn ? 'মাসিক মেগা রেফারেল গিভঅ্যাওয়ে' : 'MONTHLY REFERRAL GIVEAWAY'}</span>
          </div>

          <div className="flex items-baseline justify-center gap-1 pt-0.5">
            <span className="text-[22px] font-black text-amber-300">৳</span>
            <span className="text-[40px] font-black tracking-tight leading-none">11,000</span>
          </div>

          <p className="text-[12px] font-semibold text-violet-100/90">
            {isBn
              ? 'কোনো ভেরিফিকেশন লাগবে না • যে যত বেশি রেফার করবে সে ১ম হবে!'
              : 'No verification required · Most referrals takes #1 every month!'}
          </p>

          {/* 3D Podium Showcase (Top 1–3) */}
          <div className="grid grid-cols-3 items-end gap-2 pt-4">
            {/* 2nd Place */}
            <div className="rounded-[20px] bg-white/12 backdrop-blur-md border border-white/20 px-2 pt-3 pb-3 text-center">
              <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 font-black text-sm flex items-center justify-center shadow-md border-2 border-white/70">
                2
              </div>
              <p className="text-[11px] font-black text-white truncate mt-2">
                {top2 ? top2.displayName : (isBn ? '২য় স্থান' : '2nd Place')}
              </p>
              <p className="text-[10px] font-bold text-violet-200">
                {top2 ? `${top2.referralCount} ${isBn ? 'রেফার' : 'refs'}` : '—'}
              </p>
              <div className="mt-2 py-1 rounded-xl bg-white/15 text-[12px] font-black text-white">
                ৳3,000
              </div>
            </div>

            {/* 1st Place (Elevated Gold Crown) */}
            <div className="rounded-[22px] bg-gradient-to-b from-amber-400/30 to-amber-500/15 backdrop-blur-md border-2 border-amber-300/65 px-2 pt-3 pb-3.5 text-center -mt-3 shadow-[0_12px_28px_-6px_rgba(245,158,11,0.5)]">
              <Crown size={18} className="mx-auto text-amber-300 mb-1 drop-shadow-sm" />
              <div className="w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-950 font-black text-base flex items-center justify-center shadow-lg border-2 border-white">
                1
              </div>
              <p className="text-[12px] font-black text-white truncate mt-2">
                {top1 ? top1.displayName : (isBn ? '১ম স্থান' : '1st Place')}
              </p>
              <p className="text-[10.5px] font-extrabold text-amber-200">
                {top1 ? `${top1.referralCount} ${isBn ? 'রেফার' : 'refs'}` : '—'}
              </p>
              <div className="mt-2 py-1 rounded-xl bg-amber-400 text-slate-950 text-[13px] font-black shadow-sm">
                ৳5,000
              </div>
            </div>

            {/* 3rd Place */}
            <div className="rounded-[20px] bg-white/12 backdrop-blur-md border border-white/20 px-2 pt-3 pb-3 text-center">
              <div className="w-10 h-10 mx-auto rounded-full bg-gradient-to-br from-orange-400 to-amber-600 text-white font-black text-sm flex items-center justify-center shadow-md border-2 border-white/60">
                3
              </div>
              <p className="text-[11px] font-black text-white truncate mt-2">
                {top3 ? top3.displayName : (isBn ? '৩য় স্থান' : '3rd Place')}
              </p>
              <p className="text-[10px] font-bold text-violet-200">
                {top3 ? `${top3.referralCount} ${isBn ? 'রেফার' : 'refs'}` : '—'}
              </p>
              <div className="mt-2 py-1 rounded-xl bg-white/15 text-[12px] font-black text-white">
                ৳2,000
              </div>
            </div>
          </div>

          {/* 4th - 20th Split Banner */}
          <div className="mt-3 rounded-2xl bg-black/25 border border-white/15 px-3.5 py-2.5 flex items-center justify-between text-[11.5px] font-bold">
            <span className="text-violet-100 flex items-center gap-1.5">
              <Gift size={14} className="text-amber-300 shrink-0" />
              {isBn ? '৪র্থ থেকে ২০তম (১৭ জন)' : '4th to 20th (17 Winners)'}
            </span>
            <span className="text-amber-300 font-black">
              {isBn ? '৳1,000 ভাগ করে' : '৳1,000 Split'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. INVITE CTA BUTTON */}
      {onGoToReferral && (
        <button
          type="button"
          onClick={onGoToReferral}
          style={{
            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            boxShadow: '0 12px 26px -8px rgba(139, 92, 246, 0.55)'
          }}
          className="w-full h-[50px] rounded-full text-white font-black text-[13.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <Users size={16} />
          <span>{isBn ? 'বন্ধুদের ইনভাইট করে টপ ২০-এ আসুন' : 'Invite Friends & Climb Top 20'}</span>
        </button>
      )}

      {/* 3. RANKS #4 TO #20 CLEAN HIGH-CONTRAST LIST */}
      <div className={`rounded-[26px] border overflow-hidden ${
        darkMode ? 'bg-[#0D1322] border-white/[0.09]' : 'bg-white border-violet-100 shadow-sm'
      }`}>
        <div className={`px-4 py-3.5 flex items-center justify-between border-b ${
          darkMode ? 'border-white/[0.07]' : 'border-violet-100'
        }`}>
          <span className={`text-[13px] font-black flex items-center gap-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            <Trophy size={15} className="text-amber-500" />
            {isBn ? 'র‍্যাংকিং তালিকা (৪ – ২০)' : 'Leaderboard Ranks (#4 – #20)'}
          </span>
          <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black ${
            darkMode ? 'bg-violet-500/20 text-violet-200' : 'bg-violet-50 text-violet-700'
          }`}>
            {data.totalReferrals} {isBn ? 'মোট রেফার' : 'Total Refs'}
          </span>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-2 text-slate-400">
            <Loader2 size={24} className="animate-spin text-violet-500" />
            <span className="text-xs font-bold">{isBn ? 'লিডারবোর্ড লোড হচ্ছে...' : 'Loading leaderboard...'}</span>
          </div>
        ) : restList.length === 0 ? (
          <div className="py-10 px-5 text-center space-y-1">
            <p className={`text-[13.5px] font-black ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {isBn ? 'আরও রেফারারদের জায়গা খালি আছে!' : 'Top 4–20 spots are wide open!'}
            </p>
            <p className={`text-[12px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {isBn ? 'মাত্র ১টি রেফার করলেই টপ ২০-এ চলে আসতে পারবেন।' : 'Refer even 1 friend to enter the monthly prize pool.'}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-white/[0.06]' : 'divide-violet-100/80'}`}>
            {restList.map((row) => (
              <div key={`${row.rank}-${row.maskedUser}`} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-[11.5px] font-black shrink-0 ${
                    darkMode ? 'bg-violet-500/20 text-violet-200 border border-violet-400/25' : 'bg-violet-50 text-violet-700 border border-violet-200'
                  }`}>
                    #{row.rank}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-[13.5px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {row.displayName}
                    </p>
                    <p className={`text-[11px] font-bold tabular-nums ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      ID {row.maskedUser} · <span className="text-violet-500 dark:text-violet-300 font-black">{row.referralCount} {isBn ? 'জন রেফার' : 'referrals'}</span>
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-xl text-[11.5px] font-black tabular-nums border shrink-0 ${
                  darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  ৳{Number(row.prizeBdt || 0).toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   2. FLAGSHIP DEVELOPER PORTFOLIO (DevByMaruf) + PRIVACY + TERMS + SECURITY
   ============================================================================ */
export function TrustLegalPage({ section, darkMode = false, lang = 'en' }) {
  const isBn = lang === 'bn';
  const [devAvatarErr, setDevAvatarErr] = useState(false);
  const devAvatarUrl = getUserAvatarUrl('8799135330');

  const sectionCard = darkMode
    ? 'rounded-[24px] p-4.5 bg-[#0D1322] border border-white/[0.09] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.65)] space-y-2'
    : 'rounded-[24px] p-4.5 bg-white border border-violet-100 shadow-[0_12px_28px_-16px_rgba(109,40,217,0.14)] space-y-2';

  const bodyTxt = darkMode ? 'text-[13.5px] leading-[1.68] text-slate-200 font-medium' : 'text-[13.5px] leading-[1.68] text-slate-700 font-medium';
  const headingTxt = darkMode ? 'text-[15px] font-black text-white' : 'text-[15px] font-black text-[#1E1B4B]';

  /* -------------------- ABOUT US & DEVELOPER (DevByMaruf) -------------------- */
  if (section === 'about') {
    return (
      <div className="space-y-4 pb-10 max-w-md mx-auto">
        {/* Executive Founder Hero Stage */}
        <div
          className="relative overflow-hidden rounded-[30px] p-6 text-white shadow-[0_20px_44px_-14px_rgba(109,40,217,0.65)] border border-violet-300/25"
          style={{ background: 'linear-gradient(145deg, #090D1A 0%, #2E1065 48%, #6D28D9 100%)' }}
        >
          <div
            className="pointer-events-none absolute -top-14 -right-14 w-52 h-52 rounded-full opacity-45 blur-3xl"
            style={{ background: 'radial-gradient(circle, #D946EF 0%, transparent 70%)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-14 w-52 h-52 rounded-full opacity-35 blur-3xl"
            style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
          />

          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Real Developer Telegram Profile Photo with Glowing Ring */}
            <div className="relative mb-3.5">
              <div className="w-[96px] h-[96px] rounded-full p-[3px] bg-gradient-to-tr from-violet-400 via-fuchsia-400 to-cyan-300 shadow-[0_0_32px_rgba(167,139,250,0.65)]">
                {!devAvatarErr ? (
                  <img
                    src={devAvatarUrl}
                    alt="DevByMaruf"
                    onError={() => setDevAvatarErr(true)}
                    className="w-full h-full rounded-full object-cover bg-[#0B1020]"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-[#0B1020] flex items-center justify-center text-white font-black text-2xl">
                    DM
                  </div>
                )}
              </div>
              <span className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-500 border-2 border-[#090D1A] flex items-center justify-center shadow-md">
                <BadgeCheck size={16} className="text-white" />
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/25 text-violet-100 text-[10px] font-black uppercase tracking-widest">
              <Terminal size={11} className="text-cyan-300" />
              {isBn ? 'ফাউন্ডার ও সিনিয়র ডেভেলপার' : 'FOUNDER & LEAD ARCHITECT'}
            </span>

            <h2 className="text-[24px] font-black tracking-tight mt-2 text-white">
              DevByMaruf
            </h2>
            <p className="text-[12.5px] font-bold text-cyan-300 mt-0.5">
              @DevByMaruf · Bangladesh 🇧🇩
            </p>

            <p className="text-[13px] text-slate-200 font-medium mt-3.5 leading-relaxed">
              {isBn
                ? 'TrustPay-এর প্রতিষ্ঠাতা ও প্রধান ফুল-স্ট্যাক ইঞ্জিনিয়ার। টেলিগ্রাম মিনি অ্যাপ, TON Web3 ব্লকচেইন অটোমেশন ও নিরাপদ ফিনটেক সিস্টেম ডেভেলপমেন্টে বিশেষজ্ঞ।'
                : 'Founder & Lead Full-Stack Engineer behind TrustPay — specializing in high-speed Telegram Mini Apps, TON Web3 on-chain settlements, and zero-trust fintech architecture.'}
            </p>

            {/* Tech Stack Badges */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
              {['TON Web3', 'React + Vite', 'Node.js', 'Telegram Mini Apps', 'Zero-Trust Security'].map((tech) => (
                <span
                  key={tech}
                  className="px-2.5 py-1 rounded-full bg-white/10 border border-white/18 text-[10.5px] font-extrabold text-violet-100"
                >
                  {tech}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
              className="mt-5 w-full h-12 rounded-2xl bg-white text-[#4C1D95] font-black text-[13.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer shadow-lg"
            >
              <Send size={15} />
              <span>{isBn ? 'ডেভেলপারের সাথে যোগাযোগ (@DevByMaruf)' : 'Message @DevByMaruf on Telegram'}</span>
              <ExternalLink size={13.5} />
            </button>
          </div>
        </div>

        {/* Live Engineering Metrics Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { icon: Zap, label: isBn ? 'অন-চেইন' : 'On-Chain', val: '100%', color: 'text-amber-400' },
            { icon: Cpu, label: isBn ? 'আপটাইম' : 'Uptime', val: '24/7', color: 'text-emerald-400' },
            { icon: Layers, label: isBn ? 'হাইডেন ফি' : 'Hidden Fee', val: '0%', color: 'text-fuchsia-400' },
          ].map((m) => {
            const MIcon = m.icon;
            return (
              <div
                key={m.label}
                className={`rounded-[22px] p-3.5 text-center border ${
                  darkMode ? 'bg-[#0D1322] border-white/[0.08]' : 'bg-white border-violet-100 shadow-xs'
                }`}
              >
                <MIcon size={18} className={`mx-auto mb-1.5 ${m.color}`} />
                <p className={`text-[18px] font-black leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{m.val}</p>
                <p className="text-[10.5px] font-bold text-slate-400 mt-1">{m.label}</p>
              </div>
            );
          })}
        </div>

        {/* Founder Vision & Story */}
        <div className={sectionCard}>
          <h3 className={`${headingTxt} flex items-center gap-2`}>
            <Sparkles size={16} className="text-violet-500 shrink-0" />
            {isBn ? 'TrustPay তৈরির লক্ষ্য ও ভিশন' : 'The Mission Behind TrustPay'}
          </h3>
          <p className={bodyTxt}>
            {isBn
              ? 'বাংলাদেশের হাজারো ইউজার যেন কোনো দালাল বা স্ক্যামের ভয় ছাড়াই সরাসরি নিজেদের টেলিগ্রাম থেকে ১ ক্লিকে GRAM/TON ও USDT ক্রয়-বিক্রয় এবং bKash/Nagad-এ তাৎক্ষণিক পেমেন্ট পেতে পারে — এই স্বপ্ন থেকেই DevByMaruf তৈরি করেছেন TrustPay।'
              : 'TrustPay was engineered by DevByMaruf with one clear mission: give every user a scam-free, lightning-fast, 100% verifiable gateway to swap GRAM/TON & USDT with instant bKash/Nagad payouts directly inside Telegram.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openExternalSafe('https://t.me/TrustPay_official')}
            className={`h-12 rounded-2xl border font-black text-[12px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer ${
              darkMode ? 'bg-[#0D1322] border-white/10 text-violet-200' : 'bg-white border-violet-200 text-violet-800 shadow-xs'
            }`}
          >
            <Globe size={15} className="text-violet-500" />
            <span>@TrustPay_official</span>
          </button>
          <button
            type="button"
            onClick={() => openExternalSafe('https://t.me/TrustPay_payout')}
            className={`h-12 rounded-2xl border font-black text-[12px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer ${
              darkMode ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <CheckCircle2 size={15} />
            <span>@TrustPay_payout</span>
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- PRIVACY / TERMS / SECURITY PAGES -------------------- */
  const heroConfig = {
    privacy: {
      icon: Lock,
      badge: isBn ? 'ডেটা সুরক্ষা নীতিমালা • ২০২৬' : 'PRIVACY & DATA PROTECTION · 2026',
      title: isBn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy',
      desc: isBn
        ? 'আপনার প্রতিটি লেনদেন ও ব্যক্তিগত তথ্য সর্বোচ্চ এনক্রিপশনের মাধ্যমে সুরক্ষিত রাখা হয়।'
        : 'Every account detail and transaction is protected with zero-trust encryption.',
      items: [
        {
          num: '01',
          title: isBn ? 'আমরা কোন তথ্য সংগ্রহ করি' : 'Information We Collect',
          body: isBn
            ? 'আমরা শুধুমাত্র আপনার টেলিগ্রাম ইউজার আইডি, নাম, ইউজারনেম, সংযুক্ত পাবলিক TON ওয়ালেট অ্যাড্রেস এবং আপনি স্বেচ্ছায় যে বিকাশ/নগদ নাম্বার বা রিকভারি ইমেইল যুক্ত করেন তা সংরক্ষণ করি। আমরা কখনোই আপনার ওয়ালেটের প্রাইভেট কী বা ২৪ শব্দের সিড ফ্রেজ চাই না।'
            : 'We only store your Telegram User ID, display name, username, public TON wallet address, and any payout number or recovery email you voluntarily link. We NEVER ask for or store your private key or 24-word seed phrase.',
        },
        {
          num: '02',
          title: isBn ? 'এনক্রিপশন ও মাস্কড প্রাইভেসি' : 'Encryption & Masked Privacy',
          body: isBn
            ? 'আপনার ২-স্টেপ সিকিউরিটি পিন ক্রিপ্টোগ্রাফিক হ্যাশ (HMAC-SHA256) দিয়ে এনক্রিপ্ট করা থাকে। পাবলিক পে-আউট ও লিডারবোর্ডে আপনার ইউজার আইডি সর্বদা মাস্কড (যেমন 845***75) অবস্থায় দেখানো হয়।'
            : 'Your 2-Step Security PIN is cryptographically hashed (HMAC-SHA256). On public payout feeds and leaderboards, your Telegram ID is always masked (e.g. 845***75) to safeguard your identity.',
        },
        {
          num: '03',
          title: isBn ? 'ঐচ্ছিক অ্যাড ও রিওয়ার্ড (AdsGram)' : 'Optional Rewarded Ads (AdsGram)',
          body: isBn
            ? 'Tasks পেজের ভিডিও অ্যাড সম্পূর্ণ ঐচ্ছিক। ইউজার নিজে ক্লিক করে দেখলেই কেবল রিওয়ার্ড বোনাস যোগ হয়। ওয়ালেটের মূল বাই/সেল বা উইথড্রর জন্য অ্যাড দেখা বাধ্যতামূলক নয়।'
            : 'Rewarded video ads on the Tasks screen are 100% optional and user-initiated. Watching ads is never required to use wallet Buy, Sell, Transfer, or Withdraw features.',
        },
        {
          num: '04',
          title: isBn ? 'তথ্য মুছে ফেলার অধিকার' : 'Data Deletion & Rights',
          body: isBn
            ? 'আমরা কখনোই আপনার তথ্য কোনো তৃতীয় পক্ষের কাছে বিক্রি করি না। ডেটা বা অ্যাকাউন্ট সংক্রান্ত যেকোনো অনুরোধের জন্য অ্যাপের Support বা @DevByMaruf-এ যোগাযোগ করতে পারবেন।'
            : 'We never sell your personal information. You may request account support or data deletion anytime via our in-app Support Center or @DevByMaruf.',
        },
      ],
    },
    terms: {
      icon: FileText,
      badge: isBn ? 'ব্যবহারের শর্তাবলি ও রিফান্ড • ২০২৬' : 'TERMS OF SERVICE & REFUND · 2026',
      title: isBn ? 'টার্মস অব সার্ভিস ও রিফান্ড' : 'Terms & Refund Policy',
      desc: isBn
        ? 'স্বচ্ছ, নিরাপদ এবং দ্রুত অন-চেইন এক্সচেঞ্জ নিশ্চিত করতে আমাদের নিয়মাবলি।'
        : 'Clear rules designed to keep every swap and payout safe, fast, and fair.',
      items: [
        {
          num: '01',
          title: isBn ? 'রিয়েল-টাইম অন-চেইন এক্সচেঞ্জ' : 'Real-Time On-Chain Settlements',
          body: isBn
            ? 'সকল GRAM/TON ও USDT ক্রয়-বিক্রয় লাইভ মার্কেট রেটে সম্পন্ন হয়। ব্লকচেইন ট্রানজেকশন একবার কনফার্ম হলে তা অপরিবর্তনীয় — তাই সর্বদা সঠিক ওয়ালেট অ্যাড্রেস যাচাই করে নিন।'
            : 'All GRAM/TON and USDT swaps settle at live displayed rates. Blockchain transfers are irreversible once confirmed on-chain; always verify your destination wallet address.',
        },
        {
          num: '02',
          title: isBn ? 'ট্রেজারি রিফুয়েল ও অটো রিফান্ড' : 'Treasury Refuel & Auto-Refund',
          body: isBn
            ? 'অ্যাডমিন ওয়ালেটে রিজার্ভ কম থাকলে বাই লেনদেন স্বয়ংক্রিয়ভাবে সুরক্ষিত থাকে (কোনো টাকা কাটে না) এবং রিফুয়েল হলেই বট নোটিফিকেশন দেয়। কোনো ব্যর্থ অর্ডারের টাকা সাথে সাথে ব্যালেন্সে রিফান্ড হয়।'
            : 'When admin liquidity is refueling, your BDT balance is never deducted and the bot notifies you immediately on refill. Any failed transaction is automatically refunded to your wallet.',
        },
        {
          num: '03',
          title: isBn ? 'ফেয়ার ইউজ ও অ্যান্টি-ফ্রড নীতি' : 'Fair Use & Anti-Fraud',
          body: isBn
            ? 'ভুয়া TrxID সাবমিট, মাল্টি-অ্যাকাউন্ট অ্যাবিউজ বা অটোমেটেড বট দিয়ে রিওয়ার্ড নেওয়ার চেষ্টা করলে অ্যাকাউন্ট স্থায়ীভাবে স্থগিত করা হতে পারে।'
            : 'Submitting forged TrxIDs, multi-account farming, or automated ad/task abuse violates our policy and may result in permanent suspension.',
        },
      ],
    },
    security: {
      icon: ShieldCheck,
      badge: isBn ? 'ব্লকচেইন স্বচ্ছতা • ১০০% ভেরিফায়েড' : 'ON-CHAIN TRANSPARENCY · 100% VERIFIED',
      title: isBn ? 'সিকিউরিটি ও অন-চেইন স্বচ্ছতা' : 'Security & On-Chain Proof',
      desc: isBn
        ? 'যেকোনো সময় Tonviewer ব্লকচেইনে আমাদের লাইভ ট্রেজারি ও পে-আউট যাচাই করুন।'
        : 'Independently verify our live TON Treasury reserves and user payouts on Tonviewer.',
      items: [
        {
          num: '01',
          title: isBn ? 'পাবলিক TON ট্রেজারি ওয়ালেট' : 'Public TON Treasury Wallet',
          body: isBn
            ? 'TrustPay-এর অ্যাডমিন ওয়ালেট (UQDa...n4Ck) সবার জন্য উন্মুক্ত। Tonviewer-এ ক্লিক করে সরাসরি সকল আউটগোয়িং GRAM ও USDT পে-আউট দেখতে পারবেন।'
            : 'TrustPay operates a fully transparent public TON Treasury (UQDa...n4Ck). Tap below to inspect real outgoing GRAM & USDT payouts live on Tonviewer.',
        },
        {
          num: '02',
          title: isBn ? '২-স্টেপ পিন ও ভেরিফায়েড ইমেইল ভল্ট' : '2-Step PIN & Recovery Email Vault',
          body: isBn
            ? 'আপনার উইথড্র এবং P2P ট্রান্সফার সুরক্ষিত রাখতে Profile থেকে ২-স্টেপ ভেরিফিকেশন চালু রাখুন এবং আপনার রিকভারি ইমেইল ভেরিফাই করুন।'
            : 'Enable 2-Step Verification and link a verified recovery email inside Profile to lock withdrawals and P2P transfers.',
        },
      ],
    },
  };

  const cfg = heroConfig[section] || heroConfig.privacy;
  const HeroIcon = cfg.icon;

  return (
    <div className="space-y-4 pb-10 max-w-md mx-auto">
      {/* Premium Hero Banner */}
      <div
        className="relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_16px_36px_-14px_rgba(109,40,217,0.55)] border border-violet-300/20"
        style={{ background: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 55%, #A21CAF 100%)' }}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <HeroIcon size={24} className="text-white" />
          </div>
          <div className="min-w-0">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-[9.5px] font-black uppercase tracking-wider text-violet-100">
              {cfg.badge}
            </span>
            <h2 className="text-[20px] font-black tracking-tight mt-1 leading-tight">{cfg.title}</h2>
            <p className="text-[12.5px] text-violet-100/90 font-medium mt-1 leading-relaxed">
              {cfg.desc}
            </p>
          </div>
        </div>
      </div>

      {/* Numbered Clean Cards */}
      <div className="space-y-3">
        {cfg.items.map((item) => (
          <div key={item.num} className={sectionCard}>
            <div className="flex items-center gap-2.5">
              <span
                className="w-7 h-7 rounded-xl text-white text-[11px] font-black flex items-center justify-center shrink-0 shadow-xs"
                style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #D946EF 100%)' }}
              >
                {item.num}
              </span>
              <h3 className={headingTxt}>{item.title}</h3>
            </div>
            <p className={`${bodyTxt} pl-0.5`}>{item.body}</p>
          </div>
        ))}
      </div>

      {section === 'security' && (
        <button
          type="button"
          onClick={() => openExternalSafe('https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck')}
          style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
          className="w-full h-12 rounded-full text-white font-black text-[13px] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer shadow-lg"
        >
          <ShieldCheck size={16} />
          <span>Verify Treasury on Tonviewer (UQDa...n4Ck)</span>
          <ExternalLink size={14} />
        </button>
      )}
    </div>
  );
}
