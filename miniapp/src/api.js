import axios from 'axios';
import WebApp from '@twa-dev/sdk';

const isLocal = typeof window !== 'undefined' && (/^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)$/i.test(window.location.hostname));
const API_URL = isLocal 
    ? `${window.location.protocol}//${window.location.hostname}:3000` 
    : (typeof window !== 'undefined' && window.location.origin && window.location.origin.startsWith('http') ? window.location.origin : 'https://trustpay-bot.com');

// Default axios config with timeout to prevent hanging on mobile networks
axios.defaults.timeout = 12000;

function getCurrentInitData() {
    let initData = window.Telegram?.WebApp?.initData || WebApp?.initData || '';
    if (!initData) {
        try {
            // Only read Telegram fragment hash (#tgWebAppData=...), NEVER untrusted query string!
            const hashParams = new URLSearchParams(window.location.hash.slice(1));
            initData = hashParams.get('tgWebAppData') || '';
        } catch (_) {}
    }
    if (!initData) {
        try {
            const tgInit = sessionStorage.getItem('__telegram__initParams');
            if (tgInit) {
                const parsedInit = JSON.parse(tgInit);
                if (parsedInit?.tgWebAppData) initData = parsedInit.tgWebAppData;
            }
        } catch (_) {}
    }
    // Store verified initData ONLY in sessionStorage (clears on tab/app close — never persists in localStorage!)
    const activeTgUid = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || WebApp?.initDataUnsafe?.user?.id || '');
    try { localStorage.removeItem('tp_verified_init_data'); } catch (_) {}
    if (initData) {
        try {
            sessionStorage.setItem('tp_verified_init_data', initData);
            if (activeTgUid) sessionStorage.setItem('tp_verified_init_uid', activeTgUid);
        } catch (_) {}
    } else {
        try {
            const cachedUid = sessionStorage.getItem('tp_verified_init_uid') || '';
            if (!activeTgUid || !cachedUid || activeTgUid === cachedUid) {
                initData = sessionStorage.getItem('tp_verified_init_data') || '';
            } else {
                sessionStorage.removeItem('tp_verified_init_data');
                sessionStorage.removeItem('tp_verified_init_uid');
            }
        } catch (_) {}
    }
    return initData;
}

function isTrustedTrustPayApiUrl(rawUrl) {
    if (typeof window === 'undefined') return false;
    try {
        const parsed = new URL(String(rawUrl || ''), window.location.origin);
        const apiOrigin = new URL(API_URL, window.location.origin).origin;
        const allowedOrigin = parsed.origin === window.location.origin || parsed.origin === apiOrigin;
        return allowedOrigin && parsed.pathname.startsWith('/api/');
    } catch (_) {
        return false;
    }
}

// Automatically attach Telegram WebApp cryptographic initData + Zero-Trust Device Fingerprint headers ONLY to trusted TrustPay API endpoints
axios.interceptors.request.use((config) => {
    try {
        const targetUrl = config.baseURL ? `${String(config.baseURL).replace(/\/$/, '')}/${String(config.url || '').replace(/^\//, '')}` : (config.url || '');
        if (!isTrustedTrustPayApiUrl(targetUrl)) return config;
        const initData = getCurrentInitData();
        if (initData) {
            config.headers['X-Telegram-Init-Data'] = initData;
        }
        const fp = getDeviceFingerprint();
        if (fp?.hwHash) config.headers['X-TP-Device-Fp'] = fp.hwHash;
        if (fp?.deviceUid) config.headers['X-TP-Device-Uid'] = fp.deviceUid;
        config.headers['X-TP-Client-Ts'] = Date.now().toString();
        try {
            config.headers['X-TP-Lang'] = localStorage.getItem('app_lang') || 'en';
        } catch (_) {}
    } catch (_) {}
    return config;
});

if (typeof window !== 'undefined' && !window.__tpMiniappFetchWrapped) {
    window.__tpMiniappFetchWrapped = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
        try {
            const urlStr = typeof input === 'string' ? input : (input?.url || '');
            if (isTrustedTrustPayApiUrl(urlStr)) {
                const initData = getCurrentInitData();
                if (initData) {
                    const headers = new Headers(init.headers || (typeof input !== 'string' ? input?.headers : undefined) || {});
                    if (!headers.has('X-Telegram-Init-Data')) {
                        headers.set('X-Telegram-Init-Data', initData);
                    }
                    try {
                        const fp = getDeviceFingerprint();
                        if (fp?.hwHash && !headers.has('X-TP-Device-Fp')) headers.set('X-TP-Device-Fp', fp.hwHash);
                        if (fp?.deviceUid && !headers.has('X-TP-Device-Uid')) headers.set('X-TP-Device-Uid', fp.deviceUid);
                        if (!headers.has('X-TP-Lang')) {
                            headers.set('X-TP-Lang', localStorage.getItem('app_lang') || 'en');
                        }
                    } catch (_) {}
                    init = { ...init, headers };
                }
            }
        } catch (_) {}
        return origFetch(input, init);
    };
}

// Simple fast deterministic string hash (FNV-1a 64-bit style hex)
function hashString(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

let cachedFp = null;

export const getDeviceFingerprint = () => {
    if (cachedFp) return cachedFp;
    try {
        // 1. Extract WebGL Hardware GPU Renderer & Vendor (identical across clone apps on the same physical phone)
        let gpuInfo = 'unknown_gpu';
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            if (gl) {
                const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
                const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
                const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
                gpuInfo = `${vendor || ''}|${renderer || ''}`;
            }
        } catch (e) {}

        // 2. Physical Screen & Hardware traits (identical across clone apps)
        const sw = Math.min(window.screen?.width || 0, window.screen?.height || 0);
        const sh = Math.max(window.screen?.width || 0, window.screen?.height || 0);
        const dpr = (window.devicePixelRatio || 1).toFixed(2);
        const depth = window.screen?.colorDepth || 24;
        const cores = navigator.hardwareConcurrency || 0;
        const mem = navigator.deviceMemory || 0;
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        const platform = navigator.platform || '';

        // 3. Extract Android/iOS physical device model from User-Agent
        const ua = navigator.userAgent || '';
        let deviceModel = 'generic_device';
        const androidMatch = ua.match(/Android\s+[0-9.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
        if (androidMatch && androidMatch[1]) {
            deviceModel = androidMatch[1].trim();
        } else if (/iPhone/i.test(ua)) {
            deviceModel = `iPhone_${sw}x${sh}@${dpr}`;
        } else if (/iPad/i.test(ua)) {
            deviceModel = `iPad_${sw}x${sh}@${dpr}`;
        }

        // 4. 2D Canvas hardware rendering signature
        let canvasSig = '';
        try {
            const c2d = document.createElement('canvas');
            c2d.width = 120;
            c2d.height = 30;
            const ctx = c2d.getContext('2d');
            if (ctx) {
                ctx.textBaseline = 'top';
                ctx.font = '14px Arial';
                ctx.fillStyle = '#4f46e5';
                ctx.fillRect(10, 1, 62, 20);
                ctx.fillStyle = '#069';
                ctx.fillText('TrustPay#AntiClone', 2, 12);
                canvasSig = hashString(c2d.toDataURL());
            }
        } catch (e) {}

        // Deterministic Hardware Hash (same across any clone app on the same phone!)
        const rawHwString = `${gpuInfo}||${sw}x${sh}x${depth}@${dpr}||c:${cores}|m:${mem}||${deviceModel}||${tz}||${platform}||${canvasSig}`;
        const hwHash = 'hw_' + hashString(rawHwString);

        // 5. Persistent storage token (catches multi-account switching inside the same app)
        let deviceUid = '';
        try {
            deviceUid = localStorage.getItem('tp_device_uid_v1') || '';
            if (!deviceUid) {
                deviceUid = 'du_' + hashString(rawHwString + '_' + Date.now() + '_' + Math.random());
                localStorage.setItem('tp_device_uid_v1', deviceUid);
            }
        } catch (e) {
            deviceUid = hwHash;
        }

        // 6. Check for referral start_param in Telegram WebApp or URL
        let startParam = '';
        try {
            startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || '';
            if (!startParam) {
                const urlParams = new URLSearchParams(window.location.search);
                startParam = urlParams.get('tgWebAppStartParam') || urlParams.get('startapp') || urlParams.get('ref') || '';
            }
            if (startParam && String(startParam).startsWith('ref_')) {
                localStorage.setItem('tp_pending_ref', String(startParam));
            } else {
                const savedRef = localStorage.getItem('tp_pending_ref');
                if (savedRef) startParam = savedRef;
            }
        } catch (e) {}

        cachedFp = {
            hwHash,
            deviceUid,
            deviceModel,
            gpuInfo,
            screenSpec: `${sw}x${sh}@${dpr}`,
            startParam
        };
        return cachedFp;
    } catch (e) {
        return { hwHash: '', deviceUid: '', deviceModel: '', startParam: '' };
    }
};

export const fetchUserData = async (userId, attempt = 1) => {
    try {
        if (!userId || userId === 'undefined' || userId === 'null' || Number(userId) === 123456789) {
            return null;
        }
        const fp = getDeviceFingerprint();
        const res = await axios.get(`${API_URL}/api/miniapp/user/${userId}?_t=${Date.now()}`, {
            params: {
                hwHash: fp.hwHash,
                deviceUid: fp.deviceUid,
                deviceModel: fp.deviceModel
            },
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache'
            }
        });
        return res.data;
    } catch (e) {
        console.warn(`fetchUserData error (attempt ${attempt}):`, e?.message || e);
        if (attempt < 3) {
            return new Promise(resolve =>
                setTimeout(() => resolve(fetchUserData(userId, attempt + 1)), 1000)
            );
        }
        return null;
    }
};

export const syncUserProfile = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/sync-profile`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel,
            startParam: payload.startParam || fp.startParam || ''
        });
        return res.data;
    } catch (e) {
        return null;
    }
};

export const submitFreeTonTask = async (payload) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/task`, payload);
        return res.data;
    } catch (e) {
        console.error(e);
        throw e;
    }
};

export const submitSellOrder = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/sell`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 35000 });
        return res.data;
    } catch (e) {
        const serverData = e.response?.data || {};
        const serverError = serverData.error;
        const err = new Error(serverError || e.message || "Verification failed");
        err.status = e.response?.status;
        err.notFoundYet = Boolean(serverData.notFoundYet);
        err.fatal = Boolean(serverData.fatal);
        throw err;
    }
};

export const saveFiatWallet = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/save-wallet`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || 'Failed to save wallet');
    }
};

export const withdrawFiat = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/withdraw-fiat`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || 'Failed to request withdrawal');
    }
};

export const buildTransaction = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/build-tx`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        console.error(e);
        throw e.response?.data || e;
    }
};

export const submitBuyOrder = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/buy`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Unknown error');
    }
};

export const submitAddMoney = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/add-money`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to add money');
    }
};

export const submitBuyCrypto = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/buy-crypto`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 65000 });
        return res.data;
    } catch (e) {
        const errData = e.response?.data || {};
        const err = new Error(errData.error || e.message || 'Failed to purchase crypto');
        if (errData.code) err.code = errData.code;
        if (errData.refuelLocked) err.refuelLocked = true;
        if (errData.asset) err.asset = errData.asset;
        if (errData.errorBn) err.errorBn = errData.errorBn;
        if (errData.errorEn) err.errorEn = errData.errorEn;
        throw err;
    }
};

export const submitSupportMessage = async (payload) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/support`, payload);
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to send message to support');
    }
};

export const checkTreasuryAvailability = async (asset, amount, network = 'TON', userId = '', lang = 'en') => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/check-treasury`, {
            params: { asset, amount, network, userId, lang, _t: Date.now() },
            timeout: 5000
        });
        return res.data;
    } catch (e) {
        return { success: true, hasEnough: true, refuelLocked: false };
    }
};

export const notifyAdminRefuel = async (payload) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/notify-refuel`, payload, {
            timeout: 6000
        });
        return res.data;
    } catch (e) {
        return { success: false, error: e.message };
    }
};

export const fetchMarketRates = async () => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/rates?_t=${Date.now()}`, { timeout: 7000 });
        return res.data;
    } catch (e) {
        console.error("fetchMarketRates error:", e);
        return null;
    }
};

export const checkCommunityMembership = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/check-membership`, {
            params: { userId, _t: Date.now() },
            timeout: 7000
        });
        return res.data;
    } catch (e) {
        console.warn("checkCommunityMembership error:", e);
        return { allJoined: false, inChannel: false, inGroup: false };
    }
};

export const verifyCommunityMembership = async (userId) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/verify-membership`, { userId }, {
            timeout: 9000
        });
        return res.data;
    } catch (e) {
        console.warn("verifyCommunityMembership error:", e);
        return { success: false, allJoined: false, inChannel: false, inGroup: false, error: e.response?.data?.error || e.message };
    }
};

export const fetchReferralData = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/referrals/${userId}?_t=${Date.now()}`, {
            timeout: 9000
        });
        return res.data;
    } catch (e) {
        console.warn("fetchReferralData error:", e);
        return null;
    }
};

export const prepareReferralShare = async (payload) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/prepare-referral-share`, payload, {
            timeout: 9000
        });
        return res.data;
    } catch (e) {
        console.warn("prepareReferralShare error:", e);
        return null;
    }
};

export const fetchUserDepositAddress = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/deposit-address/${userId}`);
        return res.data;
    } catch (e) {
        console.error("fetchUserDepositAddress error:", e);
        return null;
    }
};

export const checkEvmDeposit = async ({ userId, network }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/check-evm-deposit`, { userId, network });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to check deposit');
    }
};

export const checkTonDeposit = async ({ userId, sellCode, wallet, asset, amount }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/check-ton-deposit`, {
            userId,
            sellCode: sellCode || undefined,
            wallet: wallet || undefined,
            asset: asset || undefined,
            amount: amount || undefined
        }, { timeout: 25000 });
        return res.data;
    } catch (e) {
        const serverData = e.response?.data || {};
        if (e.response?.status === 400 && serverData.notFoundYet) {
            return { success: false, notFoundYet: true, error: serverData.error };
        }
        throw new Error(serverData.error || e.message || 'Failed to check TON deposit');
    }
};

export const fetchUserHistory = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/history/${userId}?_t=${Date.now()}`);
        return res.data;
    } catch (e) {
        console.error("fetchUserHistory error:", e);
        return { success: false, history: [] };
    }
};

export const getUserAvatarUrl = (userId) => {
    if (!userId || Number(userId) === 123456789) return null;
    return `${API_URL}/api/miniapp/user-avatar/${encodeURIComponent(String(userId).trim())}`;
};

export const acknowledgeWithdrawNotice = async (userId) => {
    try {
        if (!userId || Number(userId) === 123456789) return { success: true };
        const res = await axios.post(`${API_URL}/api/miniapp/ack-withdraw-notice`, { userId });
        return res.data;
    } catch (e) {
        return { success: false };
    }
};

export const acknowledgeReceivedTransfer = async (userId, transferId = '') => {
    try {
        if (!userId || Number(userId) === 123456789) return { success: true };
        const res = await axios.post(`${API_URL}/api/miniapp/ack-received-transfer`, { userId, transferId });
        return res.data;
    } catch (e) {
        return { success: false };
    }
};

export const setupTwoStepPin = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/two-step`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || '2-Step PIN update failed');
    }
};

export const searchUsers = async (query, callerId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/search-users`, {
            params: { q: query || '', callerId: callerId || '', _t: Date.now() },
            timeout: 8000
        });
        return res.data?.users || [];
    } catch (e) {
        return [];
    }
};

export const lookupRecipientUser = async (query, callerId) => {
    try {
        const cleanQuery = String(query || '').trim();
        if (!cleanQuery) return { found: false };
        const res = await axios.get(`${API_URL}/api/miniapp/lookup-user/${encodeURIComponent(cleanQuery)}`, {
            params: { callerId, _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return {
            found: false,
            error: e.response?.data?.error || 'Account not found'
        };
    }
};

export const submitTransferMoney = async (payload) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/transfer-money`, {
            ...payload,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Transfer failed');
    }
};

export const fetchLeaderboard = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/leaderboard`, {
            params: { userId: userId || '', _t: Date.now() },
            timeout: 10000
        });
        return res.data;
    } catch (e) {
        console.error("fetchLeaderboard error:", e);
        return {
            success: false,
            season: {
                number: 1,
                nameBn: 'সিজন ১ গ্র্যান্ড চ্যাম্পিয়নশিপ',
                prizePool: '৳১০,০০০ রিওয়ার্ড পুল',
                endTime: Date.now() + 300000000
            },
            traders: [],
            referrers: [],
            userStats: { tradingRank: null, referralRank: null }
        };
    }
};







export const fetchAdsConfig = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/ads-config`, {
            params: { userId: userId || '', _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return {
            success: false,
            adsgramBlockId: '',
            enabled: false,
            payoutChannelUrl: 'https://t.me/bd_trust_pay_payout',
            rewardBdt: 0.25,
            dailyLimit: 5,
            todayCount: 0,
            remainingToday: 5,
            cooldownRemainingSec: 0
        };
    }
};

export const fetchPublicPayouts = async () => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/public-payouts`, {
            params: { _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return {
            success: false,
            payoutChannelUrl: 'https://t.me/bd_trust_pay_payout',
            payouts: []
        };
    }
};

export const claimAdsgramReward = async (userId) => {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await axios.post(`${API_URL}/api/miniapp/adsgram-reward`, { userId }, { timeout: 22000 });
            return res.data;
        } catch (e) {
            const isNetworkOrTimeout = !e.response && attempt === 0;
            if (isNetworkOrTimeout) {
                await new Promise(r => setTimeout(r, 1200));
                continue;
            }
            throw new Error(e.response?.data?.error || e.message || 'Reward claim failed');
        }
    }
};

export const fetchMiniappTasks = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/tasks/${userId || '123456789'}`, {
            params: { _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return { success: false, tasks: [], completedIds: [], totalTasksEarnedBdt: 0 };
    }
};

export const claimMiniappTask = async (userId, taskId) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/tasks/claim`, { userId, taskId });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Claim failed');
        err.notJoined = Boolean(data.notJoined);
        err.alreadyClaimed = Boolean(data.alreadyClaimed);
        throw err;
    }
};

export const requestTwoStepForgotEmail = async (userId, email) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/forgot-request`, {
            userId,
            email
        }, { timeout: 18000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Could not send verification email');
    }
};

export const checkTwoStepResetStatus = async (token) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/two-step/reset-status/${encodeURIComponent(token)}`, {
            params: { _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return { success: false, status: 'pending' };
    }
};

export const verifyTwoStepForgotOtp = async (userId, email, code, resetToken) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/forgot-verify-otp`, {
            userId,
            email,
            code,
            resetToken
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Invalid or expired verification code');
    }
};


export const requestRecoveryEmailLink = async (userId, email, currentPin) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/email-link-request`, {
            userId,
            email,
            currentPin
        }, { timeout: 18000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Could not send verification email');
    }
};

export const checkRecoveryEmailLinkStatus = async (token) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/two-step/email-link-status/${encodeURIComponent(token)}`, {
            params: { _t: Date.now() },
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return { success: false, status: 'pending' };
    }
};

export const verifyRecoveryEmailOtp = async (userId, email, code, verifyToken) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/email-link-verify-otp`, {
            userId,
            email,
            code,
            verifyToken
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Invalid or expired verification code');
    }
};

export const fetchPublicLeaderboard = async (userId = '') => {
    try {
        const params = { _t: Date.now() };
        if (userId) params.userId = String(userId);
        const res = await axios.get(`${API_URL}/api/miniapp/public-leaderboard`, {
            params,
            timeout: 8000
        });
        return res.data;
    } catch (e) {
        return { success: false, leaderboard: [], myStanding: null, totalVerifiedPayouts: 0, totalPaidBdt: 0 };
    }
};

export const fetchGramOnChainSession = async (userId) => {
    const fp = getDeviceFingerprint();
    const res = await axios.post(`${API_URL}/api/miniapp/gram-onchain-session`, {
        userId,
        hwHash: fp.hwHash,
        deviceUid: fp.deviceUid,
        deviceModel: fp.deviceModel
    }, { timeout: 15000 });
    return res.data;
};

export const checkGramOnChainDeposit = async (userId) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/gram-onchain-check`, {
            userId,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 25000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Check failed');
        err.notFoundYet = Boolean(data.notFoundYet);
        throw err;
    }
};

export const fetchUsdtBep20Session = async (userId) => {
    const fp = getDeviceFingerprint();
    const res = await axios.post(`${API_URL}/api/miniapp/usdt-bep20/session`, {
        userId,
        hwHash: fp.hwHash,
        deviceUid: fp.deviceUid,
        deviceModel: fp.deviceModel
    }, { timeout: 15000 });
    return res.data;
};

export const checkUsdtBep20Deposit = async (userId, txHash = '') => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/usdt-bep20/check`, {
            userId,
            txHash: String(txHash || '').trim() || undefined,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 30000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Check failed');
        err.notFoundYet = Boolean(data.notFoundYet);
        err.pendingConfirmations = Boolean(data.pendingConfirmations);
        err.confirmations = data.confirmations;
        err.required = data.required;
        err.needsTxHash = Boolean(data.needsTxHash);
        err.alreadyClaimed = Boolean(data.alreadyClaimed);
        throw err;
    }
};

export const fetchUsdtTonOnchainSession = async (userId) => {
    const fp = getDeviceFingerprint();
    const res = await axios.post(`${API_URL}/api/miniapp/usdt-ton-onchain-session`, {
        userId,
        hwHash: fp.hwHash,
        deviceUid: fp.deviceUid,
        deviceModel: fp.deviceModel
    }, { timeout: 15000 });
    return res.data;
};

export const checkUsdtTonOnchainDeposit = async (userId) => {
    try {
        const fp = getDeviceFingerprint();
        const res = await axios.post(`${API_URL}/api/miniapp/usdt-ton-onchain-check`, {
            userId,
            hwHash: fp.hwHash,
            deviceUid: fp.deviceUid,
            deviceModel: fp.deviceModel
        }, { timeout: 30000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Check failed');
        err.notFoundYet = Boolean(data.notFoundYet);
        err.alreadyClaimed = Boolean(data.alreadyClaimed);
        throw err;
    }
};

// ==================== ZERO-TRUST xROCKET GIFT / MULTI-CHEQUE API ====================
export const verifyGiftChannel = async (userId, channel) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/verify-channel`, {
            userId,
            channel
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Channel verification failed');
        err.notAdmin = Boolean(data.notAdmin);
        throw err;
    }
};

export const createGiftCheque = async ({ userId, totalAmount, maxUsers, giftMode = 'equal', password, note, tasks, twoStepPin }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/create`, {
            userId,
            totalAmount,
            maxUsers,
            giftMode: giftMode === 'lucky' ? 'lucky' : 'equal',
            password: password || undefined,
            note: note || undefined,
            tasks: Array.isArray(tasks) ? tasks : [],
            twoStepPin: twoStepPin || undefined
        }, { timeout: 25000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Failed to create gift');
        err.notAdmin = Boolean(data.notAdmin);
        err.failedTaskIndex = data.failedTaskIndex;
        err.requireTwoStep = Boolean(data.requireTwoStep);
        throw err;
    }
};

export const inspectGiftCheque = async (userId, code) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/inspect`, {
            userId,
            code
        }, { timeout: 12000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Gift not found');
    }
};

export const verifyGiftTaskJoin = async (userId, code, taskIndex) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/verify-task`, {
            userId,
            code,
            taskIndex
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Could not verify channel join');
        err.notJoined = Boolean(data.notJoined);
        throw err;
    }
};

export const claimGiftCheque = async (userId, code, password = '', verifyOnly = false) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/claim`, {
            userId,
            code,
            password: password || undefined,
            ...(verifyOnly ? { verifyOnly: true } : {})
        }, { timeout: 20000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'Claim failed');
        err.wrongPassword = Boolean(data.wrongPassword);
        err.needsPassword = Boolean(data.needsPassword);
        err.incompleteTasks = Boolean(data.incompleteTasks);
        err.failedTaskIndex = data.failedTaskIndex;
        err.alreadyClaimed = Boolean(data.alreadyClaimed);
        err.fullyClaimed = Boolean(data.fullyClaimed);
        throw err;
    }
};

export const fetchMyGiftCheques = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/gifts/my/${encodeURIComponent(userId)}`, {
            params: { _t: Date.now() },
            timeout: 12000
        });
        return res.data;
    } catch (e) {
        return { success: false, gifts: [] };
    }
};

export const cancelGiftCheque = async (userId, code) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/cancel`, {
            userId,
            code
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to cancel gift');
    }
};

export const deleteGiftChequeHistory = async (userId, code) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/delete`, {
            userId,
            code
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to delete gift history');
    }
};

export const prepareGiftShare = async (userId, code, custom = null) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/gifts/prepare-share`, {
            userId,
            code,
            ...(custom ? { custom } : {})
        }, { timeout: custom?.customImageDataUrl ? 22000 : 12000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to prepare gift share card');
    }
};

// ==================== ZERO-TRUST DAILY BONUS & 7-DAY STREAK API ====================
export const fetchDailyBonusStatus = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/daily-bonus/status/${encodeURIComponent(userId)}`, {
            params: { _t: Date.now() },
            timeout: 12000
        });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to load daily bonus status');
    }
};

export const claimDailyBonus = async (userId) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/daily-bonus/claim`, {
            userId
        }, { timeout: 15000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to claim daily bonus');
    }
};

// ==================== TRUSTPAY OFFICIAL TON NFT PASSES API ====================
export const fetchNftPassesStatus = async (userId, forcePoll = false) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/nft/status/${encodeURIComponent(userId)}`, {
            params: { _t: Date.now(), ...(forcePoll ? { poll: '1' } : {}) },
            timeout: 12000
        });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to load NFT passes');
    }
};

export const claimNftPass = async ({ userId, passType, walletAddress }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/nft/claim`, {
            userId,
            passType,
            walletAddress
        }, { timeout: 28000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        throw new Error(data.error || e.message || 'Failed to mint NFT pass');
    }
};

// ==================== FREE GOOGLE AUTHENTICATOR 2FA (REPLACES EMAIL RECOVERY) ====================
export const setupTwoStepTotp = async (userId) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/totp-setup`, { userId }, { timeout: 12000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to start Google 2FA setup');
    }
};

export const confirmTwoStepTotp = async ({ userId, totpCode }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/totp-confirm`, { userId, totpCode }, { timeout: 12000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Invalid 6-digit code');
    }
};

export const disableTwoStepTotp = async ({ userId, totpCode, backupCode }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/totp-disable`, { userId, totpCode, backupCode }, { timeout: 12000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to disable Google 2FA');
    }
};

export const resetTwoStepPinWithTotp = async ({ userId, totpCode, backupCode, newPin, pinLength, disablePin }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/two-step/totp-reset-pin`, {
            userId, totpCode, backupCode, newPin, pinLength, disablePin
        }, { timeout: 12000 });
        return res.data;
    } catch (e) {
        throw new Error(e.response?.data?.error || e.message || 'Failed to reset PIN with Google 2FA');
    }
};

// ==================== MIND-CONTROL BEHAVIORAL PULSE (DELTA-ONLY <1KB/MONTH) ====================
export const sendMindControlPulse = async (payload) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/intel/pulse`, payload, { timeout: 7000 });
        return res.data;
    } catch (_) {
        return { success: false };
    }
};

// ==================== RESTRICTED ACCOUNT SYSTEM AI SUPPORT (10 MSGS / DAY) ====================
export const fetchRestrictedAiQuota = async (userId) => {
    try {
        const res = await axios.get(`${API_URL}/api/miniapp/restricted-ai-support/quota/${encodeURIComponent(String(userId || ''))}`, { timeout: 10000 });
        return res.data;
    } catch (e) {
        return { success: false, limit: 10, used: 0, remaining: 10, messages: [], error: e.response?.data?.error || e.message };
    }
};

export const sendRestrictedAiMessage = async ({ userId, message, lang = 'bn' }) => {
    try {
        const res = await axios.post(`${API_URL}/api/miniapp/restricted-ai-support`, { userId, message, lang }, { timeout: 18000 });
        return res.data;
    } catch (e) {
        const data = e.response?.data || {};
        const err = new Error(data.error || e.message || 'AI support unavailable');
        err.status = e.response?.status;
        err.remaining = data.remaining;
        err.used = data.used;
        throw err;
    }
};
