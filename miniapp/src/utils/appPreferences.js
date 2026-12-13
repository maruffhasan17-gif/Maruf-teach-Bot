// TrustPay Real-Time App Preferences (Haptic Feedback & Sound Effects)
// Persisted in localStorage (default: ON) and enforced globally across the entire app.

const HAPTIC_KEY = 'tp_haptic_enabled';
const SOUND_KEY = 'tp_sound_enabled';
const SOUND_MUTED_LEGACY_KEY = 'tp_sound_muted';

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
