// TrustPay Real-Time App Preferences (Haptic Feedback & Sound Effects)
// Persisted in localStorage (default: ON) and enforced globally across the entire app.

const HAPTIC_KEY = 'tp_haptic_enabled';
const SOUND_KEY = 'tp_sound_enabled';
const SOUND_MUTED_LEGACY_KEY = 'tp_sound_muted';
const GRAPHICS_MODE_KEY = 'tp_graphics_mode';
const GRAPHICS_AUTO_TIER_KEY = 'tp_graphics_auto_tier';
const GRAPHICS_LAST_CHANGE_KEY = 'tp_graphics_last_change_at';
export const GRAPHICS_COOLDOWN_MS = 10 * 60 * 1000; // Strict 10-minute cooldown

export function getGraphicsMode() {
  if (typeof window === 'undefined') return 'auto';
  try {
    const m = String(localStorage.getItem(GRAPHICS_MODE_KEY) || 'auto').toLowerCase();
    return ['auto', 'high', 'medium', 'lite'].includes(m) ? m : 'auto';
  } catch (_) {
    return 'auto';
  }
}

export function getGraphicsCooldownRemainingSec() {
  if (typeof window === 'undefined') return 0;
  try {
    const last = Number(localStorage.getItem(GRAPHICS_LAST_CHANGE_KEY) || 0);
    if (!last) return 0;
    const remMs = (last + GRAPHICS_COOLDOWN_MS) - Date.now();
    return remMs > 0 ? Math.ceil(remMs / 1000) : 0;
  } catch (_) {
    return 0;
  }
}

export function getEffectiveGraphicsTier() {
  const mode = getGraphicsMode();
  if (mode !== 'auto') return mode;
  if (typeof window === 'undefined') return 'high';
  try {
    const autoTier = String(localStorage.getItem(GRAPHICS_AUTO_TIER_KEY) || 'high').toLowerCase();
    return ['high', 'medium', 'lite'].includes(autoTier) ? autoTier : 'high';
  } catch (_) {
    return 'high';
  }
}

export function applyGraphicsModeToDom(forceTier = null) {
  if (typeof document === 'undefined') return 'high';
  const tier = forceTier || getEffectiveGraphicsTier();
  try {
    document.documentElement.dataset.tpGraphics = tier;
  } catch (_) {}
  return tier;
}

export function setAutoDetectedGraphicsTier(tier) {
  const clean = ['high', 'medium', 'lite'].includes(tier) ? tier : 'high';
  if (getGraphicsMode() !== 'auto') return getEffectiveGraphicsTier(); // Respect manual user override!
  try {
    localStorage.setItem(GRAPHICS_AUTO_TIER_KEY, clean);
  } catch (_) {}
  applyGraphicsModeToDom(clean);
  try {
    window.dispatchEvent(new CustomEvent('tp:prefs-changed', { detail: { graphicsMode: 'auto', effectiveTier: clean } }));
  } catch (_) {}
  return clean;
}

export function setGraphicsMode(nextMode) {
  const clean = ['auto', 'high', 'medium', 'lite'].includes(String(nextMode || '').toLowerCase())
    ? String(nextMode).toLowerCase()
    : 'auto';
  const current = getGraphicsMode();
  if (clean === current) return { ok: true, mode: clean, unchanged: true, cooldownSec: getGraphicsCooldownRemainingSec() };

  const remSec = getGraphicsCooldownRemainingSec();
  if (remSec > 0) {
    return { ok: false, mode: current, cooldownSec: remSec };
  }
  try {
    localStorage.setItem(GRAPHICS_MODE_KEY, clean);
    localStorage.setItem(GRAPHICS_LAST_CHANGE_KEY, String(Date.now()));
    if (clean === 'auto') {
      localStorage.removeItem(GRAPHICS_AUTO_TIER_KEY);
    }
  } catch (_) {}
  const effective = applyGraphicsModeToDom();
  try {
    window.dispatchEvent(new CustomEvent('tp:prefs-changed', { detail: { graphicsMode: clean, effectiveTier: effective } }));
  } catch (_) {}
  return { ok: true, mode: clean, effectiveTier: effective, cooldownSec: Math.ceil(GRAPHICS_COOLDOWN_MS / 1000) };
}

export function isHapticEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(HAPTIC_KEY) !== '0';
  } catch (_) {
    return true;
  }
}

export function setHapticEnabled(enabled) {
  const next = Boolean(enabled);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HAPTIC_KEY, next ? '1' : '0');
    } catch (_) {}
    installGlobalHapticGuard();
    try {
      window.dispatchEvent(new CustomEvent('tp:prefs-changed', { detail: { haptic: next } }));
    } catch (_) {}
  }
  return next;
}

export function isSoundEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    if (localStorage.getItem(SOUND_KEY) === '0') return false;
    if (localStorage.getItem(SOUND_MUTED_LEGACY_KEY) === '1') return false;
    return true;
  } catch (_) {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  const next = Boolean(enabled);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SOUND_KEY, next ? '1' : '0');
      localStorage.setItem(SOUND_MUTED_LEGACY_KEY, next ? '0' : '1');
    } catch (_) {}
    try {
      window.dispatchEvent(new CustomEvent('tp:prefs-changed', { detail: { sound: next } }));
    } catch (_) {}
  }
  return next;
}

// Wrap Telegram WebApp HapticFeedback & navigator.vibrate globally once so EVERY
// tap, tab switch, keypad press, claim, copy & modal across the entire app obeys Haptic ON/OFF instantly.
export function installGlobalHapticGuard() {
  if (typeof window === 'undefined') return;

  try {
    const hf = window.Telegram?.WebApp?.HapticFeedback;
    if (hf && !hf.__tpHapticGuarded) {
      const methods = ['impactOccurred', 'notificationOccurred', 'selectionChanged'];
      methods.forEach((methodName) => {
        const orig = hf[methodName];
        if (typeof orig !== 'function') return;
        const wrapped = function guardedHaptic(...args) {
          if (!isHapticEnabled()) return hf;
          return orig.apply(hf, args);
        };
        try {
          hf[methodName] = wrapped;
        } catch (_) {
          try {
            Object.defineProperty(hf, methodName, {
              value: wrapped,
              configurable: true,
              writable: true
            });
          } catch (__) {}
        }
      });
      try {
        Object.defineProperty(hf, '__tpHapticGuarded', {
          value: true,
          configurable: true
        });
      } catch (_) {
        try { hf.__tpHapticGuarded = true; } catch (__) {}
      }
    }
  } catch (_) {}

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !navigator.__tpVibrateGuarded) {
      const origVibrate = navigator.vibrate.bind(navigator);
      const wrappedVibrate = (...args) => {
        if (!isHapticEnabled()) return false;
        return origVibrate(...args);
      };
      try {
        navigator.vibrate = wrappedVibrate;
        navigator.__tpVibrateGuarded = true;
      } catch (_) {}
    }
  } catch (_) {}
}
