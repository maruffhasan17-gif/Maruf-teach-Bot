import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Loader2, Trash2, Check } from 'lucide-react';
import { isHapticEnabled } from '../utils/appPreferences';

/**
 * HoldToConfirmButton — Premium 60 FPS Safety-UX "Hold to Confirm" destructive control.
 * - Press & hold fills smoothly left-to-right (or bottom-to-top on icon variant).
 * - Early release smoothly drains back to 0% with zero accidental deletion.
 * - 100% completion fires Telegram haptic feedback, flash pulse, and executes `onConfirm`.
 * - Replaces clunky 2-step confirmation modals/bars everywhere in TrustPay & Gift pages.
 */
export default function HoldToConfirmButton({
  onConfirm,
  label = 'Hold to Delete',
  holdingLabel,
  completedLabel = 'Done',
  icon: Icon = Trash2,
  durationMs = 1050,
  drainMs = 340,
  variant = 'full', // 'full' | 'pill' | 'icon'
  tone = 'rose', // 'rose' | 'amber'
  darkMode = false,
  disabled = false,
  loading = false,
  showMeta = false,
  lang = 'en',
  className = '',
  ariaLabel,
  size = 13,
}) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [isDoneFlash, setIsDoneFlash] = useState(false);
  const [releasedEarly, setReleasedEarly] = useState(false);

  const rafRef = useRef(null);
  const progressRef = useRef(0);
  const holdingRef = useRef(false);
  const firedRef = useRef(false);
  const midHapticRef = useRef(false);
  const lastTsRef = useRef(0);
  const doneTimerRef = useRef(null);
  const shakeTimerRef = useRef(null);

  const stopAnim = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAnim();
      if (doneTimerRef.current) clearTimeout(doneTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, [stopAnim]);

  const haptic = useCallback((type) => {
    try {
      if (!isHapticEnabled()) return;
      const hf = window.Telegram?.WebApp?.HapticFeedback;
      if (!hf) return;
      if (type === 'start') hf.impactOccurred?.('light');
      else if (type === 'mid') hf.selectionChanged?.();
      else if (type === 'done') hf.notificationOccurred?.('success');
      else if (type === 'cancel') hf.impactOccurred?.('soft');
    } catch (_) {}
  }, []);

  const triggerConfirm = useCallback(async () => {
    if (firedRef.current || disabled || loading) return;
    firedRef.current = true;
    holdingRef.current = false;
    setIsHolding(false);
    setIsDoneFlash(true);
    haptic('done');

    try {
      if (typeof onConfirm === 'function') {
        await onConfirm();
      }
    } finally {
      doneTimerRef.current = setTimeout(() => {
        setIsDoneFlash(false);
        progressRef.current = 0;
        setProgress(0);
        firedRef.current = false;
        midHapticRef.current = false;
      }, 420);
    }
  }, [disabled, loading, onConfirm, haptic]);

  const tick = useCallback((ts) => {
    if (!lastTsRef.current) lastTsRef.current = ts;
    const dt = Math.min(64, Math.max(0, ts - lastTsRef.current));
    lastTsRef.current = ts;

    if (holdingRef.current) {
      const next = Math.min(1, progressRef.current + dt / Math.max(250, durationMs));
      progressRef.current = next;
      setProgress(next);

      if (next >= 0.5 && !midHapticRef.current) {
        midHapticRef.current = true;
        haptic('mid');
      }

      if (next >= 1) {
        stopAnim();
        lastTsRef.current = 0;
        triggerConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    } else {
      // Smooth drain back on early release
      const next = Math.max(0, progressRef.current - dt / Math.max(120, drainMs));
      progressRef.current = next;
      setProgress(next);
      if (next <= 0.001) {
        progressRef.current = 0;
        setProgress(0);
        stopAnim();
        lastTsRef.current = 0;
        midHapticRef.current = false;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [durationMs, drainMs, stopAnim, triggerConfirm, haptic]);

  const handleStart = (e) => {
    if (disabled || loading || firedRef.current) return;
    if (e && e.type === 'pointerdown' && e.button !== undefined && e.button !== 0) return;
    try {
      e?.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch (_) {}
    stopAnim();
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    setReleasedEarly(false);
    holdingRef.current = true;
    setIsHolding(true);
    lastTsRef.current = 0;
    haptic('start');
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleEnd = (e) => {
    if (!holdingRef.current) return;
    try {
      if (e?.pointerId !== undefined) e?.currentTarget?.releasePointerCapture?.(e.pointerId);
    } catch (_) {}
    holdingRef.current = false;
    setIsHolding(false);
    const cur = progressRef.current;
    if (cur > 0.14 && cur < 1 && !firedRef.current) {
      setReleasedEarly(true);
      haptic('cancel');
      shakeTimerRef.current = setTimeout(() => setReleasedEarly(false), 320);
    }
    stopAnim();
    lastTsRef.current = 0;
    rafRef.current = requestAnimationFrame(tick);
  };

  const pct = Math.round(progress * 100);
  const activeFill = isHolding || progress > 0.02 || isDoneFlash;
  const textWhite = progress >= 0.42 || isDoneFlash;

  const grad =
    tone === 'amber'
      ? 'linear-gradient(90deg, #f59e0b 0%, #ea580c 55%, #dc2626 100%)'
      : 'linear-gradient(90deg, #f43f5e 0%, #e11d48 52%, #be123c 100%)';

  const glowColor =
    tone === 'amber' ? 'rgba(245, 158, 11, 0.5)' : 'rgba(244, 63, 94, 0.52)';

  const baseClasses =
    tone === 'amber'
      ? darkMode
        ? 'bg-amber-500/14 border-amber-500/35 text-amber-300'
        : 'bg-amber-50 border-amber-200/90 text-amber-700'
      : darkMode
        ? 'bg-rose-500/14 border-rose-500/35 text-rose-300'
        : 'bg-rose-50 border-rose-200/90 text-rose-600';

  const ringColor = tone === 'amber' ? '#f59e0b' : '#f43f5e';
  const defaultHoldText =
    holdingLabel || (lang === 'bn' ? `ধরে রাখুন • ${pct}%` : `Holding • ${pct}%`);

  const commonHandlers = {
    onPointerDown: handleStart,
    onPointerUp: handleEnd,
    onPointerCancel: handleEnd,
    onPointerLeave: (e) => {
      if (e.pointerType === 'mouse') handleEnd(e);
    },
    onContextMenu: (e) => e.preventDefault(),
    style: {
      touchAction: 'none',
      WebkitUserSelect: 'none',
      userSelect: 'none',
      WebkitTouchCallout: 'none',
      boxShadow: activeFill ? `0 0 0 1px ${glowColor}, 0 8px 24px -6px ${glowColor}` : undefined,
      transform: isHolding ? 'scale(0.975)' : isDoneFlash ? 'scale(1.03)' : releasedEarly ? 'translateX(-2px)' : 'scale(1)',
    },
  };

  // ==================== ICON VARIANT (Compact Trash / Remove Button) ====================
  if (variant === 'icon') {
    const r = 13;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - progress);
    return (
      <button
        type="button"
        disabled={disabled || loading}
        aria-label={ariaLabel || label}
        title={label}
        {...commonHandlers}
        className={`relative overflow-hidden rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-[transform,box-shadow,border-color] duration-150 disabled:opacity-45 ${baseClasses} ${
          className || 'w-8 h-8.5'
        }`}
      >
        {/* Bottom-to-top liquid fill */}
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-bottom pointer-events-none"
          style={{
            background: grad,
            transform: `scaleY(${isDoneFlash ? 1 : progress})`,
            willChange: 'transform',
          }}
        />
        {/* Crisp outer progress ring while holding */}
        {activeFill && (
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="absolute inset-0 w-full h-full pointer-events-none -rotate-90"
          >
            <circle
              cx="16"
              cy="16"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2.2"
            />
            <circle
              cx="16"
              cy="16"
              r={r}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={isDoneFlash ? 0 : dashOffset}
            />
          </svg>
        )}
        <span
          className={`relative z-10 flex items-center justify-center transition-colors duration-100 ${
            textWhite ? 'text-white' : ''
          }`}
        >
          {loading ? (
            <Loader2 size={size} className="animate-spin" />
          ) : isDoneFlash ? (
            <Check size={size} strokeWidth={2.8} />
          ) : (
            <Icon size={size} strokeWidth={2.2} />
          )}
        </span>
      </button>
    );
  }

  // ==================== PILL & FULL VARIANTS ====================
  const isFull = variant === 'full';
  return (
    <div className={isFull ? 'w-full' : 'inline-flex flex-col items-center'}>
      <button
        type="button"
        disabled={disabled || loading}
        aria-label={ariaLabel || label}
        {...commonHandlers}
        className={`relative overflow-hidden border font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-[transform,box-shadow,border-color] duration-150 disabled:opacity-50 ${baseClasses} ${
          isFull
            ? 'w-full h-11 px-4 rounded-full text-[12.5px]'
            : 'h-8 px-3 rounded-full text-[10.5px] whitespace-nowrap'
        } ${className}`}
      >
        {/* Smooth GPU Left-to-Right Fill Overlay */}
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-left pointer-events-none"
          style={{
            background: grad,
            transform: `scaleX(${isDoneFlash ? 1 : progress})`,
            willChange: 'transform',
          }}
        />
        {/* Crisp leading edge highlight line while filling */}
        {isHolding && progress > 0.03 && progress < 0.99 && (
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-1 bg-white/55 blur-[1px] pointer-events-none"
            style={{
              left: `calc(${pct}% - 2px)`,
            }}
          />
        )}
        {/* Gloss top hairline when filled */}
        {activeFill && (
          <span
            aria-hidden="true"
            className="absolute inset-x-3 top-[1px] h-[1px] bg-white/35 rounded-full pointer-events-none"
          />
        )}
        {/* Bottom mini fill bar inside pill variant (saves vertical space!) */}
        {!isFull && activeFill && (
          <span
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/15 pointer-events-none"
          >
            <span
              className="block h-full origin-left bg-white/85"
              style={{ transform: `scaleX(${isDoneFlash ? 1 : progress})` }}
            />
          </span>
        )}

        <span
          className={`relative z-10 flex items-center justify-center gap-1.5 transition-colors duration-100 ${
            textWhite ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]' : ''
          }`}
        >
          {loading ? (
            <Loader2 size={size} className="animate-spin" />
          ) : isDoneFlash ? (
            <Check size={size} strokeWidth={2.8} />
          ) : (
            <Icon size={size} strokeWidth={2.3} />
          )}
          <span>
            {loading
              ? (lang === 'bn' ? 'অপেক্ষা করুন...' : 'Working...')
              : isDoneFlash
                ? completedLabel
                : isHolding || progress > 0.04
                  ? defaultHoldText
                  : label}
          </span>
        </span>
      </button>

      {/* Signature Safety-UX Bottom Progress Track + "• HOLDING • XX%" Caption */}
      {(showMeta || isFull) && (
        <div className="w-full mt-2 space-y-1.5">
          <div
            className={`w-full h-[3px] rounded-full overflow-hidden ${
              darkMode ? 'bg-white/[0.08]' : 'bg-rose-100'
            }`}
          >
            <div
              className="h-full origin-left rounded-full"
              style={{
                background: grad,
                transform: `scaleX(${isDoneFlash ? 1 : progress})`,
                willChange: 'transform',
              }}
            />
          </div>
          <div className="flex items-center justify-center gap-1.5 min-h-[14px]">
            <span
              className="w-1.5 h-1.5 rounded-full transition-opacity duration-150"
              style={{
                backgroundColor: isDoneFlash ? '#10b981' : ringColor,
                opacity: activeFill ? 1 : 0.45,
              }}
            />
            <span
              className={`text-[9.5px] font-black uppercase tracking-[0.14em] tabular-nums ${
                isDoneFlash
                  ? 'text-emerald-500'
                  : activeFill
                    ? (tone === 'amber' ? 'text-amber-500' : 'text-rose-500')
                    : darkMode
                      ? 'text-slate-500'
                      : 'text-slate-400'
              }`}
            >
              {isDoneFlash
                ? (lang === 'bn' ? 'সম্পন্ন ✓' : 'CONFIRMED ✓')
                : isHolding
                  ? (lang === 'bn' ? `ধরে রাখুন • ${pct}%` : `HOLDING • ${pct}%`)
                  : progress > 0.02
                    ? (lang === 'bn' ? `বাতিল হচ্ছে • ${pct}%` : `RELEASING • ${pct}%`)
                    : (lang === 'bn' ? 'নিশ্চিত করতে চেপে ধরে রাখুন' : 'PRESS & HOLD TO CONFIRM')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
