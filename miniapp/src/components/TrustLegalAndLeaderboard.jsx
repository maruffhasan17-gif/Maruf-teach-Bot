import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  Database,
  EyeOff,
  Server,
  KeyRound,
  RefreshCw,
  Scale,
  AlertTriangle,
  Fingerprint,
  Clock,
  Wallet,
  Info,
  X,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { fetchPublicLeaderboard, getUserAvatarUrl } from '../api';
import { getStreakFireTheme, MiniStreakFire } from './DailyBonusPage';
import wisteriaCascadeArt from '../assets/wisteria-cascade-art.webp';

const loadedLeaderboardAvatars = new Set();

// Complementary contrast pill palette for Top 3 Striker podium badges ONLY
// Each fire color sits on its exact opposite (complementary) soft luminous backdrop so the live 60fps flame pops!
function getComplementaryStreakPillStyle(streakCount, darkMode) {
  const tier = getStreakFireTheme(streakCount || 0).tier;
  const palettes = {
    // Orange flame -> Soft Sky-Blue ("হালকা আকাশী")
    1: {
      lightBg: 'linear-gradient(100deg, #E0F2FE 0%, #BAE6FD 100%)',
      lightBorder: 'rgba(56, 189, 248, 0.55)',
      lightText: '#0369A1',
      darkBg: 'linear-gradient(100deg, rgba(14,165,233,0.26) 0%, rgba(2,132,199,0.22) 100%)',
      darkBorder: 'rgba(56, 189, 248, 0.48)',
      darkText: '#BAE6FD'
    },
    // Solar Gold flame -> Soft Periwinkle-Indigo
    7: {
      lightBg: 'linear-gradient(100deg, #EEF2FF 0%, #E0E7FF 100%)',
      lightBorder: 'rgba(129, 140, 248, 0.55)',
      lightText: '#3730A3',
      darkBg: 'linear-gradient(100deg, rgba(99,102,241,0.28) 0%, rgba(67,56,202,0.24) 100%)',
      darkBorder: 'rgba(129, 140, 248, 0.50)',
      darkText: '#E0E7FF'
    },
    // Dragon Green flame -> Soft Blush-Rose
    14: {
      lightBg: 'linear-gradient(100deg, #FFE4E6 0%, #FECDD3 100%)',
      lightBorder: 'rgba(251, 113, 133, 0.55)',
      lightText: '#BE123C',
      darkBg: 'linear-gradient(100deg, rgba(244,63,94,0.25) 0%, rgba(190,18,60,0.22) 100%)',
      darkBorder: 'rgba(251, 113, 133, 0.48)',
      darkText: '#FECDD3'
    },
    // Cyber Pink flame -> Soft Mint-Aqua
    21: {
      lightBg: 'linear-gradient(100deg, #CCFBF1 0%, #99F6E4 100%)',
      lightBorder: 'rgba(45, 212, 191, 0.55)',
      lightText: '#0F766E',
      darkBg: 'linear-gradient(100deg, rgba(20,184,166,0.26) 0%, rgba(15,118,110,0.22) 100%)',
      darkBorder: 'rgba(45, 212, 191, 0.48)',
      darkText: '#CCFBF1'
    },
    // Nebula Violet flame -> Soft Warm Lemon-Gold
    28: {
      lightBg: 'linear-gradient(100deg, #FEF9C3 0%, #FEF08A 100%)',
      lightBorder: 'rgba(234, 179, 8, 0.52)',
      lightText: '#854D0E',
      darkBg: 'linear-gradient(100deg, rgba(234,179,8,0.24) 0%, rgba(161,98,7,0.22) 100%)',
      darkBorder: 'rgba(250, 204, 21, 0.48)',
      darkText: '#FEF08A'
    },
    // Cosmic Blue flame -> Soft Warm Apricot-Peach
    35: {
      lightBg: 'linear-gradient(100deg, #FFEDD5 0%, #FED7AA 100%)',
      lightBorder: 'rgba(251, 146, 60, 0.55)',
      lightText: '#9A3412',
      darkBg: 'linear-gradient(100deg, rgba(249,115,22,0.26) 0%, rgba(194,65,12,0.22) 100%)',
      darkBorder: 'rgba(251, 146, 60, 0.48)',
      darkText: '#FED7AA'
    },
    // Sunset Glow (Pink+Gold) -> Soft Cool Ice-Sky
    42: {
      lightBg: 'linear-gradient(100deg, #E0F2FE 0%, #CCFBF1 100%)',
      lightBorder: 'rgba(34, 211, 238, 0.55)',
      lightText: '#0E7490',
      darkBg: 'linear-gradient(100deg, rgba(6,182,212,0.26) 0%, rgba(14,165,233,0.22) 100%)',
      darkBorder: 'rgba(34, 211, 238, 0.48)',
      darkText: '#CFFAFE'
    },
    // Aqua Mint (Cyan+Green) -> Soft Peach-Rose
    49: {
      lightBg: 'linear-gradient(100deg, #FFE4E6 0%, #FFEDD5 100%)',
      lightBorder: 'rgba(251, 113, 133, 0.52)',
      lightText: '#9F1239',
      darkBg: 'linear-gradient(100deg, rgba(244,63,94,0.24) 0%, rgba(249,115,22,0.20) 100%)',
      darkBorder: 'rgba(251, 113, 133, 0.48)',
      darkText: '#FFE4E6'
    },
    // Cyber Plasma (Blue+Purple) -> Soft Honey-Gold
    56: {
      lightBg: 'linear-gradient(100deg, #FEF3C7 0%, #FDE68A 100%)',
      lightBorder: 'rgba(245, 158, 11, 0.52)',
      lightText: '#92400E',
      darkBg: 'linear-gradient(100deg, rgba(245,158,11,0.25) 0%, rgba(217,119,6,0.20) 100%)',
      darkBorder: 'rgba(251, 191, 36, 0.48)',
      darkText: '#FEF3C7'
    },
    // Crystal White (Ice-Blue+White) -> Cool Sapphire-Mist
    63: {
      lightBg: 'linear-gradient(100deg, #DBEAFE 0%, #C7D2FE 100%)',
      lightBorder: 'rgba(99, 102, 241, 0.48)',
      lightText: '#1E3A8A',
      darkBg: 'linear-gradient(100deg, rgba(37,99,235,0.28) 0%, rgba(79,70,229,0.24) 100%)',
      darkBorder: 'rgba(96, 165, 250, 0.50)',
      darkText: '#EFF6FF'
    },
    // Galaxy Orchid (Pink+Indigo) -> Soft Ice-Mint
    70: {
      lightBg: 'linear-gradient(100deg, #D1FAE5 0%, #CCFBF1 100%)',
      lightBorder: 'rgba(52, 211, 153, 0.58)',
      lightText: '#065F46',
      darkBg: 'linear-gradient(100deg, rgba(16,185,129,0.26) 0%, rgba(20,184,166,0.22) 100%)',
      darkBorder: 'rgba(52, 211, 153, 0.50)',
      darkText: '#D1FAE5'
    },
    // Aurora Magic (Pink+Cyan+Green) -> Soft Champagne-Lavender
    77: {
      lightBg: 'linear-gradient(100deg, #FEF3C7 0%, #EDE9FE 100%)',
      lightBorder: 'rgba(167, 139, 250, 0.55)',
      lightText: '#4C1D95',
      darkBg: 'linear-gradient(100deg, rgba(139,92,246,0.26) 0%, rgba(245,158,11,0.18) 100%)',
      darkBorder: 'rgba(167, 139, 250, 0.50)',
      darkText: '#EDE9FE'
    },
    // Rainbow MAX -> Soft Pearl-Sky
    100: {
      lightBg: 'linear-gradient(100deg, #F0F9FF 0%, #EDE9FE 100%)',
      lightBorder: 'rgba(167, 139, 250, 0.58)',
      lightText: '#4C1D95',
      darkBg: 'linear-gradient(100deg, rgba(99,102,241,0.26) 0%, rgba(168,85,247,0.22) 100%)',
      darkBorder: 'rgba(192, 132, 252, 0.52)',
      darkText: '#F5F3FF'
    }
  };
  const p = palettes[tier] || palettes[1];
  return darkMode
    ? { background: p.darkBg, borderColor: p.darkBorder, color: p.darkText }
    : { background: p.lightBg, borderColor: p.lightBorder, color: p.lightText };
}

function openExternalSafe(url) {
  const clean = String(url || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return;
  try {
    if (window.Telegram?.WebApp?.openTelegramLink && /^https?:\/\/(t\.me|telegram\.me)\//i.test(clean)) {
      window.Telegram.WebApp.openTelegramLink(clean);
      return;
    }
    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(clean);
      return;
    }
  } catch (_) {}
  window.open(clean, '_blank', 'noopener,noreferrer');
}

function LeaderboardAvatar({ row, size = 44, ringClass = '', badgeText = null, badgeClass = '', darkMode = false }) {
  const sources = [];
  if (row?.avatarUrl) sources.push(row.avatarUrl);
  if (row?.username) sources.push(`https://t.me/i/userpic/320/${String(row.username).replace(/^@/, '')}.jpg`);
  const [step, setStep] = useState(0);
  const currentSrc = row && step < sources.length ? sources[step] : '';
  const [loaded, setLoaded] = useState(() => Boolean(currentSrc && loadedLeaderboardAvatars.has(currentSrc)));

  useEffect(() => {
    setStep(0);
  }, [row?.avatarUrl, row?.username]);

  useEffect(() => {
    setLoaded(Boolean(currentSrc && loadedLeaderboardAvatars.has(currentSrc)));
  }, [currentSrc]);

  const initials = String(row?.displayName || 'U')
    .replace(/^[^a-zA-Z0-9\u0980-\u09FF]+/, '')
    .slice(0, 2)
    .toUpperCase() || 'TP';

  const hasPhotoCandidate = Boolean(currentSrc);

  return (
    <div className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <div className={`w-full h-full rounded-full p-[2.5px] ${ringClass || 'bg-gradient-to-tr from-violet-500 to-fuchsia-500'}`}>
        <div className={`relative w-full h-full rounded-full overflow-hidden ${darkMode ? 'bg-[#151D35]' : 'bg-violet-50'}`}>
          {hasPhotoCandidate ? (
            <>
              {!loaded && (
                <div className="absolute inset-0 z-10 flex items-center justify-center">
                  <div
                    className="absolute inset-0 animate-pulse"
                    style={{
                      background: darkMode
                        ? 'linear-gradient(135deg, rgba(109,40,217,0.35) 0%, rgba(217,70,239,0.28) 50%, rgba(15,23,42,0.92) 100%)'
                        : 'linear-gradient(135deg, rgba(237,233,254,0.96) 0%, rgba(250,232,255,0.96) 50%, rgba(224,231,255,0.96) 100%)'
                    }}
                  />
                  <div
                    className="relative z-10 rounded-full border-2 border-violet-500/25 border-t-violet-500 animate-spin"
                    style={{ width: Math.max(14, Math.round(size * 0.32)), height: Math.max(14, Math.round(size * 0.32)) }}
                  />
                </div>
              )}
              <img
                key={currentSrc}
                src={currentSrc}
                alt={row.displayName || 'User'}
                onLoad={() => {
                  loadedLeaderboardAvatars.add(currentSrc);
                  setLoaded(true);
                }}
                onError={() => {
                  setLoaded(false);
                  setStep((s) => s + 1);
                }}
                className={`w-full h-full rounded-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
              />
            </>
          ) : (
            <div
              className="w-full h-full rounded-full flex items-center justify-center text-white font-black"
              style={{
                fontSize: Math.max(11, Math.round(size * 0.3)),
                background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)'
              }}
            >
              {initials}
            </div>
          )}
        </div>
      </div>
      {badgeText && (
        <span className={`absolute -bottom-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full text-[10px] font-black flex items-center justify-center border-2 border-white dark:border-[#070B14] shadow-md ${badgeClass}`}>
          {badgeText}
        </span>
      )}
    </div>
  );
}

/* ============================================================================
   1. EXECUTIVE LUXURY MULTI-CATEGORY TOP-20 LEADERBOARD (Refer · Total Spend · Striker)
   ============================================================================ */
export function ReferralLeaderboardPage({
  user,
  onGoToReferral,
  onGoToDailyBonus,
  onGoToBuy,
  darkMode = false,
  lang = 'en'
}) {
  const isBn = lang === 'bn';
  const uid = user?.id && Number(user.id) !== 123456789 ? String(user.id) : '';
  const [loading, setLoading] = useState(true);
  const [boardTab, setBoardTab] = useState('refer'); // 'refer' | 'spend' | 'streak'
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [data, setData] = useState({
    leaderboard: [],
    myStanding: null,
    totalReferrers: 0,
    totalReferrals: 0,
    prizePoolBdt: 11000,
    spendLeaderboard: [],
    mySpendStanding: null,
    totalSpenders: 0,
    totalSpendBdt: 0,
    streakLeaderboard: [],
    myStreakStanding: null,
    totalStrikers: 0,
  });

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchPublicLeaderboard(uid)
      .then((res) => {
        if (!mounted || !res) return;
        setData({
          leaderboard: Array.isArray(res.leaderboard) ? res.leaderboard : [],
          myStanding: res.myStanding || null,
          totalReferrers: Number(res.totalReferrers || 0),
          totalReferrals: Number(res.totalReferrals || 0),
          prizePoolBdt: Number(res.prizePoolBdt || 11000),
          spendLeaderboard: Array.isArray(res.spendLeaderboard) ? res.spendLeaderboard : [],
          mySpendStanding: res.mySpendStanding || null,
          totalSpenders: Number(res.totalSpenders || 0),
          totalSpendBdt: Number(res.totalSpendBdt || 0),
          streakLeaderboard: Array.isArray(res.streakLeaderboard) ? res.streakLeaderboard : [],
          myStreakStanding: res.myStreakStanding || null,
          totalStrikers: Number(res.totalStrikers || 0),
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [uid]);

  const activeList = boardTab === 'spend'
    ? data.spendLeaderboard
    : boardTab === 'streak'
      ? data.streakLeaderboard
      : data.leaderboard;
  const activeMyStanding = boardTab === 'spend'
    ? data.mySpendStanding
    : boardTab === 'streak'
      ? data.myStreakStanding
      : data.myStanding;

  const top1 = activeList[0] || null;
  const top2 = activeList[1] || null;
  const top3 = activeList[2] || null;
  const restList = activeList.slice(3, 20);

  const fmtBdtCompact = (val) => {
    const n = Number(val || 0);
    if (n >= 100000) return `৳${(n / 1000).toFixed(1)}k`;
    return `৳${n.toLocaleString('en-US', { maximumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
  };

  const renderPodiumStat = (row) => {
    if (boardTab === 'spend') {
      return row ? (isBn ? 'মোট স্পেন্ড' : 'Total Spend') : '—';
    }
    if (boardTab === 'streak') {
      const best = Number(row?.longestStreak || 0);
      return row ? (isBn ? `সেরা ${best} দিন` : `Best ${best}d`) : '0d';
    }
    return row ? `${row.referralCount} ${isBn ? 'রেফার' : 'refs'}` : '0 refs';
  };

  const renderPodiumBadge = (row, fallbackPrize) => {
    if (boardTab === 'spend') {
      return row ? fmtBdtCompact(row.spendBdt) : '৳0';
    }
    if (boardTab === 'streak') {
      const d = Number(row?.currentStreak || 0);
      return (
        <span className="inline-flex items-center justify-center gap-1">
          <MiniStreakFire streakCount={d} size={18} />
          <span>{d}d</span>
        </span>
      );
    }
    return fallbackPrize;
  };

  const skelBg = darkMode ? 'bg-slate-800/85' : 'bg-violet-100/80';
  const skelSoft = darkMode ? 'bg-slate-800/55' : 'bg-slate-100';

  const boardTabs = [
    { key: 'refer', label: isBn ? 'রেফার' : 'Refer', Icon: Users, grad: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' },
    { key: 'spend', label: isBn ? 'টোটাল স্পেন্ড' : 'Total Spend', Icon: TrendingUp, grad: 'linear-gradient(100deg, #059669 0%, #10B981 52%, #06B6D4 100%)' },
    { key: 'streak', label: isBn ? 'স্ট্রাইকার' : 'Striker', Icon: Flame, grad: 'linear-gradient(100deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)' },
  ];

  return (
    <div className="space-y-4 pb-10 max-w-md mx-auto animate-in fade-in duration-200">
      {/* 0. SLEEK 3-CATEGORY SEGMENTED TAB BAR (Refer · Total Spend · Striker) */}
      <div className={`p-1 rounded-full border grid grid-cols-3 gap-1 ${
        darkMode
          ? 'bg-[#0D1322]/92 border-white/[0.08]'
          : 'bg-white/95 border-violet-200/80 shadow-[0_6px_18px_-10px_rgba(109,40,217,0.2)]'
      }`}>
        {boardTabs.map((bt) => {
          const isActive = boardTab === bt.key;
          return (
            <button
              key={bt.key}
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
                  window.playAppSound('tap');
                }
                setBoardTab(bt.key);
              }}
              style={isActive ? { background: bt.grad, boxShadow: '0 6px 14px -6px rgba(124,58,237,0.55)' } : undefined}
              className={`h-9 rounded-full text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                isActive
                  ? 'text-white'
                  : (darkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-[#1E1B4B]')
              }`}
            >
              <bt.Icon size={12.5} strokeWidth={2.4} />
              <span className="truncate">{bt.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. COMPACT TOP HEADER BAR + CORNER DETAILS ICON */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {boardTab === 'refer' && (
            <>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                darkMode
                  ? 'bg-amber-400/12 border-amber-300/30 text-amber-300'
                  : 'bg-amber-50 border-amber-200/90 text-amber-700'
              }`}>
                <Crown size={11.5} className="text-amber-500" />
                <span>{isBn ? '৳11,000 গিভঅ্যাওয়ে' : '৳11,000 Giveaway'}</span>
              </span>
              {!loading && (
                <span className={`text-[11px] font-bold truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {data.totalReferrals} {isBn ? 'রেফার' : 'refs'}
                </span>
              )}
            </>
          )}
          {boardTab === 'spend' && (
            <>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                darkMode
                  ? 'bg-emerald-400/12 border-emerald-300/30 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200/90 text-emerald-700'
              }`}>
                <TrendingUp size={11.5} className="text-emerald-500" />
                <span>{isBn ? 'টপ স্পেন্ডার' : 'Top Spenders'}</span>
              </span>
              {!loading && (
                <span className={`text-[11px] font-bold font-mono truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {fmtBdtCompact(data.totalSpendBdt)}
                </span>
              )}
            </>
          )}
          {boardTab === 'streak' && (
            <>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                darkMode
                  ? 'bg-orange-400/14 border-orange-300/30 text-orange-300'
                  : 'bg-orange-50 border-orange-200/90 text-orange-700'
              }`}>
                <Flame size={11.5} className="text-orange-500" />
                <span>{isBn ? 'টপ স্ট্রাইকার' : 'Top Strikers'}</span>
              </span>
              {!loading && (
                <span className={`text-[11px] font-bold truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {data.totalStrikers} {isBn ? 'জন' : 'active'}
                </span>
              )}
            </>
          )}
        </div>

        {/* Corner Details Icon Button (Shown on Refer tab for Giveaway Breakdown) */}
        {boardTab === 'refer' && (
          <button
            type="button"
            onClick={() => setShowDetailsModal(true)}
            aria-label={isBn ? 'বিস্তারিত দেখুন' : 'Giveaway Details'}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-[11px] font-extrabold transition active:scale-92 cursor-pointer touch-manipulation shrink-0 ${
              darkMode
                ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                : 'bg-white border-violet-200/90 text-[#6D28D9] shadow-2xs hover:bg-violet-50'
            }`}
          >
            <Info size={13.5} strokeWidth={2.4} />
            <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
          </button>
        )}
      </div>

      {/* 2. ARCHITECTURAL 3-PODIUM STAGE IMMEDIATELY AT TOP (#2 Silver · #1 Gold · #3 Bronze) */}
      {loading ? (
        <div className="grid grid-cols-3 items-end gap-2 pt-3" aria-busy="true">
          {/* Skeleton #2 */}
          <div className={`rounded-[22px] p-2.5 pt-3.5 border flex flex-col items-center animate-pulse ${
            darkMode ? 'bg-[#10172B]/90 border-white/[0.07]' : 'bg-white border-slate-200/80'
          }`}>
            <div className={`w-[52px] h-[52px] rounded-full ${skelBg}`} />
            <div className={`h-3 w-14 rounded-full mt-2.5 ${skelBg}`} />
            <div className={`h-2.5 w-10 rounded-full mt-1.5 ${skelSoft}`} />
            <div className={`h-6 w-full rounded-xl mt-2.5 ${skelSoft}`} />
          </div>
          {/* Skeleton #1 Elevated */}
          <div className={`rounded-[24px] p-3 pt-3 border flex flex-col items-center -mt-3 animate-pulse ${
            darkMode ? 'bg-[#171535]/95 border-amber-400/25' : 'bg-white border-amber-200/80'
          }`}>
            <div className={`w-5 h-4 rounded-md mb-1.5 ${skelSoft}`} />
            <div className={`w-[64px] h-[64px] rounded-full ${skelBg}`} />
            <div className={`h-3.5 w-16 rounded-full mt-2.5 ${skelBg}`} />
            <div className={`h-2.5 w-12 rounded-full mt-1.5 ${skelSoft}`} />
            <div className={`h-7 w-full rounded-xl mt-2.5 ${skelBg}`} />
          </div>
          {/* Skeleton #3 */}
          <div className={`rounded-[22px] p-2.5 pt-3.5 border flex flex-col items-center animate-pulse ${
            darkMode ? 'bg-[#10172B]/90 border-white/[0.07]' : 'bg-white border-slate-200/80'
          }`}>
            <div className={`w-[52px] h-[52px] rounded-full ${skelBg}`} />
            <div className={`h-3 w-14 rounded-full mt-2.5 ${skelBg}`} />
            <div className={`h-2.5 w-10 rounded-full mt-1.5 ${skelSoft}`} />
            <div className={`h-6 w-full rounded-xl mt-2.5 ${skelSoft}`} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 items-end gap-2 pt-3">
          {/* 2nd Place Pedestal */}
          <div className={`rounded-[22px] p-2.5 pt-3.5 border flex flex-col items-center text-center relative overflow-hidden ${
            darkMode
              ? 'bg-[#10172B]/92 border-slate-500/30 shadow-lg'
              : 'bg-white border-slate-200/90 shadow-[0_10px_24px_-14px_rgba(100,116,139,0.28)]'
          }`}>
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-slate-300 via-slate-400 to-slate-300" />
            <LeaderboardAvatar
              row={top2}
              size={52}
              darkMode={darkMode}
              ringClass="bg-gradient-to-tr from-slate-400 via-slate-200 to-slate-400"
              badgeText="2"
              badgeClass="bg-slate-200 text-slate-900"
            />
            <p className={`text-[11.5px] font-black truncate w-full mt-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {top2 ? top2.displayName : '—'}
            </p>
            <p className={`text-[10px] font-bold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {renderPodiumStat(top2)}
            </p>
            <span
              style={boardTab === 'streak'
                ? getComplementaryStreakPillStyle(top2?.streakCount, darkMode)
                : undefined}
              className={`mt-2 w-full py-1 rounded-xl text-[11px] font-black font-mono flex items-center justify-center ${
                boardTab === 'streak'
                  ? 'border shadow-2xs'
                  : (darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800')
              }`}
            >
              {renderPodiumBadge(top2, '৳3,000')}
            </span>
          </div>

          {/* 1st Place Elevated Gold Pedestal */}
          <div className={`rounded-[24px] p-3 pt-3 border flex flex-col items-center text-center relative overflow-hidden -mt-3 ${
            darkMode
              ? 'bg-gradient-to-b from-[#231B3E] to-[#11172C] border-amber-400/45 shadow-[0_16px_36px_-12px_rgba(245,158,11,0.35)]'
              : 'bg-gradient-to-b from-[#FFFDF5] to-white border-amber-300/90 shadow-[0_14px_32px_-12px_rgba(245,158,11,0.32)]'
          }`}>
            <div className="absolute top-0 left-0 right-0 h-[3.5px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />
            <Crown size={18} className="text-amber-400 mb-1 drop-shadow-[0_3px_8px_rgba(245,158,11,0.6)]" />
            <LeaderboardAvatar
              row={top1}
              size={64}
              darkMode={darkMode}
              ringClass="bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-500 shadow-[0_8px_20px_-6px_rgba(245,158,11,0.65)]"
              badgeText="1"
              badgeClass="bg-amber-400 text-slate-950"
            />
            <p className={`text-[12.5px] font-black truncate w-full mt-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {top1 ? top1.displayName : '—'}
            </p>
            <p className="text-[10.5px] font-extrabold text-amber-500 dark:text-amber-300 mt-0.5">
              {renderPodiumStat(top1)}
            </p>
            <span
              style={boardTab === 'streak'
                ? getComplementaryStreakPillStyle(top1?.streakCount, darkMode)
                : { background: 'linear-gradient(100deg, #F59E0B 0%, #FBBF24 100%)' }}
              className={`mt-2 w-full py-1 rounded-xl text-[11.5px] font-black font-mono shadow-sm flex items-center justify-center ${
                boardTab === 'streak'
                  ? 'border'
                  : 'text-slate-950'
              }`}
            >
              {renderPodiumBadge(top1, '৳5,000')}
            </span>
          </div>

          {/* 3rd Place Pedestal */}
          <div className={`rounded-[22px] p-2.5 pt-3.5 border flex flex-col items-center text-center relative overflow-hidden ${
            darkMode
              ? 'bg-[#10172B]/92 border-orange-400/30 shadow-lg'
              : 'bg-white border-orange-200/85 shadow-[0_10px_24px_-14px_rgba(234,88,12,0.22)]'
          }`}>
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500" />
            <LeaderboardAvatar
              row={top3}
              size={52}
              darkMode={darkMode}
              ringClass="bg-gradient-to-tr from-orange-600 via-amber-400 to-orange-500"
              badgeText="3"
              badgeClass="bg-orange-500 text-white"
            />
            <p className={`text-[11.5px] font-black truncate w-full mt-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {top3 ? top3.displayName : '—'}
            </p>
            <p className={`text-[10px] font-bold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {renderPodiumStat(top3)}
            </p>
            <span
              style={boardTab === 'streak'
                ? getComplementaryStreakPillStyle(top3?.streakCount, darkMode)
                : undefined}
              className={`mt-2 w-full py-1 rounded-xl text-[11px] font-black font-mono flex items-center justify-center ${
                boardTab === 'streak'
                  ? 'border shadow-2xs'
                  : (darkMode ? 'bg-orange-500/18 text-orange-200' : 'bg-orange-50 text-orange-700')
              }`}
            >
              {renderPodiumBadge(top3, '৳2,000')}
            </span>
          </div>
        </div>
      )}

      {/* 3. PERSONAL "YOUR STANDING" CARD — PLACED RIGHT BELOW TOP 3 PODIUM (+ Skeleton!) */}
      {loading ? (
        <div className={`rounded-[22px] p-3.5 border flex items-center justify-between gap-3 animate-pulse ${
          darkMode ? 'bg-[#121A30]/90 border-white/[0.08]' : 'bg-white border-violet-100/90'
        }`}>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className={`w-11 h-11 rounded-full shrink-0 ${skelBg}`} />
            <div className="space-y-2 flex-1">
              <div className={`h-3.5 w-28 rounded-full ${skelBg}`} />
              <div className={`h-2.5 w-36 rounded-full ${skelSoft}`} />
            </div>
          </div>
          <div className={`h-9 w-20 rounded-full shrink-0 ${skelBg}`} />
        </div>
      ) : activeMyStanding ? (
        <div
          className={`rounded-[22px] p-3.5 border flex items-center justify-between gap-2.5 ${
            darkMode
              ? 'bg-[#121A30]/95 border-violet-400/30 shadow-[0_12px_28px_-14px_rgba(124,58,237,0.4)]'
              : 'bg-white border-violet-200/90 shadow-[0_10px_24px_-14px_rgba(109,40,217,0.22)]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <LeaderboardAvatar
              row={activeMyStanding}
              size={44}
              darkMode={darkMode}
              ringClass="bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400"
              badgeText={activeMyStanding.rank ? `#${activeMyStanding.rank}` : '—'}
              badgeClass="bg-violet-600 text-white"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`text-[13px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {activeMyStanding.displayName}
                </span>
                <span className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-black uppercase shrink-0 ${
                  darkMode ? 'bg-violet-500/20 text-violet-200' : 'bg-violet-100 text-[#6D28D9]'
                }`}>
                  {isBn ? 'আপনি' : 'YOU'}
                </span>
              </div>
              <p className={`text-[11px] font-bold mt-0.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {boardTab === 'refer' && (
                  <>
                    <span className="text-violet-500 dark:text-fuchsia-300 font-black">
                      {activeMyStanding.referralCount} {isBn ? 'টি রেফার' : 'refs'}
                    </span>
                    {' · '}
                    {activeMyStanding.rank
                      ? (activeMyStanding.inTop20
                          ? (isBn ? `র‍্যাংক #${activeMyStanding.rank} · ৳${Number(activeMyStanding.prizeBdt || 0).toFixed(0)}` : `Rank #${activeMyStanding.rank} · ৳${Number(activeMyStanding.prizeBdt || 0).toFixed(0)}`)
                          : (isBn ? `র‍্যাংক #${activeMyStanding.rank}` : `Rank #${activeMyStanding.rank}`))
                      : (isBn ? '১টি রেফার করে র‍্যাংকে আসুন' : 'Refer 1 friend to rank')}
                  </>
                )}
                {boardTab === 'spend' && (
                  <>
                    <span className="text-emerald-500 dark:text-emerald-300 font-black font-mono">
                      {fmtBdtCompact(activeMyStanding.spendBdt)}
                    </span>
                    {' · '}
                    {activeMyStanding.rank
                      ? (isBn ? `র‍্যাংক #${activeMyStanding.rank}` : `Rank #${activeMyStanding.rank}`)
                      : (isBn ? 'কেনাকাটা করে র‍্যাংকে আসুন' : 'Spend to climb ranks')}
                  </>
                )}
                {boardTab === 'streak' && (
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    <MiniStreakFire streakCount={activeMyStanding.currentStreak || 0} size={15} />
                    <span
                      className="font-black font-mono"
                      style={{ color: darkMode ? getStreakFireTheme(activeMyStanding.currentStreak || 0).badgeText : getStreakFireTheme(activeMyStanding.currentStreak || 0).badgeLightText }}
                    >
                      {activeMyStanding.currentStreak || 0}d {isBn ? 'স্ট্রিক' : 'Streak'}
                    </span>
                    <span>{' · '}</span>
                    <span>
                      {activeMyStanding.rank
                        ? (isBn ? `র‍্যাংক #${activeMyStanding.rank} · সেরা ${activeMyStanding.longestStreak || 0}d` : `Rank #${activeMyStanding.rank} · Best ${activeMyStanding.longestStreak || 0}d`)
                        : (isBn ? 'আজই চেক-ইন করে স্ট্রিক শুরু করুন' : 'Check in today to rank')}
                    </span>
                  </span>
                )}
              </p>
            </div>
          </div>

          {boardTab === 'refer' && onGoToReferral && (
            <button
              type="button"
              onClick={onGoToReferral}
              style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
              className="shrink-0 h-9 px-3.5 rounded-full text-white text-[11.5px] font-black flex items-center gap-1.5 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)] active:scale-95 transition cursor-pointer"
            >
              <Users size={13} />
              <span>{isBn ? 'ইনভাইট' : 'Invite'}</span>
            </button>
          )}
          {boardTab === 'spend' && onGoToBuy && (
            <button
              type="button"
              onClick={onGoToBuy}
              style={{ background: 'linear-gradient(100deg, #059669 0%, #10B981 55%, #06B6D4 100%)' }}
              className="shrink-0 h-9 px-3.5 rounded-full text-white text-[11.5px] font-black flex items-center gap-1.5 shadow-[0_8px_18px_-6px_rgba(16,185,129,0.5)] active:scale-95 transition cursor-pointer"
            >
              <TrendingUp size={13} />
              <span>{isBn ? 'বাই' : 'Buy'}</span>
            </button>
          )}
          {boardTab === 'streak' && onGoToDailyBonus && (
            <button
              type="button"
              onClick={onGoToDailyBonus}
              style={{ background: 'linear-gradient(100deg, #F59E0B 0%, #EC4899 55%, #7C3AED 100%)' }}
              className="shrink-0 h-9 px-3.5 rounded-full text-white text-[11.5px] font-black flex items-center gap-1.5 shadow-[0_8px_18px_-6px_rgba(236,72,153,0.55)] active:scale-95 transition cursor-pointer"
            >
              <Flame size={13} />
              <span>{isBn ? 'স্ট্রিক' : 'Streak'}</span>
            </button>
          )}
        </div>
      ) : null}

      {/* 4. UNIFIED CLEAN RANKS #4 TO #20 SHEET (+ Full Skeleton!) */}
      <div className={`rounded-[26px] border overflow-hidden ${
        darkMode
          ? 'bg-[#0F1629]/95 border-white/[0.08] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.7)]'
          : 'bg-white border-violet-100/90 shadow-[0_14px_32px_-18px_rgba(109,40,217,0.16)]'
      }`}>
        <div className={`px-4 py-3 border-b flex items-center justify-between ${
          darkMode ? 'border-white/[0.07]' : 'border-slate-100'
        }`}>
          <span className={`text-[12.5px] font-black flex items-center gap-2 ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            {boardTab === 'spend' ? (
              <TrendingUp size={14} className="text-emerald-500" />
            ) : boardTab === 'streak' ? (
              <Flame size={14} className="text-orange-500" />
            ) : (
              <Trophy size={14} className="text-amber-500" />
            )}
            {isBn ? 'র‍্যাংকিং তালিকা (#৪ – #২০)' : 'Top Ranks (#4 – #20)'}
          </span>
          <span className={`text-[10.5px] font-bold ${
            boardTab === 'spend'
              ? 'text-emerald-500 dark:text-emerald-300'
              : boardTab === 'streak'
                ? 'text-orange-500 dark:text-amber-300'
                : (darkMode ? 'text-violet-300' : 'text-[#6D28D9]')
          }`}>
            {boardTab === 'spend'
              ? (isBn ? 'মোট স্পেন্ড (BDT)' : 'Lifetime Spend')
              : boardTab === 'streak'
                ? (isBn ? 'লাইভ স্ট্রিক' : 'Live Streak')
                : (isBn ? '৳1,000 ভাগ' : '৳1,000 Split')}
          </span>
        </div>

        {loading ? (
          <div className="p-4 space-y-3.5 animate-pulse" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={`w-6 h-3 rounded-full ${skelSoft}`} />
                  <div className={`w-10 h-10 rounded-full shrink-0 ${skelBg}`} />
                  <div className="space-y-1.5 flex-1">
                    <div className={`w-28 h-3 rounded-full ${skelBg}`} />
                    <div className={`w-20 h-2.5 rounded-full ${skelSoft}`} />
                  </div>
                </div>
                <div className={`w-12 h-6 rounded-full shrink-0 ${skelSoft}`} />
              </div>
            ))}
          </div>
        ) : restList.length === 0 ? (
          <div className="py-8 px-4 text-center space-y-1">
            <p className={`text-[13px] font-black ${darkMode ? 'text-white' : 'text-slate-800'}`}>
              {isBn ? 'টপ ৪–২০ এ এখনো জায়গা খালি আছে!' : 'Top 4–20 spots are wide open!'}
            </p>
            <p className={`text-[11.5px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {boardTab === 'spend'
                ? (isBn ? 'ক্রিপ্টো বাই বা গিফট তৈরি করে লিডারবোর্ডে উঠুন।' : 'Buy crypto or create gifts to climb the Top Spenders board.')
                : boardTab === 'streak'
                  ? (isBn ? 'প্রতিদিন চেক-ইন করে টপ স্ট্রাইকার তালিকায় জায়গা নিন।' : 'Check in daily to climb the Top Strikers board.')
                  : (isBn ? 'মাত্র ১টি রেফার করলেই প্রাইজ পুলে ঢুকতে পারবেন।' : 'Refer even 1 friend to enter the monthly prize pool.')}
            </p>
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
            {restList.map((row) => {
              const isMe = Boolean(activeMyStanding && activeMyStanding.rank === row.rank);
              const rowFireTheme = boardTab === 'streak' ? getStreakFireTheme(row.currentStreak) : null;
              return (
                <div
                  key={`${boardTab}-${row.rank}-${row.maskedUser}`}
                  className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    isMe ? (darkMode ? 'bg-violet-500/12' : 'bg-violet-50/75') : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-6 text-center text-[12px] font-black tabular-nums shrink-0 ${
                      isMe ? 'text-fuchsia-500' : (darkMode ? 'text-slate-400' : 'text-slate-500')
                    }`}>
                      #{row.rank}
                    </span>
                    <LeaderboardAvatar
                      row={row}
                      size={38}
                      darkMode={darkMode}
                      ringClass={isMe
                        ? 'bg-gradient-to-tr from-violet-600 to-fuchsia-500'
                        : (darkMode ? 'bg-white/15' : 'bg-violet-200')}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={`text-[13px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          {row.displayName}
                        </p>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[8px] font-black uppercase shrink-0">
                            {isBn ? 'আপনি' : 'YOU'}
                          </span>
                        )}
                      </div>
                      <p className={`text-[10.5px] font-bold tabular-nums ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        {boardTab === 'refer' && (
                          <>
                            <span className="text-violet-500 dark:text-violet-300 font-extrabold">
                              {row.referralCount} {isBn ? 'রেফার' : 'refs'}
                            </span>
                            {' · '}ID {row.maskedUser}
                          </>
                        )}
                        {boardTab === 'spend' && (
                          <>
                            <span className="text-emerald-500 dark:text-emerald-300 font-extrabold">
                              {isBn ? 'ভেরিফায়েড স্পেন্ডার' : 'Verified Spender'}
                            </span>
                            {' · '}ID {row.maskedUser}
                          </>
                        )}
                        {boardTab === 'streak' && (
                          <>
                            <span className="font-extrabold" style={{ color: rowFireTheme?.accentHex || '#F59E0B' }}>
                              {isBn ? `সেরা ${row.longestStreak || 0} দিন` : `Best ${row.longestStreak || 0}d`}
                            </span>
                            {' · '}ID {row.maskedUser}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  {boardTab === 'refer' && (
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-black font-mono shrink-0 ${
                      darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      ৳{Number(row.prizeBdt || 0).toFixed(0)}
                    </span>
                  )}
                  {boardTab === 'spend' && (
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-black font-mono shrink-0 ${
                      darkMode ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      {fmtBdtCompact(row.spendBdt)}
                    </span>
                  )}
                  {boardTab === 'streak' && (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black font-mono shrink-0 inline-flex items-center gap-1 ${
                        darkMode ? 'bg-white/[0.06] border border-white/[0.08]' : 'bg-slate-900/[0.05] border border-slate-200/80'
                      }`}
                      style={{ color: darkMode ? rowFireTheme?.badgeText : rowFireTheme?.badgeLightText }}
                    >
                      <MiniStreakFire streakCount={row.currentStreak || 0} size={16} />
                      <span>{row.currentStreak || 0}d</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. CENTERED FLOATING GIVEAWAY DETAILS POPUP MODAL (Opens via Portal!) */}
      {showDetailsModal && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          data-tp-no-roller="1"
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setShowDetailsModal(false)}
          />
          <div
            className={`relative z-10 w-full max-w-[356px] rounded-[30px] border overflow-hidden p-5 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] animate-in zoom-in-95 fade-in duration-200 ${
              darkMode
                ? 'bg-[#0D1322]/98 border-violet-400/30 text-white'
                : 'bg-white/98 border-violet-200/90 text-slate-900'
            }`}
          >
            <div
              className="absolute top-0 left-0 right-0 h-[3px]"
              style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)' }}
            />
            <div
              className="pointer-events-none select-none absolute -right-4 top-0 w-[150px] h-[195px] overflow-hidden"
              style={{
                WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
                maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)'
              }}
            >
              <img
                src={wisteriaCascadeArt}
                alt=""
                aria-hidden="true"
                className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.22] brightness-125' : 'opacity-[0.38]'}`}
              />
            </div>

            <div className="relative z-10 flex items-start justify-between gap-2 mb-4">
              <div>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[9.5px] font-black uppercase tracking-wider mb-1.5 ${
                  darkMode ? 'bg-amber-400/15 border-amber-300/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}>
                  <Crown size={11} className="text-amber-500" />
                  <span>{isBn ? 'মাসিক রেফারেল গিভঅ্যাওয়ে' : 'MONTHLY REFERRAL GIVEAWAY'}</span>
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-[20px] font-black text-amber-500">৳</span>
                  <span
                    className="text-[36px] font-black tracking-tight leading-none bg-clip-text text-transparent"
                    style={{ backgroundImage: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #EC4899 100%)' }}
                  >
                    11,000
                  </span>
                  <span className={`text-[11px] font-extrabold uppercase ml-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {isBn ? 'প্রাইজ পুল' : 'PRIZE POOL'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className={`w-8 h-8 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
                  darkMode ? 'bg-white/[0.06] border-white/10 text-slate-300' : 'bg-violet-50 border-violet-200 text-slate-600'
                }`}
              >
                <X size={15} />
              </button>
            </div>

            <div className="relative z-10 space-y-3">
              <p className={`text-[12px] font-semibold leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                {isBn
                  ? 'প্রতি মাসে কোনো ভেরিফিকেশন ছাড়াই সর্বোচ্চ রেফারকারী শীর্ষ ২০ জন পাবেন মোট ৳11,000 টাকা পুরস্কার!'
                  : 'No verification required — top 20 referrers automatically share ৳11,000 every month based on total referrals!'}
              </p>

              {/* Prize Breakdown */}
              <div className={`rounded-2xl border p-3.5 grid grid-cols-2 gap-2.5 ${
                darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/90 border-slate-200/80'
              }`}>
                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-amber-500/12 border border-amber-400/25">
                  <span className="text-[11px] font-black text-amber-500">#1 Gold</span>
                  <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>৳5,000</span>
                </div>
                <div className={`flex items-center justify-between px-2.5 py-2 rounded-xl border ${
                  darkMode ? 'bg-slate-800/70 border-slate-600/40' : 'bg-white border-slate-200'
                }`}>
                  <span className="text-[11px] font-black text-slate-500">#2 Silver</span>
                  <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>৳3,000</span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-orange-500/12 border border-orange-400/25">
                  <span className="text-[11px] font-black text-orange-500">#3 Bronze</span>
                  <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>৳2,000</span>
                </div>
                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-violet-500/12 border border-violet-400/25">
                  <span className="text-[11px] font-black text-violet-500">#4 – #20</span>
                  <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>৳1,000</span>
                </div>
              </div>

              <div className={`flex items-center justify-between text-[11.5px] font-bold px-1 ${
                darkMode ? 'text-slate-300' : 'text-slate-600'
              }`}>
                <span>{isBn ? 'মোট সক্রিয় রেফারেল' : 'Total Active Referrals'}</span>
                <span className="font-mono font-black text-violet-500 dark:text-violet-300">{data.totalReferrals}</span>
              </div>

              {onGoToReferral && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailsModal(false);
                    onGoToReferral();
                  }}
                  style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                  className="w-full h-11 rounded-full text-white text-[13px] font-black flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(139,92,246,0.6)] active:scale-98 transition cursor-pointer"
                >
                  <Users size={15} />
                  <span>{isBn ? 'বন্ধুদের ইনভাইট করুন' : 'Invite Friends Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

/* ============================================================================
   2. CARD-LESS EDITORIAL DEVELOPER PROFILE (DevByMaruf) + 3,000+ CHAR LEGAL PAGES
   ============================================================================ */
export function TrustLegalPage({ section, darkMode = false, lang = 'en' }) {
  const isBn = lang === 'bn';
  const [avatarStep, setAvatarStep] = useState(0);
  const [avatarLoaded, setAvatarLoaded] = useState(false);
  const avatarSources = [
    'https://t.me/i/userpic/320/DevByMaruf.jpg',
    getUserAvatarUrl('8799135330'),
  ];

  const sectionCard = darkMode
    ? 'rounded-[26px] p-5 bg-[#0D1322] border border-white/[0.09] shadow-[0_14px_32px_-16px_rgba(0,0,0,0.7)] space-y-3'
    : 'rounded-[26px] p-5 bg-white border border-violet-100/90 shadow-[0_14px_30px_-16px_rgba(109,40,217,0.14)] space-y-3';

  const bodyTxt = darkMode
    ? 'text-[13.5px] leading-[1.74] text-slate-200 font-medium'
    : 'text-[13.5px] leading-[1.74] text-slate-700 font-medium';
  const headingTxt = darkMode
    ? 'text-[15.5px] font-black text-white leading-snug'
    : 'text-[15.5px] font-black text-[#1E1B4B] leading-snug';

  /* -------------------- ABOUT US & DEVELOPER (CARD-LESS EDITORIAL) -------------------- */
  if (section === 'about') {
    return (
      <div className="space-y-5 pb-12 max-w-md mx-auto">
        {/* 1. CARD-LESS SPLIT DEVELOPER HERO (Left: Real TG Photo & Name | Right: Bio & Profile Link) */}
        <div className="relative pt-2 pb-1">
          <div className="flex items-start gap-4">
            {/* Left Column: Real Telegram Profile Photo + Name underneath */}
            <div className="flex flex-col items-center shrink-0 w-[112px]">
              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
                className="relative group cursor-pointer active:scale-95 transition"
              >
                <div className="w-[96px] h-[96px] rounded-full p-[3px] bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 shadow-[0_12px_28px_-6px_rgba(139,92,246,0.6)]">
                  <div className={`relative w-full h-full rounded-full overflow-hidden ${darkMode ? 'bg-[#121A30]' : 'bg-violet-50'}`}>
                    {avatarStep < avatarSources.length ? (
                      <>
                        {!avatarLoaded && (
                          <div className="absolute inset-0 z-10 flex items-center justify-center">
                            <div
                              className="absolute inset-0 animate-pulse"
                              style={{
                                background: darkMode
                                  ? 'linear-gradient(135deg, rgba(109,40,217,0.35) 0%, rgba(217,70,239,0.28) 50%, rgba(15,23,42,0.9) 100%)'
                                  : 'linear-gradient(135deg, rgba(237,233,254,0.95) 0%, rgba(250,232,255,0.95) 50%, rgba(224,231,255,0.95) 100%)'
                              }}
                            />
                            <div className="relative z-10 w-7 h-7 rounded-full border-2 border-violet-500/30 border-t-violet-500 animate-spin" />
                          </div>
                        )}
                        <img
                          key={avatarStep}
                          src={avatarSources[avatarStep]}
                          alt="Maruf Dev </>"
                          onLoad={() => setAvatarLoaded(true)}
                          onError={() => {
                            setAvatarLoaded(false);
                            setAvatarStep((s) => s + 1);
                          }}
                          className={`w-full h-full rounded-full object-cover transition-opacity duration-300 ${avatarLoaded ? 'opacity-100' : 'opacity-0'}`}
                        />
                      </>
                    ) : (
                      <div className="w-full h-full rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white font-black text-xl">
                        DM
                      </div>
                    )}
                  </div>
                </div>
                <span className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-600 border-2 border-white dark:border-[#070B14] flex items-center justify-center shadow-md">
                  <BadgeCheck size={15} className="text-white" />
                </span>
              </button>
              <h2 className={`text-[14.5px] font-black tracking-tight mt-2.5 text-center leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                Maruf Dev &lt;/&gt;
              </h2>
              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
                className="text-[11px] font-extrabold text-violet-500 dark:text-cyan-300 mt-0.5 cursor-pointer hover:underline"
              >
                @DevByMaruf
              </button>
            </div>

            {/* Right Column: Executive Role, Bio & Direct Telegram Profile Link */}
            <div className="flex-1 min-w-0 pt-0.5 space-y-2.5">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${
                darkMode
                  ? 'bg-violet-500/18 border-violet-400/35 text-violet-200'
                  : 'bg-violet-50 border-violet-200 text-violet-700'
              }`}>
                <Terminal size={10.5} />
                {isBn ? 'ডেভেলপার' : 'DEVELOPER'}
              </span>

              <p className={`text-[12.5px] leading-[1.65] font-medium ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                {isBn
                  ? 'TrustPay-এর প্রধান ফুল-স্ট্যাক ডেভেলপার। টেলিগ্রাম মিনি অ্যাপ, TON Web3 ব্লকচেইন অটোমেশন ও জিরো-ট্রাস্ট ফিনটেক সিস্টেমে দক্ষ।'
                  : 'Lead Full-Stack Developer behind TrustPay — building fast Telegram Mini Apps, TON Web3 on-chain settlements & zero-trust fintech.'}
              </p>

              <button
                type="button"
                onClick={() => openExternalSafe('https://t.me/DevByMaruf')}
                style={{
                  background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
                  boxShadow: '0 10px 22px -8px rgba(139, 92, 246, 0.55)'
                }}
                className="w-full h-10 px-3 rounded-full text-white font-black text-[11.5px] flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <Send size={13} />
                <span className="truncate">{isBn ? 'টেলিগ্রাম প্রোফাইল দেখুন' : 'Open Telegram Profile'}</span>
                <ExternalLink size={11.5} className="shrink-0" />
              </button>
            </div>
          </div>

          {/* Sleek Decorative Accent Bar Below Profile */}
          <div className="mt-5 flex items-center gap-3">
            <div
              className="h-[2px] flex-1 rounded-full"
              style={{ background: 'linear-gradient(90deg, #6D28D9 0%, #D946EF 60%, transparent 100%)' }}
            />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-500 dark:text-violet-300">
              DEVBYMARUF · BD 🇧🇩
            </span>
            <div
              className="h-[2px] flex-1 rounded-full"
              style={{ background: 'linear-gradient(270deg, #6D28D9 0%, #D946EF 60%, transparent 100%)' }}
            />
          </div>
        </div>

        {/* 2. Tech Stack & Engineering Metrics */}
        <div data-tp-fold="1" className="grid grid-cols-3 gap-2.5">
          {[
            { icon: Zap, label: isBn ? 'অন-চেইন' : 'On-Chain', val: '100%', color: 'text-amber-500' },
            { icon: Cpu, label: isBn ? 'আপটাইম' : 'Uptime', val: '24/7', color: 'text-emerald-500' },
            { icon: Layers, label: isBn ? 'হাইডেন ফি' : 'Hidden Fee', val: '0%', color: 'text-fuchsia-500' },
          ].map((m) => {
            const MIcon = m.icon;
            return (
              <div
                key={m.label}
                className={`rounded-[22px] p-3.5 text-center border ${
                  darkMode ? 'bg-[#0D1322] border-white/[0.08]' : 'bg-white border-violet-100 shadow-xs'
                }`}
              >
                <MIcon size={20} className={`mx-auto mb-1.5 ${m.color}`} />
                <p className={`text-[18px] font-black leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>{m.val}</p>
                <p className="text-[10.5px] font-bold text-slate-400 mt-1">{m.label}</p>
              </div>
            );
          })}
        </div>

        {/* 3. Rich Editorial Sections Below Profile */}
        <div data-tp-fold="1" className={sectionCard}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-400/30 text-violet-500 dark:text-violet-300 flex items-center justify-center shrink-0">
              <Sparkles size={23} />
            </div>
            <div>
              <h3 className={headingTxt}>{isBn ? 'TrustPay তৈরির গল্প ও ভিশন' : 'The Story & Vision of TrustPay'}</h3>
              <p className="text-[11px] font-bold text-slate-400">{isBn ? 'বিশ্বাস, গতি ও স্বচ্ছতার নতুন মানদণ্ড' : 'Redefining Speed & Trust in Web3'}</p>
            </div>
          </div>
          <p className={bodyTxt}>
            {isBn
              ? 'বাংলাদেশের হাজারো টেলিগ্রাম ইউজার প্রায়ই ভুয়া বাই-সেল গ্রুপ ও দালালদের কাছে প্রতারিত হন। সেই সমস্যার স্থায়ী সমাধান দিতেই DevByMaruf (মারুফ হাসান) সম্পূর্ণ নিজস্ব প্রযুক্তিতে গড়ে তুলেছেন TrustPay — যেখানে প্রতিটি GRAM/TON ও USDT লেনদেন সরাসরি অন-চেইন ব্লকচেইনে সম্পন্ন হয় এবং প্রতিটি সফল পে-আউট Tonviewer এক্সপ্লোরার ও @TrustPay_payout চ্যানেলে ১০০% পাবলিকভাবে যাচাইযোগ্য।'
              : 'Thousands of Telegram users face delays or scams in informal P2P groups. To eliminate that risk permanently, Maruf Hasan (DevByMaruf) engineered TrustPay from the ground up — an automated, real-time TON/GRAM & USDT exchange with instant bKash and Nagad payouts, where every on-chain settlement is publicly auditable on Tonviewer and @TrustPay_payout.'}
          </p>
        </div>

        <div data-tp-fold="1" className={sectionCard}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-500 dark:text-cyan-300 flex items-center justify-center shrink-0">
              <Code2 size={23} />
            </div>
            <div>
              <h3 className={headingTxt}>{isBn ? 'আধুনিক প্রযুক্তি ও সিকিউরিটি আর্কিটেকচার' : 'Engineering & Security Stack'}</h3>
              <p className="text-[11px] font-bold text-slate-400">TON Blockchain · Node.js · React · Supabase</p>
            </div>
          </div>
          <p className={bodyTxt}>
            {isBn
              ? 'TrustPay-এর ব্যাকএন্ডে ব্যবহৃত হয়েছে অ্যাটমিক ব্যালেন্স লকিং, জিরো-ট্রাস্ট অ্যাডমিন অডিট, HMAC-SHA256 এনক্রিপ্টেড ২-স্টেপ পিন ভল্ট, ভেরিফায়েড রিকভারি ইমেইল এবং রিয়েল-টাইম অন-চেইন ট্রেজারি ওয়াচার। প্রতিটি আপডেট সরাসরি ডেভেলপার নিজে মনিটর ও অপ্টিমাইজ করেন যাতে ইউজাররা ২৪/৭ ল্যাগ-ফ্রি অভিজ্ঞতা পান।'
              : 'Under the hood, TrustPay runs atomic balance protection, HMAC-SHA256 encrypted 2-Step PIN vaults, verified recovery email links, real-time TON blockchain watchers, and automated treasury refuel notifications. Every line of code is actively maintained and audited directly by DevByMaruf.'}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {['TON Web3', 'React 19', 'Node.js', 'Telegram SDK', 'HMAC-SHA256', 'Zero-Trust Audit'].map((tag) => (
              <span
                key={tag}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                  darkMode ? 'bg-white/[0.05] border-white/10 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-700'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div data-tp-fold="1" className="grid grid-cols-2 gap-2.5">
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

  /* -------------------- COMPREHENSIVE 3,000+ CHAR POLICY PAGES (LARGE ICON CARDS) -------------------- */
  const heroConfig = {
    privacy: {
      icon: Lock,
      badge: isBn ? 'অফিশিয়াল প্রাইভেসি পলিসি • ভার্সন ৩.০ (২০২৬)' : 'OFFICIAL PRIVACY POLICY · VERSION 3.0 (2026)',
      title: isBn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy',
      desc: isBn
        ? 'TrustPay-এ আপনার ব্যক্তিগত তথ্য, ওয়ালেট অ্যাড্রেস এবং প্রতিটি লেনদেনের গোপনীয়তা আমাদের সর্বোচ্চ অগ্রাধিকার।'
        : 'How TrustPay collects, encrypts, protects, and respects your personal data, wallet addresses, and transaction records.',
      items: [
        {
          icon: Database,
          accent: 'bg-violet-500/15 border-violet-400/30 text-violet-500 dark:text-violet-300',
          title: isBn ? '১. আমরা কোন তথ্য সংগ্রহ করি এবং কেন' : '1. Information We Collect & Purpose',
          body: isBn
            ? 'আপনি যখন TrustPay টেলিগ্রাম মিনি অ্যাপ (@TrustPay_app) ব্যবহার করেন, তখন কেবলমাত্র অ্যাকাউন্ট পরিচালনা ও নিরাপদ লেনদেন নিশ্চিত করতে প্রয়োজনীয় ন্যূনতম তথ্য সংগ্রহ করা হয়। এর মধ্যে রয়েছে: (ক) আপনার টেলিগ্রাম ইউজার আইডি, প্রদর্শিত নাম, ইউজারনেম ও প্রোফাইল ছবি; (খ) আপনার সংযুক্ত পাবলিক TON ওয়ালেট অ্যাড্রেস (যা ব্লকচেইনে ক্রিপ্টো গ্রহণ ও পাঠানোর জন্য অপরিহার্য); (গ) আপনি স্বেচ্ছায় যে বিকাশ/নগদ নাম্বার বা রিকভারি ইমেইল যুক্ত করেন তা; এবং (ঘ) আপনার ক্রয়, বিক্রয়, ডিপোজিট, উইথড্র ও P2P ট্রান্সফারের অডিট রেকর্ড। আমরা কখনোই আপনার ওয়ালেটের প্রাইভেট কী, ২৪ শব্দের রিকভারি সিড ফ্রেজ বা ব্যাংক অ্যাকাউন্টের পাসওয়ার্ড চাই না এবং সংরক্ষণও করি না।'
            : 'When you use the TrustPay Telegram Mini App (@TrustPay_app), we collect only the minimum information strictly necessary to operate your account and process real-time settlements securely. This includes: (a) your Telegram User ID, display name, username, and public avatar; (b) your connected public TON wallet address used solely for on-chain GRAM/TON and USDT settlement; (c) any bKash/Nagad payout number or recovery email you voluntarily save; and (d) immutable transaction ledger records for Buy, Sell, Add Money, Withdraw, and P2P Transfer orders. TrustPay NEVER requests, accesses, or stores your wallet private keys, 24-word seed phrases, or mobile banking PINs.',
        },
        {
          icon: KeyRound,
          accent: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-500 dark:text-emerald-300',
          title: isBn ? '২. ২-স্টেপ সিকিউরিটি পিন ও রিকভারি ইমেইল সুরক্ষা' : '2. 2-Step PIN Vault & Recovery Email Protection',
          body: isBn
            ? 'আপনার অ্যাকাউন্টের বাড়তি নিরাপত্তার জন্য TrustPay-এ ৪ বা ৬ ডিজিটের ২-স্টেপ সিকিউরিটি পিন এবং ভেরিফায়েড রিকভারি ইমেইল সিস্টেম রয়েছে। আপনার সেট করা পিন কখনোই প্লেইন-টেক্সটে সংরক্ষণ করা হয় না; এটি ইন্ডাস্ট্রি-স্ট্যান্ডার্ড ক্রিপ্টোগ্রাফিক HMAC-SHA256 হ্যাশ ফাংশনের মাধ্যমে এনক্রিপ্ট করে রাখা হয়। ফলে সার্ভার অ্যাডমিনও আপনার আসল পিন দেখতে পারেন না। রিকভারি ইমেইল কেবলমাত্র আপনার পিন ভুলে গেলে নিরাপদ এককালীন (১৫ মিনিট মেয়াদী) ভেরিফিকেশন লিংক পাঠানোর কাজেই ব্যবহৃত হয় — কোনো স্প্যাম বা মার্কেটিং মেইল পাঠানো হয় না।'
            : 'To protect high-value actions such as Withdrawals and P2P Transfers, TrustPay provides a 4-digit or 6-digit 2-Step Security PIN paired with a verified recovery email. Your PIN is never stored in plain text — it is salted and hashed using cryptographic HMAC-SHA256 so that even system administrators cannot read your PIN. Your verified recovery email is used strictly for time-limited (15-minute expiry) single-use verification and PIN reset links, and is never used for spam or third-party marketing.',
        },
        {
          icon: EyeOff,
          accent: 'bg-sky-500/15 border-sky-400/30 text-sky-500 dark:text-sky-300',
          title: isBn ? '৩. পাবলিক পে-আউট ও লিডারবোর্ডে আইডি মাস্কিং' : '3. Privacy Masking on Public Payouts & Leaderboards',
          body: isBn
            ? 'স্বচ্ছতা ও ইউজারদের আস্থা বজায় রাখতে TrustPay সফল অন-চেইন পে-আউটগুলো আমাদের পাবলিক চ্যানেল (@TrustPay_payout) ও অ্যাপের লাইভ পে-আউট ফিডে প্রকাশ করে। তবে ইউজারের ব্যক্তিগত গোপনীয়তা রক্ষার্থে প্রতিটি পাবলিক রেকর্ডে আপনার টেলিগ্রাম ইউজার আইডি ও ওয়ালেট অ্যাড্রেস স্বয়ংক্রিয়ভাবে মাস্কড (যেমন: 845***75 এবং UQBWn...HuAk) করে দেখানো হয়। আপনার ফোন নাম্বার, বিকাশ/নগদ নাম্বার বা রিকভারি ইমেইল কখনোই কোনো পাবলিক পেজ বা চ্যানেলে প্রকাশ করা হয় না।'
            : 'To maintain 100% public transparency and verify real settlements, TrustPay publishes completed on-chain payouts to @TrustPay_payout and our in-app Live Payout feed. To protect user privacy, Telegram User IDs and wallet addresses are automatically masked (e.g., 845***75 and UQBWn...HuAk) on public feeds and leaderboards. Your mobile number, bKash/Nagad number, and recovery email are strictly private and are never displayed publicly.',
        },
        {
          icon: Sparkles,
          accent: 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-500 dark:text-fuchsia-300',
          title: isBn ? '৪. ঐচ্ছিক স্পনসর ভিডিও অ্যাড (AdsGram) ও প্রাইভেসি' : '4. Optional Rewarded Ads (AdsGram) Disclosure',
          body: isBn
            ? 'TrustPay-এর Tasks সেকশনে থাকা দৈনিক স্পনসর ভিডিও রিওয়ার্ড (AdsGram দ্বারা পরিচালিত) সম্পূর্ণ ঐচ্ছিক। কোনো ইউজার নিজে "অ্যাড দেখুন" বাটনে ক্লিক করে ভিডিওটি সম্পূর্ণ দেখলে তবেই নির্ধারিত রিওয়ার্ড বোনাস তার ব্যালেন্সে যোগ হয়। ওয়ালেটের মূল সেবা (ক্রিপ্টো ক্রয়, বিক্রয়, ডিপোজিট, উইথড্র বা P2P ট্রান্সফার) ব্যবহারের জন্য কখনোই অ্যাড দেখা বাধ্যতামূলক নয়। অ্যাড নেটওয়ার্ক শুধুমাত্র প্রাসঙ্গিক বিজ্ঞাপন প্রদর্শনের জন্য স্ট্যান্ডার্ড টেলিগ্রাম প্ল্যাটফর্ম সিগন্যাল ব্যবহার করে; আমরা আপনার ব্যক্তিগত আর্থিক তথ্য কোনো বিজ্ঞাপনদাতার সাথে শেয়ার করি না।'
            : 'Daily rewarded video placements in the Tasks tab (powered by AdsGram) are 100% voluntary and user-initiated. Rewards are credited only when a user explicitly chooses to tap "Watch Ad" and completes the view. Watching ads is never mandatory to access Buy, Sell, Deposit, Withdraw, or P2P Transfer features. TrustPay never shares your private financial records, payout numbers, or email address with advertising partners.',
        },
        {
          icon: Server,
          accent: 'bg-amber-500/15 border-amber-400/30 text-amber-500 dark:text-amber-300',
          title: isBn ? '৫. ডেটা সংরক্ষণ, ডিভাইস নিরাপত্তা ও অ্যান্টি-ফ্রড' : '5. Data Storage, Infrastructure & Anti-Fraud Telemetry',
          body: isBn
            ? 'আপনার সকল অ্যাকাউন্ট ডেটা HTTPS/TLS এনক্রিপ্টেড কানেকশনের মাধ্যমে এন্টারপ্রাইজ-গ্রেড ক্লাউড ডেটাবেসে (Supabase) সংরক্ষিত থাকে। হ্যাকিং, মাল্টি-অ্যাকাউন্ট অ্যাবিউজ, ফেক TrxID সাবমিশন এবং বট অ্যাটাক প্রতিরোধে আমাদের সার্ভার অজ্ঞাতনামা ডিভাইস ফিঙ্গারপ্রিন্ট হ্যাশ ও রেট-লিমিটিং ব্যবহার করে। এই নিরাপত্তা লগ শুধুমাত্র ইউজারদের তহবিল সুরক্ষা ও প্রতারণা শনাক্তকরণের কাজে ব্যবহৃত হয়।'
            : 'All account data is transmitted over strict HTTPS/TLS encryption and stored in enterprise cloud infrastructure (Supabase) with role-isolated access controls. To prevent account takeovers, forged TrxIDs, and automated bot farming, our backend uses hashed device telemetry and strict rate-limiting strictly for fraud prevention and fund safety.',
        },
        {
          icon: ShieldCheck,
          accent: 'bg-indigo-500/15 border-indigo-400/30 text-indigo-500 dark:text-indigo-300',
          title: isBn ? '৬. তৃতীয় পক্ষের সাথে তথ্য শেয়ার না করার অঙ্গীকার' : '6. Zero Data Selling & Third-Party Policy',
          body: isBn
            ? 'TrustPay দৃঢ়ভাবে অঙ্গীকারবদ্ধ যে আমরা কখনোই আপনার ব্যক্তিগত তথ্য, কন্টাক্ট বা লেনদেনের ইতিহাস কোনো তৃতীয় পক্ষের কাছে বিক্রি, ভাড়া বা বাণিজ্যিকভাবে হস্তান্তর করি না। শুধুমাত্র ব্লকচেইন ট্রানজেকশন ব্রডকাস্ট (TON নেটওয়ার্ক) এবং আপনার অনুরোধকৃত ইমেইল ভেরিফিকেশন ডেলিভারির জন্য প্রয়োজনীয় টেকনিক্যাল সার্ভিস প্রোভাইডারের সাথে ন্যূনতম পেলোড আদান-প্রদান হয়।'
            : 'TrustPay strictly commits never to sell, rent, or trade your personal information or financial history to any third party. Technical payloads are exchanged exclusively with infrastructure required to execute your requested actions — such as broadcasting signed TON blockchain transactions and delivering your requested 2-Step verification emails.',
        },
        {
          icon: Users,
          accent: 'bg-rose-500/15 border-rose-400/30 text-rose-500 dark:text-rose-300',
          title: isBn ? '৭. ইউজারের অধিকার, তথ্য সংশোধন ও ডিলিশন অনুরোধ' : '7. Your Rights, Data Correction & Deletion',
          body: isBn
            ? 'প্রত্যেক ইউজারের অধিকার রয়েছে তার সংরক্ষিত তথ্য যাচাই, আপডেট বা মুছে ফেলার আবেদন করার। আপনি যেকোনো সময় আপনার Profile থেকে রিকভারি ইমেইল বা বিকাশ/নগদ ওয়ালেট আপডেট করতে পারেন। সম্পূর্ণ অ্যাকাউন্ট ক্লোজার বা ডেটা ডিলিশনের জন্য অ্যাপের Customer Support টিকেট সিস্টেম অথবা সরাসরি ফাউন্ডার @DevByMaruf-এর সাথে যোগাযোগ করলে ৭২ ঘণ্টার মধ্যে যাচাইপূর্বক ব্যবস্থা নেওয়া হবে।'
            : 'You have full rights to inspect, update, or request deletion of your stored profile details. You may update your recovery email or payout wallet directly inside Profile at any time. For full account closure or data deletion requests, submit a ticket via our 24/7 Support Center or message Founder @DevByMaruf directly for resolution within 72 hours.',
        },
      ],
    },

    terms: {
      icon: FileText,
      badge: isBn ? 'অফিশিয়াল টার্মস অব সার্ভিস ও রিফান্ড পলিসি • ২০২৬' : 'TERMS OF SERVICE & REFUND POLICY · 2026',
      title: isBn ? 'টার্মস অব সার্ভিস ও রিফান্ড' : 'Terms & Refund Policy',
      desc: isBn
        ? 'TrustPay-এর প্রতিটি রিয়েল-টাইম অন-চেইন এক্সচেঞ্জ, ক্যাশআউট, রিফান্ড এবং মাসিক গিভঅ্যাওয়ে পরিচালনার পূর্ণাঙ্গ নীতিমালা।'
        : 'Comprehensive terms governing real-time crypto swaps, fiat cashouts, automatic refunds, and monthly giveaways on TrustPay.',
      items: [
        {
          icon: Scale,
          accent: 'bg-violet-500/15 border-violet-400/30 text-violet-500 dark:text-violet-300',
          title: isBn ? '১. সেবা গ্রহণ ও যোগ্যতার শর্তাবলি' : '1. Acceptance of Terms & User Eligibility',
          body: isBn
            ? 'TrustPay (@TrustPay_app) ব্যবহার করার মাধ্যমে আপনি এই টার্মস অব সার্ভিসের সকল শর্তে সম্মত হচ্ছেন। প্রতিটি ইউজার কেবলমাত্র একটি বৈধ ব্যক্তিগত টেলিগ্রাম অ্যাকাউন্ট থেকে TrustPay ব্যবহার করতে পারবেন। আপনার টেলিগ্রাম অ্যাকাউন্ট, সংযুক্ত TON ওয়ালেট এবং ২-স্টেপ সিকিউরিটি পিনের গোপনীয়তা রক্ষার দায়িত্ব সম্পূর্ণ আপনার নিজের।'
            : 'By accessing or executing transactions on TrustPay (@TrustPay_app), you agree to be bound by these Terms of Service. Users must operate a genuine personal Telegram account and are solely responsible for safeguarding their Telegram access, connected TON wallet, and 2-Step Security PIN.',
        },
        {
          icon: Wallet,
          accent: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-500 dark:text-emerald-300',
          title: isBn ? '২. রিয়েল-টাইম GRAM/TON ও USDT ক্রয়-বিক্রয় নীতি' : '2. Real-Time GRAM/TON & USDT Swap Rules',
          body: isBn
            ? 'TrustPay-এ প্রদর্শিত সকল ক্রয় ও বিক্রয় রেট (BDT প্রতি GRAM বা USDT) তাৎক্ষণিক মার্কেট লিকুইডিটি অনুযায়ী নির্ধারিত হয় এবং অর্ডার কনফার্ম করার আগেই স্ক্রিনে স্পষ্টভাবে দেখানো হয়। ক্রিপ্টো কেনার সময় আমাদের সার্ভার স্বয়ংক্রিয়ভাবে অন-চেইন ট্রানজেকশন মেমোসহ ("Trust Pay - OrderNo") আপনার সংযুক্ত ওয়ালেটে কয়েন পাঠায়। ব্লকচেইন ট্রানজেকশন একবার কনফার্ম হয়ে গেলে তা অপরিবর্তনীয় — তাই অর্ডার করার আগে সর্বদা আপনার ওয়ালেট অ্যাড্রেস যাচাই করে নিন।'
            : 'All displayed Buy and Sell rates (BDT per GRAM or USDT) reflect live treasury liquidity and are shown transparently prior to confirmation. When purchasing crypto, TrustPay broadcasts the on-chain transfer directly to your connected TON wallet with an automated memo ("Trust Pay - OrderNo"). Because blockchain transactions are irreversible once confirmed, always double-check your destination wallet before confirming.',
        },
        {
          icon: Clock,
          accent: 'bg-amber-500/15 border-amber-400/30 text-amber-500 dark:text-amber-300',
          title: isBn ? '৩. ১-ঘণ্টার ট্রেজারি রিফুয়েল সুরক্ষা ও অটো আনলক' : '3. 1-Hour Treasury Refuel Protection & Instant Unlock',
          body: isBn
            ? 'যদি কোনো মুহূর্তে আপনার অনুরোধকৃত ক্রিপ্টো পরিমাণ আমাদের হট-ট্রেজারি ওয়ালেটের বর্তমান রিজার্ভের চেয়ে বেশি হয়, তবে TrustPay স্বয়ংক্রিয়ভাবে লেনদেনটি ব্লক করে দেয় যাতে আপনার এক টাকাও নষ্ট না হয়। এক্ষেত্রে আপনার অ্যাকাউন্টে ১ ঘণ্টার রিফুয়েল লক দেখানো হয় এবং অ্যাডমিন ওয়ালেটে রিফুয়েল করার সাথে সাথেই (১ ঘণ্টার আগেই) বট আপনাকে রিয়েল-টাইম মেসেজ পাঠিয়ে বাই বাটন আনলক করে দেয়।'
            : 'If your requested crypto purchase temporarily exceeds available hot-wallet liquidity, TrustPay blocks the debit automatically so your BDT balance is 100% protected. A temporary 1-hour refuel cooldown applies to that asset, and our automated watcher notifies you via Telegram Bot the instant admin liquidity is refueled — unlocking Buy immediately.',
        },
        {
          icon: RefreshCw,
          accent: 'bg-sky-500/15 border-sky-400/30 text-sky-500 dark:text-sky-300',
          title: isBn ? '৪. ডিপোজিট, উইথড্র ও স্বয়ংক্রিয় রিফান্ড পলিসি' : '4. Deposits, Fiat Cashouts & Automatic Refund Policy',
          body: isBn
            ? 'বিকাশ ও নগদের মাধ্যমে অ্যাড মানি করার সময় সঠিক TrxID ও সঠিক টাকার পরিমাণ প্রদান করতে হবে। ভুল বা ইতিমধ্যে ব্যবহৃত TrxID দিলে ডিপোজিট বাতিল হবে। উইথড্র রিকোয়েস্ট সাধারণত কয়েক মিনিটের মধ্যে সম্পন্ন হয়; কোনো টেকনিক্যাল কারণে বা ভুল নাম্বারের কারণে উইথড্র বা অন-চেইন বাই ব্যর্থ হলে সম্পূর্ণ টাকা স্বয়ংক্রিয়ভাবে আপনার TrustPay মেইন ব্যালেন্সে রিফান্ড করে দেওয়া হয়। কোনো অবস্থাতেই সফলভাবে সম্পন্ন হওয়া ব্লকচেইন ট্রান্সফার রিভার্স বা রিফান্ড করা সম্ভব নয়।'
            : 'Add Money deposits via bKash or Nagad require an accurate, unused TrxID matching the sent amount. Fiat withdrawals are processed rapidly to your verified wallet; if any withdrawal or on-chain dispatch fails due to network congestion or invalid details, 100% of the deducted amount is automatically refunded to your TrustPay balance. Successfully confirmed on-chain transfers cannot be reversed.',
        },
        {
          icon: Trophy,
          accent: 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-500 dark:text-fuchsia-300',
          title: isBn ? '৫. রেফারেল লিডারবোর্ড ও মাসিক ৳১১,০০০ গিভঅ্যাওয়ে নিয়ম' : '5. Monthly ৳11,000 Referral Leaderboard Terms',
          body: isBn
            ? 'প্রতি মাসে সর্বোচ্চ রেফার করা টপ ২০ জন ইউজার মোট ৳১১,০০০ প্রাইজ পুল জিতে নেবেন (১ম: ৳৫,০০০, ২য়: ৳৩,০০০, ৩য়: ৳২,০০০ এবং ৪র্থ–২০তম: ৳১,০০০ সমানভাবে ভাগ)। রেফারেল কাউন্টে অংশ নিতে কোনো আলাদা কেওয়াইসি বা ভেরিফিকেশন লাগে না — তবে ফেক বট অ্যাকাউন্ট বা স্ক্রিপ্ট দিয়ে কৃত্রিম রেফারেল তৈরি করলে ওই অ্যাকাউন্ট লিডারবোর্ড থেকে অযোগ্য ঘোষিত হবে।'
            : 'Each month, the Top 20 referrers share a ৳11,000 prize pool (1st: ৳5,000, 2nd: ৳3,000, 3rd: ৳2,000, and 4th–20th splitting ৳1,000 equally). No separate verification is required to rank; however, automated bot farms or fraudulent self-referral schemes are automatically disqualified to protect genuine community members.',
        },
        {
          icon: AlertTriangle,
          accent: 'bg-rose-500/15 border-rose-400/30 text-rose-500 dark:text-rose-300',
          title: isBn ? '৬. প্রতারণা প্রতিরোধ ও অ্যাকাউন্ট সীমাবদ্ধতা' : '6. Anti-Fraud Enforcement & Dispute Resolution',
          body: isBn
            ? 'ভুয়া পেমেন্ট স্ক্রিনশট, জাল TrxID, চার্জব্যাক প্রতারণা, সিস্টেম বাগ এক্সপ্লয়েট বা একাধিক ফেক অ্যাকাউন্টের মাধ্যমে বোনাস অ্যাবিউজ প্রমাণিত হলে TrustPay পূর্ব নোটিশ ছাড়াই সংশ্লিষ্ট অ্যাকাউন্ট সাময়িক বা স্থায়ীভাবে রেস্ট্রিক্ট করার অধিকার সংরক্ষণ করে। কোনো লেনদেন নিয়ে প্রশ্ন থাকলে অর্ডার আইডি ও স্ক্রিনশটসহ Customer Support-এ টিকেট জমা দিলে ২৪ ঘণ্টার মধ্যে সমাধান দেওয়া হয়।'
            : 'Submitting forged payment proofs, exploiting system bugs, or abusing referral/ad rewards through fake multi-accounts will result in immediate account restriction. For any transaction dispute, submit your Order ID and screenshot via Customer Support for a transparent review within 24 hours.',
        },
      ],
    },

    security: {
      icon: ShieldCheck,
      badge: isBn ? 'অন-চেইন সিকিউরিটি ও স্বচ্ছতা রিপোর্ট • ২০২৬' : 'ON-CHAIN SECURITY & TRANSPARENCY · 2026',
      title: isBn ? 'সিকিউরিটি ও অন-চেইন স্বচ্ছতা' : 'Security & On-Chain Proof',
      desc: isBn
        ? 'TrustPay-এর প্রতিটি স্তরে রয়েছে ব্যাংক-গ্রেড নিরাপত্তা, পাবলিক ব্লকচেইন অডিট এবং জিরো-ট্রাস্ট ভল্ট প্রোটেকশন।'
        : 'Bank-grade vault architecture, live public TON blockchain auditing, and multi-layered user fund protection.',
      items: [
        {
          icon: Globe,
          accent: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-500 dark:text-emerald-300',
          title: isBn ? '১. শতভাগ পাবলিক TON ট্রেজারি ওয়ালেট অডিট' : '1. 100% Public TON Treasury Verification',
          body: isBn
            ? 'অনেক প্ল্যাটফর্ম তাদের তহবিল গোপন রাখলেও TrustPay-এর অফিশিয়াল ট্রেজারি ওয়ালেট (UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck) সবার জন্য সম্পূর্ণ উন্মুক্ত। যেকোনো ইউজার যেকোনো সময় Tonviewer ব্লকচেইন এক্সপ্লোরারে গিয়ে আমাদের লাইভ রিজার্ভ এবং ইউজারদের কাছে পাঠানো প্রতিটি আসল GRAM ও USDT ট্রানজেকশন সরাসরি যাচাই করতে পারেন।'
            : 'Unlike opaque platforms, TrustPay operates a completely open public TON Treasury wallet (UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck). Any user or auditor can click through to Tonviewer at any moment to independently verify our live reserves and every outgoing GRAM and USDT user settlement.',
        },
        {
          icon: Fingerprint,
          accent: 'bg-violet-500/15 border-violet-400/30 text-violet-500 dark:text-violet-300',
          title: isBn ? '২. ২-স্টেপ পিন ভল্ট ও ভেরিফায়েড ইমেইল রিকভারি' : '2. 2-Step PIN Vault & Verified Email Recovery',
          body: isBn
            ? 'আপনার ফোন বা টেলিগ্রাম কখনো অন্য কারো হাতে চলে গেলেও যাতে কেউ আপনার টাকা উইথড্র বা ট্রান্সফার করতে না পারে, সেজন্য TrustPay-এ রয়েছে ম্যান্ডেটরি ভেরিফায়েড ইমেইল + ৪/৬ ডিজিটের ২-স্টেপ পিন সিস্টেম। ভুল পিন বারবার দিলে ব্রুট-ফোর্স লক স্বয়ংক্রিয়ভাবে সক্রিয় হয় এবং পিন রিসেট করতে সরাসরি আপনার ভেরিফায়েড ইমেইলে সিকিউরড অ্যাপ্রুভাল লিংক পাঠানো হয়।'
            : 'Even if someone gains physical access to your device, your funds stay protected by our mandatory Verified Email + 4/6-Digit 2-Step PIN Vault. Brute-force attempts are rate-limited, and resetting a forgotten PIN requires explicit one-time link approval from your verified recovery email.',
        },
        {
          icon: Lock,
          accent: 'bg-sky-500/15 border-sky-400/30 text-sky-500 dark:text-sky-300',
          title: isBn ? '৩. নন-কাস্টোডিয়াল ওয়ালেট কানেক্ট (TON Connect 2.0)' : '3. Non-Custodial TON Connect 2.0 Integration',
          body: isBn
            ? 'আমরা অফিশিয়াল TON Connect 2.0 প্রোটোকল ব্যবহার করি। এর ফলে আপনি Tonkeeper, MyTonWallet বা Telegram Wallet দিয়ে সরাসরি আপনার নিজের ডিভাইসে ট্রানজেকশন সাইন করেন — TrustPay কখনোই আপনার প্রাইভেট কী স্পর্শ করে না বা আপনার অনুমতি ছাড়া ওয়ালেট থেকে কোনো কয়েন কাটতে পারে না।'
            : 'TrustPay integrates the official TON Connect 2.0 protocol. You sign every outbound sell transaction inside your own Tonkeeper, MyTonWallet, or Telegram Wallet app — TrustPay never touches your private keys and can never move funds without your explicit cryptographic signature.',
        },
        {
          icon: Server,
          accent: 'bg-amber-500/15 border-amber-400/30 text-amber-500 dark:text-amber-300',
          title: isBn ? '৪. অ্যাটমিক ব্যালেন্স অডিট ও সার্কিট ব্রেকার' : '4. Atomic Balance Ledger & Circuit Breakers',
          body: isBn
            ? 'প্রতিটি ডিপোজিট, বাই, সেল, উইথড্র এবং P2P ট্রান্সফার আমাদের সার্ভারে অ্যাটমিক ট্রানজেকশন লকের মধ্য দিয়ে যায় যাতে ডাবল-স্পেন্ড বা ব্যালেন্স অসামঞ্জস্যতা শূন্যের কোঠায় থাকে। অস্বাভাবিক কোনো অ্যাক্টিভিটি ধরা পড়লে আমাদের সিকিউরিটি সার্কিট ব্রেকার তাৎক্ষণিক অ্যাডমিনকে অ্যালার্ট পাঠায় এবং ইউজার ফান্ড সুরক্ষিত রাখে।'
            : 'Every deposit, swap, withdrawal, and P2P transfer runs through atomic server-side reconciliation to eliminate race conditions or double-spends. Automated circuit breakers monitor anomalies in real time to safeguard both user balances and treasury liquidity 24/7.',
        },
        {
          icon: Award,
          accent: 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-500 dark:text-fuchsia-300',
          title: isBn ? '৫. ইউজারদের জন্য ৫টি জরুরি নিরাপত্তা পরামর্শ' : '5. Essential Security Tips for Users',
          body: isBn
            ? '(১) কখনোই আপনার টেলিগ্রাম লগইন কোড, ২-স্টেপ পিন বা ওয়ালেটের ২৪ শব্দের সিড ফ্রেজ কারো সাথে শেয়ার করবেন না — TrustPay অ্যাডমিন কখনোই এগুলো চায় না। (২) সর্বদা শুধুমাত্র আমাদের অফিশিয়াল বট @TrustPay_app ব্যবহার করুন। (৩) লেনদেনের আগে প্রাপকের TrustPay ID ও ওয়ালেট অ্যাড্রেস ভালোভাবে মিলিয়ে নিন। (৪) Profile থেকে আজই ২-স্টেপ ভেরিফিকেশন চালু করুন।'
            : '(1) Never share your Telegram login code, 2-Step PIN, or 24-word seed phrase with anyone — TrustPay staff will never ask for them. (2) Always verify you are using the official @TrustPay_app bot. (3) Double-check recipient TrustPay IDs and TON addresses before confirming. (4) Enable 2-Step Verification inside Profile today.',
        },
      ],
    },
  };

  const cfg = heroConfig[section] || heroConfig.privacy;
  const HeroIcon = cfg.icon;

  return (
    <div className="space-y-4 pb-12 max-w-md mx-auto">
      {/* Clean Editorial Header (Card-less feel with Large Glowing Icon) */}
      <div className="pt-1 pb-2 flex items-start gap-3.5">
        <div
          style={{ background: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 55%, #D946EF 100%)' }}
          className="w-14 h-14 rounded-[20px] text-white flex items-center justify-center shrink-0 shadow-[0_12px_26px_-6px_rgba(139,92,246,0.6)]"
        >
          <HeroIcon size={28} strokeWidth={2.2} />
        </div>
        <div className="min-w-0">
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${
            darkMode ? 'bg-violet-500/18 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-700'
          }`}>
            {cfg.badge}
          </span>
          <h2 className={`text-[21px] font-black tracking-tight mt-1 leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            {cfg.title}
          </h2>
          <p className={`text-[12.5px] font-medium mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            {cfg.desc}
          </p>
        </div>
      </div>

      {/* Large-Icon Comprehensive Policy Cards (Each Unfolds Smoothly on Scroll!) */}
      <div className="space-y-3.5">
        {cfg.items.map((item) => {
          const ItemIcon = item.icon;
          return (
            <div key={item.title} data-tp-fold="1" className={sectionCard}>
              <div className="flex items-center gap-3.5">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${item.accent}`}>
                  <ItemIcon size={23} strokeWidth={2.2} />
                </div>
                <h3 className={headingTxt}>{item.title}</h3>
              </div>
              <p className={bodyTxt}>{item.body}</p>
            </div>
          );
        })}
      </div>

      {section === 'security' && (
        <button
          type="button"
          onClick={() => openExternalSafe('https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck')}
          style={{
            background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)',
            boxShadow: '0 12px 26px -8px rgba(139, 92, 246, 0.55)'
          }}
          className="w-full h-12 rounded-full text-white font-black text-[13px] flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
        >
          <ShieldCheck size={16} className="shrink-0" />
          <span className="whitespace-nowrap">{isBn ? 'Tonviewer-এ ভেরিফাই করুন' : 'Verify on Tonviewer'}</span>
          <ExternalLink size={14} className="shrink-0" />
        </button>
      )}
    </div>
  );
}
