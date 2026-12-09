import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Trophy,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  FileText,
  Lock,
  Info,
  Code2,
  Sparkles,
  Globe,
  Send,
  Award,
  Loader2,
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
   1. PUBLIC REWARD & PAYOUT LEADERBOARD MODAL (NEW LUXURY VIOLET DESIGN)
   ============================================================================ */
export function PublicLeaderboardModal({ open, onClose, darkMode = false, lang = 'en' }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    leaderboard: [],
    totalVerifiedPayouts: 0,
    totalPaidBdt: 0,
    payoutChannelUrl: 'https://t.me/TrustPay_payout',
    treasuryExplorerUrl: 'https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck',
  });

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    setLoading(true);
    fetchPublicLeaderboard()
      .then((res) => {
        if (!mounted || !res) return;
        setData((prev) => ({
          ...prev,
          leaderboard: Array.isArray(res.leaderboard) ? res.leaderboard : [],
          totalVerifiedPayouts: Number(res.totalVerifiedPayouts || 0),
          totalPaidBdt: Number(res.totalPaidBdt || 0),
          payoutChannelUrl: res.payoutChannelUrl || prev.payoutChannelUrl,
          treasuryExplorerUrl: res.treasuryExplorerUrl || prev.treasuryExplorerUrl,
        }));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const rankBadge = (rank) => {
    if (rank === 1) return { bg: 'from-amber-400 to-yellow-500 text-slate-950', label: '🥇' };
    if (rank === 2) return { bg: 'from-slate-300 to-slate-400 text-slate-950', label: '🥈' };
    if (rank === 3) return { bg: 'from-amber-600 to-orange-500 text-white', label: '🥉' };
    return { bg: 'from-violet-600 to-fuchsia-600 text-white', label: `#${rank}` };
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[420px] max-h-[86vh] rounded-[30px] border overflow-hidden flex flex-col shadow-2xl ${
          darkMode
            ? 'bg-[#0B1020] border-violet-400/25 text-white'
            : 'bg-white border-violet-100 text-[#1E1B4B]'
        }`}
      >
        {/* Top Accent Hairline */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />

        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(139,92,246,0.6)]"
              style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)' }}
            >
              <Trophy size={19} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-black tracking-tight truncate">
                {lang === 'bn' ? 'পাবলিক রিওয়ার্ড লিডারবোর্ড' : 'Public Payout Leaderboard'}
              </h3>
              <p className="text-[10.5px] text-slate-400 font-semibold truncate">
                {lang === 'bn' ? '১০০% অন-চেইন ভেরিফায়েড পে-আউট তালিকা' : '100% On-Chain Verified User Payouts'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition ${
              darkMode ? 'bg-white/[0.08] text-slate-300' : 'bg-violet-50 text-slate-600'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="px-5 pb-3 grid grid-cols-2 gap-2.5 shrink-0">
          <div
            className={`rounded-2xl p-3 border ${
              darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-violet-50/60 border-violet-100'
            }`}
          >
            <p className="text-[10px] font-bold text-slate-400 uppercase">
              {lang === 'bn' ? 'মোট ভেরিফায়েড পে-আউট' : 'Verified Payouts'}
            </p>
            <p className={`text-[18px] font-black mt-0.5 tabular-nums ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {data.totalVerifiedPayouts.toLocaleString('en-US')}+
            </p>
          </div>
          <div
            className={`rounded-2xl p-3 border ${
              darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-emerald-50/60 border-emerald-100'
            }`}
          >
            <p className="text-[10px] font-bold text-slate-400 uppercase">
              {lang === 'bn' ? 'মোট পরিশোধিত' : 'Total Paid Volume'}
            </p>
            <p className="text-[18px] font-black mt-0.5 text-emerald-500 tabular-nums">
              ৳{Number(data.totalPaidBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>

        {/* Scrollable Leaderboard List */}
        <div className="px-5 pb-4 overflow-y-auto flex-1 space-y-2">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-2 text-slate-400">
              <Loader2 size={22} className="animate-spin text-violet-500" />
              <span className="text-xs font-bold">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading verified leaderboard...'}</span>
            </div>
          ) : data.leaderboard.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
              {lang === 'bn' ? 'কোনো রেকর্ড পাওয়া যায়নি' : 'No records yet'}
            </div>
          ) : (
            <div
              className={`rounded-[22px] border divide-y overflow-hidden ${
                darkMode
                  ? 'bg-[#121A30]/75 border-white/[0.07] divide-white/[0.06]'
                  : 'bg-violet-50/35 border-violet-100 divide-violet-100/80'
              }`}
            >
              {data.leaderboard.map((row) => {
                const rb = rankBadge(row.rank);
                return (
                  <div key={`${row.rank}-${row.maskedUser}`} className="flex items-center justify-between gap-2.5 px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-xl bg-gradient-to-br ${rb.bg} flex items-center justify-center text-[11px] font-black shrink-0 shadow-xs`}
                      >
                        {rb.label}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className={`text-[12.5px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                            ID {row.maskedUser}
                          </span>
                          <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                        </div>
                        <p className="text-[10px] text-slate-400 font-semibold tabular-nums">
                          {row.payoutCount} {lang === 'bn' ? 'টি সফল পে-আউট' : 'verified payouts'}
                          {row.totalGram > 0 ? ` · ${row.totalGram} GRAM` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[12.5px] font-black text-emerald-500 tabular-nums">
                        ৳{Number(row.totalBdt || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </span>
                      <button
                        type="button"
                        onClick={() => openExternalSafe(row.latestTxUrl)}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-black flex items-center gap-1 border active:scale-95 transition cursor-pointer ${
                          darkMode
                            ? 'bg-violet-500/20 border-violet-400/35 text-violet-200'
                            : 'bg-white border-violet-200 text-violet-700'
                        }`}
                      >
                        <span>{row.verifiedOnChain ? 'TX' : 'Proof'}</span>
                        <ExternalLink size={9.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Proof Buttons */}
        <div
          className={`px-5 py-3.5 border-t grid grid-cols-2 gap-2 shrink-0 ${
            darkMode ? 'border-white/[0.07] bg-[#090D1A]' : 'border-violet-100 bg-violet-50/30'
          }`}
        >
          <button
            type="button"
            onClick={() => openExternalSafe(data.payoutChannelUrl)}
            style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
            className="h-[42px] px-3 rounded-2xl text-white font-black text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
          >
            <CheckCircle2 size={13} />
            <span className="truncate">@TrustPay_payout</span>
            <ExternalLink size={11} />
          </button>
          <button
            type="button"
            onClick={() => openExternalSafe(data.treasuryExplorerUrl)}
            className={`h-[42px] px-3 rounded-2xl font-black text-[11px] flex items-center justify-center gap-1.5 border active:scale-95 transition cursor-pointer ${
              darkMode
                ? 'bg-white/[0.06] border-white/15 text-violet-200'
                : 'bg-white border-violet-200 text-violet-800'
            }`}
          >
            <ShieldCheck size={13} className="text-emerald-500" />
            <span className="truncate">Tonviewer TXs</span>
            <ExternalLink size={11} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ============================================================================
   2. TRUST, ABOUT US (FOUNDER MARUF DEV), PRIVACY POLICY & TERMS MODAL
   ============================================================================ */
export function TrustLegalModal({ section, onClose, darkMode = false, lang = 'en' }) {
  if (!section || typeof document === 'undefined') return null;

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
      title: isBn ? 'টার্মস অব সার্ভিস ও রিফান্ড পলিসি' : 'Terms of Service & Refund Policy',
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
    ? 'rounded-[20px] p-3.5 bg-white/[0.04] border border-white/[0.08] space-y-1.5'
    : 'rounded-[20px] p-3.5 bg-violet-50/45 border border-violet-100/90 space-y-1.5';

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[420px] max-h-[86vh] rounded-[30px] border overflow-hidden flex flex-col shadow-2xl ${
          darkMode
            ? 'bg-[#0B1020] border-violet-400/25 text-white'
            : 'bg-white border-violet-100 text-[#1E1B4B]'
        }`}
      >
        <div
          className="h-1.5 w-full shrink-0"
          style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
        />

        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(139,92,246,0.6)]"
              style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)' }}
            >
              <Icon size={19} strokeWidth={2.3} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-black tracking-tight truncate">{meta.title}</h3>
              <p className="text-[10.5px] text-slate-400 font-semibold truncate">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition ${
              darkMode ? 'bg-white/[0.08] text-slate-300' : 'bg-violet-50 text-slate-600'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 pb-5 overflow-y-auto flex-1 space-y-3 text-[12px] leading-relaxed">
          {section === 'about' && (
            <>
              {/* Founder / Developer Executive Card */}
              <div
                className="relative overflow-hidden rounded-[22px] p-4 text-white shadow-lg"
                style={{ background: 'linear-gradient(130deg, #4C1D95 0%, #6D28D9 48%, #C026D3 100%)' }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0">
                    <Code2 size={24} className="text-white" />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-white/20 text-[9px] font-black uppercase tracking-wider">
                      {isBn ? 'ফাউন্ডার ও লিড ডেভেলপার' : 'FOUNDER & LEAD DEVELOPER'}
                    </span>
                    <h4 className="text-[16px] font-black leading-tight mt-0.5">Maruf Dev &lt;/&gt;</h4>
                    <p className="text-[11px] font-bold text-violet-100">@DevByMaruf · Bangladesh 🇧🇩</p>
                  </div>
                </div>
                <p className="text-[11.5px] text-white/90 font-medium mt-3 leading-relaxed">
                  {isBn
                    ? 'TrustPay তৈরি করেছেন বাংলাদেশের ফুল-স্ট্যাক ডেভেলপার ও ফিনটেক উদ্যোক্তা মারুফ হাসান (Maruf Dev </>)। তাঁর মূল লক্ষ্য হলো বাংলাদেশের টেলিগ্রাম ইউজারদের জন্য সম্পূর্ণ স্বচ্ছ, দ্রুত, নিরাপদ এবং ০% লুকানো ফি-বিহীন GRAM/TON ও USDT এক্সচেঞ্জ প্ল্যাটফর্ম গড়ে তোলা।'
                    : 'TrustPay was founded and engineered by Maruf Hasan (Maruf Dev </>), a Full-Stack Developer & Telegram Web3 Builder from Bangladesh. His mission is to provide Telegram users with a fast, 100% transparent, zero-hidden-fee GRAM/TON & USDT exchange backed by public on-chain proof.'}
                </p>
                <button
                  type="button"
                  onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
                  className="mt-3 w-full h-10 rounded-xl bg-white text-[#5B21B6] font-black text-[11.5px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer shadow-sm"
                >
                  <Send size={13} />
                  <span>{isBn ? 'ডেভেলপার প্রোফাইল (@DevByMaruf)' : 'Contact Founder (@DevByMaruf)'}</span>
                  <ExternalLink size={12} />
                </button>
              </div>

              <div className={cardCls}>
                <h5 className="font-black text-[12.5px] flex items-center gap-1.5">
                  <Sparkles size={14} className="text-violet-500" />
                  {isBn ? 'কেন TrustPay সবার থেকে আলাদা?' : 'Why Users Trust TrustPay'}
                </h5>
                <ul className="space-y-1.5 text-slate-500 dark:text-slate-300 font-medium list-disc pl-4">
                  <li>{isBn ? 'তাৎক্ষণিক অন-চেইন TON/GRAM ও USDT ডেলিভারি (প্রতিটি ট্রানজেকশন Tonviewer-এ যাচাইযোগ্য)।' : 'Instant on-chain TON/GRAM & USDT settlements verifiable publicly on Tonviewer.'}</li>
                  <li>{isBn ? 'লাইভ পাবলিক পে-আউট চ্যানেল (@TrustPay_payout) — যেখানে প্রতিটি সফল পেমেন্টের আসল প্রুফ প্রকাশিত হয়।' : 'Public Payout Proof Channel (@TrustPay_payout) showcasing real user transactions.'}</li>
                  <li>{isBn ? '২-স্টেপ পিন ভল্ট, ভেরিফায়েড রিকভারি ইমেইল এবং জিরো-ট্রাস্ট অডিট সিকিউরিটি।' : '2-Step Security PIN Vault, verified recovery email, and real-time balance protection.'}</li>
                  <li>{isBn ? '০% ফি P2P মানি ট্রান্সফার ও bKash/Nagad-এ দ্রুত ক্যাশআউট সাপোর্ট।' : 'Zero-fee P2P BDT transfers and fast bKash/Nagad fiat payouts.'}</li>
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openExternalSafe('https://t.me/TrustPay_official')}
                  className={`h-10 rounded-xl border font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                    darkMode ? 'bg-white/[0.05] border-white/10 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-800'
                  }`}
                >
                  <Globe size={13} /> @TrustPay_official
                </button>
                <button
                  type="button"
                  onClick={() => openExternalSafe('https://t.me/TrustPay_payout')}
                  className={`h-10 rounded-xl border font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                    darkMode ? 'bg-white/[0.05] border-white/10 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <CheckCircle2 size={13} /> @TrustPay_payout
                </button>
              </div>
            </>
          )}

          {section === 'privacy' && (
            <>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">1. {isBn ? 'আমরা কোন তথ্য সংগ্রহ করি' : 'Information We Collect'}</h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'আমরা শুধুমাত্র আপনার টেলিগ্রাম ইউজার আইডি, নাম, ইউজারনেম, আপনার সংযুক্ত পাবলিক TON ওয়ালেট অ্যাড্রেস এবং আপনি স্বেচ্ছায় যে বিকাশ/নগদ নাম্বার বা রিকভারি ইমেইল যুক্ত করেন তা সংরক্ষণ করি। আমরা কখনোই আপনার ওয়ালেটের প্রাইভেট কী বা ২৪ শব্দের সিড ফ্রেজ চাই না।'
                    : 'We only store your Telegram User ID, display name, username, public TON wallet address, and any fiat payout number or recovery email you voluntarily link. We NEVER ask for or store your wallet seed phrase or private keys.'}
                </p>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">2. {isBn ? 'ডেটা সুরক্ষা ও এনক্রিপশন' : 'Data Protection & Security'}</h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'আপনার ২-স্টেপ সিকিউরিটি পিন ক্রিপ্টোগ্রাফিক হ্যাশ (HMAC-SHA256) দিয়ে এনক্রিপ্ট করে রাখা হয়। পাবলিক পে-আউট ও লিডারবোর্ডে আপনার ইউজার আইডি সর্বদা মাস্কড (যেমন 845***75) অবস্থায় দেখানো হয়।'
                    : 'Your 2-Step Security PIN is cryptographically hashed (HMAC-SHA256). On public payout feeds and leaderboards, your Telegram ID is always masked (e.g., 845***75) to protect your privacy.'}
                </p>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">3. {isBn ? 'ঐচ্ছিক অ্যাড ও রিওয়ার্ড (AdsGram)' : 'Optional Rewarded Ads (AdsGram)'}</h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'Tasks পেজে থাকা ভিডিও অ্যাড সম্পূর্ণ ঐচ্ছিক। ইউজার নিজে বাটনে ক্লিক করে দেখলেই কেবল রিওয়ার্ড বোনাস যোগ হয়। ওয়ালেটের মূল বাই/সেল বা উইথড্রর জন্য অ্যাড দেখা বাধ্যতামূলক নয়।'
                    : 'Rewarded video ads on the Tasks tab are 100% optional and user-initiated. Viewing ads is never required to access wallet buy, sell, transfer, or withdrawal features.'}
                </p>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">4. {isBn ? 'তথ্য মুছে ফেলার অধিকার' : 'Data Deletion & Contact'}</h5>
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
                <h5 className="font-black text-[12.5px]">1. {isBn ? 'রিয়েল-টাইম অন-চেইন এক্সচেঞ্জ' : 'Real-Time On-Chain Transactions'}</h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'সকল GRAM/TON ও USDT ক্রয়-বিক্রয় লাইভ মার্কেট রেটে সম্পন্ন হয়। ব্লকচেইন ট্রানজেকশন একবার কনফার্ম হলে তা অপরিবর্তনীয় — তাই সর্বদা সঠিক ওয়ালেট অ্যাড্রেস যাচাই করে নিন।'
                    : 'All GRAM/TON and USDT swaps settle at live displayed rates. Blockchain transfers are irreversible once confirmed on-chain; always verify your destination wallet address.'}
                </p>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">2. {isBn ? 'ট্রেজারি রিফুয়েল ও রিফান্ড সুরক্ষা' : 'Treasury Refuel & Refund Protection'}</h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'অ্যাডমিন ওয়ালেটে রিজার্ভ কম থাকলে বাই লেনদেন স্বয়ংক্রিয়ভাবে সুরক্ষিত থাকে (কোনো টাকা কাটে না) এবং রিফুয়েল হওয়ার সাথে সাথেই বট আপনাকে নোটিফিকেশন দেয়। কোনো ব্যর্থ বা বাতিল লেনদেনের টাকা স্বয়ংক্রিয়ভাবে ব্যালেন্সে রিফান্ড হয়।'
                    : 'If admin liquidity is temporarily refueling, your BDT balance is never deducted and the bot notifies you instantly upon refill. Any failed or rejected order is refunded to your in-app balance.'}
                </p>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px]">3. {isBn ? 'ফেয়ার ইউজ ও অ্যান্টি-ফ্রড নীতি' : 'Fair Use & Anti-Fraud Policy'}</h5>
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
                <h5 className="font-black text-[12.5px] flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-500" />
                  {isBn ? 'পাবলিক অন-চেইন ট্রেজারি ভেরিফিকেশন' : 'Public On-Chain Treasury Verification'}
                </h5>
                <p className="text-slate-500 dark:text-slate-300 font-medium">
                  {isBn
                    ? 'TrustPay-এর অফিশিয়াল ট্রেজারি ওয়ালেট সম্পূর্ণ পাবলিক। যেকোনো ইউজার Tonviewer ব্লকচেইন এক্সপ্লোরারে গিয়ে লাইভ ব্যালেন্স এবং সকল আউটগোয়িং পে-আউট সরাসরি যাচাই করতে পারেন।'
                    : 'TrustPay operates a fully transparent public TON Treasury wallet. Anyone can independently verify real outgoing user payouts and live reserves directly on Tonviewer.'}
                </p>
                <button
                  type="button"
                  onClick={() => openExternalSafe('https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck')}
                  style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                  className="mt-2 w-full h-10 rounded-xl text-white font-black text-[11.5px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
                >
                  <ShieldCheck size={13} />
                  <span>Verify Treasury on Tonviewer (UQDa...n4Ck)</span>
                  <ExternalLink size={11.5} />
                </button>
              </div>
              <div className={cardCls}>
                <h5 className="font-black text-[12.5px] flex items-center gap-1.5">
                  <Award size={14} className="text-violet-500" />
                  {isBn ? '২-স্টেপ ভল্ট প্রোটেকশন' : '2-Step Security PIN & Email Vault'}
                </h5>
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
    </div>,
    document.body
  );
}
