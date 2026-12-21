import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { Download, Trash2, Sparkles, ShieldAlert, X, Check, Loader2, Snowflake, Play, EyeOff } from 'lucide-react';
import {
  SANTA_PACK_TOTAL_MB,
  checkSantaPackStatus,
  downloadSantaPack,
  hydrateSantaBlobUrls,
  deleteSantaPackTemporary,
  deleteSantaPackPermanent,
  isSantaPermanentlyDeleted,
  isSantaLoadingEnabled,
  setSantaLoadingEnabled,
  isSantaActivityEnabled,
  setSantaActivityEnabled,
  hasDismissedSantaInvite,
  setDismissedSantaInvite,
  getClipNetworkUrl,
} from '../utils/santaPackManager';

const SantaCompanionContext = createContext(null);

export const useSantaCompanion = () => useContext(SantaCompanionContext);

const PRIMARY_TABS = new Set(['home', 'tasks', 'add-money', 'profile']);
const IDLE_MOODS = ['sit', 'sit', 'eat', 'exercise', 'sleep'];
export const SANTA_BOSS_ONLY_PREVIEW = true;
export const SANTA_BOSS_TG_ID = '8799135330';

export function isSantaPreviewAllowedForUser(user) {
  if (!SANTA_BOSS_ONLY_PREVIEW) return true;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h === 'localhost' || h === '127.0.0.1') return true;
    const tgUid = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
    if (tgUid && String(tgUid) === SANTA_BOSS_TG_ID) return true;
  }
  if (user?.id && String(user.id) === SANTA_BOSS_TG_ID) return true;
  return false;
}

const getGreetingLines = (userName, lang) => {
  const first = (userName || 'Friend').split(' ')[0];
  if (lang === 'bn') {
    return [
      `হ্যালো ${first}! 🎅 আমি তোমার TrustPay সান্তা!`,
      `${first}, ডিপোজিট বা বাই করতে নিচে ট্যাপ করো! 👇`,
      `আমাকে সুড়সুড়ি দিও না ${first}! হিহি 😂`,
      `খুব জোরে স্ক্রল করো না, পড়ে যাবো কিন্তু! 😵‍💫`,
      `ব্যায়াম করছি, ফিট থাকতে হবে তো! 💪🎅`,
      `কুকিটা দারুণ মজার ছিল! 🍪✨`,
    ];
  }
  return [
    `Hi ${first}! 🎅 I'm your TrustPay Santa!`,
    `${first}, tap below for instant crypto! 👇`,
    `Hehe, don't tickle me ${first}! 😂`,
    `Careful scrolling fast, I might tumble! 😵‍💫`,
    `Staying fit for Christmas! 💪🎅`,
    `Yum, best holiday cookie ever! 🍪✨`,
  ];
};

// ============================================================================
// PROVIDER — Manages Pack Download, Autonomous Mood Loop, Tab Jumps, & Fast Scroll Fall
// ============================================================================
export function SantaCompanionProvider({
  children,
  activeTab = 'home',
  user = null,
  lang = 'en',
  darkMode = false,
  onPermanentDeleteConfirmed,
}) {
  const previewAllowed = isSantaPreviewAllowedForUser(user);
  const [permanentlyDeleted, setPermanentlyDeleted] = useState(() => isSantaPermanentlyDeleted());
  const [santaLoadingOn, setSantaLoadingOn] = useState(() => isSantaLoadingEnabled());
  const [santaActivityOn, setSantaActivityOn] = useState(() => isSantaActivityEnabled());
  const [packDownloaded, setPackDownloaded] = useState(false);
  const [packChecking, setPackChecking] = useState(true);
  const [clipUrls, setClipUrls] = useState({});

  // Onboarding Invite + Download + Gift-Box Celebration states
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);
  const [downloadError, setDownloadError] = useState('');
  const [showGiftUnlock, setShowGiftUnlock] = useState(false);

  // Live Pet State Machine
  const [mood, setMood] = useState('sit'); // 'sit' | 'sleep' | 'eat' | 'exercise' | 'jump' | 'hi'
  const [speechText, setSpeechText] = useState('');
  const [fallState, setFallState] = useState('none'); // 'none' | 'dizzy' | 'flying_away' | 'gone'
  const [tabLandKey, setTabLandKey] = useState(0);

  const prevTabRef = useRef(activeTab);
  const lastScrollYRef = useRef(0);
  const lastScrollTsRef = useRef(0);
  const fallStateRef = useRef('none');
  const dizzyTimerRef = useRef(null);
  const speechTimerRef = useRef(null);

  const userName = user?.first_name || user?.username || (lang === 'bn' ? 'বন্ধু' : 'Friend');

  useEffect(() => {
    fallStateRef.current = fallState;
  }, [fallState]);

  const showBubble = useCallback((msg, durationMs = 3400) => {
    setSpeechText(msg);
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    speechTimerRef.current = setTimeout(() => setSpeechText(''), durationMs);
  }, []);

  // 1. Check Cache Storage on mount & auto-delta-sync if partially cached
  useEffect(() => {
    if (!previewAllowed || permanentlyDeleted) {
      setPackChecking(false);
      return;
    }
    let mounted = true;
    (async () => {
      const status = await checkSantaPackStatus();
      if (!mounted) return;
      if (status.isDownloaded) {
        const urls = await hydrateSantaBlobUrls();
        if (!mounted) return;
        setClipUrls(urls);
        setPackDownloaded(true);
        // If we just auto-refreshed after downloading Santa Pack -> greet immediately & show first fun activity quickly!
        try {
          if (sessionStorage.getItem('tp_santa_just_unlocked') === '1') {
            sessionStorage.removeItem('tp_santa_just_unlocked');
            setMood('hi');
            setTabLandKey((k) => k + 1);
            showBubble(
              lang === 'bn'
                ? `হাই ${(user?.first_name || 'বন্ধু').split(' ')[0]}! 🎅 আমি চলে এসেছি!`
                : `Hi ${(user?.first_name || 'Friend').split(' ')[0]}! 🎅 I'm here!`,
              3600
            );
            setTimeout(() => setMood('eat'), 3000);
          }
        } catch {}
      } else if (status.cachedCount > 0 && status.missingClips.length > 0) {
        // Smart Delta Auto-Sync: user already opted in earlier -> silently fetch ONLY newly added clips!
        try {
          const urls = await downloadSantaPack();
          if (!mounted) return;
          setClipUrls(urls);
          setPackDownloaded(true);
        } catch {}
      } else {
        setPackDownloaded(false);
        if (!hasDismissedSantaInvite()) {
          // Wait until #splash-loader is actually gone before popping up the friendly Santa Hi card!
          const waitForSplash = () => {
            if (!mounted || isSantaPermanentlyDeleted()) return;
            const sp = document.getElementById('splash-loader');
            if (sp && sp.dataset.closing !== '1') {
              setTimeout(waitForSplash, 450);
              return;
            }
            setTimeout(() => {
              if (mounted && !isSantaPermanentlyDeleted()) setShowInviteModal(true);
            }, 600);
          };
          setTimeout(waitForSplash, 900);
        }
      }
      setPackChecking(false);
    })();
    return () => { mounted = false; };
  }, [previewAllowed, permanentlyDeleted]);

  // Mini Santa ALWAYS perches on the Deposit/Hero buttons by default (basic Sit + Tab Jump);
  // downloading the full 1.27 MB pack unlocks Eat, Sleep, Exercise, Gift Box & Scroll Fall!
  const isCompanionVisible =
    previewAllowed &&
    !permanentlyDeleted &&
    santaActivityOn &&
    PRIMARY_TABS.has(activeTab) &&
    fallState === 'none';

  // 2. Autonomous Living Mood Cycle (cycles every 6s once pack is downloaded so activities feel lively!)
  useEffect(() => {
    if (!isCompanionVisible || !packDownloaded) return;
    const intervalMs = 6200;
    const id = setInterval(() => {
      setMood((prev) => {
        if (prev === 'jump' || prev === 'hi') return 'sit';
        const candidates = IDLE_MOODS.filter((m) => m !== prev);
        return candidates[Math.floor(Math.random() * candidates.length)] || 'sit';
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [isCompanionVisible, packDownloaded]);

  // 3. Tab-Switch Jump Animation across the 4 Main Bottom Navigation Pages!
  useEffect(() => {
    const prev = prevTabRef.current;
    prevTabRef.current = activeTab;
    if (prev === activeTab) return;
    if (previewAllowed && !permanentlyDeleted && santaActivityOn && fallState === 'none' && PRIMARY_TABS.has(activeTab)) {
      setMood('jump');
      setTabLandKey((k) => k + 1);
      const t = setTimeout(() => {
        setMood((curr) => (curr === 'jump' ? 'sit' : curr));
      }, 2600);
      return () => clearTimeout(t);
    }
  }, [activeTab, previewAllowed, permanentlyDeleted, santaActivityOn, fallState]);

  // 4. Hard Fast Scroll Detection (BOTH scroll & mobile touch flick!) -> Fall to Bottom with Dizzy Stars -> Relentless Scroll = Fly Away!
  const triggerScrollFall = useCallback(() => {
    if (!previewAllowed || permanentlyDeleted || !santaActivityOn) return;
    if (fallStateRef.current === 'none') {
      setFallState('dizzy');
      showBubble(lang === 'bn' ? 'উফ্! মাথা ঘুরছে 😵‍💫' : 'Whoa! Too fast! 😵‍💫', 6000);
      if (dizzyTimerRef.current) clearTimeout(dizzyTimerRef.current);
      dizzyTimerRef.current = setTimeout(() => {
        setFallState((cur) => {
          if (cur === 'dizzy') {
            setMood('jump');
            setTabLandKey((k) => k + 1);
            setTimeout(() => setMood('sit'), 2200);
            return 'none';
          }
          return cur;
        });
      }, 6500);
    } else if (fallStateRef.current === 'dizzy') {
      if (dizzyTimerRef.current) clearTimeout(dizzyTimerRef.current);
      setFallState('flying_away');
      showBubble(lang === 'bn' ? 'বাই বাই! উড়ে গেলাম 💨' : 'Weee! Bye bye! 💨', 1300);
      setTimeout(() => {
        setFallState('gone');
      }, 980);
    }
  }, [previewAllowed, permanentlyDeleted, santaActivityOn, lang, showBubble]);

  useEffect(() => {
    if (!previewAllowed || permanentlyDeleted || !santaActivityOn) return;
    let dizzyGraceUntil = 0;
    let touchStartY = 0;
    let touchStartTs = 0;

    const handleScroll = () => {
      if (!PRIMARY_TABS.has(activeTab)) return;
      if (fallStateRef.current === 'gone' || fallStateRef.current === 'flying_away') return;
      const now = performance.now();
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const dt = Math.max(16, now - lastScrollTsRef.current);
      const dy = Math.abs(y - lastScrollYRef.current);
      lastScrollYRef.current = y;
      lastScrollTsRef.current = now;

      const velocity = (dy / dt) * 1000;
      if (fallStateRef.current === 'none' && velocity > 950 && dy > 28) {
        dizzyGraceUntil = now + 700;
        triggerScrollFall();
      } else if (fallStateRef.current === 'dizzy' && now > dizzyGraceUntil && velocity > 850 && dy > 25) {
        triggerScrollFall();
      }
    };

    const handleTouchStart = (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      touchStartY = t.clientY;
      touchStartTs = performance.now();
    };

    const handleTouchEnd = (e) => {
      if (!PRIMARY_TABS.has(activeTab)) return;
      if (fallStateRef.current === 'gone' || fallStateRef.current === 'flying_away') return;
      const t = e.changedTouches && e.changedTouches[0];
      if (!t || !touchStartTs) return;
      const dt = Math.max(16, performance.now() - touchStartTs);
      const dy = Math.abs(t.clientY - touchStartY);
      const velocity = (dy / dt) * 1000;
      const now = performance.now();
      if (fallStateRef.current === 'none' && velocity > 1150 && dy > 70) {
        dizzyGraceUntil = now + 700;
        triggerScrollFall();
      } else if (fallStateRef.current === 'dizzy' && now > dizzyGraceUntil && velocity > 1050 && dy > 65) {
        triggerScrollFall();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [activeTab, previewAllowed, permanentlyDeleted, santaActivityOn, triggerScrollFall]);

  // 5. Actions: Download, Temporary Delete, Permanent Delete, Toggle Controls
  const startDownloadPack = useCallback(async () => {
    if (isDownloading) return;
    setDownloadError('');
    setIsDownloading(true);
    setDownloadPct(5);
    try {
      const urls = await downloadSantaPack((pct) => setDownloadPct(pct));
      setClipUrls(urls);
      setPackDownloaded(true);
      setSantaActivityOn(true);
      setIsDownloading(false);
      setShowInviteModal(false);
      // Play joyful Gift Box pop-open celebration, then seamless instant auto-refresh (skipping 8s splash!) so all activities start immediately!
      setShowGiftUnlock(true);
      setTimeout(() => {
        try {
          sessionStorage.setItem('tp_skip_splash_once', '1');
          sessionStorage.setItem('tp_santa_just_unlocked', '1');
        } catch {}
        window.location.reload();
      }, 2900);
    } catch (e) {
      setIsDownloading(false);
      setDownloadError(lang === 'bn' ? 'ডাউনলোড ব্যর্থ হয়েছে, আবার চেষ্টা করুন।' : 'Download failed, please try again.');
    }
  }, [isDownloading, lang, userName, showBubble]);

  const dismissInvite = useCallback(() => {
    setShowInviteModal(false);
    setDismissedSantaInvite(true);
  }, []);

  const toggleSantaLoading = useCallback(() => {
    setSantaLoadingOn((prev) => {
      const next = !prev;
      setSantaLoadingEnabled(next);
      return next;
    });
  }, []);

  const toggleSantaActivity = useCallback(() => {
    setSantaActivityOn((prev) => {
      const next = !prev;
      setSantaActivityEnabled(next);
      if (next && fallStateRef.current === 'gone') setFallState('none');
      return next;
    });
  }, []);

  const handleTemporaryDelete = useCallback(async () => {
    await deleteSantaPackTemporary();
    setPackDownloaded(false);
    setClipUrls({});
    setFallState('none');
  }, []);

  const handlePermanentDelete = useCallback(async () => {
    await deleteSantaPackPermanent();
    setPermanentlyDeleted(true);
    setPackDownloaded(false);
    setSantaLoadingOn(false);
    setSantaActivityOn(false);
    setShowInviteModal(false);
    setClipUrls({});
    if (typeof onPermanentDeleteConfirmed === 'function') {
      onPermanentDeleteConfirmed();
    }
  }, [onPermanentDeleteConfirmed]);

  const tapSantaPet = useCallback(() => {
    if (!packDownloaded) {
      setShowInviteModal(true);
      return;
    }
    const lines = getGreetingLines(userName, lang);
    const line = lines[Math.floor(Math.random() * lines.length)];
    showBubble(line, 3400);
    setMood((prev) => (prev === 'sleep' ? 'hi' : prev === 'sit' ? 'exercise' : 'sit'));
  }, [packDownloaded, userName, lang, showBubble]);

  const value = {
    previewAllowed,
    permanentlyDeleted,
    santaLoadingOn,
    santaActivityOn,
    packDownloaded,
    packChecking,
    clipUrls,
    mood,
    setMood,
    speechText,
    fallState,
    setFallState,
    tabLandKey,
    activeTab,
    isCompanionVisible,
    showInviteModal,
    setShowInviteModal,
    isDownloading,
    downloadPct,
    downloadError,
    showGiftUnlock,
    startDownloadPack,
    dismissInvite,
    toggleSantaLoading,
    toggleSantaActivity,
    handleTemporaryDelete,
    handlePermanentDelete,
    tapSantaPet,
    triggerScrollFall,
    userName,
    lang,
    darkMode,
  };

  return (
    <SantaCompanionContext.Provider value={value}>
      <style>{`
        @keyframes tpSantaZzz {
          0% { transform: translate(0, 0) scale(0.7); opacity: 0; }
          25% { opacity: 0.95; }
          100% { transform: translate(16px, -28px) scale(1.18); opacity: 0; }
        }
        @keyframes tpSantaLandHop {
          0% { transform: translate3d(0, -34px, 0) scale(0.84, 1.16); opacity: 0.25; }
          58% { transform: translate3d(0, 4px, 0) scale(1.08, 0.92); opacity: 1; }
          100% { transform: translate3d(0, 0, 0) scale(1, 1); opacity: 1; }
        }
        @keyframes tpSantaFallIn {
          0% { transform: translate3d(0, -42vh, 0) rotate(-14deg) scale(0.88); opacity: 0.9; }
          72% { transform: translate3d(0, 6px, 0) rotate(3deg) scale(1.04, 0.95); opacity: 1; }
          100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1, 1); opacity: 1; }
        }
        @keyframes tpSantaFlyOff {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          100% { transform: translate3d(95vw, -75vh, 0) rotate(540deg) scale(0.45); opacity: 0; }
        }
        @keyframes tpBubblePop {
          0% { transform: translateY(6px) scale(0.85); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
      `}</style>
      {children}
      <SantaOnboardingModal />
      <SantaGiftUnlockOverlay />
      <SantaFallOverlay />
      <SantaLocalhostControlBar />
    </SantaCompanionContext.Provider>
  );
}

// ============================================================================
// DOM-LOCKED BUTTON PERCH — 0ms Scroll Lag + IntersectionObserver Auto-Pause!
// ============================================================================
export function SantaButtonPerch({ tab = 'home', align = 'right', offsetBottom = -16, size = 88 }) {
  const ctx = useSantaCompanion();
  const perchRef = useRef(null);
  const videoRef = useRef(null);
  const [inView, setInView] = useState(true);

  const shouldShow = Boolean(
    ctx &&
    ctx.isCompanionVisible &&
    ctx.activeTab === tab
  );

  // IntersectionObserver: 0% CPU/GPU when scrolled out of sight!
  useEffect(() => {
    const el = perchRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries[0]?.isIntersecting ?? true;
        setInView(vis);
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [shouldShow]);

  const activeClipUrl = ctx ? (ctx.clipUrls[ctx.mood] || getClipNetworkUrl(ctx.mood)) : '';
  const fallbackNetUrl = ctx ? getClipNetworkUrl(ctx.mood) : '';

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !shouldShow) return;
    if (!inView) {
      try { v.pause(); } catch {}
      return;
    }
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.play().catch(() => {});
  }, [inView, shouldShow, activeClipUrl]);

  if (!shouldShow) return null;

  const isJump = ctx.mood === 'jump';
  const posClass =
    align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : align === 'left'
        ? 'left-2'
        : 'right-1.5';

  return (
    <div
      ref={perchRef}
      key={`perch-${tab}-${ctx.tabLandKey}`}
      className={`absolute ${posClass} z-30 pointer-events-none select-none`}
      style={{
        bottom: `calc(100% + ${offsetBottom}px)`,
        width: `${isJump ? Math.round(size * 0.92) : size}px`,
        height: `${isJump ? Math.round(size * 1.32) : size}px`,
        animation: 'tpSantaLandHop 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        willChange: 'transform',
      }}
    >
      {/* Live 60 FPS Speech Bubble */}
      {ctx.speechText && (
        <div
          className={`absolute -top-9 right-0 max-w-[185px] px-2.5 py-1 rounded-2xl rounded-br-sm text-[10.5px] font-bold leading-snug shadow-lg border whitespace-nowrap ${
            ctx.darkMode
              ? 'bg-[#0F172A]/95 border-violet-400/40 text-white'
              : 'bg-white/95 border-violet-200 text-slate-800'
          }`}
          style={{ animation: 'tpBubblePop 0.22s ease-out forwards' }}
        >
          {ctx.speechText}
        </div>
      )}

      {/* Live 60 FPS Floating Zzz while sleeping */}
      {ctx.mood === 'sleep' && (
        <div className="pointer-events-none absolute -top-2 right-2 flex flex-col">
          <span
            className="text-[11px] font-black text-violet-500 dark:text-violet-300"
            style={{ animation: 'tpSantaZzz 2.1s ease-out infinite' }}
          >
            Z
          </span>
          <span
            className="text-[9px] font-black text-fuchsia-500 dark:text-fuchsia-300 -mt-1 ml-2"
            style={{ animation: 'tpSantaZzz 2.1s ease-out 0.7s infinite' }}
          >
            z
          </span>
        </div>
      )}

      {/* Small interactive hitbox ONLY on Santa's body — never blocks clicks on the Deposit button! */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          ctx.tapSantaPet();
        }}
        aria-label="Interact with Mini Santa"
        className="pointer-events-auto w-full h-full bg-transparent border-0 p-0 cursor-pointer active:scale-95 transition-transform"
      >
        <video
          ref={videoRef}
          key={`${ctx.mood}-${activeClipUrl}`}
          src={activeClipUrl}
          autoPlay
          loop
          muted
          playsInline
          webkit-playsinline="true"
          preload="auto"
          onError={(e) => {
            if (e.currentTarget && e.currentTarget.src !== fallbackNetUrl && fallbackNetUrl) {
              e.currentTarget.src = fallbackNetUrl;
              e.currentTarget.load();
              e.currentTarget.play().catch(() => {});
            }
          }}
          className="w-full h-full object-contain block"
          style={{ transform: 'translateZ(0)' }}
        />
      </button>
    </div>
  );
}

// ============================================================================
// ONBOARDING INVITE POPUP — Santa Waving "Hi!" + Download / Cancel Card
// ============================================================================
function SantaOnboardingModal() {
  const ctx = useSantaCompanion();
  if (!ctx || !ctx.previewAllowed || !ctx.showInviteModal || ctx.permanentlyDeleted) return null;

  const first = ctx.userName.split(' ')[0];
  const hiUrl = getClipNetworkUrl(ctx.isDownloading ? 'giftbox' : 'hi');

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-5 bg-slate-950/65 backdrop-blur-sm">
      <div className="relative w-full max-w-[330px] pt-14">
        {/* Floating Mini Santa Waving Hi (or shaking Gift Box while downloading!) */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-[132px] h-[132px] z-20 pointer-events-none">
          <video
            key={ctx.isDownloading ? 'dl-box' : 'dl-hi'}
            src={hiUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-contain drop-shadow-[0_12px_22px_rgba(124,58,237,0.35)]"
          />
        </div>

        <div
          className={`relative rounded-[28px] pt-16 pb-5 px-5 border shadow-2xl text-center ${
            ctx.darkMode
              ? 'bg-[#0F172A] border-violet-500/30 text-white'
              : 'bg-white border-violet-100 text-slate-900'
          }`}
        >
          {!ctx.isDownloading && (
            <button
              type="button"
              onClick={ctx.dismissInvite}
              className={`absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                ctx.darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <X size={15} />
            </button>
          )}

          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-violet-500/15 text-violet-600 dark:text-fuchsia-300 border border-violet-500/25">
            <Sparkles size={11} />
            {ctx.lang === 'bn' ? 'রেকমেন্ডেড • ক্রিসমাস স্পেশাল' : 'Recommended • Festive Pack'}
          </span>

          <h3 className="text-[18px] font-black mt-2 leading-tight">
            {ctx.lang === 'bn' ? `হ্যালো ${first}! 🎅` : `Hi ${first}! 🎅`}
          </h3>
          <p className={`text-[12px] font-medium mt-1.5 leading-relaxed ${ctx.darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
            {ctx.isDownloading
              ? (ctx.lang === 'bn'
                  ? 'গিফট বক্স খোলা হচ্ছে... সান্তা এক্ষুনি আসছে!'
                  : 'Opening Santa’s gift box... almost ready!')
              : (ctx.lang === 'bn'
                  ? `ছোট্ট সান্তা প্যাক (${SANTA_PACK_TOTAL_MB} MB) ডাউনলোড করলে সান্তা আপনার বাটনে বসে খেলবে, ঘুমাবে, লাফাবে — আর একবার ডাউনলোড হলে পরে আর এমবি কাটবে না!`
                  : `Download Mini Santa Pack (${SANTA_PACK_TOTAL_MB} MB) — Santa will chill, snack, exercise & jump across your buttons with zero extra data after caching!`)}
          </p>

          {ctx.downloadError && (
            <p className="text-[11px] font-bold text-rose-500 mt-2">{ctx.downloadError}</p>
          )}

          {ctx.isDownloading ? (
            <div className="mt-4 space-y-2">
              <div className={`w-full h-3 rounded-full overflow-hidden ${ctx.darkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${ctx.downloadPct}%`,
                    background: 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%)',
                  }}
                />
              </div>
              <p className="text-[11.5px] font-extrabold text-violet-600 dark:text-fuchsia-300">
                {ctx.downloadPct}% {ctx.lang === 'bn' ? 'ডাউনলোড সম্পন্ন...' : 'Downloading...'}
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={ctx.startDownloadPack}
                style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                className="w-full h-[46px] rounded-2xl text-white font-black text-[13px] shadow-lg shadow-violet-500/30 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Download size={16} />
                <span>
                  {ctx.lang === 'bn'
                    ? `ডাউনলোড করুন (${SANTA_PACK_TOTAL_MB} MB)`
                    : `Download Pack (${SANTA_PACK_TOTAL_MB} MB)`}
                </span>
              </button>
              <button
                type="button"
                onClick={ctx.dismissInvite}
                className={`w-full h-[40px] rounded-2xl font-bold text-[12px] cursor-pointer active:scale-[0.98] transition-all ${
                  ctx.darkMode
                    ? 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {ctx.lang === 'bn' ? 'পরে করব (Cancel)' : 'Maybe Later'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// GIFT BOX POP-OPEN CELEBRATION OVERLAY (Right when Download hits 100%!)
// ============================================================================
function SantaGiftUnlockOverlay() {
  const ctx = useSantaCompanion();
  if (!ctx || !ctx.showGiftUnlock) return null;
  const url = ctx.clipUrls.giftbox || getClipNetworkUrl('giftbox');

  return (
    <div className="fixed inset-0 z-[9995] pointer-events-none flex flex-col items-center justify-center bg-slate-950/35 backdrop-blur-[2px]">
      <div className="w-[220px] h-[220px]">
        <video
          src={url}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-contain drop-shadow-[0_14px_30px_rgba(217,70,239,0.45)]"
        />
      </div>
      <div className="px-4 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-violet-300/60 shadow-xl text-[13px] font-black text-violet-700 dark:text-fuchsia-300 -mt-2">
        {ctx.lang === 'bn'
          ? `🎉 হ্যালো ${ctx.userName.split(' ')[0]}! সান্তা আনলক হয়েছে!`
          : `🎉 Hi ${ctx.userName.split(' ')[0]}! Mini Santa Unlocked!`}
      </div>
    </div>
  );
}

// ============================================================================
// HARD FAST SCROLL FALL OVERLAY — Tumbles to Bottom with Spinning Golden Stars!
// ============================================================================
function SantaFallOverlay() {
  const ctx = useSantaCompanion();
  const fallVidRef = useRef(null);
  const isVisible = Boolean(ctx && (ctx.fallState === 'dizzy' || ctx.fallState === 'flying_away'));
  const fallUrl = ctx ? (ctx.clipUrls.fall || getClipNetworkUrl('fall')) : '';
  const fallbackNetUrl = getClipNetworkUrl('fall');

  useEffect(() => {
    const v = fallVidRef.current;
    if (!v || !isVisible) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    try {
      // Jump straight to the comic plop + spinning golden stars impact at 0.55s!
      v.currentTime = 0.55;
    } catch {}
    v.play().catch(() => {
      if (v.src !== fallbackNetUrl) {
        v.src = fallbackNetUrl;
        v.load();
        v.play().catch(() => {});
      }
    });
  }, [isVisible, fallUrl, fallbackNetUrl]);

  if (!isVisible) return null;
  const isFlying = ctx.fallState === 'flying_away';

  return (
    <div
      className="fixed bottom-[86px] left-1/2 -translate-x-1/2 z-[9980] pointer-events-none flex flex-col items-center"
      style={{
        animation: isFlying
          ? 'tpSantaFlyOff 0.92s cubic-bezier(0.32, 0, 0.67, 0) forwards'
          : 'tpSantaFallIn 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        willChange: 'transform',
      }}
    >
      {ctx.speechText && (
        <div
          className={`mb-0.5 px-3 py-1 rounded-full text-[11px] font-black shadow-lg border ${
            ctx.darkMode
              ? 'bg-slate-900/95 border-amber-400/45 text-amber-300'
              : 'bg-white/95 border-amber-300 text-amber-700'
          }`}
        >
          {ctx.speechText}
        </div>
      )}
      <div className="w-[164px] h-[164px]">
        <video
          ref={fallVidRef}
          src={fallUrl}
          autoPlay
          muted
          playsInline
          webkit-playsinline="true"
          preload="auto"
          onError={(e) => {
            if (e.currentTarget && e.currentTarget.src !== fallbackNetUrl) {
              e.currentTarget.src = fallbackNetUrl;
              e.currentTarget.load();
              e.currentTarget.play().catch(() => {});
            }
          }}
          className="w-full h-full object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.38)]"
          style={{ transform: 'translateZ(0)' }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// SANTA SETTINGS CARD (Replaces Standalone Snowfall Card in Profile!)
// ============================================================================
export function SantaSettingsCard({
  snowfallEnabled,
  onToggleSnowfall,
  twoStepEnabled = false,
  onRequestTwoStepPin,
  darkMode = false,
  lang = 'en',
}) {
  const ctx = useSantaCompanion();
  const [expanded, setExpanded] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [showPermConfirm, setShowPermConfirm] = useState(false);

  if (!ctx || !ctx.previewAllowed || ctx.permanentlyDeleted) return null;

  const triggerPermanentConfirm = () => {
    setShowPermConfirm(false);
    setShowDeleteSheet(false);
    if (twoStepEnabled && typeof onRequestTwoStepPin === 'function') {
      onRequestTwoStepPin(() => {
        ctx.handlePermanentDelete();
      });
    } else {
      ctx.handlePermanentDelete();
    }
  };

  return (
    <>
      <div className="rounded-2xl transition-all">
        {/* Main Row Header */}
        <div
          onClick={() => setExpanded((e) => !e)}
          className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border text-[18px] ${
                darkMode
                  ? 'bg-rose-500/15 border-rose-400/30'
                  : 'bg-rose-50 border-rose-200/80'
              }`}
            >
              🎅
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-nowrap">
                <span className="font-extrabold text-slate-900 dark:text-white text-[12.5px] leading-tight truncate">
                  {lang === 'bn' ? 'সান্তা সেটিংস' : 'Santa Settings'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black border bg-violet-500/12 text-violet-600 dark:text-fuchsia-300 border-violet-500/25 shrink-0">
                  {ctx.packDownloaded
                    ? (lang === 'bn' ? 'ডাউনলোডেড' : 'ACTIVE')
                    : (lang === 'bn' ? 'প্যাক রেডি' : 'READY')}
                </span>
              </div>
              <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium block truncate mt-0.5">
                {lang === 'bn'
                  ? 'স্নোফল, সান্তা লোডিং ও মিনি সান্তা কন্ট্রোল করুন'
                  : 'Snowfall, Santa loading & Mini Santa pack'}
              </span>
            </div>
          </div>
          <span
            className={`text-[11px] font-black px-2.5 py-1 rounded-full transition-colors ${
              darkMode ? 'bg-white/[0.07] text-violet-300' : 'bg-violet-50 text-violet-600'
            }`}
          >
            {expanded ? (lang === 'bn' ? 'বন্ধ' : 'Hide') : (lang === 'bn' ? 'খুলুন' : 'Open')}
          </span>
        </div>

        {/* Expanded Controls */}
        {expanded && (
          <div
            className={`mx-2 mb-2 p-3 rounded-2xl border space-y-2.5 ${
              darkMode
                ? 'bg-[#0B1120]/90 border-white/[0.08]'
                : 'bg-slate-50/90 border-violet-100'
            }`}
          >
            {/* 1. Snowfall Effect Toggle */}
            <ToggleRow
              icon={<Snowflake size={14} />}
              label={lang === 'bn' ? 'স্নোফল ইফেক্ট' : 'Snowfall Effect'}
              sub={lang === 'bn' ? 'উইন্টার স্নো অ্যানিমেশন' : 'Winter snow particles'}
              checked={snowfallEnabled}
              onToggle={onToggleSnowfall}
              darkMode={darkMode}
            />

            {/* 2. Santa Loading Screen Toggle */}
            <ToggleRow
              icon={<Play size={14} />}
              label={lang === 'bn' ? 'সান্তা লোডিং স্ক্রিন' : 'Santa Loading Screen'}
              sub={lang === 'bn' ? 'অফ করলে নরমাল TrustPay লোডিং দেখাবে' : 'Off restores classic TrustPay loader'}
              checked={ctx.santaLoadingOn}
              onToggle={ctx.toggleSantaLoading}
              darkMode={darkMode}
            />

            {/* 3. Mini Santa Activity Toggle */}
            <ToggleRow
              icon={<Sparkles size={14} />}
              label={lang === 'bn' ? 'সান্তা অ্যাক্টিভিটি (মিনি সান্তা)' : 'Santa Activity (Mini Santa)'}
              sub={lang === 'bn' ? 'বাটনে বসা, খাওয়া, ঘুম ও লাফানো' : 'Button sitting, snacking, nap & jumps'}
              checked={ctx.santaActivityOn}
              onToggle={ctx.toggleSantaActivity}
              darkMode={darkMode}
            />

            {/* 4. Real-Time Santa Pack Download / Delete Action */}
            <div className="pt-1.5 border-t border-slate-200/70 dark:border-white/[0.08]">
              {!ctx.packDownloaded ? (
                <button
                  type="button"
                  disabled={ctx.isDownloading}
                  onClick={ctx.startDownloadPack}
                  style={{ background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' }}
                  className="w-full h-[40px] rounded-xl text-white font-black text-[12px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-60"
                >
                  {ctx.isDownloading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{ctx.downloadPct}% {lang === 'bn' ? 'ডাউনলোড হচ্ছে...' : 'Downloading...'}</span>
                    </>
                  ) : (
                    <>
                      <Download size={14} />
                      <span>
                        {lang === 'bn'
                          ? `সান্তা প্যাক ডাউনলোড করুন (${SANTA_PACK_TOTAL_MB} MB)`
                          : `Download Santa Pack (${SANTA_PACK_TOTAL_MB} MB)`}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDeleteSheet(true)}
                  className={`w-full h-[40px] rounded-xl font-black text-[12px] flex items-center justify-center gap-2 border cursor-pointer active:scale-[0.98] ${
                    darkMode
                      ? 'bg-rose-500/12 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                      : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                  }`}
                >
                  <Trash2 size={14} />
                  <span>{lang === 'bn' ? 'সান্তা প্যাক ডিলিট করুন' : 'Delete Santa Pack'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Delete Option Sheet: Temporary vs Permanent */}
      {showDeleteSheet && (
        <div className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div
            className={`w-full max-w-[340px] rounded-[26px] p-5 border shadow-2xl ${
              darkMode ? 'bg-[#0F172A] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-black text-[15px]">
                {lang === 'bn' ? 'সান্তা প্যাক ডিলিট অপশন' : 'Delete Santa Pack'}
              </h4>
              <button
                type="button"
                onClick={() => setShowDeleteSheet(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <p className={`text-[11.5px] mb-4 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn'
                ? 'আপনি কীভাবে সান্তা প্যাকটি মুছতে চান?'
                : 'Choose how you would like to remove Santa:'}
            </p>

            <div className="space-y-2.5">
              {/* 1. Temporary Delete */}
              <button
                type="button"
                onClick={async () => {
                  await ctx.handleTemporaryDelete();
                  setShowDeleteSheet(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-left cursor-pointer active:scale-[0.98] transition-all ${
                  darkMode
                    ? 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2 font-black text-[13px]">
                  <Trash2 size={15} className="text-amber-500" />
                  <span>{lang === 'bn' ? '১. অস্থায়ীভাবে ডিলিট (Temporary)' : '1. Temporary Delete'}</span>
                </div>
                <p className={`text-[11px] mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn'
                    ? 'এখন প্যাকটি মুছে যাবে — পরে ইচ্ছা হলে সান্তা সেটিংস থেকে আবার ডাউনলোড করতে পারবেন।'
                    : 'Clears cached clips now — you can re-download anytime later.'}
                </p>
              </button>

              {/* 2. Permanent Delete */}
              <button
                type="button"
                onClick={() => setShowPermConfirm(true)}
                className={`w-full p-3.5 rounded-2xl border text-left cursor-pointer active:scale-[0.98] transition-all ${
                  darkMode
                    ? 'bg-rose-500/10 border-rose-500/30 hover:bg-rose-500/15'
                    : 'bg-rose-50 border-rose-200 hover:bg-rose-100/70'
                }`}
              >
                <div className="flex items-center gap-2 font-black text-[13px] text-rose-600 dark:text-rose-400">
                  <EyeOff size={15} />
                  <span>{lang === 'bn' ? '২. স্থায়ীভাবে ডিলিট (Permanent)' : '2. Permanent Delete'}</span>
                </div>
                <p className={`text-[11px] mt-1 ${darkMode ? 'text-rose-200/75' : 'text-rose-700/80'}`}>
                  {lang === 'bn'
                    ? 'আপনার আইডি থেকে সান্তা লোডিং, মিনি সান্তা ও সান্তা সেটিংস চিরতরে মুছে যাবে।'
                    : 'Permanently removes Santa loading, Mini Santa & Santa Settings from your account.'}
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Second Confirmation Warning Modal */}
      {showPermConfirm && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div
            className={`w-full max-w-[340px] rounded-[26px] p-5 border shadow-2xl text-center ${
              darkMode ? 'bg-[#0F172A] border-rose-500/35 text-white' : 'bg-white border-rose-200 text-slate-900'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl mx-auto mb-3 bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center">
              <ShieldAlert size={24} />
            </div>
            <h4 className="font-black text-[16px]">
              {lang === 'bn' ? 'স্থায়ীভাবে সান্তা ডিলিট করবেন?' : 'Permanently Remove Santa?'}
            </h4>
            <p className={`text-[11.5px] mt-2 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              {lang === 'bn'
                ? 'আপনি স্থায়ীভাবে ডিলিট করলে আপনার অ্যাকাউন্ট থেকে সান্তা লোডিং, মিনি সান্তা অ্যাক্টিভিটি এবং ভবিষ্যতের সব সান্তা আপডেট চিরতরে মুছে যাবে ও আগের সাধারণ Snow সেটিংস ফিরে আসবে। তবে TrustPay-এর বাকি সব নতুন আপডেট ও ফিচার স্বাভাবিকভাবেই পাবেন।'
                : 'If you permanently delete, Santa Loading, Mini Santa activities, and future Santa updates will be permanently removed from your account, restoring the classic Snow toggle. All other TrustPay features and updates remain unaffected.'}
            </p>
            {twoStepEnabled && (
              <p className="text-[10.5px] font-bold text-violet-600 dark:text-violet-300 mt-2">
                {lang === 'bn'
                  ? '🔐 কনফার্ম করতে আপনার ২-স্টেপ (3FA) পিন চাওয়া হবে।'
                  : '🔐 Your 2-Step Security PIN will be required to confirm.'}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowPermConfirm(false)}
                className={`h-[44px] rounded-2xl font-bold text-[12px] cursor-pointer active:scale-95 ${
                  darkMode ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {lang === 'bn' ? 'না, থাকুক' : 'Keep Santa'}
              </button>
              <button
                type="button"
                onClick={triggerPermanentConfirm}
                className="h-[44px] rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 text-white font-black text-[12px] shadow-lg shadow-rose-500/30 cursor-pointer active:scale-95"
              >
                {lang === 'bn' ? 'হ্যাঁ, নিশ্চিত (Sure)' : 'Sure, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ToggleRow({ icon, label, sub, checked, onToggle, darkMode }) {
  return (
    <div
      onClick={onToggle}
      className="flex items-center justify-between gap-2 py-1 cursor-pointer select-none"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
            checked
              ? 'bg-violet-500/15 text-violet-600 dark:text-fuchsia-300'
              : darkMode
                ? 'bg-slate-800 text-slate-400'
                : 'bg-slate-200/70 text-slate-500'
          }`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-[12px] font-extrabold text-slate-800 dark:text-slate-100 truncate">{label}</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">{sub}</div>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        style={checked ? { background: 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)' } : undefined}
        className={`relative w-[40px] h-[22px] rounded-full shrink-0 transition-all cursor-pointer ${
          checked ? 'shadow-sm' : darkMode ? 'bg-slate-700' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-[2.5px] left-[2.5px] w-[17px] h-[17px] rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

// ============================================================================
// LOCALHOST-ONLY TESTING DOCK (Never shown on trustpay-bot.com!)
// Lets Boss trigger every clip, popup, scroll-fall & fly-away in 1 click!
// ============================================================================
function SantaLocalhostControlBar() {
  const ctx = useSantaCompanion();
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (!isLocal || !ctx) return null;

  const btn =
    'px-2.5 py-1 rounded-full text-[10.5px] font-bold text-white bg-white/15 hover:bg-violet-600/90 cursor-pointer whitespace-nowrap';

  return (
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[9970] max-w-[96vw] overflow-x-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-950/90 border border-violet-400/40 shadow-xl backdrop-blur-md">
      <span className="text-[10px] font-black text-fuchsia-300 pr-1">🎅 TEST:</span>
      <button type="button" className={btn} onClick={() => ctx.setShowInviteModal(true)}>🎁 Invite</button>
      <button type="button" className={btn} onClick={() => { ctx.setFallState('none'); ctx.setMood('sit'); }}>🪑 Sit</button>
      <button type="button" className={btn} onClick={() => { ctx.setFallState('none'); ctx.setMood('eat'); }}>🍪 Eat</button>
      <button type="button" className={btn} onClick={() => { ctx.setFallState('none'); ctx.setMood('exercise'); }}>🏋️ Fit</button>
      <button type="button" className={btn} onClick={() => { ctx.setFallState('none'); ctx.setMood('sleep'); }}>😴 Nap</button>
      <button type="button" className={btn} onClick={() => { ctx.setFallState('none'); ctx.setMood('jump'); }}>🦘 Jump</button>
      <button type="button" className={btn} onClick={() => ctx.triggerScrollFall()}>💫 Fall/Fly</button>
    </div>
  );
}
