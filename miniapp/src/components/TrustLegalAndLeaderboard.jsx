import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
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
} from 'lucide-react';
import { fetchPublicLeaderboard } from '../api';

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
   1. FULL-SCREEN MONTHLY TOP-20 REFERRAL LEADERBOARD PAGE (৳11,000 GIVEAWAY)
   ============================================================================ */
export function ReferralLeaderboardPage({ onBack, onGoToReferral, darkMode = false, lang = 'en' }) {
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

  const rankBadge = (rank) => {
    if (rank === 1) return { cls: 'from-amber-400 to-yellow-500 text-slate-950', label: '🥇' };
    if (rank === 2) return { cls: 'from-slate-300 to-slate-400 text-slate-950', label: '🥈' };
    if (rank === 3) return { cls: 'from-amber-600 to-orange-500 text-white', label: '🥉' };
    return { cls: 'from-violet-600 to-fuchsia-600 text-white', label: `#${rank}` };
  };

  return (
    <div className="space-y-4 pb-8 max-w-md mx-auto animate-in fade-in duration-200">
      {/* Top Back Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className={`w-9 h-9 rounded-full flex items-center justify-center border active:scale-90 transition-transform cursor-pointer shrink-0 ${
              darkMode ? 'bg-white/[0.06] border-white/10 text-white' : 'bg-white border-violet-100 text-[#1E1B4B] shadow-xs'
            }`}
          >
            <ChevronLeft size={18} strokeWidth={2.5} />
          </button>
          <div className="min-w-0">
            <h2 className={`text-[15.5px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {isBn ? 'টপ রেফারেল লিডারবোর্ড' : 'Top Referral Leaderboard'}
            </h2>
            <p className="text-[10.5px] text-slate-400 font-semibold truncate">
              {isBn ? 'প্রতি মাসে ৳১১,০০০ গিভঅ্যাওয়ে • টপ ১–২০' : 'Monthly ৳11,000 Giveaway · Top 1–20'}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-500 text-[10px] font-black shrink-0">
          ৳11,000
        </span>
      </div>

      {/* Monthly ৳11,000 Giveaway Prize Pool Hero Card */}
      <div
        className="relative overflow-hidden rounded-[26px] p-4 text-white shadow-[0_16px_34px_-12px_rgba(109,40,217,0.55)]"
        style={{ background: 'linear-gradient(130deg, #4C1D95 0%, #6D28D9 48%, #C026D3 100%)' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Gift size={20} className="text-amber-300" />
            </span>
            <div>
              <span className="text-[9.5px] font-black uppercase tracking-wider text-amber-200 block">
                {isBn ? 'মাসিক রেফারেল গিভঅ্যাওয়ে' : 'MONTHLY REFERRAL GIVEAWAY'}
              </span>
              <h3 className="text-[20px] font-black leading-tight">৳11,000 Prize Pool</h3>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[9.5px] font-black">
            {isBn ? 'ভেরিফিকেশন ছাড়াই' : 'No KYC Needed'}
          </span>
        </div>

        {/* 4 Prize Tiers Grid */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/14 backdrop-blur-xs border border-amber-300/35 p-2.5 text-center">
            <span className="text-base block leading-none">🥇</span>
            <p className="text-[9.5px] font-bold text-amber-200 mt-1">{isBn ? '১ম স্থান' : '1st Place'}</p>
            <p className="text-[14px] font-black text-white mt-0.5">৳5,000</p>
          </div>
          <div className="rounded-2xl bg-white/12 backdrop-blur-xs border border-white/20 p-2.5 text-center">
            <span className="text-base block leading-none">🥈</span>
            <p className="text-[9.5px] font-bold text-violet-100 mt-1">{isBn ? '২য় স্থান' : '2nd Place'}</p>
            <p className="text-[14px] font-black text-white mt-0.5">৳3,000</p>
          </div>
          <div className="rounded-2xl bg-white/12 backdrop-blur-xs border border-white/20 p-2.5 text-center">
            <span className="text-base block leading-none">🥉</span>
            <p className="text-[9.5px] font-bold text-violet-100 mt-1">{isBn ? '৩য় স্থান' : '3rd Place'}</p>
            <p className="text-[14px] font-black text-white mt-0.5">৳2,000</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-2xl bg-black/20 border border-white/15 px-3 py-2 flex items-center justify-between text-[11px] font-bold">
          <span className="text-violet-100">
            🏅 {isBn ? '৪র্থ – ২০তম স্থান (১৭ জন)' : '4th – 20th Place (17 Winners)'}
          </span>
          <span className="text-amber-300 font-black">
            {isBn ? '৳1,000 ভাগ করে' : '৳1,000 Split'}
          </span>
        </div>
      </div>

      {/* Invite CTA */}
      {onGoToReferral && (
        <button
          type="button"
          onClick={onGoToReferral}
          style={{
            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            boxShadow: '0 10px 22px -8px rgba(139, 92, 246, 0.5)'
          }}
          className="w-full h-[46px] rounded-full text-white font-black text-[12.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <Users size={15} />
          <span>{isBn ? 'রেফার করুন এবং টপ ২০-এ আসুন' : 'Invite Friends & Climb Top 20'}</span>
        </button>
      )}

      {/* Top 20 Ranked Referrers */}
      <div className={`rounded-[26px] border overflow-hidden ${
        darkMode ? 'bg-[#0D1322]/95 border-violet-400/20' : 'bg-white border-violet-200/80 shadow-xs'
      }`}>
        <div className="px-4 py-3 flex items-center justify-between border-b border-violet-100/80 dark:border-white/[0.06]">
          <span className={`text-[12.5px] font-black flex items-center gap-1.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            <Trophy size={14} className="text-amber-500" />
            {isBn ? 'টপ ২০ রেফারার তালিকা' : 'Top 20 Referrers'}
          </span>
          <span className="text-[10.5px] font-bold text-slate-400">
            {data.totalReferrals} {isBn ? 'মোট রেফার' : 'Total Refs'}
          </span>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-2 text-slate-400">
            <Loader2 size={22} className="animate-spin text-violet-500" />
            <span className="text-xs font-bold">{isBn ? 'লিডারবোর্ড লোড হচ্ছে...' : 'Loading leaderboard...'}</span>
          </div>
        ) : data.leaderboard.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-1.5">
            <p className={`text-sm font-black ${darkMode ? 'text-white' : 'text-slate-700'}`}>
              {isBn ? 'এখনও কোনো রেফারেল নেই' : 'No referrals ranked yet'}
            </p>
            <p className="text-xs text-slate-400 font-semibold">
              {isBn ? 'প্রথম রেফার করেই ১ নম্বর স্থানে চলে আসুন!' : 'Be the first to refer a friend and claim #1!'}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-white/[0.06]' : 'divide-violet-100/80'}`}>
            {data.leaderboard.map((row) => {
              const rb = rankBadge(row.rank);
              return (
                <div key={`${row.rank}-${row.maskedUser}`} className="flex items-center justify-between gap-2.5 px-3.5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${rb.cls} flex items-center justify-center text-[11px] font-black shrink-0 shadow-xs`}>
                      {rb.label}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-[13px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        {row.displayName}
                      </p>
                      <p className="text-[10.5px] text-slate-400 font-semibold tabular-nums">
                        ID {row.maskedUser} · <span className="text-violet-500 dark:text-violet-300 font-extrabold">{row.referralCount} {isBn ? 'জন রেফার' : 'referrals'}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`inline-block px-2.5 py-1 rounded-xl text-[11px] font-black tabular-nums border ${
                      row.rank <= 3
                        ? (darkMode ? 'bg-amber-500/15 border-amber-400/35 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700')
                        : (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                    }`}>
                      ৳{Number(row.prizeBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   2. FULL-SCREEN DEDICATED LEGAL / ABOUT US / PRIVACY / TERMS / SECURITY PAGE
   ============================================================================ */
export function TrustLegalPage({ section, onBack, darkMode = false, lang = 'en' }) {
  const isBn = lang === 'bn';

  const metaMap = {
    about: {
      icon: Code2,
      title: isBn ? 'আমাদের সম্পর্কে ও ডেভেলপার' : 'About TrustPay & Founder',
      subtitle: isBn ? 'স্বচ্ছতা, নিরাপত্তা ও তাৎক্ষণিক এক্সচেঞ্জ' : 'Transparency, Security & Instant Settlements',
    },
    privacy: {
      icon: Lock,
      title: isBn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy',
      subtitle: isBn ? 'আপনার ডেটা ও অ্যাকাউন্টের নিরাপত্তা নীতিমালা' : 'How TrustPay Protects Your Data',
    },
    terms: {
      icon: FileText,
      title: isBn ? 'টার্মস অব সার্ভিস ও রিফান্ড' : 'Terms of Service & Refund',
      subtitle: isBn ? 'লেনদেন, রিওয়ার্ড ও ব্যবহারের নিয়মাবলি' : 'Real Transactions, Rewards & Fair Use Rules',
    },
    security: {
      icon: ShieldCheck,
      title: isBn ? 'অন-চেইন সিকিউরিটি ও স্বচ্ছতা' : 'On-Chain Security & Transparency',
      subtitle: isBn ? 'লাইভ ট্রেজারি ও ভেরিফায়েড পে-আউট প্রুফ' : 'Live Treasury Verification & 2-Step Vault',
    },
  };

  const meta = metaMap[section] || metaMap.about;
  const Icon = meta.icon;

  const cardCls = darkMode
    ? 'rounded-[22px] p-4 bg-[#0D1322]/90 border border-white/[0.08] space-y-1.5'
    : 'rounded-[22px] p-4 bg-white border border-violet-100/90 shadow-xs space-y-1.5';

  return (
    <div className="space-y-4 pb-8 max-w-md mx-auto animate-in fade-in duration-200">
      {/* Top Back Header */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className={`w-9 h-9 rounded-full flex items-center justify-center border active:scale-90 transition-transform cursor-pointer shrink-0 ${
            darkMode ? 'bg-white/[0.06] border-white/10 text-white' : 'bg-white border-violet-100 text-[#1E1B4B] shadow-xs'
          }`}
        >
          <ChevronLeft size={18} strokeWidth={2.5} />
        </button>
        <div className="min-w-0">
          <h2 className={`text-[15.5px] font-black tracking-tight leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            {meta.title}
          </h2>
          <p className="text-[10.5px] text-slate-400 font-semibold truncate">{meta.subtitle}</p>
        </div>
      </div>

      {/* Page Body */}
      <div className="space-y-3 text-[12.5px] leading-relaxed">
        {section === 'about' && (
          <>
            <div
              className="relative overflow-hidden rounded-[26px] p-5 text-white shadow-lg"
              style={{ background: 'linear-gradient(130deg, #4C1D95 0%, #6D28D9 48%, #C026D3 100%)' }}
            >
              <div className="flex items-center gap-3">
                <div className="w-13 h-13 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                  <Code2 size={26} className="text-white" />
                </div>
                <div className="min-w-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[9.5px] font-black uppercase tracking-wider">
                    {isBn ? 'ফাউন্ডার ও লিড ডেভেলপার' : 'FOUNDER & LEAD DEVELOPER'}
                  </span>
                  <h3 className="text-[18px] font-black leading-tight mt-0.5">Maruf Dev &lt;/&gt;</h3>
                  <p className="text-[11.5px] font-bold text-violet-100">@DevByMaruf · Bangladesh 🇧🇩</p>
                </div>
              </div>
              <p className="text-[12px] text-white/90 font-medium mt-3.5 leading-relaxed">
                {isBn
                  ? 'TrustPay তৈরি করেছেন বাংলাদেশের ফুল-স্ট্যাক ডেভেলপার ও ফিনটেক উদ্যোক্তা মারুফ হাসান (Maruf Dev </>)। তাঁর মূল লক্ষ্য হলো বাংলাদেশের টেলিগ্রাম ইউজারদের জন্য সম্পূর্ণ স্বচ্ছ, দ্রুত, নিরাপদ এবং ০% লুকানো ফি-বিহীন GRAM/TON ও USDT এক্সচেঞ্জ প্ল্যাটফর্ম গড়ে তোলা।'
                  : 'TrustPay was founded and engineered by Maruf Hasan (Maruf Dev </>), a Full-Stack Developer & Telegram Web3 Builder from Bangladesh. His mission is to give Telegram users a fast, 100% transparent, zero-hidden-fee GRAM/TON & USDT exchange backed by public on-chain proof.'}
              </p>
              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
                className="mt-4 w-full h-11 rounded-2xl bg-white text-[#5B21B6] font-black text-[12px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer shadow-sm"
              >
                <Send size={14} />
                <span>{isBn ? 'ডেভেলপার প্রোফাইল (@DevByMaruf)' : 'Contact Founder (@DevByMaruf)'}</span>
                <ExternalLink size={12.5} />
              </button>
            </div>

            <div className={cardCls}>
              <h4 className={`font-black text-[13px] flex items-center gap-1.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                <Sparkles size={15} className="text-violet-500" />
                {isBn ? 'কেন TrustPay সবার থেকে আলাদা?' : 'Why Users Trust TrustPay'}
              </h4>
              <ul className="space-y-2 text-slate-500 dark:text-slate-300 font-medium list-disc pl-4">
                <li>{isBn ? 'তাৎক্ষণিক অন-চেইন TON/GRAM ও USDT ডেলিভারি (প্রতিটি ট্রানজেকশন Tonviewer-এ যাচাইযোগ্য)।' : 'Instant on-chain TON/GRAM & USDT settlements verifiable publicly on Tonviewer.'}</li>
                <li>{isBn ? 'লাইভ পাবলিক পে-আউট চ্যানেল (@TrustPay_payout) — যেখানে প্রতিটি সফল পেমেন্টের আসল প্রুফ প্রকাশিত হয়।' : 'Public Payout Proof Channel (@TrustPay_payout) showcasing real user transactions.'}</li>
                <li>{isBn ? '২-স্টেপ পিন ভল্ট, ভেরিফায়েড রিকভারি ইমেইল এবং জিরো-ট্রাস্ট অডিট সিকিউরিটি।' : '2-Step Security PIN Vault, verified recovery email, and real-time balance protection.'}</li>
                <li>{isBn ? '০% ফি P2P মানি ট্রান্সফার ও bKash/Nagad-এ দ্রুত ক্যাশআউট সাপোর্ট।' : 'Zero-fee P2P BDT transfers and fast bKash/Nagad fiat payouts.'}</li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/TrustPay_official')}
                className={`h-11 rounded-2xl border font-extrabold text-[11.5px] flex items-center justify-center gap-1.5 cursor-pointer ${
                  darkMode ? 'bg-white/[0.05] border-white/10 text-violet-200' : 'bg-white border-violet-200 text-violet-800 shadow-xs'
                }`}
              >
                <Globe size={14} /> @TrustPay_official
              </button>
              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/TrustPay_payout')}
                className={`h-11 rounded-2xl border font-extrabold text-[11.5px] flex items-center justify-center gap-1.5 cursor-pointer ${
                  darkMode ? 'bg-white/[0.05] border-white/10 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                <CheckCircle2 size={14} /> @TrustPay_payout
              </button>
            </div>
          </>
        )}

        {section === 'privacy' && (
          <>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>1. {isBn ? 'আমরা কোন তথ্য সংগ্রহ করি' : 'Information We Collect'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'আমরা শুধুমাত্র আপনার টেলিগ্রাম ইউজার আইডি, নাম, ইউজারনেম, সংযুক্ত পাবলিক TON ওয়ালেট অ্যাড্রেস এবং আপনি স্বেচ্ছায় যে বিকাশ/নগদ নাম্বার বা রিকভারি ইমেইল যুক্ত করেন তা সংরক্ষণ করি। আমরা কখনোই আপনার ওয়ালেটের প্রাইভেট কী বা ২৪ শব্দের সিড ফ্রেজ চাই না।'
                  : 'We only store your Telegram User ID, display name, username, public TON wallet address, and any fiat payout number or recovery email you voluntarily link. We NEVER ask for or store your wallet seed phrase or private keys.'}
              </p>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>2. {isBn ? 'ডেটা সুরক্ষা ও এনক্রিপশন' : 'Data Protection & Security'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'আপনার ২-স্টেপ সিকিউরিটি পিন ক্রিপ্টোগ্রাফিক হ্যাশ (HMAC-SHA256) দিয়ে এনক্রিপ্ট করে রাখা হয়। পাবলিক পে-আউট ও লিডারবোর্ডে আপনার ইউজার আইডি সর্বদা মাস্কড (যেমন 845***75) অবস্থায় দেখানো হয়।'
                  : 'Your 2-Step Security PIN is cryptographically hashed (HMAC-SHA256). On public payout feeds and leaderboards, your Telegram ID is always masked (e.g., 845***75) to protect your privacy.'}
              </p>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>3. {isBn ? 'ঐচ্ছিক অ্যাড ও রিওয়ার্ড (AdsGram)' : 'Optional Rewarded Ads (AdsGram)'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'Tasks পেজে থাকা ভিডিও অ্যাড সম্পূর্ণ ঐচ্ছিক। ইউজার নিজে বাটনে ক্লিক করে দেখলেই কেবল রিওয়ার্ড বোনাস যোগ হয়। ওয়ালেটের মূল বাই/সেল বা উইথড্রর জন্য অ্যাড দেখা বাধ্যতামূলক নয়।'
                  : 'Rewarded video ads on the Tasks tab are 100% optional and user-initiated. Viewing ads is never required to access wallet buy, sell, transfer, or withdrawal features.'}
              </p>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>4. {isBn ? 'তথ্য মুছে ফেলার অধিকার' : 'Data Deletion & Contact'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'আমরা কখনোই আপনার ব্যক্তিগত তথ্য তৃতীয় পক্ষের কাছে বিক্রি করি না। অ্যাকাউন্ট বা ডেটা সংক্রান্ত যেকোনো অনুরোধের জন্য অ্যাপের Support সেকশন বা @DevByMaruf-এ যোগাযোগ করতে পারেন।'
                  : 'We never sell your personal data to third parties. You may request account review or data deletion anytime via our in-app Support Center or @DevByMaruf.'}
              </p>
            </div>
          </>
        )}

        {section === 'terms' && (
          <>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>1. {isBn ? 'রিয়েল-টাইম অন-চেইন এক্সচেঞ্জ' : 'Real-Time On-Chain Transactions'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'সকল GRAM/TON ও USDT ক্রয়-বিক্রয় লাইভ মার্কেট রেটে সম্পন্ন হয়। ব্লকচেইন ট্রানজেকশন একবার কনফার্ম হলে তা অপরিবর্তনীয় — তাই সর্বদা সঠিক ওয়ালেট অ্যাড্রেস যাচাই করে নিন।'
                  : 'All GRAM/TON and USDT swaps settle at live displayed rates. Blockchain transfers are irreversible once confirmed on-chain; always verify your destination wallet address.'}
              </p>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>2. {isBn ? 'ট্রেজারি রিফুয়েল ও রিফান্ড সুরক্ষা' : 'Treasury Refuel & Refund Protection'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'অ্যাডমিন ওয়ালেটে রিজার্ভ কম থাকলে বাই লেনদেন স্বয়ংক্রিয়ভাবে সুরক্ষিত থাকে (কোনো টাকা কাটে না) এবং রিফুয়েল হওয়ার সাথে সাথেই বট আপনাকে নোটিফিকেশন দেয়। কোনো ব্যর্থ বা বাতিল লেনদেনের টাকা স্বয়ংক্রিয়ভাবে ব্যালেন্সে রিফান্ড হয়।'
                  : 'If admin liquidity is temporarily refueling, your BDT balance is never deducted and the bot notifies you instantly upon refill. Any failed or rejected order is refunded to your in-app balance.'}
              </p>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>3. {isBn ? 'ফেয়ার ইউজ ও অ্যান্টি-ফ্রড নীতি' : 'Fair Use & Anti-Fraud Policy'}</h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'ফেক ট্রানজেকশন আইডি সাবমিট, মাল্টি-অ্যাকাউন্ট অ্যাবিউজ বা অটোমেটেড বট দিয়ে রিওয়ার্ড নেওয়ার চেষ্টা করলে অ্যাকাউন্ট স্থায়ীভাবে স্থগিত করা হতে পারে।'
                  : 'Submitting forged TrxIDs, multi-account farming, or automated ad/task abuse violates our terms and may result in permanent account suspension.'}
              </p>
            </div>
          </>
        )}

        {section === 'security' && (
          <>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] flex items-center gap-1.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                <ShieldCheck size={15} className="text-emerald-500" />
                {isBn ? 'পাবলিক অন-চেইন ট্রেজারি ভেরিফিকেশন' : 'Public On-Chain Treasury Verification'}
              </h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'TrustPay-এর অফিশিয়াল ট্রেজারি ওয়ালেট সম্পূর্ণ পাবলিক। যেকোনো ইউজার Tonviewer ব্লকচেইন এক্সপ্লোরারে গিয়ে লাইভ ব্যালেন্স এবং সকল আউটগোয়িং পে-আউট সরাসরি যাচাই করতে পারেন।'
                  : 'TrustPay operates a fully transparent public TON Treasury wallet. Anyone can independently verify real outgoing user payouts and live reserves directly on Tonviewer.'}
              </p>
              <button
                type="button"
                onClick={() => openExternalSafe('https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck')}
                style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                className="mt-2.5 w-full h-11 rounded-2xl text-white font-black text-[12px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <ShieldCheck size={14} />
                <span>Verify Treasury on Tonviewer (UQDa...n4Ck)</span>
                <ExternalLink size={12} />
              </button>
            </div>
            <div className={cardCls}>
              <h4 className={`font-black text-[13px] flex items-center gap-1.5 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                <Award size={15} className="text-violet-500" />
                {isBn ? '২-স্টেপ ভল্ট প্রোটেকশন' : '2-Step Security PIN & Email Vault'}
              </h4>
              <p className="text-slate-500 dark:text-slate-300 font-medium">
                {isBn
                  ? 'উইথড্র ও P2P ট্রান্সফার সুরক্ষিত রাখতে আপনার Profile থেকে 2-Step Verification চালু রাখুন এবং রিকভারি ইমেইল ভেরিফাই করে নিন।'
                  : 'Protect your withdrawals and P2P transfers by enabling 2-Step Verification with a verified recovery email inside your Profile settings.'}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
