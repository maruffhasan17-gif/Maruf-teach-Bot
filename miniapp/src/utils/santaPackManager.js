// ============================================================================
// TRUSTPAY SANTA COMPANION PACK — VERSIONED DELTA-SYNC CACHE STORAGE ENGINE
// Zero bloat for users who cancel; delta-only downloads on future pack updates;
// completely independent from TrustPay core app updates!
// ============================================================================

export const SANTA_PACK_VERSION = '1.0.0';
export const SANTA_CACHE_NAME = 'tp-santa-pack-v1';

export const SANTA_STORAGE_KEYS = {
  PACK_VERSION: 'tp_santa_pack_version',
  LOADING_ENABLED: 'tp_santa_loading_enabled',
  ACTIVITY_ENABLED: 'tp_santa_activity_enabled',
  INVITE_DISMISSED: 'tp_santa_invite_dismissed',
  PERMANENTLY_DELETED: 'tp_santa_permanently_deleted',
};

export const SANTA_PACK_CLIPS = [
  { id: 'hi',        file: '01_santa_hi.webm',         bytes: 154419 },
  { id: 'giftbox',   file: '02_santa_giftbox.webm',    bytes: 162099 },
  { id: 'sit',       file: '03_santa_sit.webm',        bytes: 149299 },
  { id: 'sleep',     file: '04_santa_sleep.webm',      bytes: 145613 },
  { id: 'eat',       file: '05_santa_eat.webm',        bytes: 150630 },
  { id: 'exercise',  file: '06_santa_exercise.webm',   bytes: 164147 },
  { id: 'jump',      file: '07_santa_jump.webm',       bytes: 158106 },
  { id: 'fall',      file: '08_santa_fall_dizzy.webm', bytes: 246374 },
];

export const SANTA_PACK_TOTAL_BYTES = SANTA_PACK_CLIPS.reduce((acc, c) => acc + c.bytes, 0);
export const SANTA_PACK_TOTAL_MB = (SANTA_PACK_TOTAL_BYTES / (1024 * 1024)).toFixed(2);

const basePath = () => {
  if (typeof window === 'undefined') return './santa-pack/';
  const p = window.location.pathname || '/';
  return p.startsWith('/app') ? '/app/santa-pack/' : './santa-pack/';
};

export const getClipNetworkUrl = (clipId) => {
  const item = SANTA_PACK_CLIPS.find((c) => c.id === clipId);
  if (!item) return '';
  return `${basePath()}${item.file}?v=${SANTA_PACK_VERSION}`;
};

// In-memory Blob URL map for 0ms lag playback from Cache Storage
const memoryBlobMap = new Map();

export function isSantaPermanentlyDeleted() {
  try {
    return localStorage.getItem(SANTA_STORAGE_KEYS.PERMANENTLY_DELETED) === 'true';
  } catch {
    return false;
  }
}

export function isSantaLoadingEnabled() {
  if (isSantaPermanentlyDeleted()) return false;
  try {
    const v = localStorage.getItem(SANTA_STORAGE_KEYS.LOADING_ENABLED);
    return v === null ? true : v === 'true';
  } catch {
    return true;
  }
}

export function setSantaLoadingEnabled(enabled) {
  try {
    localStorage.setItem(SANTA_STORAGE_KEYS.LOADING_ENABLED, String(Boolean(enabled)));
  } catch {}
}

export function isSantaActivityEnabled() {
  if (isSantaPermanentlyDeleted()) return false;
  try {
    const v = localStorage.getItem(SANTA_STORAGE_KEYS.ACTIVITY_ENABLED);
    return v === null ? true : v === 'true';
  } catch {
    return true;
  }
}

export function setSantaActivityEnabled(enabled) {
  try {
    localStorage.setItem(SANTA_STORAGE_KEYS.ACTIVITY_ENABLED, String(Boolean(enabled)));
  } catch {}
}

export function hasDismissedSantaInvite() {
  try {
    return localStorage.getItem(SANTA_STORAGE_KEYS.INVITE_DISMISSED) === 'true';
  } catch {
    return false;
  }
}

export function setDismissedSantaInvite(dismissed) {
  try {
    localStorage.setItem(SANTA_STORAGE_KEYS.INVITE_DISMISSED, String(Boolean(dismissed)));
  } catch {}
}

export function revokeAllSantaBlobs() {
  for (const url of memoryBlobMap.values()) {
    try { URL.revokeObjectURL(url); } catch {}
  }
  memoryBlobMap.clear();
}

export async function checkSantaPackStatus() {
  if (typeof caches === 'undefined') {
    const flag = (() => { try { return localStorage.getItem(SANTA_STORAGE_KEYS.PACK_VERSION) === SANTA_PACK_VERSION; } catch { return false; } })();
    return {
      isDownloaded: flag,
      cachedCount: flag ? SANTA_PACK_CLIPS.length : 0,
      totalCount: SANTA_PACK_CLIPS.length,
      missingClips: flag ? [] : SANTA_PACK_CLIPS,
      missingBytes: flag ? 0 : SANTA_PACK_TOTAL_BYTES,
      totalBytes: SANTA_PACK_TOTAL_BYTES,
      version: SANTA_PACK_VERSION,
    };
  }

  try {
    const cache = await caches.open(SANTA_CACHE_NAME);
    const missingClips = [];
    let cachedCount = 0;

    for (const clip of SANTA_PACK_CLIPS) {
      const url = getClipNetworkUrl(clip.id);
      const match = await cache.match(url);
      if (match) {
        cachedCount++;
      } else {
        missingClips.push(clip);
      }
    }

    const missingBytes = missingClips.reduce((acc, c) => acc + c.bytes, 0);
    return {
      isDownloaded: missingClips.length === 0 && cachedCount === SANTA_PACK_CLIPS.length,
      cachedCount,
      totalCount: SANTA_PACK_CLIPS.length,
      missingClips,
      missingBytes,
      totalBytes: SANTA_PACK_TOTAL_BYTES,
      version: SANTA_PACK_VERSION,
    };
  } catch {
    return {
      isDownloaded: false,
      cachedCount: 0,
      totalCount: SANTA_PACK_CLIPS.length,
      missingClips: SANTA_PACK_CLIPS,
      missingBytes: SANTA_PACK_TOTAL_BYTES,
      totalBytes: SANTA_PACK_TOTAL_BYTES,
      version: SANTA_PACK_VERSION,
    };
  }
}

export async function hydrateSantaBlobUrls() {
  const urls = {};
  if (typeof caches === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    for (const clip of SANTA_PACK_CLIPS) {
      urls[clip.id] = getClipNetworkUrl(clip.id);
    }
    return urls;
  }

  try {
    const cache = await caches.open(SANTA_CACHE_NAME);
    for (const clip of SANTA_PACK_CLIPS) {
      if (memoryBlobMap.has(clip.id)) {
        urls[clip.id] = memoryBlobMap.get(clip.id);
        continue;
      }
      const netUrl = getClipNetworkUrl(clip.id);
      const cached = await cache.match(netUrl);
      if (cached) {
        const blob = await cached.blob();
        const blobUrl = URL.createObjectURL(blob);
        memoryBlobMap.set(clip.id, blobUrl);
        urls[clip.id] = blobUrl;
      } else {
        urls[clip.id] = netUrl;
      }
    }
  } catch {
    for (const clip of SANTA_PACK_CLIPS) {
      urls[clip.id] = getClipNetworkUrl(clip.id);
    }
  }
  return urls;
}

export async function downloadSantaPack(onProgress) {
  const status = await checkSantaPackStatus();
  const toDownload = status.missingClips.length > 0 ? status.missingClips : SANTA_PACK_CLIPS;
  const totalBytesToFetch = toDownload.reduce((acc, c) => acc + c.bytes, 0) || SANTA_PACK_TOTAL_BYTES;
  let downloadedBytes = 0;

  let cache = null;
  if (typeof caches !== 'undefined') {
    try {
      cache = await caches.open(SANTA_CACHE_NAME);
      // Clean any obsolete older Santa pack caches automatically
      const allKeys = await caches.keys();
      for (const k of allKeys) {
        if (k.startsWith('tp-santa-pack-') && k !== SANTA_CACHE_NAME) {
          caches.delete(k).catch(() => {});
        }
      }
    } catch {}
  }

  if (typeof onProgress === 'function') onProgress(3);

  for (let i = 0; i < toDownload.length; i++) {
    const clip = toDownload[i];
    const url = getClipNetworkUrl(clip.id);
    const resp = await fetch(url, { cache: 'no-cache' });
    if (!resp || !resp.ok) throw new Error(`Failed to download ${clip.file}`);

    // Stream chunks for silky-smooth real-time 0% -> 100% progress bar!
    let blob;
    if (resp.body && typeof resp.body.getReader === 'function') {
      const reader = resp.body.getReader();
      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          downloadedBytes += value.byteLength;
          const pct = Math.min(98, Math.max(4, Math.round((downloadedBytes / totalBytesToFetch) * 100)));
          if (typeof onProgress === 'function') onProgress(pct);
        }
      }
      blob = new Blob(chunks, { type: 'video/webm' });
    } else {
      blob = await resp.blob();
      downloadedBytes += blob.size || clip.bytes;
      const pct = Math.min(98, Math.max(4, Math.round((downloadedBytes / totalBytesToFetch) * 100)));
      if (typeof onProgress === 'function') onProgress(pct);
    }

    if (cache) {
      try {
        await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'video/webm' } }));
      } catch {}
    }
    if (typeof URL !== 'undefined' && URL.createObjectURL) {
      if (memoryBlobMap.has(clip.id)) {
        try { URL.revokeObjectURL(memoryBlobMap.get(clip.id)); } catch {}
      }
      memoryBlobMap.set(clip.id, URL.createObjectURL(blob));
    }
  }

  try {
    localStorage.setItem(SANTA_STORAGE_KEYS.PACK_VERSION, SANTA_PACK_VERSION);
    localStorage.setItem(SANTA_STORAGE_KEYS.ACTIVITY_ENABLED, 'true');
    localStorage.setItem(SANTA_STORAGE_KEYS.INVITE_DISMISSED, 'true');
  } catch {}

  if (typeof onProgress === 'function') onProgress(100);
  return hydrateSantaBlobUrls();
}

export async function deleteSantaPackTemporary() {
  revokeAllSantaBlobs();
  if (typeof caches !== 'undefined') {
    try { await caches.delete(SANTA_CACHE_NAME); } catch {}
  }
  try {
    localStorage.removeItem(SANTA_STORAGE_KEYS.PACK_VERSION);
  } catch {}
}

export async function deleteSantaPackPermanent() {
  await deleteSantaPackTemporary();
  if (typeof caches !== 'undefined') {
    try { await caches.delete('tp-santa-splash-v2'); } catch {}
  }
  try {
    localStorage.setItem(SANTA_STORAGE_KEYS.PERMANENTLY_DELETED, 'true');
    localStorage.setItem(SANTA_STORAGE_KEYS.LOADING_ENABLED, 'false');
    localStorage.setItem(SANTA_STORAGE_KEYS.ACTIVITY_ENABLED, 'false');
    localStorage.setItem(SANTA_STORAGE_KEYS.INVITE_DISMISSED, 'true');
  } catch {}
}

export function resetSantaLocalhostOnly() {
  try {
    Object.values(SANTA_STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {}
}
