import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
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
  Layers,
  KeyRound,
  HelpCircle,
  X,
  XCircle,
  Coins,
  MessageSquare,
  Trophy,
  Dices
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { isHapticEnabled } from '../utils/appPreferences';
import {
  verifyGiftChannel,
  createGiftCheque,
  inspectGiftCheque,
  verifyGiftTaskJoin,
  claimGiftCheque,
  fetchMyGiftCheques,
  cancelGiftCheque,
  deleteGiftChequeHistory,
  prepareGiftShare
} from '../api';
import { SnowClaimCelebration } from './TrustPayWinter';
import GiftShareStudio from './GiftShareStudio';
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
  if (!clean || !/^https?:\/\//i.test(clean)) return;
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
  reloadData
}) {
  const uid = user?.id || 123456789;
  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';

  const [tab, setTab] = useState('redeem'); // 'redeem' | 'create' | 'mine'
  const [showGuideModal, setShowGuideModal] = useState(false);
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

  // ---- CREATE GIFT 2-STEP WIZARD STATE ----
  const [createStep, setCreateStep] = useState(1); // 1 = Amount & Split, 2 = Password & Tasks
  const [giftMode, setGiftMode] = useState('equal'); // 'equal' | 'lucky'
  const [totalAmount, setTotalAmount] = useState('10');
  const [maxUsers, setMaxUsers] = useState('10');
  const [giftNote, setGiftNote] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [twoStepPin, setTwoStepPin] = useState('');
  const [needTwoStepPin, setNeedTwoStepPin] = useState(false);
  const [taskRows, setTaskRows] = useState([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdGift, setCreatedGift] = useState(null);

  // ---- MY GIFTS STATE (Zero-Glitch Immediate Skeleton) ----
  const [myGifts, setMyGifts] = useState([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [mineLoadedOnce, setMineLoadedOnce] = useState(false);
  const [cancellingCode, setCancellingCode] = useState('');
  const [confirmCancelCode, setConfirmCancelCode] = useState('');
  const [deletingCode, setDeletingCode] = useState('');
  const [confirmDeleteCode, setConfirmDeleteCode] = useState('');
  const [revealedPwCode, setRevealedPwCode] = useState('');
  const [sharingCode, setSharingCode] = useState('');
  const [shareStudioGift, setShareStudioGift] = useState(null);

  const markCopied = (key, value) => {
    copyToClipboard(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
  };

  const triggerSnow = (rewardBdt, title) => {
    const k = Date.now();
    setSnowEvent({ key: k, palette: 'green', rewardBdt, title });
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
      setMineLoadedOnce(true);
      setLoadingMine(false);
    }
  }, [uid]);

  const handleSwitchTab = (nextTab) => {
    if (tab === nextTab) return;
    playSound('tap');
    setCreatedGift(null);
    setCreateError('');
    if (nextTab === 'mine') {
      // Set loading synchronously BEFORE switching tab so empty state NEVER flashes!
      setLoadingMine(true);
      setTab('mine');
      loadMyGifts();
      return;
    }
    if (nextTab === 'create') {
      setCreateStep(1);
    }
    setTab(nextTab);
  };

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
        const amt = Number(res.claimedAmount || 0);
        const isLuckyWin = Boolean(res.isLuckyWinner);
        const isBig = Boolean(res.isBigGiveaway || isLuckyWin || amt >= 10);
        if (amt > 0) {
          playSound('success');
          triggerSnow(
            amt,
            isLuckyWin
              ? (lang === 'bn' ? '🏆 গিভঅ্যাওয়ে উইনার!' : '🏆 GIVEAWAY WINNER!')
              : (lang === 'bn' ? 'গিফট ক্লেইম সফল!' : 'Gift Claimed!')
          );
          if (isBig) {
            if (isHapticEnabled()) {
              try { navigator.vibrate?.([110, 50, 170, 50, 240]); } catch (_) {}
              const hf = window.Telegram?.WebApp?.HapticFeedback;
              if (hf) {
                [0, 150, 320, 540].forEach((ms) => setTimeout(() => hf.impactOccurred('heavy'), ms));
                setTimeout(() => hf.notificationOccurred('success'), 680);
              }
            }
            try {
              confetti({ particleCount: 95, spread: 80, origin: { y: 0.58 }, colors: ['#FACC15', '#34D399', '#D946EF', '#A855F7', '#FFFFFF'] });
            } catch (_) {}
          }
        } else {
          playSound('tap');
        }
        setClaimSuccess({
          amount: amt,
          giftMode: res.giftMode || activeGift.giftMode || 'equal',
          isLuckyWinner: isLuckyWin,
          newBalance: Number(res.newBalance || 0),
          code: activeGift.code
        });
        setActiveGift((prev) => prev ? {
          ...prev,
          alreadyClaimedByMe: true,
          myIsLuckyWinner: isLuckyWin,
          myClaimedAmount: amt,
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

  // Live create math (Supports Equal Split & Lucky Random Winner!)
  const isLuckyMode = giftMode === 'lucky';
  const parsedPool = Math.max(0, Math.round((parseFloat(totalAmount) || 0) * 100) / 100);
  const parsedUsers = Math.max(1, Math.min(1000, Math.floor(Number(maxUsers) || 0)));
  const perUserShare = isLuckyMode
    ? parsedPool
    : (parsedPool > 0 && parsedUsers > 0 ? Math.floor((parsedPool * 100) / parsedUsers) / 100 : 0);
  const effectivePool = isLuckyMode
    ? parsedPool
    : (Math.round(perUserShare * parsedUsers * 100) / 100);
  const filledTasks = taskRows.filter((r) => r.input.trim().length > 0);
  const taskFeeTotal = filledTasks.length * TASK_FEE_PER_CHANNEL;
  const totalDeduct = Math.round((effectivePool + taskFeeTotal) * 100) / 100;

  const validateStep1 = () => {
    setCreateError('');
    if (parsedPool < 1) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'সর্বনিম্ন ৳১ টাকার গিফট বানাতে হবে।' : 'Minimum gift pool is ৳1 BDT.');
      return false;
    }
    if (isLuckyMode && parsedUsers < 2) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'লাকি উইনার গিফটের জন্য কমপক্ষে ২ জন ইউজার দিতে হবে।' : 'Lucky Winner mode requires at least 2 participants.');
      return false;
    }
    if (!isLuckyMode && perUserShare < 0.01) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'প্রতি ইউজারের ভাগে কমপক্ষে ৳০.০১ পড়তে হবে।' : 'Each user must receive at least ৳0.01.');
      return false;
    }
    if (effectivePool > Number(balance || 0)) {
      playSound('error');
      setCreateError(
        lang === 'bn'
          ? `অপর্যাপ্ত ব্যালেন্স! আপনার আছে ৳${Number(balance || 0).toFixed(2)}।`
          : `Insufficient balance! Available: ৳${Number(balance || 0).toFixed(2)}.`
      );
      return false;
    }
    return true;
  };

  const handleGoStep2 = () => {
    if (!validateStep1()) return;
    playSound('tap');
    setCreateStep(2);
  };

  const handleCreateGiftSubmit = async (skipExtras = false) => {
    if (creating) return;
    if (!validateStep1()) return;

    const finalUsePw = skipExtras ? false : usePassword;
    const finalTasks = skipExtras ? [] : filledTasks;
    const finalFee = finalTasks.length * TASK_FEE_PER_CHANNEL;
    const finalTotalCost = Math.round((effectivePool + finalFee) * 100) / 100;

    if (finalUsePw && (createPassword.trim().length < 2 || createPassword.trim().length > 32)) {
      playSound('error');
      setCreateError(lang === 'bn' ? 'পাসওয়ার্ড ২ থেকে ৩২ অক্ষরের মধ্যে দিন।' : 'Password must be 2–32 characters.');
      return;
    }
    if (finalTasks.length > 0 && !canAttachTasks) {
      playSound('error');
      setCreateError(
        lang === 'bn'
          ? `টাস্ক যুক্ত করতে ব্যালেন্স কমপক্ষে ৳${TASK_MIN_BALANCE_BDT} থাকতে হবে।`
          : `At least ৳${TASK_MIN_BALANCE_BDT} balance is required for tasks.`
      );
      return;
    }
    if (finalTotalCost > Number(balance || 0)) {
      playSound('error');
      setCreateError(
        lang === 'bn'
          ? `অপর্যাপ্ত ব্যালেন্স! মোট প্রয়োজন ৳${finalTotalCost.toFixed(2)}।`
          : `Insufficient balance! Need ৳${finalTotalCost.toFixed(2)}.`
      );
      return;
    }

    setCreating(true);
    try {
      const res = await createGiftCheque({
        userId: uid,
        totalAmount: parsedPool,
        maxUsers: parsedUsers,
        giftMode,
        password: finalUsePw ? createPassword.trim() : '',
        note: giftNote.trim(),
        twoStepPin: twoStepPin.trim() || undefined,
        tasks: finalTasks.map((r) => ({
          channel: r.verifiedChannel?.username
            ? `@${r.verifiedChannel.username}`
            : (r.verifiedChannel?.url || r.input.trim())
        }))
      });
      if (res?.success && res?.gift) {
        playSound('success');
        setCreatedGift(res.gift);
        setCreateStep(1);
        setTaskRows([]);
        setCreatePassword('');
        setUsePassword(false);
        setGiftNote('');
        setTwoStepPin('');
        setNeedTwoStepPin(false);
        if (typeof reloadData === 'function') reloadData();
        if (typeof window.reloadGlobalData === 'function') window.reloadGlobalData();
      }
    } catch (err) {
      playSound('error');
      if (err?.requireTwoStep) {
        setNeedTwoStepPin(true);
      }
      setCreateError(err.message || (lang === 'bn' ? 'গিফট তৈরি করা যায়নি।' : 'Failed to create gift.'));
    } finally {
      setCreating(false);
    }
  };

  const executeGiftShare = async (gift, customPayload = null) => {
    if (!gift || !gift.code || sharingCode) return;
    playSound('tap');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }
    setSharingCode(gift.code);
    try {
      const res = await prepareGiftShare(uid, gift.code, customPayload);
      const tg = window.Telegram?.WebApp;
      // Native Telegram Inline Card Share (Default OR Custom Photo + Caption + URL Button!)
      if (res?.preparedMessageId && typeof tg?.shareMessage === 'function') {
        tg.shareMessage(res.preparedMessageId, () => {
          setShareStudioGift(null);
        });
        setTimeout(() => setShareStudioGift(null), 400);
        return;
      }
      if (res?.telegramShareUrl) {
        setShareStudioGift(null);
        openTelegramTarget(res.telegramShareUrl);
        return;
      }
    } catch (err) {
      playSound('error');
      if (window.Telegram?.WebApp?.showAlert) {
        window.Telegram.WebApp.showAlert(err.message || (lang === 'bn' ? 'শেয়ার কার্ড তৈরি করা যায়নি।' : 'Could not prepare share card.'));
      }
      return;
    } finally {
      setSharingCode('');
    }
    const fallbackText =
      (customPayload?.title ? `${customPayload.title}\n` : `🎁 Trust Pay — Mystery Giveaway!\n`) +
      (customPayload?.body
        ? `${customPayload.body}\n`
        : `✨ সবার জন্য সারপ্রাইজ গিভঅ্যাওয়ে (${gift.maxUsers} spots)\n${gift.note ? `💬 "${gift.note}"\n` : ''}`) +
      `\n👇 Claim Bonus:`;
    const fallbackUrl = `https://t.me/share/url?url=${encodeURIComponent(gift.miniAppLink)}&text=${encodeURIComponent(fallbackText)}`;
    setShareStudioGift(null);
    openTelegramTarget(fallbackUrl);
  };

  const handleShareGiftTelegram = (gift) => {
    if (!gift || !gift.code) return;
    playSound('tap');
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }
    setShareStudioGift(gift);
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

  const handleDeleteMyGiftHistory = async (code) => {
    if (!code || deletingCode) return;
    setDeletingCode(code);
    try {
      const res = await deleteGiftChequeHistory(uid, code);
      if (res?.success) {
        playSound('success');
        setConfirmDeleteCode('');
        setMyGifts((prev) => prev.filter((item) => item.code !== code));
      }
    } catch (err) {
      playSound('error');
      if (window.Telegram?.WebApp?.showAlert) window.Telegram.WebApp.showAlert(err.message || 'Delete failed');
    } finally {
      setDeletingCode('');
    }
  };

  const giftTasks = Array.isArray(activeGift?.tasks) ? activeGift.tasks : [];
  const allTasksVerified = giftTasks.length === 0 || giftTasks.every((_, idx) => Boolean(verifiedTaskMap[idx]));
  const firstUnverifiedIdx = giftTasks.findIndex((_, idx) => !verifiedTaskMap[idx]);

  const cardSurface = darkMode
    ? 'bg-[#0F1629]/95 border-violet-400/20 shadow-[0_14px_36px_-16px_rgba(0,0,0,0.72)]'
    : 'bg-white/95 border-violet-200/80 shadow-[0_14px_32px_-16px_rgba(109,40,217,0.18)]';

  const inputSurface = darkMode
    ? 'bg-[#121A30] border-white/[0.1] text-white placeholder:text-slate-500 focus:border-violet-400'
    : 'bg-violet-50/45 border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500 focus:bg-white';

  return (
    <div className="relative max-w-md mx-auto pb-6 animate-in fade-in duration-200">
      <SnowClaimCelebration event={snowEvent} darkMode={darkMode} lang={lang} />

      {/* Subtle Signature Botanical Watermark */}
      <div
        className="pointer-events-none select-none absolute -right-4 top-0 w-[150px] h-[190px] overflow-hidden"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
          maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)'
        }}
      >
        <img
          src={tab === 'create' ? lotusLineArt : wisteriaCascadeArt}
          alt=""
          aria-hidden="true"
          className={`w-full h-auto object-contain ${darkMode ? 'opacity-[0.14] brightness-125' : 'opacity-[0.22]'}`}
        />
      </div>

      {/* 1. Compact Tabs + Guide Details (?) Icon Row (Single Back Button Lives in Top Header!) */}
      <div className="relative z-10 flex items-center gap-2 mb-3.5">
        <div className={`flex-1 grid grid-cols-3 gap-1 p-1 rounded-full border ${
          darkMode ? 'bg-[#0D1322]/90 border-white/[0.08]' : 'bg-white/90 border-violet-200/75 shadow-2xs'
        }`}>
          {[
            { id: 'redeem', label: lang === 'bn' ? 'ক্লেইম' : 'Redeem', Icon: Gift },
            { id: 'create', label: lang === 'bn' ? 'তৈরি' : 'Create', Icon: Sparkles },
            { id: 'mine', label: lang === 'bn' ? 'আমার গিফট' : 'My Gifts', Icon: Layers }
          ].map((item) => {
            const active = tab === item.id;
            const TabIcon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                style={active ? { background: brandGrad, boxShadow: '0 6px 14px -5px rgba(139,92,246,0.55)' } : undefined}
                className={`h-8 rounded-full text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                  active
                    ? 'text-white'
                    : (darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                <TabIcon size={12.5} strokeWidth={2.4} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Details / How-to-Use Guide Icon Button */}
        <button
          type="button"
          onClick={() => { playSound('tap'); setShowGuideModal(true); }}
          aria-label="Gift Guide"
          title={lang === 'bn' ? 'ব্যবহারের নিয়ম' : 'How it works'}
          className={`w-10 h-10 rounded-full flex items-center justify-center border shrink-0 transition active:scale-90 cursor-pointer ${
            darkMode
              ? 'bg-[#0D1322]/90 border-violet-400/25 text-violet-300 hover:bg-violet-500/15'
              : 'bg-white border-violet-200/80 text-[#6D28D9] shadow-2xs hover:bg-violet-50'
          }`}
        >
          <HelpCircle size={17} strokeWidth={2.3} />
        </button>
      </div>

      {/* =====================================================================
          TAB 1: REDEEM / CLAIM GIFT
         ===================================================================== */}
      {tab === 'redeem' && (
        <div className="relative z-10 space-y-3.5">
          {/* Code / Link Lookup Box */}
          <div className={`rounded-[24px] border p-3.5 space-y-2.5 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'গিফট কোড বা লিংক দিন' : 'Gift Code or Link'}
              </span>
              <span className={`text-[10px] font-bold flex items-center gap-1 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`}>
                <ShieldCheck size={11.5} />
                <span>{lang === 'bn' ? 'ইনস্ট্যান্ট ব্যালেন্স' : 'Instant Credit'}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleInspectGift(codeInput); }}
                placeholder={lang === 'bn' ? 'TPG... কোড বা লিংক পেস্ট করুন' : 'Paste TPG... code or link'}
                className={`flex-1 h-10 px-3 rounded-xl border text-[12px] font-mono font-bold outline-none transition ${inputSurface}`}
              />
              <button
                type="button"
                onClick={() => { playSound('tap'); handleInspectGift(codeInput); }}
                disabled={inspecting || !codeInput.trim()}
                style={{ background: brandGrad }}
                className="h-10 px-3.5 rounded-xl text-white text-[11.5px] font-black flex items-center gap-1.5 shrink-0 shadow-[0_6px_14px_-5px_rgba(139,92,246,0.55)] active:scale-95 transition disabled:opacity-55 cursor-pointer"
              >
                {inspecting ? <Loader2 size={14} className="animate-spin" /> : <Gift size={13} />}
                <span>{lang === 'bn' ? 'খুলুন' : 'Open'}</span>
              </button>
            </div>

            {inspectError && (
              <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
                darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}>
                <AlertCircle size={13} className="shrink-0" />
                <span>{inspectError}</span>
              </div>
            )}
          </div>

          {inspecting && (
            <div className={`rounded-[24px] border p-4 space-y-3.5 ${cardSurface}`} aria-busy="true">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl tp-skel shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-32 rounded-full tp-skel" />
                  <div className="h-2.5 w-20 rounded-full tp-skel" />
                </div>
              </div>
              <div className="h-14 w-full rounded-2xl tp-skel" />
              <div className="h-11 w-full rounded-full tp-skel" />
            </div>
          )}

          {claimSuccess && (
            <div className={`rounded-[24px] border p-3.5 animate-in zoom-in-95 duration-200 ${
              darkMode
                ? 'bg-emerald-950/45 border-emerald-500/35 text-emerald-100'
                : 'bg-emerald-50/95 border-emerald-200 text-emerald-950'
            }`}>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 size={18} strokeWidth={2.5} />
                </div>
                <div>
                  <p className="text-[13px] font-black leading-tight">
                    {lang === 'bn' ? 'গিফট ক্লেইম সফল!' : 'Gift Claimed!'}
                  </p>
                  <p className={`text-[11.5px] font-bold ${darkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    +৳{claimSuccess.amount.toFixed(2)} BDT {lang === 'bn' ? 'ব্যালেন্সে যোগ হয়েছে' : 'credited instantly'}
                  </p>
                </div>
              </div>
              <div className={`flex items-center justify-between text-[11px] pt-2 border-t ${
                darkMode ? 'border-emerald-500/20 text-emerald-200' : 'border-emerald-200/80 text-emerald-900'
              }`}>
                <span className="opacity-80">{lang === 'bn' ? 'নতুন ব্যালেন্স' : 'New Balance'}</span>
                <span className="font-mono font-black text-[13px]">৳{claimSuccess.newBalance.toFixed(2)}</span>
              </div>
            </div>
          )}

          {!inspecting && activeGift && (
            <div className={`rounded-[24px] border p-4 space-y-3.5 animate-in fade-in duration-200 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ background: brandGrad }}
                  >
                    <Gift size={19} strokeWidth={2.3} />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      {lang === 'bn' ? 'গিফট পাঠিয়েছেন' : 'Gift From'}
                    </p>
                    <h2 className={`text-[14px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                      {activeGift.creatorName}
                    </h2>
                  </div>
                </div>

                <span className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase shrink-0 border ${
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
                <div className={`px-3 py-2 rounded-xl text-[11.5px] font-semibold italic ${
                  darkMode ? 'bg-white/[0.04] text-slate-200' : 'bg-violet-50/70 text-[#4C1D95]'
                }`}>
                  “{activeGift.note}”
                </div>
              )}

              <div className={`rounded-2xl p-3.5 border ${
                darkMode ? 'bg-[#121A30]/90 border-white/[0.07]' : 'bg-violet-50/45 border-violet-100'
              }`}>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {lang === 'bn' ? 'আপনার ভাগের রিওয়ার্ড' : 'Your Share'}
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      {activeGift.alreadyClaimedByMe ? (
                        <>
                          <span className={`text-[24px] font-black font-mono leading-none ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                            ৳{Number(activeGift.myClaimedAmount || activeGift.perUserBdt || 0).toFixed(2)}
                          </span>
                          <span className="text-[10.5px] font-extrabold text-emerald-400">BDT</span>
                        </>
                      ) : (
                        <span className={`text-[18px] font-black leading-none ${darkMode ? 'text-fuchsia-300' : 'text-[#6D28D9]'}`}>
                          {lang === 'bn' ? 'সারপ্রাইজ রিওয়ার্ড ✨' : 'Mystery Reward ✨'}
                        </span>
                      )}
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
                <div className={`mt-2.5 h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/[0.08]' : 'bg-violet-100'}`}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round(((activeGift.claimedCount || 0) / Math.max(1, activeGift.maxUsers || 1)) * 100))}%`,
                      background: brandGrad
                    }}
                  />
                </div>
              </div>

              {/* Sequential Channel Tasks */}
              {giftTasks.length > 0 && !activeGift.alreadyClaimedByMe && activeGift.status === 'active' && !activeGift.isCreator && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                      {lang === 'bn' ? `টাস্ক (${Object.values(verifiedTaskMap).filter(Boolean).length}/${giftTasks.length})` : `Tasks (${Object.values(verifiedTaskMap).filter(Boolean).length}/${giftTasks.length})`}
                    </span>
                    <span className={`text-[10px] font-bold ${allTasksVerified ? 'text-emerald-500' : 'text-violet-400'}`}>
                      {allTasksVerified
                        ? (lang === 'bn' ? 'সব সম্পন্ন!' : 'All Verified!')
                        : (lang === 'bn' ? `ধাপ ${firstUnverifiedIdx + 1} করুন` : `Step ${firstUnverifiedIdx + 1} next`)}
                    </span>
                  </div>

                  {giftTasks.map((tItem, idx) => {
                    const isDone = Boolean(verifiedTaskMap[idx]);
                    const isLockedStep = !isDone && firstUnverifiedIdx !== -1 && idx > firstUnverifiedIdx;
                    const hasJoinedClick = Boolean(joinedClickedMap[idx]);
                    const isVerifying = verifyingTaskIdx === idx;
                    const errTxt = taskErrMap[idx];

                    return (
                      <div
                        key={tItem.chatId || idx}
                        className={`p-2.5 rounded-xl border transition-all ${
                          isDone
                            ? (darkMode ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50/80 border-emerald-200')
                            : isLockedStep
                              ? (darkMode ? 'bg-white/[0.02] border-white/[0.05] opacity-55' : 'bg-slate-50 border-slate-200/70 opacity-60')
                              : (darkMode ? 'bg-[#121A30] border-violet-400/35' : 'bg-white border-violet-200')
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-6 h-6 rounded-full text-[10.5px] font-black flex items-center justify-center shrink-0 ${
                              isDone
                                ? 'bg-emerald-500 text-white'
                                : isLockedStep
                                  ? (darkMode ? 'bg-white/10 text-slate-400' : 'bg-slate-200 text-slate-500')
                                  : 'bg-violet-600 text-white'
                            }`}>
                              {isDone ? <Check size={12} strokeWidth={3} /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className={`text-[12px] font-black truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                                {tItem.title}
                              </p>
                              <p className={`text-[10px] font-semibold truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                {tItem.username ? `@${tItem.username}` : 'Telegram Channel'}
                              </p>
                            </div>
                          </div>

                          {isDone ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 shrink-0">
                              {lang === 'bn' ? 'সম্পন্ন' : 'Done'}
                            </span>
                          ) : isLockedStep ? (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${darkMode ? 'bg-white/5 text-slate-500' : 'bg-slate-100 text-slate-400'}`}>
                              {lang === 'bn' ? 'লকড' : 'Locked'}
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
                                className={`h-7 px-2.5 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95 ${
                                  darkMode
                                    ? 'bg-violet-500/20 border border-violet-400/35 text-violet-200'
                                    : 'bg-violet-50 border border-violet-200 text-[#6D28D9]'
                                }`}
                              >
                                <Send size={10} />
                                <span>{lang === 'bn' ? 'জয়েন' : 'Join'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isVerifying || (!hasJoinedClick && !errTxt)}
                                onClick={() => handleVerifyGiftTask(idx)}
                                style={{ background: brandGrad }}
                                className="h-7 px-2.5 rounded-full text-[10.5px] font-black text-white flex items-center gap-1 active:scale-95 disabled:opacity-45 cursor-pointer"
                              >
                                {isVerifying ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} strokeWidth={2.8} />}
                                <span>Done</span>
                              </button>
                            </div>
                          )}
                        </div>
                        {errTxt && <p className="mt-1.5 text-[10.5px] font-bold text-rose-500 leading-snug">{errTxt}</p>}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeGift.hasPassword && allTasksVerified && !activeGift.alreadyClaimedByMe && activeGift.status === 'active' && !activeGift.isCreator && (
                <div className="space-y-1.5">
                  <label className={`text-[10.5px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    <KeyRound size={11.5} className="text-violet-500" />
                    <span>{lang === 'bn' ? 'গিফট পাসওয়ার্ড দিন' : 'Enter Gift Password'}</span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showClaimPw ? 'text' : 'password'}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder={lang === 'bn' ? 'সঠিক পাসওয়ার্ড লিখুন...' : 'Type password...'}
                      className={`w-full h-10 pl-3 pr-9 rounded-xl border text-[12.5px] font-bold outline-none ${inputSurface}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowClaimPw((v) => !v)}
                      className="absolute right-2.5 text-slate-400 cursor-pointer"
                    >
                      {showClaimPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {claimError && (
                <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${
                  darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  <AlertCircle size={13} className="shrink-0 mt-0.5" />
                  <span>{claimError}</span>
                </div>
              )}

              {activeGift.alreadyClaimedByMe ? (
                <div className={`h-11 rounded-full flex items-center justify-center gap-2 text-[12.5px] font-black border ${
                  darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <CheckCircle2 size={15} />
                  <span>
                    {lang === 'bn'
                      ? `ক্লেইম সম্পন্ন (+৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)})`
                      : `Claimed (+৳${Number(activeGift.myClaimedAmount || activeGift.perUserBdt).toFixed(2)})`}
                  </span>
                </div>
              ) : activeGift.isCreator ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => markCopied(`active_${activeGift.code}`, activeGift.miniAppLink)}
                    className={`h-10 rounded-full text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 border cursor-pointer active:scale-95 ${
                      copiedKey === `active_${activeGift.code}`
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : (darkMode ? 'bg-white/[0.06] border-white/10 text-white' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                    }`}
                  >
                    {copiedKey === `active_${activeGift.code}` ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedKey === `active_${activeGift.code}` ? (lang === 'bn' ? 'কপিড!' : 'Copied!') : (lang === 'bn' ? 'লিংক কপি' : 'Copy Link')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={sharingCode === activeGift.code}
                    onClick={() => handleShareGiftTelegram(activeGift)}
                    style={{ background: brandGrad }}
                    className="h-10 rounded-full text-[11.5px] font-black text-white flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-70"
                  >
                    {sharingCode === activeGift.code ? <Loader2 size={13} className="animate-spin" /> : <Share2 size={13} />}
                    <span>{lang === 'bn' ? 'শেয়ার করুন' : 'Share'}</span>
                  </button>
                </div>
              ) : activeGift.status !== 'active' || activeGift.remainingClaims <= 0 ? (
                <div className={`h-11 rounded-full flex items-center justify-center gap-2 text-[12px] font-black ${
                  darkMode ? 'bg-white/[0.06] text-slate-400' : 'bg-slate-100 text-slate-500'
                }`}>
                  <XCircle size={15} />
                  <span>{lang === 'bn' ? 'এই গিফটটি আর চালু নেই' : 'This gift is no longer available'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={claiming || !allTasksVerified}
                  onClick={handleClaimActiveGift}
                  style={{
                    background: allTasksVerified ? brandGrad : undefined,
                    boxShadow: allTasksVerified ? '0 12px 24px -10px rgba(139, 92, 246, 0.6)' : undefined
                  }}
                  className={`w-full h-12 rounded-full text-[13px] font-black flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed ${
                    allTasksVerified
                      ? 'text-white'
                      : (darkMode ? 'bg-white/[0.07] text-slate-400' : 'bg-slate-200 text-slate-500')
                  }`}
                >
                  {claiming ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{lang === 'bn' ? 'অ্যাক্টিভেট হচ্ছে...' : 'Activating...'}</span>
                    </>
                  ) : !allTasksVerified ? (
                    <>
                      <Lock size={14} />
                      <span>{lang === 'bn' ? 'আগে উপরের টাস্ক সম্পন্ন করুন' : 'Complete Tasks to Unlock'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      <span>{lang === 'bn' ? 'গিফট বক্স ওপেন করুন' : 'Activate & Open Gift'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {!inspecting && !activeGift && !inspectError && (
            <div className={`rounded-[24px] border p-5 text-center space-y-2 ${cardSurface}`}>
              <div
                className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center text-white shadow-[0_10px_22px_-8px_rgba(139,92,246,0.55)]"
                style={{ background: brandGrad }}
              >
                <Gift size={22} strokeWidth={2.2} />
              </div>
              <h3 className={`text-[14px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'গিফট কোড বা লিংক রিডিম করুন' : 'Redeem a TrustPay Gift'}
              </h3>
              <p className={`text-[11.5px] font-medium leading-relaxed max-w-[250px] mx-auto ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? 'বন্ধুর গিফট লিংক বা কোড বসিয়ে সাথে সাথেই টাকা নিন—অথবা নিজেই গিফট তৈরি করুন!'
                  : 'Paste a gift code/link above to claim instant BDT, or create your own multi-user gift!'}
              </p>
              <button
                type="button"
                onClick={() => handleSwitchTab('create')}
                className={`mt-1 inline-flex items-center gap-1.5 px-4 h-8 rounded-full text-[11px] font-extrabold border cursor-pointer active:scale-95 ${
                  darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
                }`}
              >
                <Sparkles size={12} />
                <span>{lang === 'bn' ? 'নতুন গিফট তৈরি করুন' : 'Create a New Gift'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: CREATE GIFT (Clean, Compact 2-Step Guided Wizard — Zero Scroll Fatigue!)
         ===================================================================== */}
      {tab === 'create' && (
        <div className="relative z-10 space-y-3.5">
          {createdGift ? (
            <div className={`rounded-[24px] border p-4 space-y-3.5 animate-in zoom-in-95 duration-200 ${cardSurface}`}>
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(16,185,129,0.5)]">
                  <CheckCircle2 size={24} strokeWidth={2.4} />
                </div>
                <h2 className={`text-[15.5px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'গিফট লিংক তৈরি সম্পন্ন!' : 'Gift Link Ready!'}
                </h2>
                <p className={`text-[11.5px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {createdGift.giftMode === 'lucky' ? (
                    <>
                      🎲 {lang === 'bn' ? `লাকি উইনার · ${createdGift.maxUsers} জনের মধ্যে ১ জন পাবে` : `Lucky Winner · 1 of ${createdGift.maxUsers} gets`}{' '}
                      <b className="text-amber-400">৳{Number(createdGift.totalPoolBdt).toFixed(2)}</b>
                    </>
                  ) : (
                    <>
                      ৳{Number(createdGift.totalPoolBdt).toFixed(2)} ÷ {createdGift.maxUsers} = <b className="text-emerald-500">৳{Number(createdGift.perUserBdt).toFixed(2)}</b> / {lang === 'bn' ? 'জন' : 'user'}
                    </>
                  )}
                </p>
              </div>

              <div className={`p-3 rounded-xl border space-y-1 ${darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-slate-50 border-slate-200/80'}`}>
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-violet-400">
                  <span>{lang === 'bn' ? 'গিফট লিংক' : 'Gift Link'}</span>
                  <span className="font-mono">{createdGift.code}</span>
                </div>
                <code className={`block text-[11.5px] font-mono font-bold break-all ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {createdGift.miniAppLink}
                </code>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => markCopied(`created_${createdGift.code}`, createdGift.miniAppLink)}
                  className={`h-11 rounded-full text-[12px] font-black flex items-center justify-center gap-1.5 border transition active:scale-95 cursor-pointer ${
                    copiedKey === `created_${createdGift.code}`
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : (darkMode ? 'bg-violet-500/18 border-violet-400/35 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                  }`}
                >
                  {copiedKey === `created_${createdGift.code}` ? <Check size={14} /> : <Copy size={13} />}
                  <span>{copiedKey === `created_${createdGift.code}` ? (lang === 'bn' ? 'কপিড!' : 'Copied!') : (lang === 'bn' ? 'কপি লিংক' : 'Copy Link')}</span>
                </button>

                <button
                  type="button"
                  disabled={sharingCode === createdGift.code}
                  onClick={() => handleShareGiftTelegram(createdGift)}
                  style={{ background: brandGrad }}
                  className="h-11 rounded-full text-[12px] font-black text-white flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-70"
                >
                  {sharingCode === createdGift.code ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
                  <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => { playSound('tap'); setCreatedGift(null); setCreateStep(1); }}
                className={`w-full h-9 rounded-full text-[11.5px] font-bold cursor-pointer ${darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {lang === 'bn' ? '+ আরেকটি গিফট তৈরি করুন' : '+ Create Another Gift'}
              </button>
            </div>
          ) : (
            <div className={`rounded-[24px] border p-4 space-y-3.5 ${cardSurface}`}>
              {/* Stepper Progress Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-full text-[11px] font-black text-white flex items-center justify-center"
                    style={{ background: brandGrad }}
                  >
                    {createStep}
                  </span>
                  <span className={`text-[12.5px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {createStep === 1
                      ? (lang === 'bn' ? 'অ্যামাউন্ট ও ইউজার সংখ্যা' : 'Amount & Users')
                      : (lang === 'bn' ? 'পাসওয়ার্ড ও চ্যানেল টাস্ক' : 'Password & Tasks')}
                  </span>
                </div>
                <span className={`text-[10.5px] font-mono font-bold ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                  {lang === 'bn' ? 'ধাপ' : 'Step'} {createStep}/2
                </span>
              </div>

              {/* Thin 2-Step Bar */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="h-1 rounded-full" style={{ background: brandGrad }} />
                <div
                  className={`h-1 rounded-full transition-all ${createStep === 2 ? '' : (darkMode ? 'bg-white/10' : 'bg-violet-100')}`}
                  style={createStep === 2 ? { background: brandGrad } : undefined}
                />
              </div>

              {/* STEP 1: COMPACT 2-COLUMN AMOUNT + USERS + LUCKY RANDOM WINNER SWITCHER */}
              {createStep === 1 && (
                <div className="space-y-3 animate-in fade-in duration-150">
                  {/* Sleek 2-Pill Mode Switcher: Equal Split vs Lucky Random Winner */}
                  <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border ${
                    darkMode ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-violet-50/70 border-violet-200/70'
                  }`}>
                    <button
                      type="button"
                      onClick={() => { playSound('tap'); setGiftMode('equal'); setCreateError(''); }}
                      className={`h-9 rounded-xl text-[11.5px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                        !isLuckyMode
                          ? 'text-white shadow-sm'
                          : (darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#1E1B4B]')
                      }`}
                      style={!isLuckyMode ? { background: brandGrad } : undefined}
                    >
                      <Users size={13} />
                      <span>{lang === 'bn' ? 'সমান ভাগ' : 'Equal Split'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('tap');
                        setGiftMode('lucky');
                        if (Number(maxUsers) < 2) setMaxUsers('10');
                        setCreateError('');
                      }}
                      className={`h-9 rounded-xl text-[11.5px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                        isLuckyMode
                          ? 'text-white shadow-[0_6px_16px_-4px_rgba(245,158,11,0.55)]'
                          : (darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#1E1B4B]')
                      }`}
                      style={isLuckyMode ? { background: 'linear-gradient(135deg, #F59E0B 0%, #EC4899 55%, #7C3AED 100%)' } : undefined}
                    >
                      <Dices size={13.5} />
                      <span>{lang === 'bn' ? 'লাকি উইনার' : 'Lucky Winner'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Left: Total Amount (Direct Keyboard Entry + Clear Coins Icon) */}
                    <div className="space-y-1.5">
                      <label className={`text-[10.5px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                        <Coins size={12.5} className="text-violet-400 shrink-0" />
                        <span>{isLuckyMode ? (lang === 'bn' ? 'জ্যাকপট (BDT)' : 'Jackpot BDT') : (lang === 'bn' ? 'মোট টাকা (BDT)' : 'Total BDT')}</span>
                      </label>
                      <div className="relative flex items-center">
                        <span className={`absolute left-3 text-sm font-black ${darkMode ? 'text-violet-300' : 'text-[#7C3AED]'}`}>৳</span>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          inputMode="decimal"
                          value={totalAmount}
                          onChange={(e) => setTotalAmount(e.target.value)}
                          placeholder="10"
                          className={`w-full h-11 pl-7 pr-3 rounded-xl border text-[15px] font-black font-mono outline-none transition ${inputSurface}`}
                        />
                      </div>
                    </div>

                    {/* Right: Max Users (Direct Keyboard Entry + Clear Users Icon) */}
                    <div className="space-y-1.5">
                      <label className={`text-[10.5px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                        <Users size={12.5} className="text-fuchsia-400 shrink-0" />
                        <span>{isLuckyMode ? (lang === 'bn' ? 'অংশগ্রহণকারী (২–১০০০)' : 'Spots (2–1000)') : (lang === 'bn' ? 'ইউজার (১–১০০০)' : 'Users (1–1000)')}</span>
                      </label>
                      <div className="relative flex items-center">
                        <Users size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
                        <input
                          type="number"
                          min={isLuckyMode ? '2' : '1'}
                          max="1000"
                          step="1"
                          inputMode="numeric"
                          value={maxUsers}
                          onChange={(e) => setMaxUsers(e.target.value)}
                          placeholder="10"
                          className={`w-full h-11 pl-8.5 pr-3 rounded-xl border text-[15px] font-black font-mono outline-none transition ${inputSurface}`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Compact Live Split / Lucky Jackpot Summary Banner */}
                  <div className={`rounded-xl px-3.5 py-2.5 border transition-colors ${
                    isLuckyMode
                      ? (darkMode ? 'bg-gradient-to-r from-amber-500/12 via-fuchsia-500/10 to-violet-500/12 border-amber-400/30' : 'bg-gradient-to-r from-amber-50 via-fuchsia-50/70 to-violet-50 border-amber-300/70')
                      : (darkMode ? 'bg-[#121A30]/90 border-violet-400/20' : 'bg-violet-50/55 border-violet-200/80')
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className={`text-[10px] font-bold flex items-center gap-1 ${isLuckyMode ? (darkMode ? 'text-amber-300' : 'text-amber-700') : (darkMode ? 'text-slate-400' : 'text-slate-500')}`}>
                          {isLuckyMode && <Trophy size={11} />}
                          <span>
                            {isLuckyMode
                              ? (lang === 'bn' ? '১ জন লাকি উইনার পাবে' : '1 Lucky Winner Gets')
                              : (lang === 'bn' ? 'প্রতি ইউজার পাবে' : 'Each User Gets')}
                          </span>
                        </span>
                        <span className={`text-[15px] font-black font-mono leading-tight ${
                          isLuckyMode
                            ? (parsedPool >= 1 ? (darkMode ? 'text-amber-300' : 'text-amber-600') : 'text-rose-500')
                            : (perUserShare >= 0.01 ? 'text-emerald-500' : 'text-rose-500')
                        }`}>
                          ৳{(isLuckyMode ? parsedPool : perUserShare).toFixed(2)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-bold block ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          {lang === 'bn' ? 'আপনার ব্যালেন্স' : 'Your Balance'}
                        </span>
                        <span className={`text-[12.5px] font-black font-mono ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                          ৳{Number(balance || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    {isLuckyMode && (
                      <p className={`mt-1.5 text-[10px] font-bold leading-snug ${darkMode ? 'text-amber-200/80' : 'text-amber-800/85'}`}>
                        {lang === 'bn'
                          ? `🎲 ${parsedUsers} জন ক্লেইম করতে পারবে — যেকোনো ১ জন ভাগ্যবান র‍্যান্ডম ইউজার সম্পূর্ণ ৳${parsedPool.toFixed(2)} জ্যাকপট জিতবে! কে জিতবে কেউ আগে জানবে না।`
                          : `🎲 Up to ${parsedUsers} users can open — 1 secret random winner takes the full ৳${parsedPool.toFixed(2)} jackpot!`}
                      </p>
                    )}
                  </div>

                  {/* Inline 2-Step PIN Prompt (Only appears if creator has 2-Step Security ON) */}
                  {needTwoStepPin && (
                    <div className={`rounded-xl p-2.5 border space-y-1.5 ${darkMode ? 'bg-violet-500/12 border-violet-400/35' : 'bg-violet-50 border-violet-200'}`}>
                      <label className={`text-[10.5px] font-black flex items-center gap-1.5 ${darkMode ? 'text-violet-200' : 'text-[#6D28D9]'}`}>
                        <ShieldCheck size={13} />
                        <span>{lang === 'bn' ? 'আপনার ২-স্টেপ সিকিউরিটি PIN দিন' : 'Enter your 2-Step Security PIN'}</span>
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={twoStepPin}
                        onChange={(e) => setTwoStepPin(e.target.value.replace(/\D/g, ''))}
                        placeholder={lang === 'bn' ? '৪ বা ৬ ডিজিটের পিন' : '4 or 6 digit PIN'}
                        className={`w-full h-10 px-3 rounded-xl border text-center tracking-[0.35em] text-[14px] font-mono font-black outline-none ${inputSurface}`}
                      />
                    </div>
                  )}

                  {/* Compact Optional Note with Icon */}
                  <div className="relative flex items-center">
                    <MessageSquare size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      maxLength={90}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder={lang === 'bn' ? 'ছোট মেসেজ লিখুন (ঐচ্ছিক)' : 'Short note / greeting (optional)'}
                      className={`w-full h-10 pl-9 pr-3 rounded-xl border text-[12px] font-semibold outline-none transition ${inputSurface}`}
                    />
                  </div>

                  {createError && (
                    <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${
                      darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}>
                      <AlertCircle size={13} className="shrink-0 mt-0.5" />
                      <span>{createError}</span>
                    </div>
                  )}

                  {/* Primary Next Button + Quick Instant Create Link */}
                  <div className="space-y-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleGoStep2}
                      style={{ background: brandGrad, boxShadow: '0 10px 22px -8px rgba(139,92,246,0.58)' }}
                      className="w-full h-11 rounded-full text-white text-[12.5px] font-black flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'পরবর্তী: পাসওয়ার্ড ও টাস্ক' : 'Next: Password & Tasks'}</span>
                      <ArrowRight size={14} strokeWidth={2.6} />
                    </button>

                    <button
                      type="button"
                      disabled={creating || (!isLuckyMode && perUserShare < 0.01) || (isLuckyMode && (parsedPool < 1 || parsedUsers < 2))}
                      onClick={() => handleCreateGiftSubmit(true)}
                      className={`w-full h-9 rounded-full text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 border transition active:scale-95 cursor-pointer disabled:opacity-45 ${
                        darkMode
                          ? 'bg-white/[0.04] border-white/[0.09] text-slate-200 hover:bg-white/[0.08]'
                          : 'bg-violet-50/70 border-violet-200/80 text-[#6D28D9] hover:bg-violet-100/70'
                      }`}
                    >
                      {creating ? <Loader2 size={13} className="animate-spin" /> : <Gift size={13} />}
                      <span>
                        {lang === 'bn'
                          ? `টাস্ক ছাড়াই এখনই তৈরি করুন (৳${effectivePool.toFixed(2)})`
                          : `Create Now Without Tasks (৳${effectivePool.toFixed(2)})`}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: COMPACT PASSWORD & CHANNEL TASKS */}
              {createStep === 2 && (
                <div className="space-y-3 animate-in fade-in duration-150">
                  {/* Password Toggle */}
                  <div className={`rounded-xl p-3 border space-y-2 ${darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Lock size={13.5} className="text-violet-500 shrink-0" />
                        <div>
                          <span className={`text-[12px] font-extrabold block leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                            {lang === 'bn' ? 'পাসওয়ার্ড লক (ঐচ্ছিক)' : 'Password Lock (Optional)'}
                          </span>
                          <span className={`text-[10px] font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                            {lang === 'bn' ? 'সঠিক পাসওয়ার্ড ছাড়া ক্লেইম হবে না' : 'Require a secret password to claim'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { playSound('tap'); setUsePassword((v) => !v); }}
                        className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                          usePassword ? 'bg-violet-600' : (darkMode ? 'bg-slate-700' : 'bg-slate-300')
                        }`}
                      >
                        <span className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${usePassword ? 'translate-x-4.5' : 'translate-x-0'}`} />
                      </button>
                    </div>

                    {usePassword && (
                      <div className="relative flex items-center">
                        <input
                          type={showCreatePw ? 'text' : 'password'}
                          maxLength={32}
                          value={createPassword}
                          onChange={(e) => setCreatePassword(e.target.value)}
                          placeholder={lang === 'bn' ? 'পাসওয়ার্ড দিন (২–৩২ অক্ষর)' : 'Secret password (2–32 chars)'}
                          className={`w-full h-9 pl-3 pr-9 rounded-lg border text-[12px] font-bold outline-none ${inputSurface}`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCreatePw((v) => !v)}
                          className="absolute right-2.5 text-slate-400 cursor-pointer"
                        >
                          {showCreatePw ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Channel Join Tasks (Max 3) */}
                  <div className={`rounded-xl p-3 border space-y-2.5 ${darkMode ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className={`text-[12px] font-extrabold block leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          {lang === 'bn' ? 'চ্যানেল টাস্ক (সর্বোচ্চ ৩টি)' : 'Channel Tasks (Max 3)'}
                        </span>
                        <span className={`text-[10px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          {lang === 'bn' ? '৳১/টাস্ক • ব্যালেন্স ৳২০০+ লাগবে' : '৳1/task · Requires ৳200+ bal'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!canAttachTasks || taskRows.length >= MAX_GIFT_TASKS}
                        onClick={handleAddTaskRow}
                        className={`h-7.5 px-3 rounded-full text-[10.5px] font-black flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 disabled:opacity-40 ${
                          darkMode ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35' : 'bg-violet-100 text-[#6D28D9]'
                        }`}
                      >
                        <Plus size={12} strokeWidth={2.8} />
                        <span>{lang === 'bn' ? 'যোগ করুন' : 'Add'}</span>
                      </button>
                    </div>

                    {!canAttachTasks ? (
                      <div className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold flex items-center gap-1.5 ${
                        darkMode ? 'bg-amber-500/12 border-amber-400/25 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}>
                        <AlertCircle size={12.5} className="shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? `টাস্ক দিতে একাউন্টে ৳${TASK_MIN_BALANCE_BDT}+ ব্যালেন্স লাগবে।`
                            : `Need ৳${TASK_MIN_BALANCE_BDT}+ balance to add tasks.`}
                        </span>
                      </div>
                    ) : taskRows.length > 0 && (
                      <>
                        <div className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold flex items-center justify-between gap-2 ${
                          darkMode ? 'bg-violet-500/10 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-[#5B21B6]'
                        }`}>
                          <span className="truncate">
                            {lang === 'bn' ? 'আগে @TrustPay_app কে Admin বানান' : 'Make @TrustPay_app Admin first'}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {taskRows.map((row, idx) => (
                            <div key={row.id} className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={row.input}
                                  onChange={(e) => handleTaskInputChange(row.id, e.target.value)}
                                  placeholder={`#${idx + 1} @channel`}
                                  className={`flex-1 min-w-0 h-8.5 px-2.5 rounded-lg border text-[11.5px] font-mono font-bold outline-none ${inputSurface}`}
                                />
                                <button
                                  type="button"
                                  disabled={!row.input.trim() || row.verifying}
                                  onClick={() => handleVerifyCreatorChannel(row.id)}
                                  className={`h-8.5 px-2.5 rounded-lg text-[10px] font-black flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer active:scale-95 ${
                                    row.verifiedChannel
                                      ? 'bg-emerald-500 text-white'
                                      : (darkMode ? 'bg-violet-500/25 text-violet-200' : 'bg-violet-600 text-white')
                                  } disabled:opacity-45`}
                                >
                                  {row.verifying ? <Loader2 size={11} className="animate-spin" /> : row.verifiedChannel ? <Check size={11} /> : <ShieldCheck size={11} />}
                                  <span>{row.verifiedChannel ? 'OK' : (lang === 'bn' ? 'চেক' : 'Verify')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTaskRow(row.id)}
                                  className="w-8 h-8.5 rounded-lg bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer active:scale-90"
                                >
                                  <Trash2 size={12.5} />
                                </button>
                              </div>
                              {row.verifiedChannel && (
                                <p className="text-[10px] font-bold text-emerald-500 px-0.5 truncate">
                                  ✓ {row.verifiedChannel.title} — Admin OK
                                </p>
                              )}
                              {row.error && (
                                <p className="text-[10px] font-bold text-rose-500 px-0.5 leading-snug">{row.error}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Compact Cost Summary */}
                  <div className={`rounded-xl px-3 py-2 border flex items-center justify-between text-[11.5px] ${
                    darkMode ? 'bg-[#121A30]/90 border-white/[0.08]' : 'bg-violet-50/50 border-violet-200/75'
                  }`}>
                    <span className={darkMode ? 'text-slate-400 font-semibold' : 'text-slate-500 font-semibold'}>
                      {lang === 'bn' ? 'মোট খরচ' : 'Total Cost'}
                      {taskFeeTotal > 0 ? ` (+৳${taskFeeTotal} fee)` : ''}
                    </span>
                    <span className={`font-mono font-black text-[13.5px] ${darkMode ? 'text-violet-300' : 'text-[#6D28D9]'}`}>
                      ৳{totalDeduct.toFixed(2)}
                    </span>
                  </div>

                  {/* Inline 2-Step PIN Prompt on Step 2 if needed */}
                  {needTwoStepPin && (
                    <div className={`rounded-xl p-2.5 border space-y-1.5 ${darkMode ? 'bg-violet-500/12 border-violet-400/35' : 'bg-violet-50 border-violet-200'}`}>
                      <label className={`text-[10.5px] font-black flex items-center gap-1.5 ${darkMode ? 'text-violet-200' : 'text-[#6D28D9]'}`}>
                        <ShieldCheck size={13} />
                        <span>{lang === 'bn' ? 'আপনার ২-স্টেপ সিকিউরিটি PIN দিন' : 'Enter your 2-Step Security PIN'}</span>
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={twoStepPin}
                        onChange={(e) => setTwoStepPin(e.target.value.replace(/\D/g, ''))}
                        placeholder={lang === 'bn' ? '৪ বা ৬ ডিজিটের পিন' : '4 or 6 digit PIN'}
                        className={`w-full h-10 px-3 rounded-xl border text-center tracking-[0.35em] text-[14px] font-mono font-black outline-none ${inputSurface}`}
                      />
                    </div>
                  )}

                  {createError && (
                    <div className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${
                      darkMode ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}>
                      <AlertCircle size={13} className="shrink-0 mt-0.5" />
                      <span>{createError}</span>
                    </div>
                  )}

                  {/* Step 2 Footer Buttons */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => { playSound('tap'); setCreateError(''); setCreateStep(1); }}
                      className={`h-11 px-4 rounded-full text-[12px] font-extrabold border flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 ${
                        darkMode ? 'bg-white/[0.05] border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <ArrowLeft size={13} />
                      <span>{lang === 'bn' ? 'পিছনে' : 'Back'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={creating}
                      onClick={() => handleCreateGiftSubmit(false)}
                      style={{ background: brandGrad, boxShadow: '0 10px 22px -8px rgba(139,92,246,0.58)' }}
                      className="flex-1 h-11 rounded-full text-white text-[12.5px] font-black flex items-center justify-center gap-1.5 transition active:scale-[0.98] disabled:opacity-55 cursor-pointer whitespace-nowrap"
                    >
                      {creating ? <Loader2 size={15} className="animate-spin" /> : <Gift size={14} />}
                      <span>{creating ? (lang === 'bn' ? 'তৈরি হচ্ছে...' : 'Creating...') : (lang === 'bn' ? `গিফট তৈরি (৳${totalDeduct.toFixed(2)})` : `Create Gift (৳${totalDeduct.toFixed(2)})`)}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: MY GIFTS (Zero-Flash Synchronous Skeleton)
         ===================================================================== */}
      {tab === 'mine' && (
        <div className="relative z-10 space-y-3">
          {(loadingMine || !mineLoadedOnce) ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`rounded-[22px] border p-3.5 space-y-2.5 ${cardSurface}`}>
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-28 rounded-full tp-skel" />
                    <div className="h-5 w-14 rounded-full tp-skel" />
                  </div>
                  <div className="h-1.5 w-full rounded-full tp-skel" />
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="h-8 rounded-full tp-skel" />
                    <div className="h-8 rounded-full tp-skel" />
                    <div className="h-8 rounded-full tp-skel" />
                  </div>
                </div>
              ))}
            </div>
          ) : myGifts.length === 0 ? (
            <div className={`rounded-[24px] border p-6 text-center space-y-2.5 animate-in fade-in duration-150 ${cardSurface}`}>
              <Gift size={28} className="mx-auto text-violet-400" />
              <p className={`text-[13.5px] font-black ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                {lang === 'bn' ? 'এখনো কোনো গিফট তৈরি করেননি' : 'No Gifts Created Yet'}
              </p>
              <button
                type="button"
                onClick={() => handleSwitchTab('create')}
                style={{ background: brandGrad }}
                className="px-5 h-9.5 rounded-full text-white text-[12px] font-black cursor-pointer active:scale-95 transition"
              >
                {lang === 'bn' ? '+ প্রথম গিফট তৈরি করুন' : '+ Create First Gift'}
              </button>
            </div>
          ) : (
            myGifts.map((g) => {
              const pct = Math.min(100, Math.round(((g.claimedCount || 0) / Math.max(1, g.maxUsers || 1)) * 100));
              const isConfirming = confirmCancelCode === g.code;
              const isConfirmingDelete = confirmDeleteCode === g.code;
              const canPermanentDelete = g.status === 'completed' || g.status === 'cancelled';
              return (
                <div key={g.code} className={`rounded-[22px] border p-3.5 space-y-2.5 animate-in fade-in duration-150 ${cardSurface}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[14px] font-black font-mono ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                          ৳{Number(g.totalPoolBdt).toFixed(2)}
                        </span>
                        <span className={`text-[10.5px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          {g.giftMode === 'lucky'
                            ? (lang === 'bn' ? `(১ লাকি উইনার / ${g.maxUsers} স্পট)` : `(1 Lucky Winner / ${g.maxUsers} spots)`)
                            : `(${g.maxUsers} × ৳${Number(g.perUserBdt).toFixed(2)})`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] font-mono font-bold text-violet-400">{g.code}</span>
                        {g.giftMode === 'lucky' && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${
                            g.jackpotWon
                              ? (darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-700')
                              : (darkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-50 text-amber-700')
                          }`}>
                            {g.jackpotWon
                              ? `🏆 ${g.winnerName || 'Won'}`
                              : (lang === 'bn' ? '🎲 লাকি মোড' : '🎲 Lucky')}
                          </span>
                        )}
                        {g.hasPassword && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${darkMode ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'}`}>
                            PW
                          </span>
                        )}
                        {g.tasks?.length > 0 && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${darkMode ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-50 text-violet-700'}`}>
                            {g.tasks.length} Task{g.tasks.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${
                        g.status === 'active'
                          ? (darkMode ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                          : g.status === 'cancelled'
                            ? (darkMode ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600')
                            : (darkMode ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-violet-50 border-violet-200 text-violet-700')
                      }`}>
                        {g.status}
                      </span>

                      {canPermanentDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            playSound('tap');
                            setConfirmDeleteCode(isConfirmingDelete ? '' : g.code);
                          }}
                          aria-label={lang === 'bn' ? 'স্থায়ীভাবে ডিলিট করুন' : 'Delete permanently'}
                          className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer active:scale-90 transition ${
                            isConfirmingDelete
                              ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
                              : (darkMode ? 'bg-rose-500/12 border-rose-500/25 text-rose-300 hover:bg-rose-500/20' : 'bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100')
                          }`}
                        >
                          <Trash2 size={12.5} />
                        </button>
                      )}
                    </div>
                  </div>

                  {canPermanentDelete && isConfirmingDelete && (
                    <div className={`p-2 rounded-xl border flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                      darkMode ? 'bg-rose-950/40 border-rose-500/35' : 'bg-rose-50 border-rose-200'
                    }`}>
                      <span className={`text-[10.5px] font-bold leading-tight ${darkMode ? 'text-rose-200' : 'text-rose-800'}`}>
                        {lang === 'bn'
                          ? 'স্থায়ীভাবে ডিলিট করবেন? আর ফিরিয়ে আনা যাবে না।'
                          : 'Delete permanently? Cannot be undone.'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => { playSound('tap'); setConfirmDeleteCode(''); }}
                          className={`px-2.5 h-7 rounded-full text-[10px] font-bold cursor-pointer ${
                            darkMode ? 'bg-white/10 text-slate-300' : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          {lang === 'bn' ? 'না' : 'No'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingCode === g.code}
                          onClick={() => handleDeleteMyGiftHistory(g.code)}
                          className="px-3 h-7 rounded-full bg-rose-600 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer active:scale-95 disabled:opacity-60"
                        >
                          {deletingCode === g.code ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                          <span>{lang === 'bn' ? 'ডিলিট' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between text-[10.5px] font-bold mb-1">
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
                      <div className={`grid gap-1.5 ${g.hasPassword ? 'grid-cols-4' : 'grid-cols-3'}`}>
                        <button
                          type="button"
                          onClick={() => markCopied(`my_${g.code}`, g.miniAppLink)}
                          className={`h-8 rounded-full text-[10.5px] font-extrabold flex items-center justify-center gap-1 border cursor-pointer active:scale-95 ${
                            copiedKey === `my_${g.code}`
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : (darkMode ? 'bg-white/[0.05] border-white/10 text-white' : 'bg-violet-50 border-violet-200 text-[#6D28D9]')
                          }`}
                        >
                          {copiedKey === `my_${g.code}` ? <Check size={11.5} /> : <Copy size={11.5} />}
                          <span>{copiedKey === `my_${g.code}` ? 'OK' : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareGiftTelegram(g)}
                          style={{ background: brandGrad, WebkitTapHighlightColor: 'transparent' }}
                          className="h-8 rounded-full text-[10.5px] font-black text-white flex items-center justify-center gap-1 cursor-pointer active:scale-95 touch-manipulation"
                        >
                          <Share2 size={11.5} />
                          <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                        </button>
                        {g.hasPassword && (
                          <button
                            type="button"
                            onClick={() => {
                              playSound('tap');
                              setRevealedPwCode((prev) => (prev === g.code ? '' : g.code));
                            }}
                            className={`h-8 rounded-full text-[10px] font-extrabold flex items-center justify-center gap-1 border cursor-pointer active:scale-95 ${
                              revealedPwCode === g.code
                                ? 'bg-amber-500 border-amber-400 text-white shadow-xs'
                                : (darkMode ? 'bg-amber-500/12 border-amber-400/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700')
                            }`}
                          >
                            <KeyRound size={11} />
                            <span>{lang === 'bn' ? 'পাস' : 'Pass'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => { playSound('tap'); setConfirmCancelCode(isConfirming ? '' : g.code); }}
                          className={`h-8 rounded-full text-[10.5px] font-extrabold flex items-center justify-center gap-1 border cursor-pointer active:scale-95 ${
                            darkMode ? 'bg-rose-500/12 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-600'
                          }`}
                        >
                          <XCircle size={11.5} />
                          <span>{lang === 'bn' ? 'রিফান্ড' : 'Refund'}</span>
                        </button>
                      </div>

                      {g.hasPassword && revealedPwCode === g.code && (
                        <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                          darkMode ? 'bg-amber-500/10 border-amber-400/30' : 'bg-amber-50/90 border-amber-200'
                        }`}>
                          <div className="min-w-0 flex items-center gap-2">
                            <KeyRound size={13} className="text-amber-500 shrink-0" />
                            <div className="min-w-0">
                              <span className={`text-[9.5px] font-extrabold uppercase tracking-wider block leading-none ${darkMode ? 'text-amber-300/80' : 'text-amber-700/80'}`}>
                                {lang === 'bn' ? 'গিফট পাসওয়ার্ড' : 'Gift Password'}
                              </span>
                              <span className={`text-[12.5px] font-black font-mono block mt-0.5 truncate ${darkMode ? 'text-white' : 'text-amber-950'}`}>
                                {g.creatorPassword
                                  ? g.creatorPassword
                                  : (lang === 'bn' ? 'আপডেটের আগে তৈরি গিফট' : 'Set before password viewer')}
                              </span>
                            </div>
                          </div>
                          {g.creatorPassword && (
                            <button
                              type="button"
                              onClick={() => markCopied(`pw_${g.code}`, g.creatorPassword)}
                              className={`h-7 px-2.5 rounded-full text-[10px] font-black flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 ${
                                copiedKey === `pw_${g.code}`
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-amber-500 text-white'
                              }`}
                            >
                              {copiedKey === `pw_${g.code}` ? <Check size={11} /> : <Copy size={11} />}
                              <span>{copiedKey === `pw_${g.code}` ? 'OK' : (lang === 'bn' ? 'কপি' : 'Copy')}</span>
                            </button>
                          )}
                        </div>
                      )}

                      {isConfirming && (
                        <div className={`p-2 rounded-xl border flex items-center justify-between gap-2 animate-in fade-in duration-150 ${
                          darkMode ? 'bg-rose-950/35 border-rose-500/35' : 'bg-rose-50 border-rose-200'
                        }`}>
                          <span className={`text-[10.5px] font-bold ${darkMode ? 'text-rose-200' : 'text-rose-800'}`}>
                            {lang === 'bn'
                              ? `৳${Number(g.remainingPoolBdt || 0).toFixed(2)} ফেরত নেবেন?`
                              : `Refund ৳${Number(g.remainingPoolBdt || 0).toFixed(2)}?`}
                          </span>
                          <button
                            type="button"
                            disabled={cancellingCode === g.code}
                            onClick={() => handleCancelMyGift(g.code)}
                            className="px-3 h-7 rounded-full bg-rose-600 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer active:scale-95"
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

      {/* =====================================================================
          2-OPTION SHARE PICKER + FULL-SCREEN CUSTOM CARD DESIGNER STUDIO
          Mounted conditionally so mode ALWAYS initializes synchronously to 'choose' (zero 1-frame Studio flash!)
         ===================================================================== */}
      {shareStudioGift && (
        <GiftShareStudio
          key={shareStudioGift.code}
          gift={shareStudioGift}
          darkMode={darkMode}
          lang={lang}
          sharing={Boolean(sharingCode)}
          onClose={() => setShareStudioGift(null)}
          onShareDefault={(g) => executeGiftShare(g, null)}
          onShareCustom={(g, customPayload) => executeGiftShare(g, customPayload)}
        />
      )}

      {/* =====================================================================
          DETAILS / HOW-TO-USE GUIDE POPUP MODAL
         ===================================================================== */}
      {showGuideModal && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          data-tp-no-roller="1"
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setShowGuideModal(false)}
          />
          <div className={`relative z-10 w-full max-w-sm rounded-[28px] border p-5 space-y-3.5 animate-in zoom-in-95 duration-200 ${
            darkMode
              ? 'bg-[#0E1528]/98 border-violet-400/25 text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]'
              : 'bg-white border-violet-200 text-[#1E1B4B] shadow-[0_24px_60px_rgba(109,40,217,0.22)]'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                  style={{ background: brandGrad }}
                >
                  <HelpCircle size={16} strokeWidth={2.4} />
                </span>
                <div>
                  <h3 className="text-[14.5px] font-black leading-tight">
                    {lang === 'bn' ? 'গিফট ব্যবহারের নিয়ম' : 'How TrustPay Gift Works'}
                  </h3>
                  <p className={`text-[10.5px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {lang === 'bn' ? 'সহজ ৪ ধাপে গাইড' : 'Quick 4-step guide'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { playSound('tap'); setShowGuideModal(false); }}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 ${
                  darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-2.5 text-[11.5px] leading-relaxed">
              {[
                {
                  num: '1',
                  title: lang === 'bn' ? 'গিফট তৈরি (Step 1)' : 'Create Gift (Step 1)',
                  desc: lang === 'bn'
                    ? 'মোট টাকা ও কতজন পাবে (১–১০০০) লিখুন—অ্যাপ নিজেই প্রতি ইউজারের ভাগ হিসাব করে শেয়ারযোগ্য লিংক বানাবে।'
                    : 'Enter total BDT and number of users (1–1000). Each user’s exact share is calculated automatically.'
                },
                {
                  num: '2',
                  title: lang === 'bn' ? 'পাসওয়ার্ড ও চ্যানেল টাস্ক (Step 2)' : 'Password & Tasks (Step 2)',
                  desc: lang === 'bn'
                    ? 'চাইলে পাসওয়ার্ড এবং সর্বোচ্চ ৩টি চ্যানেল জয়েন টাস্ক দিতে পারবেন। টাস্ক দিতে ব্যালেন্স ৳২০০+ লাগবে, প্রতি টাস্কে ৳১ ফি এবং @TrustPay_app বটকে চ্যানেলের Admin বানাতে হবে।'
                    : 'Optionally add a password and up to 3 channel join tasks (requires ৳200+ balance, ৳1/task fee, and @TrustPay_app must be Admin in each channel).'
                },
                {
                  num: '3',
                  title: lang === 'bn' ? 'ক্লেইম ও ইনস্ট্যান্ট পেমেন্ট' : 'Claim & Instant Credit',
                  desc: lang === 'bn'
                    ? 'লিংকে ক্লিক করে টাস্কের চ্যানেলে Join → Done দিয়ে ভেরিফাই করুন, পাসওয়ার্ড থাকলে দিন এবং Activate চাপলেই সাথে সাথে ব্যালেন্সে টাকা ও বট নোটিফিকেশন পাবেন।'
                    : 'Friends open your link, tap Join → Done on each task, enter password if set, and tap Activate to get instant BDT + Bot alert.'
                },
                {
                  num: '4',
                  title: lang === 'bn' ? 'অব্যবহৃত টাকা রিফান্ড' : 'Cancel & Auto Refund',
                  desc: lang === 'bn'
                    ? 'My Gifts ট্যাব থেকে অ্যাক্টিভ গিফট বাতিল করলে বাকি অব্যবহৃত টাকা (টাস্ক ফি বাদে) সাথে সাথেই আপনার ব্যালেন্সে ফেরত চলে আসবে।'
                    : 'Cancel any active gift anytime from My Gifts to instantly refund remaining unclaimed BDT (task fees are non-refundable).'
                }
              ].map((s) => (
                <div
                  key={s.num}
                  className={`p-2.5 rounded-2xl border flex items-start gap-2.5 ${
                    darkMode ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-violet-50/50 border-violet-100'
                  }`}
                >
                  <span
                    className="w-5.5 h-5.5 rounded-full text-[10.5px] font-black text-white flex items-center justify-center shrink-0 mt-0.5"
                    style={{ background: brandGrad }}
                  >
                    {s.num}
                  </span>
                  <div>
                    <p className="font-black text-[12px] leading-tight">{s.title}</p>
                    <p className={`text-[11px] font-medium mt-0.5 ${darkMode ? 'text-slate-300/90' : 'text-slate-600'}`}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => { playSound('tap'); setShowGuideModal(false); }}
              style={{ background: brandGrad }}
              className="w-full h-10 rounded-full text-white text-[12.5px] font-black cursor-pointer active:scale-95 transition"
            >
              {lang === 'bn' ? 'বুঝেছি!' : 'Got It!'}
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
