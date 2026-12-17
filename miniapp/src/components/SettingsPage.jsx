import React, { useState, useEffect, useCallback } from 'react';
import WebApp from '@twa-dev/sdk';
import {
  Settings,
  Vibrate,
  Volume2,
  VolumeX,
  Smartphone,
  CheckCircle2,
  Download,
  Sparkles,
  Info,
  X,
  Gauge,
  Clock
} from 'lucide-react';
import {
  isHapticEnabled,
  setHapticEnabled,
  isSoundEnabled,
  setSoundEnabled,
  installGlobalHapticGuard,
  getGraphicsMode,
  setGraphicsMode,
  getEffectiveGraphicsTier,
  getGraphicsCooldownRemainingSec
} from '../utils/appPreferences';
import brandLogo from '../assets/trustpaylogo.webp?inline';
import sakuraBranchArt from '../assets/sakura-branch-art.webp';

function playSound(type) {
  try {
    if (typeof window !== 'undefined' && typeof window.playAppSound === 'function') {
      window.playAppSound(type);
    }
  } catch (_) {}
}

export default function SettingsPage({ lang = 'en', darkMode = false }) {
  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';

  const [hapticOn, setHapticOn] = useState(() => isHapticEnabled());
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [graphicsMode, setGraphicsModeState] = useState(() => getGraphicsMode());
  const [effectiveTier, setEffectiveTier] = useState(() => getEffectiveGraphicsTier());
  const [gfxCooldownSec, setGfxCooldownSec] = useState(() => getGraphicsCooldownRemainingSec());
  const [gfxNotice, setGfxNotice] = useState('');
  const [homeStatus, setHomeStatus] = useState('unknown'); // 'added' | 'missed' | 'unknown' | 'unsupported'
  const [shortcutFeedback, setShortcutFeedback] = useState(null); // { type: 'info' | 'success', text: string }

  useEffect(() => {
    const iv = setInterval(() => {
      setGfxCooldownSec(getGraphicsCooldownRemainingSec());
      setEffectiveTier(getEffectiveGraphicsTier());
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  const handleSelectGraphics = (mode) => {
    playSound('tap');
    const res = setGraphicsMode(mode);
    if (!res.ok) {
      const m = Math.floor((res.cooldownSec || 0) / 60);
      const s = String((res.cooldownSec || 0) % 60).padStart(2, '0');
      setGfxNotice(
        lang === 'bn'
          ? `গ্রাফিক্স মোড পরিবর্তনের পর ১০ মিনিট কুলডাউন থাকে। বাকি আছে ${m}:${s}`
          : `Graphics change locked for 10m cooldown. Wait ${m}:${s}`
      );
      return;
    }
    if (res.unchanged) return;
    setGraphicsModeState(res.mode);
    setEffectiveTier(res.effectiveTier || res.mode);
    setGfxCooldownSec(res.cooldownSec || 600);
    setGfxNotice(
      lang === 'bn'
        ? `গ্রাফিক্স মোড "${res.mode.toUpperCase()}" অ্যাপ্লাই হচ্ছে...`
        : `Applying "${res.mode.toUpperCase()}" graphics mode...`
    );
    playSound('success');
    setTimeout(() => {
      try { window.location.reload(); } catch (_) {}
    }, 450);
  };

  useEffect(() => {
    installGlobalHapticGuard();

    const tgWebApp = (typeof window !== 'undefined' && window.Telegram?.WebApp) || WebApp;
    try {
      if (typeof tgWebApp?.checkHomeScreenStatus === 'function') {
        tgWebApp.checkHomeScreenStatus((status) => {
          if (status) setHomeStatus(String(status));
        });
      } else if (typeof tgWebApp?.addToHomeScreen !== 'function') {
        setHomeStatus('unsupported');
      }
    } catch (_) {}

    const onAdded = () => {
      setHomeStatus('added');
      setShortcutFeedback({
        type: 'success',
        text: lang === 'bn'
          ? 'TrustPay সফলভাবে আপনার হোম স্ক্রিনে অ্যাপ হিসেবে যোগ হয়েছে!'
          : 'TrustPay has been added to your home screen as an app!'
      });
      playSound('success');
    };

    try {
      if (typeof tgWebApp?.onEvent === 'function') {
        tgWebApp.onEvent('homeScreenAdded', onAdded);
      }
    } catch (_) {}

    return () => {
      try {
        if (typeof tgWebApp?.offEvent === 'function') {
          tgWebApp.offEvent('homeScreenAdded', onAdded);
        }
      } catch (_) {}
    };
  }, [lang]);

  const handleToggleHaptic = useCallback(() => {
    const next = !hapticOn;
    setHapticOn(next);
    setHapticEnabled(next);
    if (next) {
      // Immediate crisp tactile feel when turned ON
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('medium');
      } catch (_) {}
    }
    if (isSoundEnabled()) {
      playSound('tap');
    }
  }, [hapticOn]);

  const handleToggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      // Immediate pleasant chime when Sound is turned ON
      playSound('confirm');
    } else if (isHapticEnabled()) {
      try {
        window.Telegram?.WebApp?.HapticFeedback?.selectionChanged();
      } catch (_) {}
    }
  }, [soundOn]);

  const handleAddAppShortcut = useCallback(() => {
    playSound('tap');
    setShortcutFeedback(null);

    const tgWebApp = (typeof window !== 'undefined' && window.Telegram?.WebApp) || WebApp;
    try {
      if (typeof tgWebApp?.addToHomeScreen === 'function') {
        tgWebApp.addToHomeScreen();
        // Re-check status shortly after prompt
        setTimeout(() => {
          try {
            if (typeof tgWebApp?.checkHomeScreenStatus === 'function') {
              tgWebApp.checkHomeScreenStatus((st) => {
                if (st) setHomeStatus(String(st));
              });
            }
          } catch (_) {}
        }, 2500);
        return;
      }
    } catch (_) {}

    // Graceful fallback for older Telegram versions or desktop browsers
    setShortcutFeedback({
      type: 'info',
      text: lang === 'bn'
        ? 'হোম স্ক্রিনে অ্যাপ হিসেবে যোগ করতে উপরের ডান কোণার ⋮ মেনুতে ট্যাপ করে "Add to Home Screen" সিলেক্ট করুন।'
        : 'To install as an app, tap the ⋮ menu in the top-right corner and select "Add to Home Screen".'
    });
  }, [lang]);

  const isAdded = homeStatus === 'added';

  return (
    <div className="relative max-w-md mx-auto pb-4 space-y-4 animate-in fade-in duration-200">
      {/* 1. Compact Luxury Settings Hero Header */}
      <div className="relative pt-1 px-0.5 flex items-center gap-3.5">
        <div
          className="w-12 h-12 rounded-[18px] text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(139,92,246,0.55)]"
          style={{ background: brandGrad }}
        >
          <Settings size={23} strokeWidth={2.2} />
        </div>
        <div className="min-w-0">
          <h2 className={`text-[18px] font-black tracking-tight leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
            {lang === 'bn' ? 'অ্যাপ সেটিংস' : 'App Settings'}
          </h2>
          <p className={`text-[11.5px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'bn'
              ? 'হ্যাপটিক ভাইব্রেশন, সাউন্ড ও অ্যাপ শর্টকাট নিয়ন্ত্রণ করুন'
              : 'Control haptic feedback, audio & home screen app'}
          </p>
        </div>
      </div>

      {/* 2. Haptic & Sound Real-Time Controls Card */}
      <div className={`relative overflow-hidden rounded-[26px] border transition-all ${
        darkMode
          ? 'bg-[#0E1425]/95 border-white/[0.08] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-violet-200/75 shadow-[0_12px_30px_-14px_rgba(109,40,217,0.14)]'
      }`}>
        <div className="h-[3px] w-full" style={{ background: brandGrad }} />

        <img
          src={sakuraBranchArt}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute -top-3 -right-3 w-28 h-28 object-contain ${
            darkMode ? 'opacity-[0.11] brightness-125' : 'opacity-[0.16]'
          }`}
        />

        <div className="relative z-10 px-4 pt-3.5 pb-1.5 flex items-center justify-between">
          <span className={`text-[10px] font-black uppercase tracking-[0.14em] ${
            darkMode ? 'text-violet-300/80' : 'text-violet-600/80'
          }`}>
            {lang === 'bn' ? 'ভাইব্রেশন ও সাউন্ড' : 'Feedback & Audio'}
          </span>
          <span className={`text-[10px] font-bold flex items-center gap-1 ${
            darkMode ? 'text-slate-400' : 'text-slate-400'
          }`}>
            <Sparkles size={10} className="text-violet-400" />
            {lang === 'bn' ? 'রিয়েল-টাইম' : 'Real-Time'}
          </span>
        </div>

        <div className={`relative z-10 p-2 pt-1 divide-y ${darkMode ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
          {/* Option 1: Haptic Toggle */}
          <div
            onClick={handleToggleHaptic}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-colors ${
                hapticOn
                  ? (darkMode ? 'bg-violet-500/18 border-violet-400/35 text-fuchsia-300' : 'bg-violet-50 border-violet-200 text-violet-600')
                  : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-400')
              }`}>
                <Vibrate size={18} strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <span className={`font-extrabold text-[13px] leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {lang === 'bn' ? 'হ্যাপটিক (Haptic)' : 'Haptic'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${
                    hapticOn
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/20'
                  }`}>
                    {hapticOn ? (lang === 'bn' ? 'চালু' : 'ON') : (lang === 'bn' ? 'বন্ধ' : 'OFF')}
                  </span>
                </div>
                <span className={`text-[10.5px] font-medium block mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn'
                    ? 'ট্যাব পাল্টানো, টাইপিং ও সব বাটনে ফোন ভাইব্রেশন'
                    : 'Phone vibration on tab switches, typing & actions'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={hapticOn}
              aria-label="Toggle Haptic Feedback"
              onClick={(e) => { e.stopPropagation(); handleToggleHaptic(); }}
              style={hapticOn ? { background: brandGrad } : undefined}
              className={`relative w-[46px] h-[26px] rounded-full shrink-0 transition-all duration-300 cursor-pointer touch-manipulation ${
                hapticOn
                  ? 'shadow-[0_4px_12px_rgba(139,92,246,0.45)]'
                  : (darkMode ? 'bg-slate-700' : 'bg-slate-200')
              }`}
            >
              <span
                className={`absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  hapticOn ? 'translate-x-[20px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Option 2: Sound Toggle */}
          <div
            onClick={handleToggleSound}
            className="p-3 rounded-2xl hover:bg-violet-50/50 dark:hover:bg-white/[0.04] flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-colors ${
                soundOn
                  ? (darkMode ? 'bg-fuchsia-500/18 border-fuchsia-400/35 text-fuchsia-300' : 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-600')
                  : (darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-500' : 'bg-slate-100 border-slate-200 text-slate-400')
              }`}>
                {soundOn ? <Volume2 size={18} strokeWidth={2.2} /> : <VolumeX size={18} strokeWidth={2.2} />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <span className={`font-extrabold text-[13px] leading-tight truncate ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                    {lang === 'bn' ? 'সাউন্ড (Sound)' : 'Sound'}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${
                    soundOn
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/25'
                      : 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/20'
                  }`}>
                    {soundOn ? (lang === 'bn' ? 'চালু' : 'ON') : (lang === 'bn' ? 'বন্ধ' : 'OFF')}
                  </span>
                </div>
                <span className={`text-[10.5px] font-medium block mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn'
                    ? 'কপি, ক্লেইম, ট্যাপ ও সব অ্যালার্টের সাউন্ড'
                    : 'Sound effects on copy, claims, taps & alerts'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={soundOn}
              aria-label="Toggle Sound Effects"
              onClick={(e) => { e.stopPropagation(); handleToggleSound(); }}
              style={soundOn ? { background: brandGrad } : undefined}
              className={`relative w-[46px] h-[26px] rounded-full shrink-0 transition-all duration-300 cursor-pointer touch-manipulation ${
                soundOn
                  ? 'shadow-[0_4px_12px_rgba(217,70,239,0.45)]'
                  : (darkMode ? 'bg-slate-700' : 'bg-slate-200')
              }`}
            >
              <span
                className={`absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  soundOn ? 'translate-x-[20px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Option 3: Adaptive Graphics & Performance Mode (Auto / High / Medium / Lite + 10m Cooldown) */}
      <div className={`relative overflow-hidden rounded-[26px] border p-4 transition-all ${
        darkMode
          ? 'bg-[#0E1425]/95 border-cyan-400/20 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-cyan-200/80 shadow-[0_12px_30px_-14px_rgba(14,165,233,0.16)]'
      }`}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-[18px] border flex items-center justify-center shrink-0 ${
              darkMode
                ? 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300'
                : 'bg-cyan-50 border-cyan-200 text-cyan-700'
            }`}>
              <Gauge size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-black text-[14px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'গ্রাফিক্স ও পারফরম্যান্স' : 'Graphics & Performance'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase border bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/30">
                  {graphicsMode === 'auto'
                    ? `AUTO (${effectiveTier.toUpperCase()})`
                    : graphicsMode.toUpperCase()}
                </span>
              </div>
              <p className={`text-[11px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? 'Auto থাকলে সিস্টেম নিজেই ফোনের FPS বুঝে স্মুথ রাখে (চেঞ্জের পর ১০মি. লক)'
                  : 'Auto adapts FPS for 1GB–16GB RAM phones (10m cooldown per switch)'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'auto', label: lang === 'bn' ? 'অটো' : 'Auto' },
            { id: 'high', label: lang === 'bn' ? 'হাই' : 'High' },
            { id: 'medium', label: lang === 'bn' ? 'মিডিয়াম' : 'Medium' },
            { id: 'lite', label: lang === 'bn' ? 'লাইট' : 'Lite' }
          ].map((opt) => {
            const active = graphicsMode === opt.id;
            const locked = !active && gfxCooldownSec > 0;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={locked}
                onClick={() => handleSelectGraphics(opt.id)}
                style={active ? { background: brandGrad } : undefined}
                className={`h-9 rounded-2xl text-[11.5px] font-black border transition-all cursor-pointer touch-manipulation ${
                  active
                    ? 'text-white border-transparent shadow-md'
                    : locked
                      ? (darkMode ? 'bg-white/[0.03] border-white/[0.06] text-slate-500 opacity-50 cursor-not-allowed' : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed')
                      : (darkMode ? 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:bg-white/[0.1]' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-violet-50')
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {gfxCooldownSec > 0 && (
          <div className={`mt-2.5 flex items-center justify-center gap-1.5 text-[10.5px] font-bold ${darkMode ? 'text-amber-300' : 'text-amber-700'}`}>
            <Clock size={12} />
            <span>
              {lang === 'bn'
                ? `পরবর্তী পরিবর্তনের জন্য অপেক্ষা করুন: ${Math.floor(gfxCooldownSec / 60)}:${String(gfxCooldownSec % 60).padStart(2, '0')}`
                : `Next graphics switch unlocks in ${Math.floor(gfxCooldownSec / 60)}:${String(gfxCooldownSec % 60).padStart(2, '0')}`}
            </span>
          </div>
        )}
        {gfxNotice && (
          <p className={`mt-2 text-center text-[11px] font-bold ${darkMode ? 'text-cyan-300' : 'text-cyan-700'}`}>
            {gfxNotice}
          </p>
        )}
      </div>

      {/* 4. Option 4: Apps — Telegram Home Screen Shortcut Card */}
      <div className={`relative overflow-hidden rounded-[26px] border p-4 transition-all ${
        darkMode
          ? 'bg-[#0E1425]/95 border-violet-400/20 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-violet-200/80 shadow-[0_12px_30px_-14px_rgba(109,40,217,0.16)]'
      }`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`relative w-12 h-12 rounded-[18px] border flex items-center justify-center shrink-0 overflow-hidden ${
              darkMode
                ? 'bg-[#151D36] border-violet-400/30 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.45)]'
                : 'bg-violet-50/90 border-violet-200 shadow-[0_8px_18px_-6px_rgba(139,92,246,0.25)]'
            }`}>
              <img src={brandLogo} alt="TrustPay App" className="w-8 h-8 object-contain" />
              <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-violet-600 text-white flex items-center justify-center border-2 border-white dark:border-[#0E1425]">
                <Smartphone size={9} strokeWidth={2.6} />
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-black text-[14px] leading-tight ${darkMode ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  {lang === 'bn' ? 'অ্যাপস (Apps)' : 'Apps'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 inline-flex items-center gap-1 ${
                  isAdded
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-violet-500/12 text-violet-600 dark:text-violet-300 border-violet-500/25'
                }`}>
                  {isAdded ? (
                    <>
                      <CheckCircle2 size={9.5} />
                      <span>{lang === 'bn' ? 'ইনস্টলড' : 'Added'}</span>
                    </>
                  ) : (
                    <span>{lang === 'bn' ? 'হোম শর্টকাট' : 'App Shortcut'}</span>
                  )}
                </span>
              </div>
              <p className={`text-[11px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn'
                  ? 'ফোনের হোম স্ক্রিনে শর্টকাট যোগ করে সরাসরি অ্যাপ হিসেবে খুলুন'
                  : 'Add TrustPay shortcut to your home screen & launch like a native app'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddAppShortcut}
          style={{
            background: isAdded
              ? 'linear-gradient(100deg, #059669 0%, #10B981 100%)'
              : brandGrad,
            boxShadow: isAdded
              ? '0 10px 20px -8px rgba(16,185,129,0.5)'
              : '0 10px 22px -8px rgba(139,92,246,0.52), inset 0 1px 0 rgba(255,255,255,0.35)'
          }}
          className="mt-3.5 w-full h-[44px] px-4 rounded-full text-white font-black text-[12.5px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
        >
          {isAdded ? <CheckCircle2 size={15} strokeWidth={2.5} /> : <Download size={15} strokeWidth={2.5} />}
          <span>
            {isAdded
              ? (lang === 'bn' ? 'অ্যাপ শর্টকাট যোগ করা আছে (আবার যোগ করুন)' : 'Added to Home Screen · Add Again')
              : (lang === 'bn' ? 'হোম স্ক্রিনে অ্যাপ যোগ করুন' : 'Add TrustPay App Shortcut')}
          </span>
        </button>

        {shortcutFeedback && (
          <div className={`mt-3 p-3 rounded-2xl border text-[11px] font-semibold flex items-start gap-2 leading-relaxed animate-in fade-in duration-200 ${
            shortcutFeedback.type === 'success'
              ? (darkMode ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
              : (darkMode ? 'bg-violet-500/12 border-violet-400/25 text-violet-200' : 'bg-violet-50 border-violet-200 text-violet-800')
          }`}>
            {shortcutFeedback.type === 'success'
              ? <CheckCircle2 size={14} className="shrink-0 mt-0.5 text-emerald-500" />
              : <Info size={14} className="shrink-0 mt-0.5 text-violet-500" />}
            <span className="flex-1">{shortcutFeedback.text}</span>
            <button
              type="button"
              onClick={() => setShortcutFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Subtle Real-Time Sync Note */}
      <p className={`text-center text-[10.5px] font-medium px-2 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
        {lang === 'bn'
          ? 'সব সেটিংস সাথে সাথেই পুরো TrustPay অ্যাপে অটো-সেভ ও কার্যকর হয়।'
          : 'All changes save automatically and apply instantly across TrustPay.'}
      </p>
    </div>
  );
}
