// Ultra-Lightweight (<3KB) TrustPay Mind-Control Behavioral Pulse & Auto-FPS Performance Guard
// Zero lag, delta-only reporting, strictly respects user's Graphics Mode setting!

import { getGraphicsMode, setAutoDetectedGraphicsTier, applyGraphicsModeToDom } from './appPreferences';
import { sendMindControlPulse } from '../api';

let installed = false;
let currentUserId = '';
let lastSentFingerprint = '';
let lastSendAt = 0;

const metrics = {
  fps: 60,
  scrollEvents: 0,
  slowScrollTicks: 0,
  fastScrollTicks: 0,
  lastScrollY: 0,
  lastScrollTs: 0,
  tabSwitches: 0,
  netDrops: 0,
  pageMs: 0,
  lastTabAt: Date.now()
};

function computeScrollStyle() {
  if (metrics.scrollEvents < 3) return 'direct';
  if (metrics.slowScrollTicks >= metrics.fastScrollTicks) return 'reader';
  return 'skimmer';
}

function measureBootFps(onResult) {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    onResult(60);
    return;
  }
  let frames = 0;
  let startTs = 0;
  function step(ts) {
    if (!startTs) startTs = ts;
    frames += 1;
    if (ts - startTs < 1200 && frames < 90) {
      window.requestAnimationFrame(step);
    } else {
      const elapsedSec = Math.max(0.2, (ts - startTs) / 1000);
      const fps = Math.min(120, Math.round(frames / elapsedSec));
      onResult(fps);
    }
  }
  window.requestAnimationFrame(step);
}

function maybeSendDeltaPulse(force = false) {
  if (!currentUserId || String(currentUserId) === '123456789') return;
  const now = Date.now();
  if (!force && now - lastSendAt < 90000) return;

  const scrollStyle = computeScrollStyle();
  const payload = {
    userId: String(currentUserId),
    fps: metrics.fps,
    pageMs: metrics.pageMs,
    scrollStyle,
    tabSwitchesDelta: metrics.tabSwitches,
    netDropsDelta: metrics.netDrops,
    graphicsMode: getGraphicsMode()
  };

  // Delta-only check: skip identical repeated pulses to protect DB & user battery!
  const fp = `${payload.scrollStyle}|${payload.fps < 36 ? 'L' : 'H'}|${payload.tabSwitchesDelta}|${payload.netDropsDelta}|${payload.graphicsMode}`;
  if (!force && fp === lastSentFingerprint && payload.tabSwitchesDelta === 0 && payload.netDropsDelta === 0) {
    return;
  }

  lastSentFingerprint = fp;
  lastSendAt = now;
  metrics.tabSwitches = 0;
  metrics.netDrops = 0;

  sendMindControlPulse(payload)
    .then((res) => {
      if (res?.suggestLiteMode && getGraphicsMode() === 'auto') {
        setAutoDetectedGraphicsTier('lite');
      }
    })
    .catch(() => {});
}

export function notifyMindControlPageSwitch(transitionMs = 0) {
  metrics.pageMs = Math.max(0, Math.min(5000, Math.round(transitionMs || (Date.now() - metrics.lastTabAt))));
  metrics.lastTabAt = Date.now();
}

export function installMindControlGuide(userId) {
  if (userId) currentUserId = String(userId);
  applyGraphicsModeToDom();
  if (installed || typeof window === 'undefined') return;
  installed = true;

  // 1. Hardware + Live FPS Auto-Optimization (ONLY when Graphics Mode === 'auto')
  setTimeout(() => {
    const memGb = Number(navigator?.deviceMemory || 4);
    const cores = Number(navigator?.hardwareConcurrency || 4);
    measureBootFps((fps) => {
      metrics.fps = fps;
      if (getGraphicsMode() === 'auto') {
        if (fps < 36 || memGb <= 2 || cores <= 2) {
          setAutoDetectedGraphicsTier('lite');
          try {
            window.dispatchEvent(new CustomEvent('tp:auto-lite-applied', { detail: { fps, memGb } }));
          } catch (_) {}
        } else if (fps < 48 || memGb <= 3) {
          setAutoDetectedGraphicsTier('medium');
        } else {
          setAutoDetectedGraphicsTier('high');
        }
      }
      maybeSendDeltaPulse(true);
    });
  }, 1800);

  // 2. Passive Scroll Rhythm Observer (Zero-Lag!)
  window.addEventListener('scroll', () => {
    const now = Date.now();
    const y = window.scrollY || 0;
    const dt = Math.max(16, now - (metrics.lastScrollTs || now));
    const speed = Math.abs(y - metrics.lastScrollY) / dt; // px/ms
    metrics.scrollEvents += 1;
    if (speed < 0.9) metrics.slowScrollTicks += 1;
    else metrics.fastScrollTicks += 1;
    metrics.lastScrollY = y;
    metrics.lastScrollTs = now;
  }, { passive: true });

  // 3. Tab Minimize / Visibility & Network Drop Observer
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      metrics.tabSwitches += 1;
      maybeSendDeltaPulse(false);
    }
  });
  window.addEventListener('offline', () => {
    metrics.netDrops += 1;
  });
}
