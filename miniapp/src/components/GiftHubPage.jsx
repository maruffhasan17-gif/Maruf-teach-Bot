import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Gift,
  Sparkles,
  Copy,
  Check,
  Share2,
  Lock,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Users,
  ShieldCheck,
  ExternalLink,
  Layers,
  KeyRound,
  RefreshCw,
  XCircle
} from 'lucide-react';
import {
  verifyGiftChannel,
  createGiftCheque,
  inspectGiftCheque,
  verifyGiftTaskJoin,
  claimGiftCheque,
  fetchMyGiftCheques,
  cancelGiftCheque
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import wisteriaCascadeArt from '../assets/wisteria-cascade-art.webp';
import lotusLineArt from '../assets/lotus-line-art.webp';

const TASK_FEE_PER_CHANNEL = 1;
const MAX_GIFT_TASKS = 3;
const TASK_MIN_BALANCE_BDT = 200;

function playSound(type) {
  try {
    if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
      window.playAppSound(type);
    }
  } catch (_) {}
}

function copyToClipboard(text) {
  if (!text) return;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
    } else {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
  } catch (_) {}
  playSound('copy');
}

function openTelegramTarget(url) {
  const clean = String(url || '').trim();
  if (!clean) return;
  try {
    if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(clean) && window.Telegram?.WebApp?.openTelegramLink) {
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

export default function GiftHubPage({
  user,
  balance = 0,
  lang = 'en',
  darkMode = false,
  initialCode = '',
  onClearInitialCode,
  onBack,
  reloadData
}) {
  const uid = user?.id || 123456789;
  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';

  const [tab, setTab] = useState(() => (initialCode ? 'redeem' : 'redeem')); // 'redeem' | 'create' | 'mine'
  const [snowEvent, setSnowEvent] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  // ---- REDEEM / CLAIM STATE ----
  const [codeInput, setCodeInput] = useState(initialCode || '');
  const [inspecting, setInspecting] = useState(Boolean(initialCode));
  const [inspectError, setInspectError] = useState('');
  const [activeGift, setActiveGift] = useState(null);
  const [verifiedTaskMap, setVerifiedTaskMap] = useState({});
  const [joinedClickedMap, setJoinedClickedMap] = useState({});
  const [verifyingTaskIdx, setVerifyingTaskIdx] = useState(null);
  const [taskErrMap, setTaskErrMap] = useState({});
  const [claimPassword, setClaimPassword] = useState('');
  const [showClaimPw, setShowClaimPw] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState(null);

  // ---- CREATE GIFT STATE ----
  const [totalAmount, setTotalAmount] = useState('10');
  const [maxUsers, setMaxUsers] = useState('10');
  const [giftNote, setGiftNote] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [taskRows, setTaskRows] = useState([]); // [{ id, input, verifying, verifiedChannel, error }]
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdGift, setCreatedGift] = useState(null);

  // ---- MY GIFTS STATE ----
  const [myGifts, setMyGifts] = useState([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [cancellingCode, setCancellingCode] = useState('');
  const [confirmCancelCode, setConfirmCancelCode] = useState('');

  const markCopied = (key, value) => {
    copyToClipboard(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
  };

  const triggerSnow = (rewardBdt, title) => {
    const k = Date.now();
    setSnowEvent({ key: k, palette: 'pink', rewardBdt, title });
    setTimeout(() => setSnowEvent((prev) => (prev && prev.key === k ? null : prev)), 3650);
  };

  const handleInspectGift = useCallback(async (rawInput) => {
    const clean = String(rawInput || '').trim();
    if (!clean) {
      setInspectError(lang === 'bn' ? 'গিফট কোড বা লিংক দিন।' : 'Please enter a gift code or link.');
      return;
    }
    setInspecting(true);
    setInspectError('');
    setClaimError('');
    setClaimSuccess(null);
    setVerifiedTaskMap({});
    setJoinedClickedMap({});
    setTaskErrMap({});
    setClaimPassword('');
    try {
      const res = await inspectGiftCheque(uid, clean);
      if (res?.success && res?.gift) {
        setActiveGift(res.gift);
      } else {
        setActiveGift(null);
        setInspectError(res?.error || (lang === 'bn' ? 'গিফট পাওয়া যায়নি।' : 'Gift not found.'));
      }
    } catch (err) {
      setActiveGift(null);
      setInspectError(err.message || (lang === 'bn' ? 'গিফট পাওয়া যায়নি।' : 'Gift not found.'));
    } finally {
      setInspecting(false);
    }
  }, [uid, lang]);

  useEffect(() => {
    if (initialCode) {
      setTab('redeem');
      setCodeInput(initialCode);
      handleInspectGift(initialCode);
      if (typeof onClearInitialCode === 'function') onClearInitialCode();
    }
  }, [initialCode, handleInspectGift, onClearInitialCode]);

  const loadMyGifts = useCallback(async () => {
    setLoadingMine(true);
    try {
      const res = await fetchMyGiftCheques(uid);
      if (res?.success && Array.isArray(res.gifts)) {
        setMyGifts(res.gifts);
      }
    } finally {
      setLoadingMine(false);
    }
  }, [uid]);

  useEffect(() => {
    if (tab === 'mine') {
      loadMyGifts();
    }
  }, [tab, loadMyGifts]);

  // ---- SEQUENTIAL TASK VERIFY HANDLER ----
  const handleVerifyGiftTask = async (taskIndex) => {
    if (!activeGift || verifyingTaskIdx !== null) return;
    setVerifyingTaskIdx(taskIndex);
    setTaskErrMap((prev) => ({ ...prev, [taskIndex]: '' }));
    setClaimError('');
    try {
      const res = await verifyGiftTaskJoin(uid, activeGift.code, taskIndex);
      if (res?.success && res?.verified) {
        playSound('success');
        setVerifiedTaskMap((prev) => ({ ...prev, [taskIndex]: true }));
      }
    } catch (err) {
      playSound('error');
      setTaskErrMap((prev) => ({
        ...prev,
        [taskIndex]: err.message || (lang === 'bn' ? 'আগে চ্যানেলে জয়েন করুন।' : 'Please join the channel first.')
      }));
    } finally {
      setVerifyingTaskIdx(null);
    }
  };

  // ---- CLAIM GIFT HANDLER ----
  const handleClaimActiveGift = async () => {
    if (!activeGift || claiming) return;
    setClaimError('');
    if (activeGift.hasPassword && !claimPassword.trim()) {
      playSound('error');
      setClaimError(lang === 'bn' ? 'পাসওয়ার্ড দিন, তারপর Activate চাপুন।' : 'Enter the gift password to claim.');
      return;
    }
    setClaiming(true);
    try {
      const res = await claimGiftCheque(uid, activeGift.code, claimPassword.trim());
      if (res?.success) {
        playSound('success');
        triggerSnow(res.claimedAmount, lang === 'bn' ? 'গিফট ক্লেইম সফল!' : 'Gift Claimed!');
        setClaimSuccess({
          amount: Number(res.claimedAmount || activeGift.perUserBdt || 0),
          newBalance: Number(res.newBalance || 0),
          code: activeGift.code
        });
        setActiveGift((prev) => prev ? {
          ...prev,
          alreadyClaimedByMe: true,
          myClaimedAmount: Number(res.claimedAmount || prev.perUserBdt || 0),
          claimedCount: Number(res.claimedCount ?? (prev.claimedCount + 1)),
          remainingClaims: Math.max(0, (prev.maxUsers || 1) - Number(res.claimedCount ?? (prev.claimedCount + 1)))
        } : prev);
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      if (err?.incompleteTasks && typeof err.failedTaskIndex === 'number') {
        setVerifiedTaskMap((prev) => ({ ...prev, [err.failedTaskIndex]: false }));
      }
      setClaimError(err.message || (lang === 'bn' ? 'ক্লেইম ব্যর্থ হয়েছে।' : 'Could not claim gift.'));
    } finally {
      setClaiming(false);
    }
  };

  // ---- CREATE TASK ROW HANDLERS ----
  const canAttachTasks = Number(balance || 0) >= TASK_MIN_BALANCE_BDT;

  const handleAddTaskRow = () => {
    if (!canAttachTasks || taskRows.length >= MAX_GIFT_TASKS) return;
    playSound('tap');
    setTaskRows((prev) => [
      ...prev,
      { id: `${Date.now()}_${Math.random()}`, input: '', verifying: false, verifiedChannel: null, error: '' }
    ]);
  };

  const handleRemoveTaskRow = (rowId) => {
    playSound('tap');
    setTaskRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleTaskInputChange = (rowId, val) => {
    setTaskRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, input: val, verifiedChannel: null, error: '' } : r))
    );
  };

  const handleVerifyCreatorChannel = async (rowId) => {
    const row = taskRows.find((r) => r.id === rowId);
    if (!row || !row.input.trim() || row.verifying) return;
    setTaskRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, verifying: true, error: '' } : r)));
    try {
      const res = await verifyGiftChannel(uid, row.input.trim());
      if (res?.success && res?.channel) {
        playSound('success');
        setTaskRows((prev) =>
          prev.map((r) => (r.id === rowId ? { ...r, verifying: false, verifiedChannel: res.channel, error: '' } : r))
        );
      }
    } catch (err) {
      playSound('error');
      setTaskRows((prev) =>
        prev.map((r) => (r.id === rowId ? { ...r, verifying: false, verifiedChannel: null, error: err.message } : r))
      );
    }
  };

  // Live create math
  const parsedPool = Math.max(0, parseFloat(totalAmount) || 0);
  const parsedUsers = Math.max(1, Math.min(1000, Math.floor(Number(maxUsers) || 0)));
  const perUserShare = parsedPool > 0 && parsedUsers > 0 ? Math.floor((parsedPool * 100) / parsedUsers) / 100 : 0;
  const effectivePool = Math.round(perUserShare * parsedUsers * 100) / 100;
  const filledTasks = taskRows.filter((r) => r.input.trim().length > 0);
  const taskFeeTotal = filledTasks.length * TASK_FEE_PER_CHANNEL;
  const totalDeduct = Math.round((effectivePool + taskFeeTotal) * 100) / 100;

  const handleCreateGiftSubmit = async () => {
    if (creating) return;
    setCreateError('');
    if (parsedPool < 1) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'সর্বনিম্ন ৳১ টাকার গিফট বানাতে হবে।' : 'Minimum gift pool is ৳1 BDT.');
      return;
    }
    if (perUserShare < 0.01) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'প্রতি ইউজারের ভাগে কমপক্ষে ৳০.০১ পড়তে হবে।' : 'Each user must receive at least ৳0.01.');
      return;
    }
    if (usePassword && (createPassword.trim().length < 2 || createPassword.trim().length > 32)) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'পাসওয়ার্ড ২ থেকে ৩২ অক্ষরের মধ্যে দিন।' : 'Password must be 2–32 characters.');
      return;
    }
    if (filledTasks.length > 0 && !canAttachTasks) {
      playSound('error');
      setCreateError(
        lang === 'bn'
          ? `টাস্কসহ গিফট বানাতে একাউন্টে কমপক্ষে ৳${TASK_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`
          : `At least ৳${TASK_MIN_BALANCE_BDT} balance is required to attach channel tasks.`
      );
      return;
    }
    if (totalDeduct > Number(balance || 0)) {
      playSound('error');
      setCreateError(
        lang === 'bn'
          ? `অপর্যাপ্ত ব্যালেন্স! প্রয়োজন ৳${totalDeduct.toFixed(2)}।`
          : `Insufficient balance! Need ৳${totalDeduct.toFixed(2)}.`
      );
      return;
    }

    setCreating(true);
    try {
      const res = await createGiftCheque({
        userId: uid,
        totalAmount: parsedPool,
        maxUsers: parsedUsers,
        password: usePassword ? createPassword.trim() : '',
        note: giftNote.trim(),
        tasks: filledTasks.map((r) => ({ channel: r.verifiedChannel?.chatId || r.input.trim() }))
      });
      if (res?.success && res?.gift) {
        playSound('success');
        setCreatedGift(res.gift);
        setTaskRows([]);
        setCreatePassword('');
        setUsePassword(false);
        setGiftNote('');
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      setCreateError(err.message || (lang === 'bn' ? 'গিফট তৈরি করা যায়নি।' : 'Failed to create gift.'));
    } finally {
      setCreating(false);
    }
  };

  const handleShareGiftTelegram = (gift) => {
    if (!gift) return;
    playSound('tap');
    const shareText =
      `🎁 TrustPay Gift Box!\n` +
      `💰 Claim ৳${Number(gift.perUserBdt || 0).toFixed(2)} BDT (${gift.maxUsers} spots)` +
      (gift.note ? `\n💬 "${gift.note}"` : '') +
      (gift.hasPassword ? `\n🔐 Password Protected` : '') +
      `\n\n👇 Tap to claim instantly:`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(gift.miniAppLink)}&text=${encodeURIComponent(shareText)}`;
    openTelegramTarget(url);
  };

  const handleCancelMyGift = async (code) => {
    if (!code || cancellingCode) return;
    setCancellingCode(code);
    try {
      const res = await cancelGiftCheque(uid, code);
      if (res?.success) {
        playSound('success');
        setConfirmCancelCode('');
        await loadMyGifts();
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(err.message || 'Cancel failed');
    } finally {
      setCancellingCode('');
    }
  };

  // Sequential task unlock helper: first unverified task index
  const giftTasks = Array.isArray(activeGift?.tasks) ? activeGift.tasks : [];
  const allTasksVerified = giftTasks.length === 0 || giftTasks.every((_, idx) => Boolean(verifiedTaskMap[idx]));
  const firstUnverifiedIdx = giftTasks.findIndex((_, idx) => !verifiedTaskMap[idx]);

  const cardSurface = darkMode
    ? 'bg-[#0F1629]/95 border-violet-400/20 shadow-[0_18px_44px_-18px_rgba(0,0,0,0.75)]'
    : 'bg-white/95 border-violet-200/80 shadow-[0_16px_38px_-18px_rgba(109,40,217,0.2)]';

  const inputSurface = darkMode
    ? 'bg-[#121A30] border-white/[0.1] text-white placeholder:text-slate-500 focus:border-violet-400'
    : 'bg-violet-50/45 border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500 focus:bg-white';

  return (
    <div className="relative max-w-md mx-auto pb-8 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Signature TrustPay Botanical Watermark */}
      <div
        className="pointer-events-none select-none absolute -right-4 top-4 w-[170px] h-[220px] overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)'
        }}
      >
        <img
          src={tab === 'create' ? lotusLineArt : wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.16] brightness-125' : 'opacity-[0.26]'}`}
        />
      </div>

      {/* 1. Top Header Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-2 mb-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => { playSound('tap'); onBack?.(); }}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-90 cursor-pointer shrink-0 ${
              darkMode
                ? 'bg-white/[0.06] border-white/[0.1] text-slate-200'
                : 'bg-white border-violet-200/80 text-slate-700 shadow-2xs'
            }`}
          >
            <ArrowLeft size={17} strokeWidth={2.5} />
          </button>
          <div>
            <h1 className={`text-[18px] font-black tracking-tight leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
              {lang === 'bn' ? 'গিফট ও গিভঅ্যাওয়ে' : 'Gift & Cheques'}
            </h1>
            <p className={`text-[11px] font-semibold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'ইনস্ট্যান্ট গিফট লিংক তৈরি ও ক্লেইম' : 'Instant Multi-User Cheques'}
            </p>
          </div>
        </div>

        <span className={`px-3 py-1 rounded-full border text-[11.5px] font-black font-mono tabular-nums ${
          darkMode
            ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
            : 'bg-violet-50 border-violet-200/90 text-[#6D28D9]'
        }`}>
          ৳{Number(balance || 0).toFixed(2)}
        </span>
      </div>

      {/* 2. Sleek 3-Tab Pill Switcher */}
      <div className={`relative z-10 grid grid-cols-3 gap-1 p-1 rounded-full border mb-4 ${
        darkMode ? 'bg-[#0D1322]/90 border-white/[0.08]' : 'bg-white/90 border-violet-200/75 shadow-2xs'
      }`}>
        {[
          { id: 'redeem', label: lang === 'bn' ? 'ক্লেইম' : 'Redeem', Icon: Gift },
          { id: 'create', label: lang === 'bn' ? 'তৈরি করুন' : 'Create', Icon: Sparkles },
          { id: 'mine', label: lang === 'bn' ? 'আমার গিফট' : 'My Gifts', Icon: Layers }
        ].map((item) => {
          const active = tab === item.id;
          const TabIcon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSound('tap');
                setTab(item.id);
                setCreatedGift(null);
              }}
              style={active ? { background: brandGrad, boxShadow: '0 8px 18px -6px rgba(139,92,246,0.55)' } : undefined}
              className={`h-9 rounded-full text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                active
                  ? 'text-white'
                  : (darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
              }`}
            >
              <TabIcon size={13.5} strokeWidth={2.4} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: REDEEM / CLAIM GIFT (xRocket Interactive Stepper + Password)
         ===================================================================== */}
      {tab === 'redeem' && (
        <div className="relative z-10 space-y-4">
          {/* Code / Link Lookup Box */}
          <div className={`rounded-[26px] border p-4 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'গিফট কোড বা লিংক দিন' : 'Gift Code or Link'}
              </span>
              <span className={`text-[10px] font-bold flex items-center gap-1 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                <ShieldCheck size={12} />
                <span>{lang === 'bn' ? 'ইনস্ট্যান্ট ব্যালেন্স' : 'Instant Credit'}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleInspectGift(codeInput); }}
                placeholder={lang === 'bn' ? 'যেমন: TPG8A4F... বা লিংক পেস্ট করুন' : 'Paste TPG... code or link'}
                className={`flex-1 h-11 px-3.5 rounded-2xl border text-[12.5px] font-mono font-bold outline-none transition ${inputSurface}`}
              />
              <button
                type="button"
                onClick={() => { playSound('tap'); handleInspectGift(codeInput); }}
                disabled={inspecting || !codeInput.trim()}
                style={{ background: brandGrad }}
                className="h-11 px-4 rounded-2xl text-white text-[12px] font-black flex items-center gap-1.5 shrink-0 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)] active:scale-95 transition disabled:opacity-55 cursor-pointer"
              >
                {inspecting ? <Loader2 size={15} className="animate-spin" /> : <Gift size={14} />}
                <span>{lang === 'bn' ? 'খুলুন' : 'Open'}</span>
              </button>
            </div>

            {inspectError && (
              <div className={`px-3 py-2 rounded-xl border text-[11.5px] font-bold flex items-center gap-2 ${
                darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}>
                <AlertCircle size={14} className="shrink-0" />
                <span>{inspectError}</span>
              </div>
            )}
          </div>

          {/* Content-Matched Shimmer Skeleton while inspecting a Gift Link */}
          {inspecting && (
            <div className={`rounded-[28px] border p-5 space-y-4 ${cardSurface}`} aria-busy="true">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl tp-skel shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-36 rounded-full tp-skel" />
                  <div className="h-3 w-24 rounded-full tp-skel" />
                </div>
              </div>
              <div className="h-16 w-full rounded-2xl tp-skel" />
              <div className="h-12 w-full rounded-2xl tp-skel" />
              <div className="h-[52px] w-full rounded-full tp-skel" />
            </div>
          )}

          {/* Claim Success Receipt Card */}
          {claimSuccess && (
            <div className={`rounded-[26px] border p-4 animate-in zoom-in-95 duration-200 ${
              darkMode
                ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-100'
                : 'bg-emerald-50/95 border-emerald-200 text-emerald-950 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.28)]'
            }`}>
              <div className="flex items-center gap-3 mb-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 size={20} strokeWidth={2.5} />
                </div>
                <div>
                  <p className="text-[14px] font-black leading-tight">
                    {lang === 'bn' ? 'গিফট ক্লেইম সফল!' : 'Gift Claimed!'}
                  </p>
                  <p className={`text-[12px] font-bold mt-0.5 ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    +৳{claimSuccess.amount.toFixed(2)} BDT {lang === 'bn' ? 'ব্যালেন্সে যোগ হয়েছে' : 'credited instantly'}
                  </p>
                </div>
              </div>
              <div className={`flex items-center justify-between text-[11.5px] pt-2.5 border-t ${
                darkMode ? 'border-emerald-500/20 text-emerald-200' : 'border-emerald-200/80 text-emerald-900'
              }`}>
                <span className="opacity-80">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
                <span className="font-mono font-black text-[13.5px]">৳{claimSuccess.newBalance.toFixed(2)}</span>
              </div>
            </div>
          )}

          {/* Active Inspected Gift Box Card */}
          {!inspecting && activeGift && (
            <div className={`rounded-[28px] border p-5 space-y-4 animate-in fade-in duration-200 ${cardSurface}`}>
              {/* Gift Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-[0_10px_22px_-8px_rgba(139,92,246,0.6)]"
                    style={{ background: brandGrad }}
                  >
                    <Gift size={22} strokeWidth={2.3} />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      {lang === 'bn' ? 'গিফট পাঠিয়েছেন' : 'Gift From'}
                    </p>
                    <h2 className={`text-[15.5px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {activeGift.creatorName}
                    </h2>
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 border ${
                  activeGift.status === 'active'
                    ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                    : (darkMode ? 'bg-slate-800 border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500')
                }`}>
                  {activeGift.status === 'active'
                    ? (lang === 'bn' ? 'অ্যাক্টিভ' : 'Active')
                    : activeGift.status === 'cancelled'
                      ? (lang === 'bn' ? 'বাতিল' : 'Cancelled')
                      : (lang === 'bn' ? 'শেষ' : 'Finished')}
                </span>
              </div>

              {activeGift.note && (
                <div className={`px-3.5 py-2.5 rounded-2xl text-[12px] font-semibold italic ${
                  darkMode ? 'bg-white/[0.04] text-slate-200' : 'bg-violet-50/70 text-[#4C1D95]'
                }`}>
                  “{activeGift.note}”
                </div>
              )}

              {/* Big Per-User Reward + Claim Progress */}
              <div className={`rounded-2xl p-4 border ${
                darkMode ? 'bg-[#121A30]/90 border-white/[0.07]' : 'bg-violet-50/45 border-violet-100'
              }`}>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <span className={`text-[10.5px] font-extrabold uppercase tracking-wider block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {lang === 'bn' ? 'আপনার ভাগের রিওয়ার্ড' : 'Your Share'}
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className={`text-[28px] font-black font-mono leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                        ৳{Number(activeGift.perUserBdt || 0).toFixed(2)}
                      </span>
                      <span className="text-[11px] font-extrabold text-violet-400">BDT</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`text-[11px] font-bold block ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                      {activeGift.claimedCount} / {activeGift.maxUsers} {lang === 'bn' ? 'ক্লেইমড' : 'claimed'}
                    </span>
                    <span className={`text-[10px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {activeGift.remainingClaims} {lang === 'bn' ? 'টি বাকি' : 'left'}
                    </span>
                  </div>
                </div>
                <div className={`mt-3 h-2 rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round(((activeGift.claimedCount || 0) / Math.max(1, activeGift.maxUsers || 1)) * 100))}%`,
                      background: brandGrad
                    }}
                  />
                </div>
              </div>

              {/* SEQUENTIAL CHANNEL JOIN TASKS (Task 1 -> Done -> Task 2 -> Done -> Unlock Activate!) */}
              {giftTasks.length > 0 && !activeGift.alreadyClaimedByMe && activeGift.status === 'active' && !activeGift.isCreator && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                      {lang === 'bn' ? `টাস্ক সম্পন্ন করুন (${Object.values(verifiedTaskMap).filter(Boolean).length}/${giftTasks.length})` : `Complete Tasks (${Object.values(verifiedTaskMap).filter(Boolean).length}/${giftTasks.length})`}
                    </span>
                    <span className={`text-[10px] font-bold ${allTasksVerified ? 'text-emerald-500' : 'text-violet-400'}`}>
                      {allTasksVerified
                        ? (lang === 'bn' ? 'সব সম্পন্ন!' : 'All Verified!')
                        : (lang === 'bn' ? `ধাপ ${firstUnverifiedIdx + 1} করুন` : `Step ${firstUnverifiedIdx + 1} next`)}
                    </span>
                  </div>

                  {giftTasks.map((tItem, idx) => {
                    const isDone = Boolean(verifiedTaskMap[idx]);
                    const isCurrentStep = idx === firstUnverifiedIdx;
                    const isLockedStep = !isDone && firstUnverifiedIdx !== -1 && idx > firstUnverifiedIdx;
                    const hasJoinedClick = Boolean(joinedClickedMap[idx]);
                    const isVerifying = verifyingTaskIdx === idx;
                    const errTxt = taskErrMap[idx];

                    return (
                      <div
                        key={tItem.chatId || idx}
                        className={`p-3 rounded-2xl border transition-all ${
                          isDone
                            ? (darkMode ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50/80 border-emerald-200')
                            : isLockedStep
                              ? (darkMode ? 'bg-white/[0.02] border-white/[0.05] opacity-55' : 'bg-slate-50 border-slate-200/70 opacity-60')
                              : (darkMode ? 'bg-[#121A30] border-violet-400/35' : 'bg-white border-violet-200 shadow-2xs')
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-7 h-7 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                              isDone
                                ? 'bg-emerald-500 text-white'
                                : isLockedStep
                                  ? (darkMode ? 'bg-white/10 text-slate-400' : 'bg-slate-200 text-slate-500')
                                  : 'bg-violet-600 text-white'
                            }`}>
                              {isDone ? <Check size={14} strokeWidth={3} /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className={`text-[12.5px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                                {tItem.title}
                              </p>
                              <p className={`text-[10.5px] font-semibold truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                {tItem.username ? `@${tItem.username}` : (lang === 'bn' ? 'টেলিগ্রাম চ্যানেল' : 'Telegram Channel')}
                              </p>
                            </div>
                          </div>

                          {isDone ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 shrink-0">
                              {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
                            </span>
                          ) : isLockedStep ? (
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${darkMode ? 'bg-white/5 text-slate-500' : 'bg-slate-100 text-slate-400'}`}>
                              {lang === 'bn' ? 'অপেক্ষমান' : 'Locked'}
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('tap');
                                  setJoinedClickedMap((prev) => ({ ...prev, [idx]: true }));
                                  setTaskErrMap((prev) => ({ ...prev, [idx]: '' }));
                                  openTelegramTarget(tItem.url);
                                }}
                                className={`h-8 px-3 rounded-full text-[11px] font-extrabold flex items-center gap-1 transition active:scale-95 cursor-pointer ${
                                  darkMode
                                    ? 'bg-violet-500/20 border border-violet-400/35 text-violet-200'
                                    : 'bg-violet-50 border border-violet-200 text-[#6D28D9]'
                                }`}
                              >
                                <Send size={11} />
                                <span>{lang === 'bn' ? 'জয়েন' : 'Join'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isVerifying || (!hasJoinedClick && !errTxt)}
                                onClick={() => handleVerifyGiftTask(idx)}
                                style={{ background: brandGrad }}
                                className="h-8 px-3 rounded-full text-[11px] font-black text-white flex items-center gap-1 active:scale-95 transition disabled:opacity-45 cursor-pointer"
                              >
                                {isVerifying ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} strokeWidth={2.8} />}
                                <span>{lang === 'bn' ? 'Done' : 'Done'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                        {errTxt && (
                          <p className="mt-2 text-[11px] font-bold text-rose-500 leading-snug">{errTxt}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PASSWORD FIELD (Shown once tasks are verified or if no tasks) */}
              {activeGift.hasPassword && allTasksVerified && !activeGift.alreadyClaimedByMe && activeGift.status === 'active' && !activeGift.isCreator && (
                <div className="space-y-1.5">
                  <label className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    <KeyRound size={12} className="text-violet-500" />
                    <span>{lang === 'bn' ? 'গিফট পাসওয়ার্ড দিন' : 'Enter Gift Password'}</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showClaimPw ? 'text' : 'password'}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder={lang === 'bn' ? 'সঠিক পাসওয়ার্ড লিখুন...' : 'Type password...'}
                      className={`w-full h-11 pl-3.5 pr-10 rounded-2xl border text-[13px] font-bold outline-none transition ${inputSurface}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowClaimPw((v) => !v)}
                      className="absolute right-3 text-slate-400 hover:text-violet-500 cursor-pointer"
                    >
                      {showClaimPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}

              {claimError && (
                <div className={`px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 ${
                  darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{claimError}</span>
                </div>
              )}

              {/* ACTIVATE & CLAIM PILL CTA */}
              {activeGift.alreadyClaimedByMe ? (
                <div className={`h-12 rounded-full flex items-center justify-center gap-2 text-[13px] font-black border ${
                  darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <CheckCircle2 size={16} />
                  <span>
                    {lang === 'bn'
                      ? `ক্লেইম সম্পন্ন (+৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)})`
                      : `Claimed (+৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)})`}
                  </span>
                </div>
              ) : activeGift.isCreator ? (
                <div className="space-y-2">
                  <div className={`px-3.5 py-2.5 rounded-2xl text-center text-[11.5px] font-bold ${
                    darkMode ? 'bg-violet-500/12 text-violet-200' : 'bg-violet-50 text-[#6D28D9]'
                  }`}>
                    {lang === 'bn' ? 'এটি আপনার তৈরি গিফট লিংক — বন্ধুদের শেয়ার করুন!' : 'This is your gift — share it with friends!'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => markCopied(`active_${activeGift.code}`, activeGift.miniAppLink)}
                      className={`h-11 rounded-full text-[12px] font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer active:scale-95 transition ${
                        copiedKey === `active_${activeGift.code}`
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : (darkMode ? 'bg-white/[0.06] border-white/10 text-white' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                      }`}
                    >
                      {copiedKey === `active_${activeGift.code}` ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedKey === `active_${activeGift.code}` ? (lang === 'bn' ? 'কপিড!' : 'Copied!') : (lang === 'bn' ? 'লিংক কপি' : 'Copy Link')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareGiftTelegram(activeGift)}
                      style={{ background: brandGrad }}
                      className="h-11 rounded-full text-[12px] font-black text-white flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                    >
                      <Share2 size={14} />
                      <span>{lang === 'bn' ? 'শেয়ার করুন' : 'Share'}</span>
                    </button>
                  </div>
                </div>
              ) : activeGift.status !== 'active' || activeGift.remainingClaims <= 0 ? (
                <div className={`h-12 rounded-full flex items-center justify-center gap-2 text-[12.5px] font-black ${
                  darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-100 text-slate-500'
                }`}>
                  <XCircle size={16} />
                  <span>{lang === 'bn' ? 'এই গিফটটি আর চালু নেই' : 'This gift is no longer available'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={claiming || !allTasksVerified}
                  onClick={handleClaimActiveGift}
                  style={{
                    background: allTasksVerified ? brandGrad : undefined,
                    boxShadow: allTasksVerified ? '0 14px 28px -10px rgba(139, 92, 246, 0.62)' : undefined
                  }}
                  className={`w-full h-[52px] rounded-full text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed ${
                    allTasksVerified
                      ? 'text-white'
                      : (darkMode ? 'bg-white/[0.07] text-slate-400' : 'bg-slate-200 text-slate-500')
                  }`}
                >
                  {claiming ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>{lang === 'bn' ? 'অ্যাক্টিভেট হচ্ছে...' : 'Activating...'}</span>
                    </>
                  ) : !allTasksVerified ? (
                    <>
                      <Lock size={15} />
                      <span>{lang === 'bn' ? 'আগে উপরের টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>{lang === 'bn' ? `অ্যাক্টিভেট করুন (+৳${Number(activeGift.perUserBdt || 0).toFixed(2)})` : `Activate & Claim (+৳${Number(activeGift.perUserBdt || 0).toFixed(2)})`}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Empty Friendly Prompt before searching */}
          {!inspecting && !activeGift && !inspectError && (
            <div className={`rounded-[26px] border p-6 text-center space-y-2.5 ${cardSurface}`}>
              <div
                className="w-14 h-14 mx-auto rounded-3xl flex items-center justify-center text-white shadow-[0_14px_28px_-10px_rgba(139,92,246,0.55)]"
                style={{ background: brandGrad }}
              >
                <Gift size={26} strokeWidth={2.2} />
              </div>
              <h3 className={`text-[15px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'গিফট লিংক বা কোড রিডিম করুন' : 'Redeem a TrustPay Gift'}
              </h3>
              <p className={`text-[12px] font-medium leading-relaxed max-w-[260px] mx-auto ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? 'বন্ধুর পাঠানো গিফট লিংক বা কোড উপরে বসিয়ে সাথে সাথেই নিজের ভাগের টাকা ব্যালেন্সে নিন—অথবা নিজেই গিফট তৈরি করুন!'
                  : 'Paste any gift code or open a friend’s TrustPay gift link to claim BDT straight to your wallet—or create your own giveaway!'}
              </p>
              <button
                type="button"
                onClick={() => { playSound('tap'); setTab('create'); }}
                className={`mt-1 inline-flex items-center gap-1.5 px-4 h-9 rounded-full text-[11.5px] font-extrabold border cursor-pointer active:scale-95 transition ${
                  darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
                }`}
              >
                <Sparkles size={13} />
                <span>{lang === 'bn' ? 'নতুন গিফট তৈরি করুন' : 'Create a New Gift'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: CREATE GIFT / MULTI-CHEQUE (xRocket Style + Password + 3 Tasks)
         ===================================================================== */}
      {tab === 'create' && (
        <div className="relative z-10 space-y-4">
          {createdGift ? (
            <div className={`rounded-[28px] border p-5 space-y-4 animate-in zoom-in-95 duration-200 ${cardSurface}`}>
              <div className="text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-[0_14px_28px_-10px_rgba(16,185,129,0.55)]">
                  <CheckCircle2 size={28} strokeWidth={2.4} />
                </div>
                <h2 className={`text-[17px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'গিফট লিংক তৈরি সম্পন্ন!' : 'Gift Link Ready!'}
                </h2>
                <p className={`text-[12px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  ৳{Number(createdGift.totalPoolBdt).toFixed(2)} ÷ {createdGift.maxUsers} {lang === 'bn' ? 'জন' : 'users'} = <b className="text-emerald-500">৳{Number(createdGift.perUserBdt).toFixed(2)}</b> / {lang === 'bn' ? 'জন' : 'user'}
                </p>
              </div>

              <div className={`p-3.5 rounded-2xl border space-y-1.5 ${darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-slate-50 border-slate-200/80'}`}>
                <div className="flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wider text-violet-400">
                  <span>{lang === 'bn' ? 'শেয়ারযোগ্য লিংক' : 'Shareable Gift Link'}</span>
                  <span className="font-mono">{createdGift.code}</span>
                </div>
                <code className={`block text-[12px] font-mono font-bold break-all ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {createdGift.miniAppLink}
                </code>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => markCopied(`created_${createdGift.code}`, createdGift.miniAppLink)}
                  className={`h-12 rounded-full text-[12.5px] font-black flex items-center justify-center gap-1.5 border transition active:scale-95 cursor-pointer ${
                    copiedKey === `created_${createdGift.code}`
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : (darkMode ? 'bg-violet-500/18 border-violet-400/35 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                  }`}
                >
                  {copiedKey === `created_${createdGift.code}` ? <Check size={15} /> : <Copy size={14} />}
                  <span>{copiedKey === `created_${createdGift.code}` ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!') : (lang === 'bn' ? 'লিংক কপি' : 'Copy Link')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleShareGiftTelegram(createdGift)}
                  style={{ background: brandGrad, boxShadow: '0 10px 22px -8px rgba(139,92,246,0.58)' }}
                  className="h-12 rounded-full text-[12.5px] font-black text-white flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Share2 size={15} />
                  <span>{lang === 'bn' ? 'টেলিগ্রামে শেয়ার' : 'Share'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => { playSound('tap'); setCreatedGift(null); }}
                className={`w-full h-10 rounded-full text-[12px] font-bold cursor-pointer ${darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {lang === 'bn' ? '+ আরেকটি গিফট তৈরি করুন' : '+ Create Another Gift'}
              </button>
            </div>
          ) : (
            <div className={`rounded-[28px] border p-4 space-y-4 ${cardSurface}`}>
              {/* 1. Total Amount (BDT) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className={`text-[11px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {lang === 'bn' ? 'মোট গিফট অ্যামাউন্ট (BDT)' : 'Total Gift Amount (BDT)'}
                  </label>
                  <span className={`text-[10.5px] font-bold font-mono ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                    {lang === 'bn' ? 'ব্যালেন্স:' : 'Bal:'} ৳{Number(balance || 0).toFixed(2)}
                  </span>
                </div>
                <div className="relative flex items-center">
                  <span className={`absolute left-3.5 text-lg font-black ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    inputMode="decimal"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="10"
                    className={`w-full h-12 pl-9 pr-14 rounded-2xl border text-[18px] font-black font-mono outline-none transition ${inputSurface}`}
                  />
                  <span className="absolute right-3.5 text-[11px] font-black text-slate-400">BDT</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[10, 50, 100, 500].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => { playSound('tap'); setTotalAmount(String(v)); }}
                      className={`h-8 rounded-xl border text-[11px] font-extrabold font-mono cursor-pointer active:scale-95 transition ${
                        String(totalAmount) === String(v)
                          ? 'bg-violet-600 border-violet-600 text-white'
                          : (darkMode ? 'bg-white/[0.04] border-white/[0.08] text-slate-300' : 'bg-white border-violet-200/80 text-[#1E1B4B]')
                      }`}
                    >
                      ৳{v}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Number of Users (1..1000) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Users size={12} />
                    <span>{lang === 'bn' ? 'মোট ইউজার সংখ্যা (১–১০০০)' : 'Number of Users (1–1000)'}</span>
                  </label>
                </div>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  step="1"
                  inputMode="numeric"
                  value={maxUsers}
                  onChange={(e) => setMaxUsers(e.target.value)}
                  placeholder="100"
                  className={`w-full h-11 px-3.5 rounded-2xl border text-[16px] font-black font-mono outline-none transition ${inputSurface}`}
                />
                <div className="grid grid-cols-5 gap-1.5">
                  {[5, 10, 50, 100, 1000].map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => { playSound('tap'); setMaxUsers(String(u)); }}
                      className={`h-8 rounded-xl border text-[11px] font-extrabold font-mono cursor-pointer active:scale-95 transition ${
                        String(maxUsers) === String(u)
                          ? 'bg-violet-600 border-violet-600 text-white'
                          : (darkMode ? 'bg-white/[0.04] border-white/[0.08] text-slate-300' : 'bg-white border-violet-200/80 text-[#1E1B4B]')
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Live Split Calculation Strip */}
              <div className={`rounded-2xl p-3.5 border space-y-1.5 ${
                darkMode ? 'bg-[#121A30]/90 border-violet-400/20' : 'bg-violet-50/55 border-violet-200/80'
              }`}>
                <div className="flex items-center justify-between text-[12px]">
                  <span className={`font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {lang === 'bn' ? 'প্রতি ইউজার পাবে' : 'Each User Gets'}
                  </span>
                  <span className={`font-mono font-black text-[15px] ${perUserShare >= 0.01 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    ৳{perUserShare.toFixed(2)} BDT
                  </span>
                </div>
                {taskFeeTotal > 0 && (
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className={`font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {lang === 'bn' ? `টাস্ক ফি (${filledTasks.length} × ৳১)` : `Task Fee (${filledTasks.length} × ৳1)`}
                    </span>
                    <span className="font-mono font-bold text-amber-500">+৳{taskFeeTotal.toFixed(2)}</span>
                  </div>
                )}
                <div className={`pt-1.5 border-t flex items-center justify-between text-[12px] ${darkMode ? 'border-white/[0.08]' : 'border-violet-200/70'}`}>
                  <span className={`font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {lang === 'bn' ? 'মোট কাটবে' : 'Total Cost'}
                  </span>
                  <span className={`font-mono font-black text-[14px] ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                    ৳{totalDeduct.toFixed(2)} BDT
                  </span>
                </div>
              </div>

              {/* 4. Optional Gift Note */}
              <div>
                <input
                  type="text"
                  maxLength={90}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'গিফট মেসেজ / নোট (ঐচ্ছিক)' : 'Gift note / message (optional)'}
                  className={`w-full h-10 px-3.5 rounded-2xl border text-[12.5px] font-semibold outline-none transition ${inputSurface}`}
                />
              </div>

              {/* 5. Optional Password Protection */}
              <div className={`rounded-2xl p-3 border space-y-2.5 ${darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock size={14} className="text-violet-500" />
                    <span className={`text-[12px] font-extrabold ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {lang === 'bn' ? 'পাসওয়ার্ড প্রোটেকশন' : 'Password Protection'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { playSound('tap'); setUsePassword((v) => !v); }}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      usePassword ? 'bg-violet-600' : (darkMode ? 'bg-slate-700' : 'bg-slate-300')
                    }`}
                  >
                    <span className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${usePassword ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>

                {usePassword && (
                  <div className="relative flex items-center animate-in fade-in duration-150">
                    <input
                      type={showCreatePw ? 'text' : 'password'}
                      maxLength={32}
                      value={createPassword}
                      onChange={(e) => setCreatePassword(e.target.value)}
                      placeholder={lang === 'bn' ? 'গোপন পাসওয়ার্ড লিখুন (২–৩২ অক্ষর)' : 'Set secret password (2–32 chars)'}
                      className={`w-full h-10 pl-3.5 pr-10 rounded-xl border text-[12.5px] font-bold outline-none ${inputSurface}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePw((v) => !v)}
                      className="absolute right-3 text-slate-400 cursor-pointer"
                    >
                      {showCreatePw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                )}
              </div>

              {/* 6. Channel/Group Join Tasks (Max 3, ৳1/task, ৳200+ Balance Required!) */}
              <div className={`rounded-2xl p-3.5 border space-y-3 ${darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className={`text-[12px] font-black block ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {lang === 'bn' ? 'চ্যানেল জয়েন টাস্ক (সর্বোচ্চ ৩টি)' : 'Channel Join Tasks (Max 3)'}
                    </span>
                    <span className={`text-[10.5px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {lang === 'bn' ? 'প্রতি টাস্ক ৳১ ফি • ব্যালেন্স ৳২০০+ লাগবে' : '৳1 fee / task • Requires ৳200+ balance'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!canAttachTasks || taskRows.length >= MAX_GIFT_TASKS}
                    onClick={handleAddTaskRow}
                    className={`h-8 px-3 rounded-full text-[11px] font-black flex items-center gap-1 transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      darkMode ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35' : 'bg-violet-100 text-[#6D28D9]'
                    }`}
                  >
                    <Plus size={13} strokeWidth={2.8} />
                    <span>{lang === 'bn' ? 'টাস্ক যোগ' : 'Add Task'}</span>
                  </button>
                </div>

                {!canAttachTasks ? (
                  <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                    darkMode ? 'bg-amber-500/12 border-amber-400/25 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}>
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? `চ্যানেল টাস্ক যুক্ত করতে আপনার একাউন্টে কমপক্ষে ৳${TASK_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`
                        : `Maintain at least ৳${TASK_MIN_BALANCE_BDT} balance to attach channel join tasks.`}
                    </span>
                  </div>
                ) : taskRows.length > 0 && (
                  <>
                    <div className={`px-3 py-2 rounded-xl border text-[10.5px] font-bold flex items-center justify-between gap-2 ${
                      darkMode ? 'bg-violet-500/10 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#5B21B6]'
                    }`}>
                      <span>
                        {lang === 'bn'
                          ? 'আগে @TrustPay_app বটকে আপনার চ্যানেলের Admin বানান'
                          : 'Make @TrustPay_app an Admin in your channel first'}
                      </span>
                      <button
                        type="button"
                        onClick={() => markCopied('bot_uname', '@TrustPay_app')}
                        className="px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-black shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'bot_uname' ? '✓' : 'Copy'}
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {taskRows.map((row, idx) => (
                        <div key={row.id} className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={row.input}
                              onChange={(e) => handleTaskInputChange(row.id, e.target.value)}
                              placeholder={`#${idx + 1} @channel_username`}
                              className={`flex-1 h-9 px-3 rounded-xl border text-[12px] font-mono font-bold outline-none ${inputSurface}`}
                            />
                            <button
                              type="button"
                              disabled={!row.input.trim() || row.verifying}
                              onClick={() => handleVerifyCreatorChannel(row.id)}
                              className={`h-9 px-2.5 rounded-xl text-[10.5px] font-black flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition ${
                                row.verifiedChannel
                                  ? 'bg-emerald-500 text-white'
                                  : (darkMode ? 'bg-violet-500/25 text-violet-200' : 'bg-violet-600 text-white')
                              } disabled:opacity-45`}
                            >
                              {row.verifying ? <Loader2 size={12} className="animate-spin" /> : row.verifiedChannel ? <Check size={12} /> : <ShieldCheck size={12} />}
                              <span>{row.verifiedChannel ? 'OK' : (lang === 'bn' ? 'চেক' : 'Verify')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveTaskRow(row.id)}
                              className="w-8 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer active:scale-90"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          {row.verifiedChannel && (
                            <p className="text-[10.5px] font-bold text-emerald-500 px-1">
                              ✓ {row.verifiedChannel.title} (@{row.verifiedChannel.username || 'verified'}) — Bot Admin OK
                            </p>
                          )}
                          {row.error && (
                            <p className="text-[10.5px] font-bold text-rose-500 px-1 leading-snug">{row.error}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {createError && (
                <div className={`px-3.5 py-2.5 rounded-2xl border text-[11.5px] font-bold flex items-start gap-2 ${
                  darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              {/* Create CTA */}
              <button
                type="button"
                disabled={creating || perUserShare < 0.01}
                onClick={handleCreateGiftSubmit}
                style={{
                  background: brandGrad,
                  boxShadow: '0 14px 28px -10px rgba(139, 92, 246, 0.6), inset 0 1px 0 rgba(255,255,255,0.4)'
                }}
                className="w-full h-[52px] rounded-full text-white text-[14px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-55 cursor-pointer"
              >
                {creating ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>{lang === 'bn' ? 'ভেরিফাই ও তৈরি হচ্ছে...' : 'Creating Gift...'}</span>
                  </>
                ) : (
                  <>
                    <Gift size={17} strokeWidth={2.4} />
                    <span>{lang === 'bn' ? `গিফট লিংক তৈরি করুন (৳${totalDeduct.toFixed(2)})` : `Create Gift Link (৳${totalDeduct.toFixed(2)})`}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: MY CREATED GIFTS (Live Claim Progress + Copy/Share + Refund)
         ===================================================================== */}
      {tab === 'mine' && (
        <div className="relative z-10 space-y-3">
          {loadingMine ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`rounded-[24px] border p-4 space-y-3 ${cardSurface}`}>
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-28 rounded-full tp-skel" />
                    <div className="h-5 w-16 rounded-full tp-skel" />
                  </div>
                  <div className="h-2 w-full rounded-full tp-skel" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-9 rounded-full tp-skel" />
                    <div className="h-9 rounded-full tp-skel" />
                  </div>
                </div>
              ))}
            </div>
          ) : myGifts.length === 0 ? (
            <div className={`rounded-[26px] border p-6 text-center space-y-2.5 ${cardSurface}`}>
              <Gift size={30} className="mx-auto text-violet-400" />
              <p className={`text-[13.5px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'এখনো কোনো গিফট তৈরি করেননি' : 'No Gifts Created Yet'}
              </p>
              <button
                type="button"
                onClick={() => { playSound('tap'); setTab('create'); }}
                style={{ background: brandGrad }}
                className="px-5 h-10 rounded-full text-white text-[12px] font-black cursor-pointer active:scale-95 transition"
              >
                {lang === 'bn' ? '+ প্রথম গিফট তৈরি করুন' : '+ Create First Gift'}
              </button>
            </div>
          ) : (
            myGifts.map((g) => {
              const pct = Math.min(100, Math.round(((g.claimedCount || 0) / Math.max(1, g.maxUsers || 1)) * 100));
              const isConfirming = confirmCancelCode === g.code;
              return (
                <div key={g.code} className={`rounded-[24px] border p-4 space-y-3 ${cardSurface}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[15px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          ৳{Number(g.totalPoolBdt).toFixed(2)}
                        </span>
                        <span className={`text-[11px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          ({g.maxUsers} × ৳{Number(g.perUserBdt).toFixed(2)})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="text-[10.5px] font-mono font-bold text-violet-400">{g.code}</span>
                        {g.hasPassword && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold ${darkMode ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'}`}>
                            🔐 PW
                          </span>
                        )}
                        {g.tasks?.length > 0 && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold ${darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-700'}`}>
                            📢 {g.tasks.length} Task{g.tasks.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                      g.status === 'active'
                        ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                        : g.status === 'cancelled'
                          ? (darkMode ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600')
                          : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-violet-700')
                    }`}>
                      {g.status}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                        {g.claimedCount}/{g.maxUsers} {lang === 'bn' ? 'ক্লেইমড' : 'claimed'}
                      </span>
                      <span className="font-mono text-emerald-500">
                        {lang === 'bn' ? 'বাকি:' : 'Left:'} ৳{Number(g.remainingPoolBdt || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className={`h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: brandGrad }} />
                    </div>
                  </div>

                  {g.status === 'active' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => markCopied(`my_${g.code}`, g.miniAppLink)}
                          className={`h-9 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 border cursor-pointer active:scale-95 transition ${
                            copiedKey === `my_${g.code}`
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : (darkMode ? 'bg-white/[0.05] border-white/10 text-white' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                          }`}
                        >
                          {copiedKey === `my_${g.code}` ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copiedKey === `my_${g.code}` ? 'OK' : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareGiftTelegram(g)}
                          style={{ background: brandGrad }}
                          className="h-9 rounded-full text-[11px] font-black text-white flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                        >
                          <Share2 size={12} />
                          <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { playSound('tap'); setConfirmCancelCode(isConfirming ? '' : g.code); }}
                          className={`h-9 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 border cursor-pointer active:scale-95 transition ${
                            darkMode ? 'bg-rose-500/12 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600'
                          }`}
                        >
                          <XCircle size={12} />
                          <span>{lang === 'bn' ? 'বাতিল' : 'Refund'}</span>
                        </button>
                      </div>

                      {isConfirming && (
                        <div className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                          darkMode ? 'bg-rose-950/35 border-rose-500/35' : 'bg-rose-50 border-rose-200'
                        }`}>
                          <span className={`text-[11px] font-bold ${darkMode ? 'text-rose-200' : 'text-rose-800'}`}>
                            {lang === 'bn'
                              ? `৳${Number(g.remainingPoolBdt || 0).toFixed(2)} ফেরত নেবেন?`
                              : `Refund ৳${Number(g.remainingPoolBdt || 0).toFixed(2)}?`}
                          </span>
                          <button
                            type="button"
                            disabled={cancellingCode === g.code}
                            onClick={() => handleCancelMyGift(g.code)}
                            className="px-3 h-7 rounded-full bg-rose-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer active:scale-95"
                          >
                            {cancellingCode === g.code ? <Loader2 size={11} className="animate-spin" /> : null}
                            <span>{lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
